-- Paket 4C, 5B, 6, 6B ve 6C: Ağ Omurgası, Üye Özel Unvanı, Katılım Yanıt Notları,
-- Paneller Arası Köprüler, Realtime, Anon Kilidi ve FK İndeksleri (Referans Migrasyon)

-- 1) Üye Özel Unvan & Renk Paleti (panel_uyelikleri)
ALTER TABLE public.panel_uyelikleri
  ADD COLUMN IF NOT EXISTS ozel_unvan text,
  ADD COLUMN IF NOT EXISTS unvan_rengi text NOT NULL DEFAULT 'slate';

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

  IF v_rol NOT IN ('sahip', 'yonetici') THEN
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

-- 2) Paneller Arası Köprü Protokolü (panel_kopruleri)
CREATE TABLE IF NOT EXISTS public.panel_kopruleri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kaynak_panel_id uuid NOT NULL REFERENCES public.paneller(id) ON DELETE CASCADE,
  hedef_panel_id uuid NOT NULL REFERENCES public.paneller(id) ON DELETE CASCADE,
  olusturan_kullanici_id uuid REFERENCES public.kullanicilar(id) ON DELETE SET NULL,
  kopru_tipi text NOT NULL DEFAULT 'operasyonel'
    CHECK (kopru_tipi IN ('hiyerarsik', 'operasyonel', 'paylasimli')),
  durum text NOT NULL DEFAULT 'beklemede'
    CHECK (durum IN ('beklemede', 'aktif', 'reddedildi', 'sonlandirildi')),
  aciklama text,
  olusturulma_tarihi timestamptz NOT NULL DEFAULT now(),
  guncellenme_tarihi timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT panel_kopruleri_farkli_panel CHECK (kaynak_panel_id <> hedef_panel_id),
  CONSTRAINT panel_kopruleri_benzersiz UNIQUE (kaynak_panel_id, hedef_panel_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'panel_kopruleri_benzersiz'
  ) THEN
    ALTER TABLE public.panel_kopruleri
      ADD CONSTRAINT panel_kopruleri_benzersiz UNIQUE (kaynak_panel_id, hedef_panel_id);
  END IF;
END;
$$;

ALTER TABLE public.panel_kopruleri ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS panel_kopruleri_select_policy ON public.panel_kopruleri;
CREATE POLICY panel_kopruleri_select_policy ON public.panel_kopruleri
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.kullanici_id = public.aktif_kullanici_id()
        AND pu.ayrilma_tarihi IS NULL
        AND pu.panel_id IN (panel_kopruleri.kaynak_panel_id, panel_kopruleri.hedef_panel_id)
    )
  );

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

  IF v_kaynak_rol NOT IN ('sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Köprü talebi için kaynak panelde yönetici yetkisi gerekir.';
  END IF;

  SELECT pu.rol INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_hedef_panel_id
    AND pu.kullanici_id = v_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  v_durum := CASE WHEN v_hedef_rol IN ('sahip', 'yonetici') THEN 'aktif' ELSE 'beklemede' END;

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
      AND pu.rol IN ('sahip', 'yonetici')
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

-- 3) Kart Katılım & Yanıt Notları (kart_katilim_notlari)
CREATE TABLE IF NOT EXISTS public.kart_katilim_notlari (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kart_id uuid NOT NULL REFERENCES public.kartlar(id) ON DELETE CASCADE,
  kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  durum text NOT NULL DEFAULT 'yanit',
  not_metni text NOT NULL DEFAULT '',
  olusturulma_tarihi timestamptz NOT NULL DEFAULT now(),
  guncellenme_tarihi timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kart_katilim_notlari_benzersiz UNIQUE (kart_id, kullanici_id)
);

ALTER TABLE public.kart_katilim_notlari ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS kart_katilim_notlari_select_policy ON public.kart_katilim_notlari;
CREATE POLICY kart_katilim_notlari_select_policy ON public.kart_katilim_notlari
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.kartlar k
      JOIN public.panel_uyelikleri pu ON pu.panel_id = k.panel_id
      WHERE k.id = kart_katilim_notlari.kart_id
        AND pu.kullanici_id = public.aktif_kullanici_id()
        AND pu.ayrilma_tarihi IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.kart_yanit_notu_kaydet(
  p_kart_id uuid,
  p_durum text,
  p_not_metni text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid := public.aktif_kullanici_id();
  v_temiz_not text := btrim(COALESCE(p_not_metni, ''));
BEGIN
  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.kartlar k
    JOIN public.panel_uyelikleri pu ON pu.panel_id = k.panel_id
    WHERE k.id = p_kart_id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
  ) THEN
    RAISE EXCEPTION 'Bu karta yanıt notu ekleme yetkiniz yok.';
  END IF;

  INSERT INTO public.kart_katilim_notlari (kart_id, kullanici_id, durum, not_metni)
  VALUES (
    p_kart_id,
    v_kullanici_id,
    COALESCE(NULLIF(btrim(p_durum), ''), 'yanit'),
    v_temiz_not
  )
  ON CONFLICT (kart_id, kullanici_id) DO UPDATE
  SET durum = EXCLUDED.durum,
      not_metni = EXCLUDED.not_metni,
      guncellenme_tarihi = now();
