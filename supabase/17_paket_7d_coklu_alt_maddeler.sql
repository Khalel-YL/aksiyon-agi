-- ============================================================================
-- Paket 7D: Çoklu Alt Maddeler (Kart İçi Kontrol Listesi + Mazeret Notu)
-- ============================================================================

-- 1. kart_alt_maddeleri tablosu
CREATE TABLE IF NOT EXISTS public.kart_alt_maddeleri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kart_id uuid NOT NULL REFERENCES public.kartlar(id) ON DELETE CASCADE,
  baslik text NOT NULL,
  tamamlandi boolean NOT NULL DEFAULT false,
  mazeret_notu text NULL,
  sira_no integer NOT NULL DEFAULT 0,
  tamamlayan_kullanici_id uuid NULL REFERENCES public.kullanicilar(id) ON DELETE SET NULL,
  guncellenme_tarihi timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kart_alt_maddeleri_kart_id
  ON public.kart_alt_maddeleri (kart_id, sira_no);

ALTER TABLE public.kart_alt_maddeleri ENABLE ROW LEVEL SECURITY;

-- Kart erişim yardımcısı: kullanıcı kartın göndereni, hedefi veya panel üyesi mi?
CREATE OR REPLACE FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(p_kart_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.kartlar k
    JOIN public.kullanicilar u ON u.auth_user_id = auth.uid()
    WHERE k.id = p_kart_id
      AND (
        k.gonderen_kullanici_id = u.id
        OR k.hedef_kullanici_id = u.id
        OR EXISTS (
          SELECT 1
          FROM public.panel_uyelikleri pu
          WHERE pu.panel_id = k.panel_id
            AND pu.kullanici_id = u.id
            AND pu.ayrilma_tarihi IS NULL
            AND pu.engellendi_mi = false
        )
      )
  );
$$;

DROP POLICY IF EXISTS kart_alt_maddeleri_select ON public.kart_alt_maddeleri;
CREATE POLICY kart_alt_maddeleri_select
  ON public.kart_alt_maddeleri
  FOR SELECT
  TO authenticated
  USING (public.kullanici_kart_alt_maddeye_erisebilir_mi(kart_id));

-- Realtime yayınına ekle (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'kart_alt_maddeleri'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kart_alt_maddeleri;
  END IF;
END $$;

-- 2. RPC: kart_alt_maddeleri_ekle
CREATE OR REPLACE FUNCTION public.kart_alt_maddeleri_ekle(
  p_kart_id uuid,
  p_maddeler text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_mevcut_maks integer := 0;
  v_madde text;
  v_temiz text;
BEGIN
  SELECT id INTO v_kullanici_id
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid()
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.kartlar k
    LEFT JOIN public.panel_uyelikleri pu
      ON pu.panel_id = k.panel_id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
    WHERE k.id = p_kart_id
      AND (
        k.gonderen_kullanici_id = v_kullanici_id
        OR pu.rol IN ('sahip', 'yedek_sahip')
      )
  ) THEN
    RAISE EXCEPTION 'Bu karta alt madde ekleme yetkiniz yok.';
  END IF;

  SELECT COALESCE(MAX(sira_no), 0)
  INTO v_mevcut_maks
  FROM public.kart_alt_maddeleri
  WHERE kart_id = p_kart_id;

  IF p_maddeler IS NULL OR array_length(p_maddeler, 1) IS NULL THEN
    RETURN;
  END IF;

  FOREACH v_madde IN ARRAY p_maddeler LOOP
    v_temiz := btrim(COALESCE(v_madde, ''));
    IF length(v_temiz) > 0 THEN
      v_mevcut_maks := v_mevcut_maks + 1;
      INSERT INTO public.kart_alt_maddeleri (
        kart_id,
        baslik,
        tamamlandi,
        sira_no
      )
      VALUES (
        p_kart_id,
        left(v_temiz, 160),
        false,
        v_mevcut_maks
      );
    END IF;
  END LOOP;
END;
$$;

-- 3. RPC: kart_alt_madde_guncelle
CREATE OR REPLACE FUNCTION public.kart_alt_madde_guncelle(
  p_madde_id uuid,
  p_tamamlandi boolean,
  p_mazeret_notu text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kullanici_id uuid;
  v_kart_id uuid;
  v_temiz_not text;
BEGIN
  SELECT id INTO v_kullanici_id
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid()
  LIMIT 1;

  IF v_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT kart_id INTO v_kart_id
  FROM public.kart_alt_maddeleri
  WHERE id = p_madde_id;

  IF v_kart_id IS NULL THEN
    RAISE EXCEPTION 'Alt madde bulunamadı.';
  END IF;

  IF NOT public.kullanici_kart_alt_maddeye_erisebilir_mi(v_kart_id) THEN
    RAISE EXCEPTION 'Bu alt maddeyi güncelleme yetkiniz yok.';
  END IF;

  -- Mali müşavir denetçi salt-okunurdur
  IF EXISTS (
    SELECT 1
    FROM public.kartlar k
    JOIN public.panel_uyelikleri pu
      ON pu.panel_id = k.panel_id
      AND pu.kullanici_id = v_kullanici_id
      AND pu.ayrilma_tarihi IS NULL
    WHERE k.id = v_kart_id
      AND pu.rol = 'mali_musavir_denetci'
  ) THEN
    RAISE EXCEPTION 'Denetim rolünde alt madde değiştirilemez.';
  END IF;

  v_temiz_not := NULLIF(btrim(COALESCE(p_mazeret_notu, '')), '');

  UPDATE public.kart_alt_maddeleri
  SET
    tamamlandi = COALESCE(p_tamamlandi, false),
    mazeret_notu = CASE
      WHEN COALESCE(p_tamamlandi, false) THEN mazeret_notu
      ELSE left(v_temiz_not, 200)
    END,
    tamamlayan_kullanici_id = CASE
      WHEN COALESCE(p_tamamlandi, false) THEN v_kullanici_id
      ELSE NULL
    END,
    guncellenme_tarihi = now()
  WHERE id = p_madde_id;
END;
$$;

-- 4. RPC: update_private_card_checklist
CREATE OR REPLACE FUNCTION public.update_private_card_checklist(
  p_card_id uuid,
  p_maddeler jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta erişim yetkiniz yok.';
  END IF;

  UPDATE public.private_cards
  SET content = jsonb_set(
    COALESCE(content, '{}'::jsonb),
    '{maddeler}',
    COALESCE(p_maddeler, '[]'::jsonb),
    true
  )
  WHERE id = p_card_id;
END;
$$;

REVOKE ALL ON FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kullanici_kart_alt_maddeye_erisebilir_mi(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_alt_maddeleri_ekle(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_alt_maddeleri_ekle(uuid, text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.kart_alt_madde_guncelle(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kart_alt_madde_guncelle(uuid, boolean, text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_private_card_checklist(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_private_card_checklist(uuid, jsonb) TO authenticated;
