-- 08_canli_push_bildirimleri.sql
-- Canlı Push Bildirimleri (expo-notifications) Altyapısı (Idempotent)

-- 1) public.kullanici_push_tokenlari tablosu
CREATE TABLE IF NOT EXISTS public.kullanici_push_tokenlari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  expo_push_token text NOT NULL,
  platform text,
  cihaz_etiketi text,
  aktif boolean NOT NULL DEFAULT true,
  guncellenme_tarihi timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kullanici_push_tokenlari
  ADD COLUMN IF NOT EXISTS kullanici_id uuid REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS expo_push_token text,
  ADD COLUMN IF NOT EXISTS platform text,
  ADD COLUMN IF NOT EXISTS cihaz_etiketi text,
  ADD COLUMN IF NOT EXISTS aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS guncellenme_tarihi timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS idx_kullanici_push_tokenlari_uniq
  ON public.kullanici_push_tokenlari (kullanici_id, expo_push_token);

CREATE INDEX IF NOT EXISTS idx_kullanici_push_tokenlari_aktif
  ON public.kullanici_push_tokenlari (kullanici_id, aktif)
  WHERE aktif = true;

-- 2) RLS etkinleştir ve kullanıcıların yalnızca kendi kayıtlarına erişebileceği politikaları ekle
ALTER TABLE public.kullanici_push_tokenlari ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kullanici_kendi_push_tokenlarini_gorebilir" ON public.kullanici_push_tokenlari;
CREATE POLICY "kullanici_kendi_push_tokenlarini_gorebilir"
  ON public.kullanici_push_tokenlari
  FOR SELECT
  TO authenticated
  USING (
    kullanici_id IN (
      SELECT k.id
      FROM public.kullanicilar k
      WHERE k.auth_user_id = auth.uid()
        AND k.aktif_mi = true
    )
  );

DROP POLICY IF EXISTS "kullanici_kendi_push_tokenini_ekleyebilir" ON public.kullanici_push_tokenlari;
CREATE POLICY "kullanici_kendi_push_tokenini_ekleyebilir"
  ON public.kullanici_push_tokenlari
  FOR INSERT
  TO authenticated
  WITH CHECK (
    kullanici_id IN (
      SELECT k.id
      FROM public.kullanicilar k
      WHERE k.auth_user_id = auth.uid()
        AND k.aktif_mi = true
    )
  );

DROP POLICY IF EXISTS "kullanici_kendi_push_tokenini_guncelleyebilir" ON public.kullanici_push_tokenlari;
CREATE POLICY "kullanici_kendi_push_tokenini_guncelleyebilir"
  ON public.kullanici_push_tokenlari
  FOR UPDATE
  TO authenticated
  USING (
    kullanici_id IN (
      SELECT k.id
      FROM public.kullanicilar k
      WHERE k.auth_user_id = auth.uid()
        AND k.aktif_mi = true
    )
  )
  WITH CHECK (
    kullanici_id IN (
      SELECT k.id
      FROM public.kullanicilar k
      WHERE k.auth_user_id = auth.uid()
        AND k.aktif_mi = true
    )
  );

DROP POLICY IF EXISTS "kullanici_kendi_push_tokenini_silebilir" ON public.kullanici_push_tokenlari;
CREATE POLICY "kullanici_kendi_push_tokenini_silebilir"
  ON public.kullanici_push_tokenlari
  FOR DELETE
  TO authenticated
  USING (
    kullanici_id IN (
      SELECT k.id
      FROM public.kullanicilar k
      WHERE k.auth_user_id = auth.uid()
        AND k.aktif_mi = true
    )
  );

-- 3) SECURITY DEFINER RPC fonksiyonları
DROP FUNCTION IF EXISTS public.push_token_kaydet(text, text, text);
DROP FUNCTION IF EXISTS public.push_token_sil(text);
DROP FUNCTION IF EXISTS public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean);