END;
$$;

-- 4) Gerçek Ad Soyad Doğrulama Fonksiyonu (kullanicilar)
CREATE OR REPLACE FUNCTION public.gercek_ad_soyad_gecerli_mi(p_ad_soyad text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(btrim(p_ad_soyad), '') <> ''
    AND btrim(p_ad_soyad) !~ '[0-9_]'
    AND btrim(p_ad_soyad) ~ '^[a-zA-ZçğıöşüÇĞİÖŞÜ\s]+$'
    AND array_length(
      ARRAY(
        SELECT k
        FROM unnest(regexp_split_to_array(regexp_replace(btrim(p_ad_soyad), '\s+', ' ', 'g'), ' ')) AS k
        WHERE char_length(k) >= 2
      ),
      1
    ) >= 2;
$$;

-- 5) Performans FK İndeksleri (13 FK İndeksi)
CREATE INDEX IF NOT EXISTS idx_panel_kopruleri_kaynak_durum
  ON public.panel_kopruleri (kaynak_panel_id, durum);
CREATE INDEX IF NOT EXISTS idx_panel_kopruleri_hedef_durum
  ON public.panel_kopruleri (hedef_panel_id, durum);
CREATE INDEX IF NOT EXISTS idx_panel_kopruleri_olusturan
  ON public.panel_kopruleri (olusturan_kullanici_id);
CREATE INDEX IF NOT EXISTS idx_kart_katilim_notlari_kart_tarih
  ON public.kart_katilim_notlari (kart_id, guncellenme_tarihi DESC);
CREATE INDEX IF NOT EXISTS idx_kart_katilim_notlari_kullanici
  ON public.kart_katilim_notlari (kullanici_id);
CREATE INDEX IF NOT EXISTS idx_kartlar_panel_durum
  ON public.kartlar (panel_id, durum);
CREATE INDEX IF NOT EXISTS idx_kartlar_gonderen
  ON public.kartlar (gonderen_kullanici_id);
CREATE INDEX IF NOT EXISTS idx_kartlar_hedef
  ON public.kartlar (hedef_kullanici_id);
CREATE INDEX IF NOT EXISTS idx_kayit_hareketleri_kart
  ON public.kayit_hareketleri (kart_id);
CREATE INDEX IF NOT EXISTS idx_kayit_hareketleri_yapan
  ON public.kayit_hareketleri (yapan_kullanici_id);
CREATE INDEX IF NOT EXISTS idx_panel_uyelikleri_kullanici
  ON public.panel_uyelikleri (kullanici_id);
CREATE INDEX IF NOT EXISTS idx_kart_ekleri_kart
  ON public.kart_ekleri (kart_id);
CREATE INDEX IF NOT EXISTS idx_panel_davetleri_panel
  ON public.panel_davetleri (panel_id);

-- 6) Realtime Yayını ve Genel Anon Kilidi
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.panel_kopruleri;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.kart_katilim_notlari;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.kartlar;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.panel_uyelikleri;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE ALL ON public.panel_kopruleri FROM anon;
REVOKE ALL ON public.kart_katilim_notlari FROM anon;
REVOKE ALL ON FUNCTION public.uye_unvan_guncelle(uuid, uuid, text, text) FROM anon;
REVOKE ALL ON FUNCTION public.panel_koprusu_talep_et(uuid, uuid, text, text) FROM anon;
REVOKE ALL ON FUNCTION public.panel_koprusu_yanitla(uuid, text) FROM anon;
REVOKE ALL ON FUNCTION public.kart_yanit_notu_kaydet(uuid, text, text) FROM anon;

GRANT SELECT ON public.panel_kopruleri TO authenticated;
GRANT SELECT ON public.kart_katilim_notlari TO authenticated;
GRANT EXECUTE ON FUNCTION public.uye_unvan_guncelle(uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.panel_koprusu_talep_et(uuid, uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.panel_koprusu_yanitla(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.kart_yanit_notu_kaydet(uuid, text, text) TO authenticated;
