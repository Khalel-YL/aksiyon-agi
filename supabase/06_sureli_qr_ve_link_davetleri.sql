-- 06_sureli_qr_ve_link_davetleri.sql
-- Süreli QR Kod ve Link Davetleri (Idempotent)

-- 1) public.panel_davetleri tablosu (yoksa oluştur)
CREATE TABLE IF NOT EXISTS public.panel_davetleri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  panel_id uuid NOT NULL REFERENCES public.paneller(id) ON DELETE CASCADE,
  olusturan_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  davet_kodu text NOT NULL,
  etiket text,
  bitis_tarihi timestamptz NOT NULL,
  maks_kullanim integer,
  kullanim_sayisi integer NOT NULL DEFAULT 0,
  aktif boolean NOT NULL DEFAULT true,
  olusturma_tarihi timestamptz NOT NULL DEFAULT now()
);

-- Tablo daha önce farklı sütunlarla oluşturulmuşsa eksik tüm sütunları güvenle ekle
ALTER TABLE public.panel_davetleri
  ADD COLUMN IF NOT EXISTS panel_id uuid REFERENCES public.paneller(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS olusturan_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS davet_kodu text,
  ADD COLUMN IF NOT EXISTS etiket text,
  ADD COLUMN IF NOT EXISTS bitis_tarihi timestamptz,
  ADD COLUMN IF NOT EXISTS maks_kullanim integer,
  ADD COLUMN IF NOT EXISTS kullanim_sayisi integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS olusturma_tarihi timestamptz NOT NULL DEFAULT now();

-- Eski tabloda olusturulma_tarihi veya created_at varsa olusturma_tarihi değerini eşitle
-- ve eski şemadan kalma fazladan NOT NULL sütunların (ör. olusturan_kullanici_id) kısıtını kaldır
DO $$
DECLARE
  v_col text;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'panel_davetleri' AND column_name = 'olusturulma_tarihi'
  ) THEN
    EXECUTE 'UPDATE public.panel_davetleri SET olusturma_tarihi = COALESCE(olusturma_tarihi, olusturulma_tarihi, now())';
  ELSIF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'panel_davetleri' AND column_name = 'created_at'
  ) THEN
    EXECUTE 'UPDATE public.panel_davetleri SET olusturma_tarihi = COALESCE(olusturma_tarihi, created_at, now())';
  END IF;

  FOR v_col IN
    SELECT c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'panel_davetleri'
      AND c.is_nullable = 'NO'
      AND c.column_name NOT IN (
        'id', 'panel_id', 'davet_kodu', 'bitis_tarihi',
        'kullanim_sayisi', 'aktif', 'olusturma_tarihi'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.panel_davetleri ALTER COLUMN %I DROP NOT NULL', v_col);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_panel_davetleri_panel_id
  ON public.panel_davetleri (panel_id, olusturma_tarihi DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_panel_davetleri_kod_uniq
  ON public.panel_davetleri (davet_kodu);

-- RLS etkinleştir (doğrudan erişimi kapat; tüm erişim SECURITY DEFINER RPC'lerle yapılır)
ALTER TABLE public.panel_davetleri ENABLE ROW LEVEL SECURITY;

-- Dönüş tipi değişikliklerinde hata almamak için önce kaldır
DROP FUNCTION IF EXISTS public.sureli_davet_olustur(uuid, integer, integer, text);
DROP FUNCTION IF EXISTS public.panel_davetlerini_listele(uuid);
DROP FUNCTION IF EXISTS public.sureli_davet_iptal_et(uuid);
DROP FUNCTION IF EXISTS public.davet_onizleme_getir(text);
DROP FUNCTION IF EXISTS public.sureli_davet_ile_katil(text, text);

-- 2a) Süreli davet oluştur (sadece sahip / yönetici)
CREATE OR REPLACE FUNCTION public.sureli_davet_olustur(
  p_panel_id uuid,
  p_sure_dakika integer,
  p_maks_kullanim integer DEFAULT NULL,
  p_etiket text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_rol text;
  v_karakterler text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_kod text;
  v_deneme integer := 0;
  v_i integer;
  v_yeni_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF p_sure_dakika IS NULL OR p_sure_dakika < 5 OR p_sure_dakika > 43200 THEN
    RAISE EXCEPTION 'Davet süresi 5 dakika ile 30 gün (43200 dk) arasında olmalıdır.';
  END IF;

  IF p_maks_kullanim IS NOT NULL AND p_maks_kullanim < 1 THEN
    RAISE EXCEPTION 'Maksimum kullanım sayısı en az 1 olmalıdır.';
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
    RAISE EXCEPTION 'Davet oluşturmak için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  LOOP
    v_deneme := v_deneme + 1;
    v_kod := 'DVT-';
    FOR v_i IN 1..6 LOOP
      v_kod := v_kod || substr(v_karakterler, 1 + CAST(floor(random() * length(v_karakterler)) AS integer), 1);
    END LOOP;

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.panel_davetleri pd WHERE pd.davet_kodu = v_kod
    );

    IF v_deneme > 25 THEN
      RAISE EXCEPTION 'Benzersiz davet kodu üretilemedi, lütfen tekrar deneyin.';
    END IF;
  END LOOP;

  INSERT INTO public.panel_davetleri (
    panel_id,
    olusturan_id,
    davet_kodu,
    etiket,
    bitis_tarihi,
    maks_kullanim,
    kullanim_sayisi,
    aktif
  )
  VALUES (
    p_panel_id,
    auth.uid(),
    v_kod,
    NULLIF(btrim(coalesce(p_etiket, '')), ''),
    now() + make_interval(mins => p_sure_dakika),
    p_maks_kullanim,
    0,
    true
  )
  RETURNING public.panel_davetleri.id INTO v_yeni_id;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.id = v_yeni_id;
END;
$$;

-- 2b) Panel davetlerini listele (sadece sahip / yönetici)
CREATE OR REPLACE FUNCTION public.panel_davetlerini_listele(
  p_panel_id uuid
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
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
    RAISE EXCEPTION 'Panel davetlerini görüntülemek için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.panel_id = p_panel_id
  ORDER BY pd.olusturma_tarihi DESC;
END;
$$;

-- 2c) Süreli daveti iptal et (sadece sahip / yönetici)
CREATE OR REPLACE FUNCTION public.sureli_davet_iptal_et(
  p_davet_id uuid
)
RETURNS TABLE(
  id uuid,
  panel_id uuid,
  olusturan_id uuid,
  davet_kodu text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  aktif boolean,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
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

  SELECT pd.panel_id
  INTO v_panel_id
  FROM public.panel_davetleri pd
  WHERE pd.id = p_davet_id;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'Davet kaydı bulunamadı.';
  END IF;

  SELECT pu.rol
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_rol IS NULL OR v_rol NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Daveti iptal etmek için panel sahibi veya yöneticisi olmanız gerekir.';
  END IF;

  UPDATE public.panel_davetleri pd
  SET aktif = false
  WHERE pd.id = p_davet_id;

  RETURN QUERY
  SELECT
    pd.id,
    pd.panel_id,
    pd.olusturan_id,
    pd.davet_kodu,
    pd.etiket,
    pd.bitis_tarihi,
    pd.maks_kullanim,
    pd.kullanim_sayisi,
    pd.aktif,
    pd.olusturma_tarihi
  FROM public.panel_davetleri pd
  WHERE pd.id = p_davet_id;
END;
$$;

-- 2d) Davet önizlemesi getir (yalnızca güvenli özet alanlar)
CREATE OR REPLACE FUNCTION public.davet_onizleme_getir(
  p_davet_kodu text
)
RETURNS TABLE(
  davet_kodu text,
  panel_id uuid,
  panel_adi text,
  panel_tipi text,
  etiket text,
  bitis_tarihi timestamptz,
  maks_kullanim integer,
  kullanim_sayisi integer,
  sapka_etiketi_zorunlu boolean,
  sapka_etiketi_ornek text,
  zaten_uye boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_temiz_kod text;
  v_davet public.panel_davetleri;
  v_panel public.paneller;
  v_zorunlu boolean;
  v_zaten_uye boolean;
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

  v_temiz_kod := upper(btrim(coalesce(p_davet_kodu, '')));
  IF v_temiz_kod = '' THEN
    RAISE EXCEPTION 'Davet kodu boş olamaz.';
  END IF;

  SELECT *
  INTO v_davet
  FROM public.panel_davetleri pd
  WHERE pd.davet_kodu = v_temiz_kod
  LIMIT 1;

  IF v_davet.id IS NULL THEN
    RAISE EXCEPTION 'Bu davet kodu bulunamadı veya geçersiz.';
  END IF;

  IF NOT v_davet.aktif THEN
    RAISE EXCEPTION 'Bu davet bağlantısı yönetici tarafından iptal edilmiş.';
  END IF;

  IF v_davet.bitis_tarihi <= now() THEN
    RAISE EXCEPTION 'Bu davet bağlantısının süresi dolmuş.';
  END IF;

  IF v_davet.maks_kullanim IS NOT NULL AND v_davet.kullanim_sayisi >= v_davet.maks_kullanim THEN
    RAISE EXCEPTION 'Bu davet bağlantısının kullanım limiti dolmuş.';
  END IF;

  SELECT *
  INTO v_panel
  FROM public.paneller p
  WHERE p.id = v_davet.panel_id
    AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel.id IS NULL THEN
    RAISE EXCEPTION 'Davete ait panel artık aktif değil.';
  END IF;

  v_zorunlu := v_panel.etiket_basligi IS NOT NULL
    AND btrim(v_panel.etiket_basligi) <> ''
    AND lower(btrim(v_panel.etiket_basligi)) <> 'isteğe bağlı';

  SELECT EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = v_panel.id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
  )
  INTO v_zaten_uye;

  RETURN QUERY SELECT
    CAST(v_davet.davet_kodu AS text),
    CAST(v_panel.id AS uuid),
    CAST(v_panel.ad AS text),
    CAST(v_panel.bag_tipi AS text),
    CAST(v_davet.etiket AS text),
    CAST(v_davet.bitis_tarihi AS timestamptz),
    CAST(v_davet.maks_kullanim AS integer),
    CAST(v_davet.kullanim_sayisi AS integer),
    CAST(v_zorunlu AS boolean),
    CAST(v_panel.etiket_basligi AS text),
    CAST(v_zaten_uye AS boolean);
END;
$$;

-- 2e) Süreli davet ile panele katıl (FOR UPDATE kilidi + idempotent üyelik)
CREATE OR REPLACE FUNCTION public.sureli_davet_ile_katil(
  p_davet_kodu text,
  p_sapka_etiketi text DEFAULT NULL
)
RETURNS TABLE(
  panel_id uuid,
  panel_adi text,
  zaten_uyeydi boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_temiz_kod text;
  v_temiz_etiket text;
  v_davet public.panel_davetleri;
  v_panel public.paneller;
  v_zorunlu boolean;
  v_mevcut_uyelik uuid;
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

  v_temiz_kod := upper(btrim(coalesce(p_davet_kodu, '')));
  IF v_temiz_kod = '' THEN
    RAISE EXCEPTION 'Davet kodu boş olamaz.';
  END IF;

  SELECT *
  INTO v_davet
  FROM public.panel_davetleri pd
  WHERE pd.davet_kodu = v_temiz_kod
  FOR UPDATE;

  IF v_davet.id IS NULL THEN
    RAISE EXCEPTION 'Bu davet kodu bulunamadı veya geçersiz.';
  END IF;

  IF NOT v_davet.aktif THEN
    RAISE EXCEPTION 'Bu davet bağlantısı yönetici tarafından iptal edilmiş.';
  END IF;

  IF v_davet.bitis_tarihi <= now() THEN
    RAISE EXCEPTION 'Bu davet bağlantısının süresi dolmuş.';
  END IF;

  IF v_davet.maks_kullanim IS NOT NULL AND v_davet.kullanim_sayisi >= v_davet.maks_kullanim THEN
    RAISE EXCEPTION 'Bu davet bağlantısının kullanım limiti dolmuş.';
  END IF;

  SELECT *
  INTO v_panel
  FROM public.paneller p
  WHERE p.id = v_davet.panel_id
    AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel.id IS NULL THEN
    RAISE EXCEPTION 'Davete ait panel artık aktif değil.';
  END IF;

  SELECT pu.id
  INTO v_mevcut_uyelik
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel.id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_mevcut_uyelik IS NOT NULL THEN
    RETURN QUERY SELECT CAST(v_panel.id AS uuid), CAST(v_panel.ad AS text), CAST(true AS boolean);
    RETURN;
  END IF;

  v_temiz_etiket := NULLIF(btrim(coalesce(p_sapka_etiketi, '')), '');
  v_zorunlu := v_panel.etiket_basligi IS NOT NULL
    AND btrim(v_panel.etiket_basligi) <> ''
    AND lower(btrim(v_panel.etiket_basligi)) <> 'isteğe bağlı';

  IF v_zorunlu AND v_temiz_etiket IS NULL THEN
    RAISE EXCEPTION 'Bu panel için "%" bilgisi zorunludur.', btrim(v_panel.etiket_basligi);
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = v_panel.id
      AND pu.kullanici_id = v_kullanici_id
  ) THEN
    UPDATE public.panel_uyelikleri
    SET rol = 'katilimci',
        sapka_etiketi = COALESCE(v_temiz_etiket, sapka_etiketi),
        ayrilma_tarihi = NULL,
        engellendi_mi = false
    WHERE public.panel_uyelikleri.panel_id = v_panel.id
      AND public.panel_uyelikleri.kullanici_id = v_kullanici_id;
  ELSE
    INSERT INTO public.panel_uyelikleri (
      panel_id,
      kullanici_id,
      rol,
      sapka_etiketi,
      telefon_maskeli_mi,
      talep_yetkisi_acik_mi,
      sessize_alindi_mi,
      engellendi_mi
    )
    VALUES (
      v_panel.id,
      v_kullanici_id,
      'katilimci',
      v_temiz_etiket,
      false,
      true,
      false,
      false
    );
  END IF;

  UPDATE public.panel_davetleri pd
  SET kullanim_sayisi = kullanim_sayisi + 1
  WHERE pd.id = v_davet.id;

  RETURN QUERY SELECT CAST(v_panel.id AS uuid), CAST(v_panel.ad AS text), CAST(false AS boolean);
END;
$$;

GRANT EXECUTE ON FUNCTION public.sureli_davet_olustur(uuid, integer, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.panel_davetlerini_listele(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sureli_davet_iptal_et(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.davet_onizleme_getir(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sureli_davet_ile_katil(text, text) TO authenticated;
