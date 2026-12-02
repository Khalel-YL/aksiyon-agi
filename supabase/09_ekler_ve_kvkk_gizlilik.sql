-- 09_ekler_ve_kvkk_gizlilik.sql
-- KVKK Korumalı Dekont & Fotoğraf Ekleri ve Gizli Storage Altyapısı (Idempotent)

-- 1) paneller tablosuna KVKK saklama ayarı sütunları
ALTER TABLE public.paneller
  ADD COLUMN IF NOT EXISTS kvkk_sansur_uyarisi_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ek_saklama_gun integer NOT NULL DEFAULT 90;

-- 2) public.kart_ekleri tablosu
CREATE TABLE IF NOT EXISTS public.kart_ekleri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kart_id uuid NOT NULL REFERENCES public.kartlar(id) ON DELETE CASCADE,
  panel_id uuid NOT NULL REFERENCES public.paneller(id) ON DELETE CASCADE,
  yukleyen_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  ek_tipi text NOT NULL DEFAULT 'foto' CHECK (ek_tipi IN ('dekont', 'foto', 'belge')),
  dosya_yolu text NOT NULL UNIQUE,
  dosya_boyutu integer,
  mime_tipi text NOT NULL DEFAULT 'image/jpeg',
  kvkk_onayli boolean NOT NULL DEFAULT true,
  sansur_uygulandi boolean NOT NULL DEFAULT false,
  exif_temizlendi boolean NOT NULL DEFAULT true,
  saklama_bitis_tarihi timestamptz,
  olusturma_tarihi timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kart_ekleri
  ADD COLUMN IF NOT EXISTS kart_id uuid REFERENCES public.kartlar(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS panel_id uuid REFERENCES public.paneller(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS yukleyen_id uuid REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS ek_tipi text NOT NULL DEFAULT 'foto',
  ADD COLUMN IF NOT EXISTS dosya_yolu text,
  ADD COLUMN IF NOT EXISTS dosya_boyutu integer,
  ADD COLUMN IF NOT EXISTS mime_tipi text NOT NULL DEFAULT 'image/jpeg',
  ADD COLUMN IF NOT EXISTS kvkk_onayli boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS sansur_uygulandi boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS exif_temizlendi boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS saklama_bitis_tarihi timestamptz,
  ADD COLUMN IF NOT EXISTS olusturma_tarihi timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_kart_ekleri_kart_id
  ON public.kart_ekleri (kart_id, olusturma_tarihi DESC);

CREATE INDEX IF NOT EXISTS idx_kart_ekleri_panel_id
  ON public.kart_ekleri (panel_id, olusturma_tarihi DESC);

-- 3) Gizli Supabase Storage bucket'ı ('kart-ekleri')
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kart-ekleri',
  'kart-ekleri',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- 4) public.kart_ekleri RLS politikaları
ALTER TABLE public.kart_ekleri ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kart_ekleri_yetkili_secim" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_secim"
  ON public.kart_ekleri
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = public.kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_yetkili_ekleme" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_ekleme"
  ON public.kart_ekleri
  FOR INSERT
  TO authenticated
  WITH CHECK (
    kvkk_onayli = true
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = public.kart_ekleri.kart_id
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ku.id = public.kart_ekleri.yukleyen_id
        AND ka.panel_id = public.kart_ekleri.panel_id
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_yetkili_silme" ON public.kart_ekleri;
CREATE POLICY "kart_ekleri_yetkili_silme"
  ON public.kart_ekleri
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND (
          public.kart_ekleri.yukleyen_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = public.kart_ekleri.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yonetici')
          )
        )
    )
  );

-- 5) storage.objects RLS politikaları (kart-ekleri gizli bucket)
DROP POLICY IF EXISTS "kart_ekleri_storage_yukle" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_yukle"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = split_part(name, '/', 2)::uuid
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ka.panel_id = split_part(name, '/', 1)::uuid
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_storage_oku" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_oku"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
    AND split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
    AND EXISTS (
      SELECT 1
      FROM public.kullanicilar ku
      INNER JOIN public.kartlar ka ON ka.id = split_part(name, '/', 2)::uuid
      WHERE ku.auth_user_id = auth.uid()
        AND ku.aktif_mi = true
        AND ka.panel_id = split_part(name, '/', 1)::uuid
        AND (
          ka.gonderen_kullanici_id = ku.id
          OR ka.hedef_kullanici_id = ku.id
          OR EXISTS (
            SELECT 1
            FROM public.panel_uyelikleri pu
            WHERE pu.panel_id = ka.panel_id
              AND pu.kullanici_id = ku.id
              AND pu.ayrilma_tarihi IS NULL
              AND coalesce(pu.engellendi_mi, false) = false
              AND pu.rol::text IN ('sahip', 'yonetici')
          )
        )
    )
  );