-- 3a) Giriş yapan kullanıcının push token'ını kaydet / güncelle
CREATE OR REPLACE FUNCTION public.push_token_kaydet(
  p_expo_push_token text,
  p_platform text DEFAULT NULL,
  p_cihaz_etiketi text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_token text;
  v_platform text;
  v_etiket text;
  v_kayit_id uuid;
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

  v_token := NULLIF(btrim(coalesce(p_expo_push_token, '')), '');
  IF v_token IS NULL THEN
    RAISE EXCEPTION 'Geçerli bir Expo push token giriniz.';
  END IF;

  v_platform := NULLIF(lower(btrim(coalesce(p_platform, ''))), '');
  v_etiket := NULLIF(btrim(coalesce(p_cihaz_etiketi, '')), '');

  INSERT INTO public.kullanici_push_tokenlari (
    kullanici_id,
    expo_push_token,
    platform,
    cihaz_etiketi,
    aktif,
    guncellenme_tarihi
  )
  VALUES (
    v_kullanici_id,
    v_token,
    v_platform,
    v_etiket,
    true,
    now()
  )
  ON CONFLICT (kullanici_id, expo_push_token)
  DO UPDATE SET
    platform = COALESCE(EXCLUDED.platform, public.kullanici_push_tokenlari.platform),
    cihaz_etiketi = COALESCE(EXCLUDED.cihaz_etiketi, public.kullanici_push_tokenlari.cihaz_etiketi),
    aktif = true,
    guncellenme_tarihi = now()
  RETURNING id INTO v_kayit_id;

  RETURN jsonb_build_object(
    'id', v_kayit_id,
    'kullanici_id', v_kullanici_id,
    'expo_push_token', v_token,
    'platform', v_platform,
    'aktif', true
  );
END;
$$;

-- 3b) Çıkış yaparken veya devre dışı bırakırken kullanıcının push token'ını pasife çek
CREATE OR REPLACE FUNCTION public.push_token_sil(
  p_expo_push_token text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_token text;
  v_guncellenen integer := 0;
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
    RETURN 0;
  END IF;

  v_token := NULLIF(btrim(coalesce(p_expo_push_token, '')), '');

  IF v_token IS NOT NULL THEN
    UPDATE public.kullanici_push_tokenlari
    SET aktif = false,
        guncellenme_tarihi = now()
    WHERE kullanici_id = v_kullanici_id
      AND expo_push_token = v_token
      AND aktif = true;
  ELSE
    UPDATE public.kullanici_push_tokenlari
    SET aktif = false,
        guncellenme_tarihi = now()
    WHERE kullanici_id = v_kullanici_id
      AND aktif = true;
  END IF;

  GET DIAGNOSTICS v_guncellenen = ROW_COUNT;
  RETURN v_guncellenen;
END;
$$;

-- 3c) Hedef alıcıların aktif push token'larını sessiz saat bilgisiyle getir
CREATE OR REPLACE FUNCTION public.hedef_push_tokenlarini_getir(
  p_hedef_kullanici_idleri uuid[] DEFAULT NULL,
  p_panel_id uuid DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
)
RETURNS TABLE(
  kullanici_id uuid,
  expo_push_token text,
  platform text,
  sessiz_saat_engelli boolean,
  sessiz_saat_aktif boolean,
  sessiz_baslangic text,
  sessiz_bitis text,
  hafta_sonu_sessiz boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gonderen_id uuid;
  v_su_an_tr timestamp;
  v_su_an_saat time;
  v_hafta_sonu_mu boolean;
  v_panel_sessiz_aktif boolean := false;
  v_panel_sessiz_baslangic time := '22:00'::time;
  v_panel_sessiz_bitis time := '08:00'::time;
  v_panel_sessizde_mi boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT k.id
  INTO v_gonderen_id
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid()
    AND k.aktif_mi = true
  LIMIT 1;

  IF v_gonderen_id IS NULL THEN
    RAISE EXCEPTION 'Aktif kullanıcı profili bulunamadı.';
  END IF;

  -- Panel belirtilmişse gönderenin aktif panel üyesi olduğunu doğrula ve panel sessiz saatini oku
  IF p_panel_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.panel_id = p_panel_id
        AND pu.kullanici_id = v_gonderen_id
        AND pu.ayrilma_tarihi IS NULL
        AND coalesce(pu.engellendi_mi, false) = false
    ) THEN
      RAISE EXCEPTION 'Bu panel için bildirim alıcısı sorgulama yetkiniz yok.';
    END IF;

    SELECT
      coalesce(p.sessiz_saat_aktif, false),
      coalesce(p.sessiz_baslangic, '22:00'::time),
      coalesce(p.sessiz_bitis, '08:00'::time)
    INTO v_panel_sessiz_aktif, v_panel_sessiz_baslangic, v_panel_sessiz_bitis
    FROM public.paneller p
    WHERE p.id = p_panel_id
      AND p.aktif_mi = true
    LIMIT 1;
  END IF;

  v_su_an_tr := now() AT TIME ZONE 'Europe/Istanbul';
  v_su_an_saat := v_su_an_tr::time;
  v_hafta_sonu_mu := EXTRACT(ISODOW FROM v_su_an_tr) IN (6, 7);

  IF v_panel_sessiz_aktif AND v_panel_sessiz_baslangic <> v_panel_sessiz_bitis THEN
    IF v_panel_sessiz_baslangic < v_panel_sessiz_bitis THEN
      v_panel_sessizde_mi := v_su_an_saat >= v_panel_sessiz_baslangic AND v_su_an_saat < v_panel_sessiz_bitis;
    ELSE
      v_panel_sessizde_mi := v_su_an_saat >= v_panel_sessiz_baslangic OR v_su_an_saat < v_panel_sessiz_bitis;
    END IF;
  END IF;

  RETURN QUERY
  WITH hedef_kullanicilar AS (
    -- 1. Durum: Açıkça hedef kullanıcı ID dizisi verilmişse
    SELECT DISTINCT ku.id
    FROM public.kullanicilar ku
    WHERE p_hedef_kullanici_idleri IS NOT NULL
      AND coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) > 0
      AND ku.id = ANY(p_hedef_kullanici_idleri)
      AND ku.id <> v_gonderen_id
      AND ku.aktif_mi = true
      AND (
        p_panel_id IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.panel_uyelikleri pu
          WHERE pu.panel_id = p_panel_id
            AND pu.kullanici_id = ku.id
            AND pu.ayrilma_tarihi IS NULL
            AND coalesce(pu.engellendi_mi, false) = false
        )
      )
    UNION
    -- 2. Durum: Hedef kullanıcı belirtilmemişse ve panel verilmişse paneldeki diğer aktif üyeler
    SELECT DISTINCT pu.kullanici_id
    FROM public.panel_uyelikleri pu
    INNER JOIN public.kullanicilar ku ON ku.id = pu.kullanici_id AND ku.aktif_mi = true
    WHERE (p_hedef_kullanici_idleri IS NULL OR coalesce(array_length(p_hedef_kullanici_idleri, 1), 0) = 0)
      AND p_panel_id IS NOT NULL
      AND pu.panel_id = p_panel_id
      AND pu.kullanici_id <> v_gonderen_id
      AND pu.ayrilma_tarihi IS NULL
      AND coalesce(pu.engellendi_mi, false) = false
  )
  SELECT
    t.kullanici_id,
    t.expo_push_token,
    t.platform,
    CASE
      WHEN coalesce(p_acil_mi, false) = true THEN false
      WHEN v_panel_sessizde_mi THEN true
      WHEN coalesce(ku.sessiz_saat_aktif, false) = true AND (
        (coalesce(ku.hafta_sonu_sessiz, false) = true AND v_hafta_sonu_mu)
        OR (
          coalesce(ku.sessiz_baslangic, '22:00'::time) <> coalesce(ku.sessiz_bitis, '08:00'::time)
          AND (
            CASE
              WHEN coalesce(ku.sessiz_baslangic, '22:00'::time) < coalesce(ku.sessiz_bitis, '08:00'::time) THEN
                v_su_an_saat >= coalesce(ku.sessiz_baslangic, '22:00'::time)
                AND v_su_an_saat < coalesce(ku.sessiz_bitis, '08:00'::time)
              ELSE
                v_su_an_saat >= coalesce(ku.sessiz_baslangic, '22:00'::time)
                OR v_su_an_saat < coalesce(ku.sessiz_bitis, '08:00'::time)
            END
          )
        )
      ) THEN true
      ELSE false
    END AS sessiz_saat_engelli,
    coalesce(ku.sessiz_saat_aktif, false) AS sessiz_saat_aktif,
    to_char(coalesce(ku.sessiz_baslangic, '22:00'::time), 'HH24:MI') AS sessiz_baslangic,
    to_char(coalesce(ku.sessiz_bitis, '08:00'::time), 'HH24:MI') AS sessiz_bitis,
    coalesce(ku.hafta_sonu_sessiz, false) AS hafta_sonu_sessiz
  FROM hedef_kullanicilar hk
  INNER JOIN public.kullanicilar ku ON ku.id = hk.id
  INNER JOIN public.kullanici_push_tokenlari t ON t.kullanici_id = ku.id
  WHERE t.aktif = true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.push_token_kaydet(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.push_token_sil(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hedef_push_tokenlarini_getir(uuid[], uuid, boolean) TO authenticated;
