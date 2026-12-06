-- Paket 9: Uçtan Uca Sistem Logları & Tanı Altyapısı (Tamamen İdempotent)

CREATE TABLE IF NOT EXISTS public.sistem_loglari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  seviye text NOT NULL CHECK (seviye IN ('info', 'warn', 'error')),
  kaynak text NOT NULL,
  mesaj text NOT NULL,
  detay jsonb NOT NULL DEFAULT '{}'::jsonb,
  platform text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sistem_loglari_kullanici_tarih
  ON public.sistem_loglari (kullanici_id, created_at DESC);

ALTER TABLE public.sistem_loglari ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sistem_loglari FROM anon;
REVOKE UPDATE, DELETE ON public.sistem_loglari FROM authenticated;
GRANT SELECT, INSERT ON public.sistem_loglari TO authenticated;

DROP POLICY IF EXISTS "sistem_loglari_kendi_sec" ON public.sistem_loglari;
CREATE POLICY "sistem_loglari_kendi_sec"
  ON public.sistem_loglari
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar k
      WHERE k.id = sistem_loglari.kullanici_id
        AND k.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "sistem_loglari_kendi_ekle" ON public.sistem_loglari;
CREATE POLICY "sistem_loglari_kendi_ekle"
  ON public.sistem_loglari
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar k
      WHERE k.id = sistem_loglari.kullanici_id
        AND k.auth_user_id = auth.uid()
    )
  );

DROP FUNCTION IF EXISTS public.sistem_log_kaydet(text, text, text, jsonb, text);

CREATE OR REPLACE FUNCTION public.sistem_log_kaydet(
  p_seviye text,
  p_kaynak text,
  p_mesaj text,
  p_detay jsonb DEFAULT '{}'::jsonb,
  p_platform text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_seviye text;
  v_kaynak text;
  v_mesaj text;
  v_log_id uuid;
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

  v_seviye := lower(COALESCE(btrim(p_seviye), 'info'));
  IF v_seviye NOT IN ('info', 'warn', 'error') THEN
    RAISE EXCEPTION 'Geçersiz log seviyesi: %', p_seviye;
  END IF;

  v_kaynak := COALESCE(NULLIF(btrim(p_kaynak), ''), 'uygulama');
  v_mesaj := left(COALESCE(NULLIF(btrim(p_mesaj), ''), 'Bilinmeyen olay'), 1000);

  INSERT INTO public.sistem_loglari (
    kullanici_id,
    seviye,
    kaynak,
    mesaj,
    detay,
    platform
  )
  VALUES (
    v_uid,
    v_seviye,
    left(v_kaynak, 120),
    v_mesaj,
    COALESCE(p_detay, '{}'::jsonb),
    NULLIF(left(btrim(COALESCE(p_platform, '')), 60), '')
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.sistem_log_kaydet(text, text, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sistem_log_kaydet(text, text, text, jsonb, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.sistem_log_kaydet(text, text, text, jsonb, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