DROP POLICY IF EXISTS "kart_ekleri_storage_sil" ON storage.objects;
CREATE POLICY "kart_ekleri_storage_sil"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND (
      owner = auth.uid()
      OR (
        split_part(name, '/', 1) ~* '^[0-9a-f-]{36}$'
        AND EXISTS (
          SELECT 1
          FROM public.kullanicilar ku
          INNER JOIN public.panel_uyelikleri pu ON pu.kullanici_id = ku.id
          WHERE ku.auth_user_id = auth.uid()
            AND ku.aktif_mi = true
            AND pu.panel_id = split_part(name, '/', 1)::uuid
            AND pu.ayrilma_tarihi IS NULL
            AND coalesce(pu.engellendi_mi, false) = false
            AND pu.rol::text IN ('sahip', 'yonetici')
        )
      )
    )
  );

-- 6) SECURITY DEFINER RPC fonksiyonları
DROP FUNCTION IF EXISTS public.kart_eki_kaydet(uuid, text, text, integer, text, boolean, boolean, integer);
DROP FUNCTION IF EXISTS public.kart_eklerini_listele(uuid);
DROP FUNCTION IF EXISTS public.kart_eki_sil(uuid);

-- 6a) Kart eki kaydı oluştur
CREATE OR REPLACE FUNCTION public.kart_eki_kaydet(
  p_kart_id uuid,
  p_ek_tipi text,
  p_dosya_yolu text,
  p_dosya_boyutu integer,
  p_mime_tipi text,
  p_kvkk_onayli boolean,
  p_sansur_uygulandi boolean,
  p_saklama_gun integer DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  kart_id uuid,
  panel_id uuid,
  yukleyen_id uuid,
  ek_tipi text,
  dosya_yolu text,
  dosya_boyutu integer,
  mime_tipi text,
  kvkk_onayli boolean,
  sansur_uygulandi boolean,
  exif_temizlendi boolean,
  saklama_bitis_tarihi timestamptz,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_gonderen_id uuid;
  v_hedef_id uuid;
  v_rol text;
  v_panel_saklama_gun integer;
  v_hedef_saklama_gun integer;
  v_saklama_bitis timestamptz;
  v_ek_tipi text;
  v_dosya_yolu text;
  v_mime_tipi text;
  v_yeni_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF coalesce(p_kvkk_onayli, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'KVKK onayı işaretlenmeden görsel veya belge eklenemez.';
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

  SELECT ka.panel_id, ka.gonderen_kullanici_id, ka.hedef_kullanici_id, p.ek_saklama_gun
  INTO v_panel_id, v_gonderen_id, v_hedef_id, v_panel_saklama_gun
  FROM public.kartlar ka
  INNER JOIN public.paneller p ON p.id = ka.panel_id
  WHERE ka.id = p_kart_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'İlgili aksiyon kartı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_gonderen_id <> v_kullanici_id
     AND v_hedef_id <> v_kullanici_id
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu karta dosya ekleme yetkiniz bulunmuyor.';
  END IF;

  v_ek_tipi := lower(btrim(coalesce(p_ek_tipi, 'foto')));
  IF v_ek_tipi NOT IN ('dekont', 'foto', 'belge') THEN
    RAISE EXCEPTION 'Geçersiz ek tipi. dekont, foto veya belge seçiniz.';
  END IF;

  v_dosya_yolu := NULLIF(btrim(coalesce(p_dosya_yolu, '')), '');
  IF v_dosya_yolu IS NULL THEN
    RAISE EXCEPTION 'Dosya yolu boş olamaz.';
  END IF;

  v_mime_tipi := COALESCE(NULLIF(lower(btrim(coalesce(p_mime_tipi, ''))), ''), 'image/jpeg');
  v_hedef_saklama_gun := COALESCE(p_saklama_gun, v_panel_saklama_gun, 90);

  IF v_hedef_saklama_gun > 0 THEN
    v_saklama_bitis := now() + make_interval(days => v_hedef_saklama_gun);
  ELSE
    v_saklama_bitis := NULL;
  END IF;

  INSERT INTO public.kart_ekleri (
    kart_id,
    panel_id,
    yukleyen_id,
    ek_tipi,
    dosya_yolu,
    dosya_boyutu,
    mime_tipi,
    kvkk_onayli,
    sansur_uygulandi,
    exif_temizlendi,
    saklama_bitis_tarihi
  )
  VALUES (
    p_kart_id,
    v_panel_id,
    v_kullanici_id,
    v_ek_tipi,
    v_dosya_yolu,
    p_dosya_boyutu,
    v_mime_tipi,
    true,
    coalesce(p_sansur_uygulandi, false),
    true,
    v_saklama_bitis
  )
  RETURNING public.kart_ekleri.id INTO v_yeni_id;

  RETURN QUERY
  SELECT
    ke.id,
    ke.kart_id,
    ke.panel_id,
    ke.yukleyen_id,
    CAST(ke.ek_tipi AS text),
    CAST(ke.dosya_yolu AS text),
    ke.dosya_boyutu,
    CAST(ke.mime_tipi AS text),
    ke.kvkk_onayli,
    ke.sansur_uygulandi,
    ke.exif_temizlendi,
    ke.saklama_bitis_tarihi,
    ke.olusturma_tarihi
  FROM public.kart_ekleri ke
  WHERE ke.id = v_yeni_id;
END;
$$;

-- 6b) Kart eklerini güvenli listele (Yıldız Panel mahremiyeti korunur)
CREATE OR REPLACE FUNCTION public.kart_eklerini_listele(
  p_kart_id uuid
)
RETURNS TABLE(
  id uuid,
  kart_id uuid,
  panel_id uuid,
  yukleyen_id uuid,
  yukleyen_ad_soyad text,
  ek_tipi text,
  dosya_yolu text,
  dosya_boyutu integer,
  mime_tipi text,
  kvkk_onayli boolean,
  sansur_uygulandi boolean,
  exif_temizlendi boolean,
  saklama_bitis_tarihi timestamptz,
  olusturma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_gonderen_id uuid;
  v_hedef_id uuid;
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

  SELECT ka.panel_id, ka.gonderen_kullanici_id, ka.hedef_kullanici_id
  INTO v_panel_id, v_gonderen_id, v_hedef_id
  FROM public.kartlar ka
  WHERE ka.id = p_kart_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'İlgili aksiyon kartı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_gonderen_id <> v_kullanici_id
     AND v_hedef_id <> v_kullanici_id
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu kartın eklerini görüntüleme yetkiniz bulunmuyor.';
  END IF;

  RETURN QUERY
  SELECT
    ke.id,
    ke.kart_id,
    ke.panel_id,
    ke.yukleyen_id,
    CAST(ku.ad_soyad AS text),
    CAST(ke.ek_tipi AS text),
    CAST(ke.dosya_yolu AS text),
    ke.dosya_boyutu,
    CAST(ke.mime_tipi AS text),
    ke.kvkk_onayli,
    ke.sansur_uygulandi,
    ke.exif_temizlendi,
    ke.saklama_bitis_tarihi,
    ke.olusturma_tarihi
  FROM public.kart_ekleri ke
  INNER JOIN public.kullanicilar ku ON ku.id = ke.yukleyen_id
  WHERE ke.kart_id = p_kart_id
  ORDER BY ke.olusturma_tarihi DESC;
END;
$$;

-- 6c) Kart ekini kalıcı olarak sil (yükleyen veya sahip/yönetici)
CREATE OR REPLACE FUNCTION public.kart_eki_sil(
  p_ek_id uuid
)
RETURNS TABLE(
  id uuid,
  dosya_yolu text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_panel_id uuid;
  v_yukleyen_id uuid;
  v_dosya_yolu text;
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

  SELECT ke.panel_id, ke.yukleyen_id, ke.dosya_yolu
  INTO v_panel_id, v_yukleyen_id, v_dosya_yolu
  FROM public.kart_ekleri ke
  WHERE ke.id = p_ek_id
  LIMIT 1;

  IF v_panel_id IS NULL THEN
    RAISE EXCEPTION 'Silinecek ek kaydı bulunamadı.';
  END IF;

  SELECT pu.rol::text
  INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_yukleyen_id <> v_kullanici_id
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu eki yalnızca yükleyen kişi veya panel yöneticisi kalıcı olarak silebilir.';
  END IF;

  DELETE FROM public.kart_ekleri
  WHERE public.kart_ekleri.id = p_ek_id;

  RETURN QUERY
  SELECT p_ek_id, CAST(v_dosya_yolu AS text);
END;
$$;

GRANT EXECUTE ON FUNCTION public.kart_eki_kaydet(uuid, text, text, integer, text, boolean, boolean, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kart_eklerini_listele(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kart_eki_sil(uuid) TO authenticated;
