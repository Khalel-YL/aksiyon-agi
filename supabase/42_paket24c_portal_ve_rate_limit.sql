-- Paket 24C: Tek Linkli Sakin/Müşteri Portalı (Tuzlu Hash + Rate Limit)
-- Idempotent migration

-- 1) paneller.portal_kodu (panel_kodu'ndan bağımsız)
ALTER TABLE public.paneller
  ADD COLUMN IF NOT EXISTS portal_kodu text;

UPDATE public.paneller
SET portal_kodu = upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 12))
WHERE portal_kodu IS NULL OR btrim(portal_kodu) = '';

ALTER TABLE public.paneller
  ALTER COLUMN portal_kodu
  SET DEFAULT upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 12));

CREATE UNIQUE INDEX IF NOT EXISTS idx_paneller_portal_kodu_unique
  ON public.paneller (portal_kodu)
  WHERE portal_kodu IS NOT NULL;

-- aktif_baglamlarimi_getir içine portal_kodu ekle
DROP FUNCTION IF EXISTS public.aktif_baglamlarimi_getir();

CREATE OR REPLACE FUNCTION public.aktif_baglamlarimi_getir()
RETURNS TABLE(
  panel_id uuid,
  panel_adi text,
  panel_tipi panel_tipi,
  ust_panel_id uuid,
  rol panel_rolu,
  halka iliski_halkasi,
  finans_katmani_aktif boolean,
  aktif_arketipler arketip_tipi[],
  pasif_onay_saat integer,
  sapka_etiketi text,
  ozel_yetkiler jsonb,
  portal_kodu text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT
    p.id AS panel_id,
    p.ad AS panel_adi,
    p.tip AS panel_tipi,
    p.ust_panel_id,
    pu.rol,
    pu.halka,
    p.finans_katmani_aktif,
    p.aktif_arketipler,
    p.pasif_onay_saat,
    pu.sapka_etiketi,
    COALESCE(pu.ozel_yetkiler, '{}'::jsonb) AS ozel_yetkiler,
    p.portal_kodu
  FROM public.panel_uyelikleri pu
  JOIN public.paneller p ON p.id = pu.panel_id
  WHERE pu.kullanici_id = public.aktif_kullanici_id()
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, FALSE) = FALSE
    AND COALESCE(p.aktif_mi, TRUE) = TRUE
  ORDER BY p.olusturulma_tarihi DESC;
$function$;

REVOKE ALL ON FUNCTION public.aktif_baglamlarimi_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aktif_baglamlarimi_getir() TO authenticated;

-- 2) kartlar portal sütunları ve kısmi indeks
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS misafir_portal_aktif boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS misafir_portal_hash text;

CREATE INDEX IF NOT EXISTS idx_kartlar_portal_lookup
  ON public.kartlar (panel_id, misafir_portal_hash)
  WHERE misafir_portal_aktif = true AND misafir_portal_hash IS NOT NULL;

-- 3) Kalıcı Rate Limit tablosu (yalnızca service_role erişir)
CREATE TABLE IF NOT EXISTS public.portal_deneme_gunlugu (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anahtar text NOT NULL,
  basarili boolean NOT NULL DEFAULT false,
  olusturulma_tarihi timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_portal_deneme_gunlugu_anahtar_tarih
  ON public.portal_deneme_gunlugu (anahtar, olusturulma_tarihi DESC);

ALTER TABLE public.portal_deneme_gunlugu ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.portal_deneme_gunlugu FROM PUBLIC, anon, authenticated;

-- 4) toplu_misafir_kart_olustur güncellemesi (overload bırakmadan)
DROP FUNCTION IF EXISTS public.toplu_misafir_kart_olustur(
  uuid,
  text,
  text,
  boolean,
  numeric,
  text,
  text,
  jsonb,
  date,
  text[],
  text[],
  uuid
);

