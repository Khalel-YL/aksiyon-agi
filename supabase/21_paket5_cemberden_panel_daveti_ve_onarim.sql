-- ============================================================================
-- Paket 5: 360° Çemberden Kurumsal Panele Davet Altyapısı ve Şema Yenileme
-- Tamamen idempotenttir.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.panel_davet_talepleri (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  panel_id uuid NOT NULL REFERENCES public.paneller(id) ON DELETE CASCADE,
  davet_eden_kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  hedef_kullanici_id uuid NOT NULL REFERENCES public.kullanicilar(id) ON DELETE CASCADE,
  rol text NOT NULL DEFAULT 'katilimci'
    CHECK (rol IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci')),
  sapka_etiketi text NULL,
  durum text NOT NULL DEFAULT 'beklemede'
    CHECK (durum IN ('beklemede', 'kabul', 'red')),
  olusturulma_tarihi timestamptz NOT NULL DEFAULT now(),
  guncellenme_tarihi timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_panel_davet_talepleri_hedef_durum
  ON public.panel_davet_talepleri (hedef_kullanici_id, durum, olusturulma_tarihi DESC);

CREATE INDEX IF NOT EXISTS idx_panel_davet_talepleri_panel_hedef
  ON public.panel_davet_talepleri (panel_id, hedef_kullanici_id, durum);

ALTER TABLE public.panel_davet_talepleri ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS panel_davet_talepleri_select ON public.panel_davet_talepleri;
CREATE POLICY panel_davet_talepleri_select
  ON public.panel_davet_talepleri
  FOR SELECT
  TO authenticated
  USING (
    hedef_kullanici_id = public.aktif_kullanici_id()
    OR davet_eden_kullanici_id = public.aktif_kullanici_id()
  );

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'panel_davet_talepleri'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.panel_davet_talepleri;
  END IF;
END $$;

-- 1) Çemberdeki onaylı kişiyi kurumsal panele davet et
CREATE OR REPLACE FUNCTION public.cemberden_panele_davet_et(
  p_panel_id uuid,
  p_hedef_auth_user_id uuid,
  p_rol text DEFAULT 'katilimci',
  p_sapka_etiketi text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_benim_uid uuid;
  v_benim_rol text;
  v_panel_adi text;
  v_hedef_uid uuid;
  v_temiz_rol text;
  v_temiz_etiket text;
  v_talep_id uuid;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT k.id INTO v_benim_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_auth_uid AND k.aktif_mi = true
  LIMIT 1;

  IF v_benim_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_benim_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_benim_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panele üye davet etme yetkiniz yok.';
  END IF;

  SELECT p.ad INTO v_panel_adi
  FROM public.paneller p
  WHERE p.id = p_panel_id AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel_adi IS NULL THEN
    RAISE EXCEPTION 'Panel bulunamadı veya aktif değil.';
  END IF;

  IF p_hedef_auth_user_id IS NULL OR p_hedef_auth_user_id = v_auth_uid THEN
    RAISE EXCEPTION 'Geçerli bir bağlantı seçiniz.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.personal_connections pc
    WHERE pc.status = 'accepted'
      AND (
        (pc.requester_id = v_auth_uid AND pc.addressee_id = p_hedef_auth_user_id)
        OR (pc.addressee_id = v_auth_uid AND pc.requester_id = p_hedef_auth_user_id)
      )
  ) THEN
    RAISE EXCEPTION 'Bu kişiyle onaylı bir çember bağlantınız bulunmuyor.';
  END IF;

  SELECT k.id INTO v_hedef_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = p_hedef_auth_user_id AND k.aktif_mi = true
  LIMIT 1;

  IF v_hedef_uid IS NULL THEN
    RAISE EXCEPTION 'Davet edilecek kullanıcının profili bulunamadı.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.panel_uyelikleri pu
    WHERE pu.panel_id = p_panel_id
      AND pu.kullanici_id = v_hedef_uid
      AND pu.ayrilma_tarihi IS NULL
  ) THEN
    RAISE EXCEPTION 'Bu kişi zaten panelin aktif üyesi.';
  END IF;

  v_temiz_rol := CASE
    WHEN coalesce(p_rol, '') IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci')
      THEN p_rol
    ELSE 'katilimci'
  END;

  v_temiz_etiket := NULLIF(btrim(coalesce(p_sapka_etiketi, '')), '');

  SELECT pdt.id INTO v_talep_id
  FROM public.panel_davet_talepleri pdt
  WHERE pdt.panel_id = p_panel_id
    AND pdt.hedef_kullanici_id = v_hedef_uid
    AND pdt.durum = 'beklemede'
  ORDER BY pdt.olusturulma_tarihi DESC
  LIMIT 1;

  IF v_talep_id IS NOT NULL THEN
    UPDATE public.panel_davet_talepleri
    SET
      davet_eden_kullanici_id = v_benim_uid,
      rol = v_temiz_rol,
      sapka_etiketi = v_temiz_etiket,
      guncellenme_tarihi = now()
    WHERE id = v_talep_id;
  ELSE
    INSERT INTO public.panel_davet_talepleri (
      panel_id, davet_eden_kullanici_id, hedef_kullanici_id, rol, sapka_etiketi, durum
    )
    VALUES (
      p_panel_id, v_benim_uid, v_hedef_uid, v_temiz_rol, v_temiz_etiket, 'beklemede'
    )
    RETURNING id INTO v_talep_id;
  END IF;

  RETURN jsonb_build_object(
    'talep_id', v_talep_id,
    'hedef_kullanici_id', v_hedef_uid,
    'panel_adi', v_panel_adi
  );
END;
$$;

