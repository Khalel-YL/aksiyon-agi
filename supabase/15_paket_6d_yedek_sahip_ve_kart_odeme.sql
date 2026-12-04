-- Paket 6D: yedek_sahip Yetki Eşitlemesi ve Evrensel Kart Ödeme Detayı Güncelleme RPC'si

-- 1) Evrensel kart oluşturulduktan sonra IBAN, alıcı, banka, vade ve ödeme açıklamasını kaydetme
CREATE OR REPLACE FUNCTION public.kart_odeme_detayi_guncelle(
  p_kart_id uuid,
  p_iban text DEFAULT NULL,
  p_alici_adi text DEFAULT NULL,
  p_banka_adi text DEFAULT NULL,
  p_vade_tarihi date DEFAULT NULL,
  p_odeme_aciklamasi text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_kart public.kartlar;
  v_yetkili boolean := false;
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT * INTO v_kart
  FROM public.kartlar
  WHERE id = p_kart_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kart bulunamadı.';
  END IF;

  IF v_kart.gonderen_kullanici_id = v_kullanici_id THEN
    v_yetkili := true;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.panel_id = v_kart.panel_id
        AND pu.kullanici_id = v_kullanici_id
        AND pu.ayrilma_tarihi IS NULL
        AND pu.rol IN ('sahip', 'yedek_sahip', 'yonetici')
    ) INTO v_yetkili;
  END IF;

  IF NOT v_yetkili THEN
    RAISE EXCEPTION 'Bu kartın ödeme detaylarını güncelleme yetkiniz yok.';
  END IF;

  UPDATE public.kartlar
  SET iban = COALESCE(NULLIF(regexp_replace(upper(COALESCE(p_iban, '')), '\s+', '', 'g'), ''), iban),
      alici_adi = COALESCE(NULLIF(btrim(COALESCE(p_alici_adi, '')), ''), alici_adi),
      banka_adi = COALESCE(NULLIF(btrim(COALESCE(p_banka_adi, '')), ''), banka_adi),
      vade_tarihi = COALESCE(p_vade_tarihi, vade_tarihi),
      odeme_aciklamasi = COALESCE(NULLIF(btrim(COALESCE(p_odeme_aciklamasi, '')), ''), odeme_aciklamasi),
      guncellenme_tarihi = now()
  WHERE id = p_kart_id;
END;
$$;

-- 2) yedek_sahip rolünün üye unvanı ve panel köprüsü RPC'lerinde yönetici yetkisiyle eşlenmesi
CREATE OR REPLACE FUNCTION public.uye_unvan_guncelle(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid,
  p_ozel_unvan text DEFAULT NULL,
  p_unvan_rengi text DEFAULT 'slate'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_rol text;
  v_temiz_unvan text := NULLIF(btrim(COALESCE(p_ozel_unvan, '')), '');
  v_temiz_renk text := CASE
    WHEN p_unvan_rengi IN ('slate', 'blue', 'emerald', 'amber', 'rose', 'violet')
      THEN p_unvan_rengi
    ELSE 'slate'
  END;
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT pu.rol INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_rol NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Yalnızca panel sahibi veya yöneticisi unvan güncelleyebilir.';
  END IF;

  UPDATE public.panel_uyelikleri
  SET ozel_unvan = v_temiz_unvan,
      unvan_rengi = v_temiz_renk
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.panel_koprusu_talep_et(
  p_kaynak_panel_id uuid,
  p_hedef_panel_id uuid,
  p_kopru_tipi text DEFAULT 'operasyonel',
  p_aciklama text DEFAULT NULL
)
RETURNS public.panel_kopruleri
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_kaynak_rol text;
  v_hedef_rol text;
  v_durum text;
  v_kayit public.panel_kopruleri;
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_kaynak_panel_id = p_hedef_panel_id THEN
    RAISE EXCEPTION 'Aynı panel arasında köprü kurulamaz.';
  END IF;

  SELECT pu.rol INTO v_kaynak_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_kaynak_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_kaynak_rol NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Köprü talebi için kaynak panelde yönetici yetkisi gerekir.';
  END IF;

  SELECT pu.rol INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_hedef_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  v_durum := CASE WHEN v_hedef_rol IN ('sahip', 'yedek_sahip', 'yonetici') THEN 'aktif' ELSE 'beklemede' END;

  INSERT INTO public.panel_kopruleri (
    kaynak_panel_id,
    hedef_panel_id,
    olusturan_kullanici_id,
    kopru_tipi,
    durum,
    aciklama
  )
  VALUES (
    p_kaynak_panel_id,
    p_hedef_panel_id,
    v_kullanici_id,
    COALESCE(NULLIF(btrim(p_kopru_tipi), ''), 'operasyonel'),
    v_durum,
    NULLIF(btrim(COALESCE(p_aciklama, '')), '')
  )
  RETURNING * INTO v_kayit;

  RETURN v_kayit;
END;
$$;

CREATE OR REPLACE FUNCTION public.panel_koprusu_yanitla(
  p_kopru_id uuid,
  p_karar text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_kopru public.panel_kopruleri;
  v_yetkili boolean := false;
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_karar NOT IN ('aktif', 'reddedildi', 'sonlandirildi') THEN
    RAISE EXCEPTION 'Geçersiz köprü kararı.';
  END IF;

  SELECT * INTO v_kopru
  FROM public.panel_kopruleri
  WHERE id = p_kopru_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Köprü kaydı bulunamadı.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
      AND pu.rol IN ('sahip', 'yedek_sahip', 'yonetici')
      AND (
        (p_karar = 'sonlandirildi' AND pu.panel_id IN (v_kopru.kaynak_panel_id, v_kopru.hedef_panel_id))
        OR (p_karar IN ('aktif', 'reddedildi') AND pu.panel_id = v_kopru.hedef_panel_id)
      )
  ) INTO v_yetkili;

  IF NOT v_yetkili THEN
    RAISE EXCEPTION 'Bu köprü işlemi için yetkiniz yok.';
  END IF;

  UPDATE public.panel_kopruleri
  SET durum = p_karar,
      guncellenme_tarihi = now()
  WHERE id = p_kopru_id;
END;
$$;

REVOKE ALL ON FUNCTION public.kart_odeme_detayi_guncelle(uuid, text, text, text, date, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.kart_odeme_detayi_guncelle(uuid, text, text, text, date, text) TO authenticated;
