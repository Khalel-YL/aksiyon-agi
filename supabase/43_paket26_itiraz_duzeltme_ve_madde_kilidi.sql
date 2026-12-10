-- Paket 26: Müşteri itiraz & tek tıkla düzeltme akışı, onay sonrası kesin madde kilidi,
-- onay öncesi madde silme RPC ve revizyon takibi.

-- 1) public.kartlar itiraz ve revizyon sütunları
ALTER TABLE public.kartlar
  ADD COLUMN IF NOT EXISTS misafir_itiraz_notu text NULL,
  ADD COLUMN IF NOT EXISTS misafir_itiraz_tarihi timestamptz NULL,
  ADD COLUMN IF NOT EXISTS revizyon_no integer NOT NULL DEFAULT 1;

ALTER TABLE public.kartlar
  DROP CONSTRAINT IF EXISTS kartlar_misafir_durum_check;

ALTER TABLE public.kartlar
  ADD CONSTRAINT kartlar_misafir_durum_check
  CHECK (
    misafir_durum = ANY (
      ARRAY[
        'yok'::text,
        'bekliyor'::text,
        'gonderildi'::text,
        'goruldu'::text,
        'onaylandi'::text,
        'itiraz_edildi'::text
      ]
    )
  );

-- 2) Sunucu tarafı kesin madde kilidi (kart_alt_maddeleri Trigger)
CREATE OR REPLACE FUNCTION public.kart_alt_maddesi_kilit_kontrol()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kart_id uuid;
  v_durum text;
  v_misafir_durum text;
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('aksiyon.e2e_temizlik', true) = '1' THEN
    RETURN OLD;
  END IF;

  v_kart_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.kart_id ELSE NEW.kart_id END;

  SELECT k.durum::text, COALESCE(k.misafir_durum, 'yok')
  INTO v_durum, v_misafir_durum
  FROM public.kartlar k
  WHERE k.id = v_kart_id;

  IF NOT FOUND THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF v_durum IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
     OR v_misafir_durum = 'onaylandi' THEN
    RAISE EXCEPTION 'Onaylanmış veya kapatılmış kartın maddeleri değiştirilemez.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS trg_kart_alt_maddesi_kilit_kontrol ON public.kart_alt_maddeleri;
CREATE TRIGGER trg_kart_alt_maddesi_kilit_kontrol
  BEFORE INSERT OR UPDATE OR DELETE ON public.kart_alt_maddeleri
  FOR EACH ROW
  EXECUTE FUNCTION public.kart_alt_maddesi_kilit_kontrol();

REVOKE ALL ON FUNCTION public.kart_alt_maddesi_kilit_kontrol() FROM PUBLIC, anon, authenticated;