-- 2) Aktif kullanıcıya gelen bekleyen panel davetlerini getir
CREATE OR REPLACE FUNCTION public.gelen_panel_davetlerimi_getir()
RETURNS TABLE(
  talep_id uuid,
  panel_id uuid,
  panel_adi text,
  panel_tipi text,
  davet_eden_adi text,
  rol text,
  sapka_etiketi text,
  olusturulma_tarihi timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_benim_uid uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT k.id INTO v_benim_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid() AND k.aktif_mi = true
  LIMIT 1;

  IF v_benim_uid IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    pdt.id AS talep_id,
    pdt.panel_id,
    p.ad::text AS panel_adi,
    coalesce(p.tip::text, 'bagimsiz_birim') AS panel_tipi,
    coalesce(k.ad_soyad::text, 'Yönetici') AS davet_eden_adi,
    pdt.rol::text AS rol,
    pdt.sapka_etiketi::text AS sapka_etiketi,
    pdt.olusturulma_tarihi
  FROM public.panel_davet_talepleri pdt
  JOIN public.paneller p ON p.id = pdt.panel_id AND p.aktif_mi = true
  LEFT JOIN public.kullanicilar k ON k.id = pdt.davet_eden_kullanici_id
  WHERE pdt.hedef_kullanici_id = v_benim_uid
    AND pdt.durum = 'beklemede'
  ORDER BY pdt.olusturulma_tarihi DESC;
END;
$$;

-- 3) Gelen panel davetine kabul / red yanıtı ver
CREATE OR REPLACE FUNCTION public.panel_davetine_yanit_ver(
  p_talep_id uuid,
  p_karar text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_benim_uid uuid;
  v_talep record;
  v_panel_adi text;
  v_rol_udt text;
  v_temiz_rol text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_karar NOT IN ('kabul', 'red') THEN
    RAISE EXCEPTION 'Geçersiz davet yanıtı.';
  END IF;

  SELECT k.id INTO v_benim_uid
  FROM public.kullanicilar k
  WHERE k.auth_user_id = auth.uid() AND k.aktif_mi = true
  LIMIT 1;

  IF v_benim_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  SELECT pdt.* INTO v_talep
  FROM public.panel_davet_talepleri pdt
  WHERE pdt.id = p_talep_id
    AND pdt.hedef_kullanici_id = v_benim_uid
    AND pdt.durum = 'beklemede'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bekleyen panel daveti bulunamadı.';
  END IF;

  SELECT p.ad INTO v_panel_adi
  FROM public.paneller p
  WHERE p.id = v_talep.panel_id AND p.aktif_mi = true
  LIMIT 1;

  IF v_panel_adi IS NULL THEN
    RAISE EXCEPTION 'Panel artık aktif değil.';
  END IF;

  IF p_karar = 'kabul' THEN
    v_temiz_rol := CASE
      WHEN v_talep.rol IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci')
        THEN v_talep.rol
      ELSE 'katilimci'
    END;

    SELECT c.udt_name INTO v_rol_udt
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name = 'panel_uyelikleri'
      AND c.column_name = 'rol'
    LIMIT 1;

    IF EXISTS (
      SELECT 1
      FROM public.panel_uyelikleri pu
      WHERE pu.panel_id = v_talep.panel_id
        AND pu.kullanici_id = v_benim_uid
    ) THEN
      IF v_rol_udt = 'panel_rolu' THEN
        EXECUTE
          'UPDATE public.panel_uyelikleri
           SET rol = $1::public.panel_rolu,
               sapka_etiketi = COALESCE($2, sapka_etiketi),
               ayrilma_tarihi = NULL,
               engellendi_mi = false
           WHERE panel_id = $3 AND kullanici_id = $4'
        USING v_temiz_rol, v_talep.sapka_etiketi, v_talep.panel_id, v_benim_uid;
      ELSE
        UPDATE public.panel_uyelikleri
        SET
          rol = v_temiz_rol,
          sapka_etiketi = COALESCE(v_talep.sapka_etiketi, sapka_etiketi),
          ayrilma_tarihi = NULL,
          engellendi_mi = false
        WHERE panel_id = v_talep.panel_id
          AND kullanici_id = v_benim_uid;
      END IF;
    ELSE
      IF v_rol_udt = 'panel_rolu' THEN
        EXECUTE
          'INSERT INTO public.panel_uyelikleri (
             panel_id, kullanici_id, rol, sapka_etiketi,
             telefon_maskeli_mi, talep_yetkisi_acik_mi, sessize_alindi_mi, engellendi_mi
           ) VALUES ($1, $2, $3::public.panel_rolu, $4, false, true, false, false)'
        USING v_talep.panel_id, v_benim_uid, v_temiz_rol, v_talep.sapka_etiketi;
      ELSE
        INSERT INTO public.panel_uyelikleri (
          panel_id, kullanici_id, rol, sapka_etiketi,
          telefon_maskeli_mi, talep_yetkisi_acik_mi, sessize_alindi_mi, engellendi_mi
        )
        VALUES (
          v_talep.panel_id, v_benim_uid, v_temiz_rol, v_talep.sapka_etiketi,
          false, true, false, false
        );
      END IF;
    END IF;
  END IF;

  UPDATE public.panel_davet_talepleri
  SET
    durum = p_karar,
    guncellenme_tarihi = now()
  WHERE id = p_talep_id;

  RETURN jsonb_build_object(
    'talep_id', p_talep_id,
    'panel_id', v_talep.panel_id,
    'panel_adi', v_panel_adi,
    'karar', p_karar
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cemberden_panele_davet_et(uuid, uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.gelen_panel_davetlerimi_getir() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gelen_panel_davetlerimi_getir() TO authenticated;

REVOKE ALL ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_davetine_yanit_ver(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