CREATE OR REPLACE FUNCTION public.toplu_misafir_kart_olustur(
  p_panel_id uuid,
  p_baslik text,
  p_arketip text DEFAULT 'transfer_deger'::text,
  p_mali_kritik boolean DEFAULT false,
  p_tutar numeric DEFAULT NULL::numeric,
  p_para_birimi text DEFAULT 'TRY'::text,
  p_aciklama text DEFAULT NULL::text,
  p_ozel_alanlar jsonb DEFAULT '{}'::jsonb,
  p_vade_tarihi date DEFAULT NULL::date,
  p_alici_etiketleri text[] DEFAULT ARRAY[]::text[],
  p_alt_maddeler text[] DEFAULT NULL::text[],
  p_istemci_islem_id uuid DEFAULT NULL::uuid,
  p_portal_aktif boolean DEFAULT false,
  p_portal_hashleri text[] DEFAULT NULL::text[]
)
RETURNS TABLE(
  sira integer,
  kart_id uuid,
  toplu_dagitim_id uuid,
  misafir_erisim_kodu text,
  alici_etiketi text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid := public.aktif_kullanici_id();
  v_panel_tipi text;
  v_panel_iban text;
  v_panel_alici text;
  v_panel_banka text;
  v_rol text;
  v_mevcut_dagitim_id uuid;
  v_adet integer;
  v_toplu_dagitim_id uuid := gen_random_uuid();
  v_baslik text := NULLIF(btrim(COALESCE(p_baslik, '')), '');
  v_aciklama text := NULLIF(btrim(COALESCE(p_aciklama, '')), '');
  v_para_birimi text := COALESCE(NULLIF(btrim(COALESCE(p_para_birimi, '')), ''), 'TRY');
  v_arketip text := COALESCE(NULLIF(btrim(COALESCE(p_arketip, '')), ''), 'transfer_deger');
  v_mali_kritik boolean;
  v_finans_yonu text;
  v_kalip text;
  v_kart_rec public.kartlar;
  v_etiket_ham text;
  v_etiket text;
  v_sira integer := 0;
  v_kart_id uuid;
  v_kod text;
  v_madde text;
  v_madde_temiz text;
  v_madde_sira integer;
  v_portal_aktif boolean;
  v_portal_hash text;
BEGIN
  IF auth.uid() IS NULL OR v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı oturumu bulunamadı.' USING ERRCODE = '42501';
  END IF;

  SELECT p.tip::text, p.varsayilan_iban, p.varsayilan_alici_adi, p.varsayilan_banka_adi
  INTO v_panel_tipi, v_panel_iban, v_panel_alici, v_panel_banka
  FROM public.paneller p
  WHERE p.id = p_panel_id
    AND COALESCE(p.aktif_mi, true) = true
  LIMIT 1;

  IF v_panel_tipi IS NULL THEN
    RAISE EXCEPTION 'Panel bulunamadı veya aktif değil.' USING ERRCODE = 'P0002';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND COALESCE(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_rol IS NULL THEN
    RAISE EXCEPTION 'Bu panelin aktif üyesi değilsiniz.' USING ERRCODE = '42501';
  END IF;

  IF v_panel_tipi = 'kisisel' THEN
    IF v_rol NOT IN ('sahip', 'yedek_sahip', 'ortak') THEN
      RAISE EXCEPTION 'Bireysel alanda toplu web kartı yalnızca alan sahibi tarafından oluşturulabilir.' USING ERRCODE = '42501';
    END IF;
  ELSE
    IF NOT public.panel_yetkisi_var_mi(p_panel_id, v_uid, 'toplu_dagitim') THEN
      RAISE EXCEPTION 'Toplu dağıtım & çoklu web kartı yetkiniz yok.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF p_istemci_islem_id IS NOT NULL THEN
    SELECT k.toplu_dagitim_id
    INTO v_mevcut_dagitim_id
    FROM public.kartlar k
    WHERE k.istemci_islem_id = p_istemci_islem_id
      AND k.gonderen_kullanici_id = v_uid
      AND k.toplu_dagitim_id IS NOT NULL
    LIMIT 1;

    IF v_mevcut_dagitim_id IS NOT NULL THEN
      RETURN QUERY
      SELECT
        ROW_NUMBER() OVER (ORDER BY k.olusturulma_tarihi, k.id)::integer AS sira,
        k.id AS kart_id,
        k.toplu_dagitim_id,
        k.misafir_erisim_kodu,
        COALESCE(k.misafir_alici_adi, 'Alıcı') AS alici_etiketi
      FROM public.kartlar k
      WHERE k.toplu_dagitim_id = v_mevcut_dagitim_id
      ORDER BY k.olusturulma_tarihi, k.id;
      RETURN;
    END IF;
  END IF;

  IF v_baslik IS NULL THEN
    RAISE EXCEPTION 'Kart başlığı boş bırakılamaz.' USING ERRCODE = '22023';
  END IF;

  v_adet := COALESCE(array_length(p_alici_etiketleri, 1), 0);
  IF v_adet < 1 OR v_adet > 250 THEN
    RAISE EXCEPTION 'Alıcı etiketi sayısı 1 ile 250 arasında olmalıdır (gelen: %).', v_adet
      USING ERRCODE = '22023';
  END IF;

  IF p_tutar IS NOT NULL AND p_tutar < 0 THEN
    RAISE EXCEPTION 'Tutar sıfırdan küçük olamaz.' USING ERRCODE = '22023';
  END IF;

  v_mali_kritik := COALESCE(p_mali_kritik, false) OR (v_arketip = 'transfer_deger');
  v_finans_yonu := CASE
    WHEN NOT v_mali_kritik THEN 'gelir'
    WHEN COALESCE(p_ozel_alanlar->>'alt_tur', '') = 'odeme_gider' THEN 'gider'
    ELSE 'gelir'
  END;

  v_kalip := CASE
    WHEN v_mali_kritik OR v_arketip = 'transfer_deger' THEN 'tahsilat_odeme'
    WHEN v_arketip = 'zaman_kaynak' THEN 'karar_katilim'
    ELSE 'gorev_havuz'
  END;

  v_kart_rec := jsonb_populate_record(
    NULL::public.kartlar,
    jsonb_build_object(
      'kalip', v_kalip,
      'arketip', v_arketip,
      'kapanis', 'tekil',
      'durum', 'iletilen',
      'bildirim_kademesi', 'standart',
      'finans_yonu', v_finans_yonu
    )
  );

  FOREACH v_etiket_ham IN ARRAY p_alici_etiketleri LOOP
    v_sira := v_sira + 1;
    v_etiket := COALESCE(
      NULLIF(left(btrim(COALESCE(v_etiket_ham, '')), 120), ''),
      'Alıcı #' || v_sira::text
    );
    v_kod := encode(extensions.gen_random_bytes(16), 'hex');

    v_portal_hash := NULL;
    v_portal_aktif := false;
    IF COALESCE(p_portal_aktif, false) AND p_portal_hashleri IS NOT NULL THEN
      v_portal_hash := NULLIF(btrim(COALESCE(p_portal_hashleri[v_sira], '')), '');
      IF v_portal_hash IS NOT NULL THEN
        v_portal_aktif := true;
      END IF;
    END IF;

    INSERT INTO public.kartlar (
      panel_id,
      gonderen_kullanici_id,
      hedef_kullanici_id,
      kalip,
      arketip,
      kapanis,
      mali_kritik,
      finans_yonu,
      durum,
      bildirim_kademesi,
      baslik,
      aciklama,
      ozel_alanlar,
      tutar,
      para_birimi,
      iban,
      alici_adi,
      banka_adi,
      vade_tarihi,
      toplu_dagitim_id,
      istemci_islem_id,
      misafir_alici_adi,
      misafir_alici_telefon,
      misafir_erisim_kodu,
      misafir_durum,
      misafir_portal_aktif,
      misafir_portal_hash
    )
    VALUES (
      p_panel_id,
      v_uid,
      NULL,
      v_kart_rec.kalip,
      v_kart_rec.arketip,
      v_kart_rec.kapanis,
      v_mali_kritik,
      v_kart_rec.finans_yonu,
      v_kart_rec.durum,
      v_kart_rec.bildirim_kademesi,
      v_baslik,
      v_aciklama,
      COALESCE(p_ozel_alanlar, '{}'::jsonb),
      p_tutar,
      v_para_birimi,
      CASE WHEN v_mali_kritik THEN v_panel_iban ELSE NULL END,
      CASE WHEN v_mali_kritik THEN v_panel_alici ELSE NULL END,
      CASE WHEN v_mali_kritik THEN v_panel_banka ELSE NULL END,
      p_vade_tarihi,
      v_toplu_dagitim_id,
      CASE WHEN v_sira = 1 THEN p_istemci_islem_id ELSE NULL END,
      v_etiket,
      NULL,
      v_kod,
      'gonderildi',
      v_portal_aktif,
      v_portal_hash
    )
    RETURNING id INTO v_kart_id;

    IF p_alt_maddeler IS NOT NULL AND array_length(p_alt_maddeler, 1) IS NOT NULL THEN
      v_madde_sira := 0;
      FOREACH v_madde IN ARRAY p_alt_maddeler LOOP
        v_madde_temiz := btrim(COALESCE(v_madde, ''));
        IF length(v_madde_temiz) > 0 THEN
          v_madde_sira := v_madde_sira + 1;
          INSERT INTO public.kart_alt_maddeleri (
            kart_id,
            sira_no,
            baslik,
            madde_metni,
            tamamlandi,
            tamamlandi_mi
          )
          VALUES (
            v_kart_id,
            v_madde_sira,
            left(v_madde_temiz, 160),
            left(v_madde_temiz, 160),
            false,
            false
          );
        END IF;
      END LOOP;
    END IF;

    BEGIN
      INSERT INTO public.kayit_hareketleri (
        kart_id,
        yapan_kullanici_id,
        kanal,
        aksiyon_etiketi,
        aciklama_notu,
        onay_gerektirir_mi,
        karsi_onay_durumu
      )
      VALUES (
        v_kart_id,
        v_uid,
        'mobil',
        'kart_olusturuldu',
        'Anonim toplu web kartı oluşturuldu: ' || v_baslik || ' (' || v_etiket || ')',
        false,
        'gerekmiyor'
      );
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;

    sira := v_sira;
    kart_id := v_kart_id;
    toplu_dagitim_id := v_toplu_dagitim_id;
    misafir_erisim_kodu := v_kod;
    alici_etiketi := v_etiket;
    RETURN NEXT;
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public.toplu_misafir_kart_olustur(
  uuid,
  text,
  text,
  boolean,
  numeric,
  text,
  text,
  jsonb,
  date,
  text[],
  text[],
  uuid,
  boolean,
  text[]
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.toplu_misafir_kart_olustur(
  uuid,
  text,
  text,
  boolean,
  numeric,
  text,
  text,
  jsonb,
  date,
  text[],
  text[],
  uuid,
  boolean,
  text[]
) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- E2E test temizliği için portal_deneme_gunlugu desteği
CREATE OR REPLACE FUNCTION public.e2e_test_kaydi_temizle(p_tablo text, p_kayit_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid;
  v_var boolean := false;
  v_silinen integer := 0;
  v_portal_kodu text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  IF p_tablo = 'kartlar' THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.kartlar k
      WHERE k.id = p_kayit_id
        AND k.gonderen_kullanici_id = v_uid
        AND k.baslik LIKE '[E2E-TEST]%'
    )
    INTO v_var;

    IF NOT v_var THEN
      RETURN false;
    END IF;

    BEGIN
      DELETE FROM public.kayit_hareketleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_katilimcilari WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_alt_maddeleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_katilim_notlari WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    BEGIN
      DELETE FROM public.kart_ekleri WHERE kart_id = p_kayit_id;
    EXCEPTION WHEN undefined_table THEN NULL; END;

    DELETE FROM public.kartlar k
    WHERE k.id = p_kayit_id
      AND k.gonderen_kullanici_id = v_uid
      AND k.baslik LIKE '[E2E-TEST]%';
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSIF p_tablo = 'finans_hareketleri' THEN
    DELETE FROM public.finans_hareketleri fh
    WHERE fh.id = p_kayit_id
      AND COALESCE(fh.aciklama, '') LIKE '[E2E-TEST]%'
      AND EXISTS (
        SELECT 1
        FROM public.panel_uyelikleri pu
        WHERE pu.panel_id = fh.panel_id
          AND pu.kullanici_id = v_uid
          AND pu.ayrilma_tarihi IS NULL
          AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
      );
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSIF p_tablo = 'silinen_e2e_kullanici' THEN
    DELETE FROM public.kullanicilar k
    WHERE k.id = p_kayit_id
      AND k.aktif_mi = false
      AND k.auth_user_id IS NULL
      AND k.ad_soyad = 'Silinmiş Kullanıcı'
      AND k.eposta IS NULL
      AND k.telefon_dogrulandi_mi = false
      AND k.telefon_e164 = 'silindi_' || p_kayit_id::text
      AND k.kvkk_silindi_tarih >= now() - interval '15 minutes';
    GET DIAGNOSTICS v_silinen = ROW_COUNT;
    RETURN v_silinen > 0;
  ELSIF p_tablo = 'portal_deneme_gunlugu' THEN
    SELECT p.portal_kodu
    INTO v_portal_kodu
    FROM public.paneller p
    JOIN public.panel_uyelikleri pu ON pu.panel_id = p.id
    WHERE p.id = p_kayit_id
      AND pu.kullanici_id = v_uid
      AND pu.ayrilma_tarihi IS NULL
      AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
    LIMIT 1;

    IF v_portal_kodu IS NULL THEN
      RETURN false;
    END IF;

    DELETE FROM public.portal_deneme_gunlugu pdg
    WHERE pdg.anahtar LIKE '%:' || v_portal_kodu
      AND pdg.olusturulma_tarihi >= now() - interval '15 minutes';
    RETURN true;
  ELSE
    RAISE EXCEPTION 'Desteklenmeyen temizlik hedefi: %', p_tablo;
  END IF;
END;
$function$;
