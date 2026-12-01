-- 05_tahsilat_iban_ve_toplu_dagitim.sql
-- Toplu / Bireysel Tahsilat ve Panel IBAN Kartları (Idempotent)

-- 1) paneller tablosuna varsayılan tahsilat / IBAN sütunları
ALTER TABLE public.paneller
  ADD COLUMN IF NOT EXISTS varsayilan_iban text,
  ADD COLUMN IF NOT EXISTS varsayilan_alici_adi text,
  ADD COLUMN IF NOT EXISTS varsayilan_banka_adi text;

-- 2) kartlar tablosuna tahsilat / IBAN / vade / toplu dağıtım sütunları
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS iban text,
  ADD COLUMN IF NOT EXISTS alici_adi text,
  ADD COLUMN IF NOT EXISTS banka_adi text,
  ADD COLUMN IF NOT EXISTS vade_tarihi date,
  ADD COLUMN IF NOT EXISTS odeme_aciklamasi text,
  ADD COLUMN IF NOT EXISTS toplu_dagitim_id uuid;

CREATE INDEX IF NOT EXISTS idx_kartlar_toplu_dagitim_id
  ON public.kartlar (panel_id, toplu_dagitim_id)
  WHERE toplu_dagitim_id IS NOT NULL;

-- 3a) Panel tahsilat / IBAN bilgisini güncelle (sadece sahip / yönetici)
CREATE OR REPLACE FUNCTION public.panel_tahsilat_bilgisi_guncelle(
  p_panel_id uuid,
  p_iban text,
  p_alici_adi text,
  p_banka_adi text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
  v_temiz_iban text;
  v_temiz_alici text;
  v_temiz_banka text;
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
    RAISE EXCEPTION 'Bu işlem için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  v_temiz_iban := NULLIF(upper(regexp_replace(coalesce(p_iban, ''), '\s+', '', 'g')), '');
  v_temiz_alici := NULLIF(btrim(coalesce(p_alici_adi, '')), '');
  v_temiz_banka := NULLIF(btrim(coalesce(p_banka_adi, '')), '');

  UPDATE public.paneller
  SET varsayilan_iban = v_temiz_iban,
      varsayilan_alici_adi = v_temiz_alici,
      varsayilan_banka_adi = v_temiz_banka
  WHERE id = p_panel_id;

  RETURN jsonb_build_object(
    'panel_id', p_panel_id,
    'varsayilan_iban', v_temiz_iban,
    'varsayilan_alici_adi', v_temiz_alici,
    'varsayilan_banka_adi', v_temiz_banka
  );
END;
$$;

-- 3b) Toplu tahsilat kartı oluştur (sadece sahip / yönetici)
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
  p_vade_tarihi date DEFAULT NULL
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
      'standart',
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

-- 3c) Panel toplu tahsilat özetini getir (sadece sahip / yönetici)
CREATE OR REPLACE FUNCTION public.panel_tahsilat_ozeti_getir(
  p_panel_id uuid
)
RETURNS TABLE(
  toplu_dagitim_id uuid,
  baslik text,
  vade_tarihi date,
  olusturma_tarihi timestamptz,
  toplam_kisi integer,
  tamamlanan_kisi integer,
  teyit_bekleyen_kisi integer,
  bekleyen_kisi integer,
  toplam_tutar numeric,
  tahsil_edilen_tutar numeric,
  para_birimi text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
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
    RAISE EXCEPTION 'Tahsilat özetini görüntülemek için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  RETURN QUERY
  SELECT
    k.toplu_dagitim_id,
    MIN(k.baslik)::text AS baslik,
    MIN(k.vade_tarihi) AS vade_tarihi,
    MIN(k.olusturulma_tarihi) AS olusturma_tarihi,
    COUNT(*)::integer AS toplam_kisi,
    COUNT(*) FILTER (WHERE k.durum = 'tamamlandi')::integer AS tamamlanan_kisi,
    COUNT(*) FILTER (WHERE k.durum = 'teyit_bekliyor')::integer AS teyit_bekleyen_kisi,
    COUNT(*) FILTER (WHERE k.durum NOT IN ('tamamlandi', 'teyit_bekliyor', 'gecersiz_kilindi', 'arsivlendi'))::integer AS bekleyen_kisi,
    COALESCE(SUM(k.tutar), 0)::numeric AS toplam_tutar,
    COALESCE(SUM(k.tutar) FILTER (WHERE k.durum = 'tamamlandi'), 0)::numeric AS tahsil_edilen_tutar,
    COALESCE(MIN(k.para_birimi), 'TRY')::text AS para_birimi
  FROM public.kartlar k
  WHERE k.panel_id = p_panel_id
    AND k.kalip = 'tahsilat_odeme'
    AND k.toplu_dagitim_id IS NOT NULL
  GROUP BY k.toplu_dagitim_id
  ORDER BY MIN(k.olusturulma_tarihi) DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.panel_tahsilat_bilgisi_guncelle(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toplu_tahsilat_karti_olustur(uuid, uuid[], text, text, numeric, text, text, text, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.panel_tahsilat_ozeti_getir(uuid) TO authenticated;
