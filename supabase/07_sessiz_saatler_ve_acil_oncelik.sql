-- 07_sessiz_saatler_ve_acil_oncelik.sql
-- Sessiz Saatler (Quiet Hours) ve Acil Durum Önceliği (Idempotent)

-- 1) kullanicilar tablosuna kişisel sessiz saat sütunları
ALTER TABLE public.kullanicilar
  ADD COLUMN IF NOT EXISTS sessiz_saat_aktif boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sessiz_baslangic time NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS sessiz_bitis time NOT NULL DEFAULT '08:00',
  ADD COLUMN IF NOT EXISTS hafta_sonu_sessiz boolean NOT NULL DEFAULT false;

-- 2) paneller tablosuna panel bazlı sessiz saat sütunları
ALTER TABLE public.paneller
  ADD COLUMN IF NOT EXISTS sessiz_saat_aktif boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sessiz_baslangic time NOT NULL DEFAULT '22:00',
  ADD COLUMN IF NOT EXISTS sessiz_bitis time NOT NULL DEFAULT '08:00';

-- 3) kartlar tablosuna acil öncelik sütunu
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS acil_mi boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_kartlar_acil_mi
  ON public.kartlar (panel_id, acil_mi, olusturulma_tarihi DESC)
  WHERE acil_mi = true;

-- 4a) Kullanıcının kendi sessiz saat ayarını güncelle (SECURITY DEFINER)
DROP FUNCTION IF EXISTS public.kullanici_sessiz_saat_guncelle(boolean, text, text, boolean);

CREATE OR REPLACE FUNCTION public.kullanici_sessiz_saat_guncelle(
  p_aktif boolean,
  p_baslangic text,
  p_bitis text,
  p_hafta_sonu boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_baslangic_metin text;
  v_bitis_metin text;
  v_baslangic time;
  v_bitis time;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_kullanici_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  v_baslangic_metin := btrim(coalesce(p_baslangic, '22:00'));
  v_bitis_metin := btrim(coalesce(p_bitis, '08:00'));

  IF v_baslangic_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz başlangıç saati formatı. HH:MM kullanınız.';
  END IF;

  IF v_bitis_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz bitiş saati formatı. HH:MM kullanınız.';
  END IF;

  v_baslangic := v_baslangic_metin::time;
  v_bitis := v_bitis_metin::time;

  UPDATE public.kullanicilar
  SET sessiz_saat_aktif = coalesce(p_aktif, false),
      sessiz_baslangic = v_baslangic,
      sessiz_bitis = v_bitis,
      hafta_sonu_sessiz = coalesce(p_hafta_sonu, false)
  WHERE id = v_kullanici_id;

  RETURN jsonb_build_object(
    'kullanici_id', v_kullanici_id,
    'sessiz_saat_aktif', coalesce(p_aktif, false),
    'sessiz_baslangic', to_char(v_baslangic, 'HH24:MI'),
    'sessiz_bitis', to_char(v_bitis, 'HH24:MI'),
    'hafta_sonu_sessiz', coalesce(p_hafta_sonu, false)
  );
END;
$$;

-- 4b) Panel bazlı sessiz saat ayarını güncelle (sadece sahip / yönetici)
DROP FUNCTION IF EXISTS public.panel_sessiz_saat_guncelle(uuid, boolean, text, text);

CREATE OR REPLACE FUNCTION public.panel_sessiz_saat_guncelle(
  p_panel_id uuid,
  p_aktif boolean,
  p_baslangic text,
  p_bitis text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
  v_baslangic_metin text;
  v_bitis_metin text;
  v_baslangic time;
  v_bitis time;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_kullanici_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  SELECT pu.rol
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_rol IS NULL OR v_rol NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panel sessiz saat ayarını değiştirmek için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  v_baslangic_metin := btrim(coalesce(p_baslangic, '22:00'));
  v_bitis_metin := btrim(coalesce(p_bitis, '08:00'));

  IF v_baslangic_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz başlangıç saati formatı. HH:MM kullanınız.';
  END IF;

  IF v_bitis_metin !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
    RAISE EXCEPTION 'Geçersiz bitiş saati formatı. HH:MM kullanınız.';
  END IF;

  v_baslangic := v_baslangic_metin::time;
  v_bitis := v_bitis_metin::time;

  UPDATE public.paneller
  SET sessiz_saat_aktif = coalesce(p_aktif, false),
      sessiz_baslangic = v_baslangic,
      sessiz_bitis = v_bitis
  WHERE id = p_panel_id;

  RETURN jsonb_build_object(
    'panel_id', p_panel_id,
    'sessiz_saat_aktif', coalesce(p_aktif, false),
    'sessiz_baslangic', to_char(v_baslangic, 'HH24:MI'),
    'sessiz_bitis', to_char(v_bitis, 'HH24:MI')
  );
END;
$$;

-- 4c) Toplu tahsilat kartı oluşturma fonksiyonuna acil_mi desteği ekle
DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date);
DROP FUNCTION IF EXISTS public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean);

