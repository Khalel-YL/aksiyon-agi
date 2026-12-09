-- Paket 23C: KVKK Uyumlu Anonim Toplu Misafir Web Kartı Dağıtımı (Telefon Sunucuya Gitmez)
-- Idempotent migration (güvenle tekrar çalıştırılabilir)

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
  p_istemci_islem_id uuid DEFAULT NULL::uuid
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

  -- Idempotency kontrolü: aynı istemci işlem kimliği varsa mevcut dağıtım satırlarını döndür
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
      misafir_durum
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
      'gonderildi'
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
  uuid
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
  uuid
) TO authenticated;

NOTIFY pgrst, 'reload schema';