-- 3) Onay öncesi madde silme RPC
CREATE OR REPLACE FUNCTION public.kart_alt_maddesi_sil(p_madde_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_madde record;
  v_kart record;
  v_yetkili boolean := false;
  v_metin text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  SELECT id, kart_id, madde_metni, baslik
  INTO v_madde
  FROM public.kart_alt_maddeleri
  WHERE id = p_madde_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alt madde bulunamadı.';
  END IF;

  SELECT id, panel_id, gonderen_kullanici_id, durum::text AS durum_metni, COALESCE(misafir_durum, 'yok') AS misafir_durum
  INTO v_kart
  FROM public.kartlar
  WHERE id = v_madde.kart_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'İlişkili kart bulunamadı.';
  END IF;

  v_yetkili := (v_kart.gonderen_kullanici_id = v_uid)
    OR public.panel_yetkisi_var_mi(v_kart.panel_id, v_uid, 'teslimat_onayla');

  IF NOT v_yetkili THEN
    RAISE EXCEPTION 'Bu kartın maddelerini silme yetkiniz yok.';
  END IF;

  IF v_kart.durum_metni IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
     OR v_kart.misafir_durum = 'onaylandi' THEN
    RAISE EXCEPTION 'Onaylanmış veya kapatılmış kartın maddeleri silinemez.';
  END IF;

  v_metin := COALESCE(NULLIF(btrim(v_madde.madde_metni), ''), NULLIF(btrim(v_madde.baslik), ''), 'Madde');

  DELETE FROM public.kart_alt_maddeleri
  WHERE id = p_madde_id;

  INSERT INTO public.kayit_hareketleri (
    kart_id,
    yapan_kullanici_id,
    kanal,
    aksiyon_etiketi,
    aciklama_notu,
    onay_gerektirir_mi,
    karsi_onay_durumu
  ) VALUES (
    v_kart.id,
    v_uid,
    'mobil',
    'kart_guncellendi',
    'Alt madde kaldırıldı: ' || left(v_metin, 180),
    false,
    'gerekmiyor'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'silinen_id', p_madde_id,
    'kart_id', v_kart.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.kart_alt_maddesi_sil(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_alt_maddesi_sil(uuid) TO authenticated;

-- 4) Tek tıkla düzelt & tekrar onaya sun RPC
CREATE OR REPLACE FUNCTION public.kart_duzelt_ve_tekrar_onaya_sun(
  p_kart_id uuid,
  p_baslik text,
  p_aciklama text DEFAULT NULL,
  p_tutar numeric DEFAULT NULL,
  p_vade_tarihi timestamptz DEFAULT NULL,
  p_duzeltme_notu text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_kart public.kartlar;
  v_yetkili boolean := false;
  v_yeni_baslik text;
  v_yeni_aciklama text;
  v_yeni_vade date;
  v_eski_vade date;
  v_farklar text[] := ARRAY[]::text[];
  v_ozet text;
  v_not text;
  v_guncel public.kartlar;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  SELECT *
  INTO v_kart
  FROM public.kartlar
  WHERE id = p_kart_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kart bulunamadı.';
  END IF;

  v_yetkili := (v_kart.gonderen_kullanici_id = v_uid)
    OR public.panel_yetkisi_var_mi(v_kart.panel_id, v_uid, 'teslimat_onayla');

  IF NOT v_yetkili THEN
    RAISE EXCEPTION 'Bu kartı düzenleme yetkiniz yok.';
  END IF;

  IF v_kart.durum::text IN ('tamamlandi', 'gecersiz_kilindi', 'arsivlendi')
     OR COALESCE(v_kart.misafir_durum, 'yok') = 'onaylandi' THEN
    RAISE EXCEPTION 'Onaylanmış veya kapatılmış kart düzenlenemez.';
  END IF;

  v_yeni_baslik := NULLIF(btrim(COALESCE(p_baslik, '')), '');
  IF v_yeni_baslik IS NULL THEN
    RAISE EXCEPTION 'Kart başlığı boş olamaz.';
  END IF;

  IF p_tutar IS NOT NULL AND p_tutar < 0 THEN
    RAISE EXCEPTION 'Tutar negatif olamaz.';
  END IF;

  IF p_tutar IS DISTINCT FROM v_kart.tutar AND COALESCE(v_kart.odenen_tutar, 0) > 0 THEN
    RAISE EXCEPTION 'Ödeme işlenmiş kartın tutarı değiştirilemez.';
  END IF;

  v_yeni_aciklama := NULLIF(btrim(COALESCE(p_aciklama, '')), '');
  v_yeni_vade := CASE WHEN p_vade_tarihi IS NOT NULL THEN (p_vade_tarihi AT TIME ZONE 'UTC')::date ELSE NULL END;
  v_eski_vade := v_kart.vade_tarihi;

  IF v_yeni_baslik IS DISTINCT FROM v_kart.baslik THEN
    v_farklar := array_append(v_farklar, 'Başlık güncellendi');
  END IF;
  IF v_yeni_aciklama IS DISTINCT FROM v_kart.aciklama THEN
    v_farklar := array_append(v_farklar, 'Açıklama güncellendi');
  END IF;
  IF p_tutar IS DISTINCT FROM v_kart.tutar THEN
    v_farklar := array_append(
      v_farklar,
      format(
        'Tutar: %s -> %s %s',
        COALESCE(v_kart.tutar::text, '0'),
        COALESCE(p_tutar::text, '0'),
        COALESCE(v_kart.para_birimi, 'TRY')
      )
    );
  END IF;
  IF v_yeni_vade IS DISTINCT FROM v_eski_vade THEN
    v_farklar := array_append(v_farklar, 'Tarih güncellendi');
  END IF;

  v_not := NULLIF(btrim(COALESCE(p_duzeltme_notu, '')), '');
  IF array_length(v_farklar, 1) IS NULL THEN
    v_ozet := COALESCE(v_not, 'Kart bilgileri gözden geçirilip tekrar onaya sunuldu');
  ELSE
    v_ozet := array_to_string(v_farklar, ' · ');
    IF v_not IS NOT NULL THEN
      v_ozet := v_ozet || ' (' || left(v_not, 140) || ')';
    END IF;
  END IF;

  UPDATE public.kartlar
  SET baslik = v_yeni_baslik,
      aciklama = v_yeni_aciklama,
      tutar = p_tutar,
      vade_tarihi = v_yeni_vade,
      revizyon_no = COALESCE(revizyon_no, 1) + 1,
      misafir_durum = CASE
        WHEN misafir_durum = 'itiraz_edildi' THEN 'bekliyor'
        ELSE misafir_durum
      END,
      misafir_itiraz_notu = NULL,
      misafir_itiraz_tarihi = NULL
  WHERE id = p_kart_id
  RETURNING * INTO v_guncel;

  INSERT INTO public.kayit_hareketleri (
    kart_id,
    yapan_kullanici_id,
    kanal,
    aksiyon_etiketi,
    aciklama_notu,
    onay_gerektirir_mi,
    karsi_onay_durumu
  ) VALUES (
    p_kart_id,
    v_uid,
    'mobil',
    'kart_guncellendi',
    v_ozet,
    false,
    'gerekmiyor'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_guncel.id,
    'baslik', v_guncel.baslik,
    'aciklama', v_guncel.aciklama,
    'tutar', v_guncel.tutar,
    'vade_tarihi', v_guncel.vade_tarihi,
    'revizyon_no', v_guncel.revizyon_no,
    'misafir_durum', v_guncel.misafir_durum,
    'ozet', v_ozet
  );
END;
$$;

REVOKE ALL ON FUNCTION public.kart_duzelt_ve_tekrar_onaya_sun(uuid, text, text, numeric, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_duzelt_ve_tekrar_onaya_sun(uuid, text, text, numeric, timestamptz, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