CREATE OR REPLACE FUNCTION public.toplu_tahsilat_karti_olustur(
  p_panel_id uuid,
  p_hedef_kullanici_idleri uuid[],
  p_baslik text,
  p_aciklama text,
  p_tutar numeric,
  p_para_birimi text DEFAULT 'TRY',
  p_iban text DEFAULT NULL,
  p_alici_adi text DEFAULT NULL,
  p_banka_adi text DEFAULT NULL,
  p_vade_tarihi date DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
)
RETURNS TABLE(
  olusturulan_adet integer,
  toplu_dagitim_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
  v_dagitim_id uuid;
  v_baslik text;
  v_aciklama text;
  v_para_birimi text;
  v_iban text;
  v_alici text;
  v_banka text;
  v_uye record;
  v_kart_id uuid;
  v_odeme_aciklamasi text;
  v_adet integer := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_kullanici_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  SELECT pu.rol
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_rol IS NULL OR v_rol NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Toplu tahsilat göndermek için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  v_baslik := NULLIF(btrim(coalesce(p_baslik, '')), '');
  IF v_baslik IS NULL THEN
    RAISE EXCEPTION 'Tahsilat başlığı zorunludur.';
  END IF;

  IF p_tutar IS NULL OR p_tutar <= 0 THEN
    RAISE EXCEPTION 'Geçerli bir tahsilat tutarı giriniz.';
  END IF;

  IF p_hedef_kullanici_idleri IS NULL OR coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) = 0 THEN
    RAISE EXCEPTION 'En az bir hedef üye seçilmelidir.';
  END IF;

  v_dagitim_id := gen_random_uuid();
  v_aciklama := NULLIF(btrim(coalesce(p_aciklama, '')), '');
  v_para_birimi := COALESCE(NULLIF(upper(btrim(coalesce(p_para_birimi, ''))), ''), 'TRY');
  v_iban := NULLIF(upper(regexp_replace(coalesce(p_iban, ''), '\s+', '', 'g')), '');
  v_alici := NULLIF(btrim(coalesce(p_alici_adi, '')), '');
  v_banka := NULLIF(btrim(coalesce(p_banka_adi, '')), '');

  FOR v_uye IN
    SELECT DISTINCT pu.kullanici_id, pu.sapka_etiketi
    FROM public.panel_uyelikleri pu
    INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
    WHERE pu.panel_id = p_panel_id
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
      AND pu.kullanici_id = ANY(p_hedef_kullanici_idleri)
  LOOP
    IF v_uye.sapka_etiketi IS NOT NULL
       AND btrim(v_uye.sapka_etiketi) <> ''
       AND btrim(v_uye.sapka_etiketi) NOT IN ('ev_aile', 'is_mesai', 'gunluk_hayat') THEN
      v_odeme_aciklamasi := btrim(v_uye.sapka_etiketi) || ' - ' || v_baslik;
    ELSE
      v_odeme_aciklamasi := v_baslik;
    END IF;

    INSERT INTO public.kartlar (
      panel_id,
      gonderen_kullanici_id,
      hedef_kullanici_id,
      kalip,
      durum,
      bildirim_kademesi,
      baslik,
      aciklama,
      tutar,
      para_birimi,
      iban,
      alici_adi,
      banka_adi,
      vade_tarihi,
      odeme_aciklamasi,
      toplu_dagitim_id,
      acil_mi,
      suresi_dolunca_kilitle,
      kismi_islem_acik_mi,
      anonim_mi,
      fiziksel_kod_zorunlu_mi
    )
    VALUES (
      p_panel_id,
      v_kullanici_id,
      v_uye.kullanici_id,
      'tahsilat_odeme',
      'iletilen',
      CASE WHEN coalesce(p_acil_mi, false) THEN 'acil' ELSE 'standart' END,
      v_baslik,
      v_aciklama,
      p_tutar,
      v_para_birimi,
      v_iban,
      v_alici,
      v_banka,
      p_vade_tarihi,
      v_odeme_aciklamasi,
      v_dagitim_id,
      coalesce(p_acil_mi, false),
      false,
      false,
      false,
      false
    )
    RETURNING id INTO v_kart_id;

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
      v_kullanici_id,
      'mobil',
      'kart_olusturuldu',
      'Toplu tahsilat kartı yayınlandı: ' || v_odeme_aciklamasi,
      false,
      'gerekmiyor'
    );

    v_adet := v_adet + 1;
  END LOOP;

  IF v_adet = 0 THEN
    RAISE EXCEPTION 'Seçilen kullanıcılar arasında geçerli aktif panel üyesi bulunamadı.';
  END IF;

  RETURN QUERY SELECT v_adet, v_dagitim_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.kullanici_sessiz_saat_guncelle(boolean, text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.panel_sessiz_saat_guncelle(uuid, boolean, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date, boolean) TO authenticated;
