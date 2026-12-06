-- ============================================================================
-- Paket 3: Bireysel Özel Gruplar, İzole Kart v2 (Görsel + Karşı Onay + İtiraz),
-- Kurumsal Panel Ayarları, Üye Rol/Çıkarma ve Gerçek Köprü Kart Aktarımı
-- Tamamen idempotenttir.
-- ============================================================================

-- ÖN KOŞUL YARDIMCI FONKSİYON: İzole kart erişim kontrolü
CREATE OR REPLACE FUNCTION public.private_card_erisimi_var_mi(p_card_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.private_cards pc
    WHERE pc.id = p_card_id
      AND (
        pc.creator_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.private_card_members pcm
          WHERE pcm.card_id = pc.id
            AND pcm.member_id = auth.uid()
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.private_card_erisimi_var_mi(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_erisimi_var_mi(uuid) TO authenticated;

-- ============================================================================
-- A. BİREYSEL ÖZEL GRUPLAR
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.personal_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.personal_group_members (
  group_id uuid NOT NULL REFERENCES public.personal_groups(id) ON DELETE CASCADE,
  member_auth_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, member_auth_id)
);

CREATE INDEX IF NOT EXISTS idx_personal_groups_owner_id
  ON public.personal_groups (owner_id, created_at DESC);

ALTER TABLE public.personal_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS personal_groups_owner_all ON public.personal_groups;
CREATE POLICY personal_groups_owner_all
  ON public.personal_groups
  FOR ALL
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS personal_group_members_owner_all ON public.personal_group_members;
CREATE POLICY personal_group_members_owner_all
  ON public.personal_group_members
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.personal_groups pg
      WHERE pg.id = group_id AND pg.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.personal_groups pg
      WHERE pg.id = group_id AND pg.owner_id = auth.uid()
    )
  );

CREATE OR REPLACE FUNCTION public.create_personal_group(
  p_name text,
  p_member_auth_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_name text;
  v_group_id uuid;
  v_member_id uuid;
  v_eklenen_idler uuid[] := ARRAY[]::uuid[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  v_clean_name := NULLIF(btrim(coalesce(p_name, '')), '');
  IF v_clean_name IS NULL THEN
    RAISE EXCEPTION 'Grup adı boş bırakılamaz.';
  END IF;

  INSERT INTO public.personal_groups (owner_id, name)
  VALUES (v_uid, left(v_clean_name, 80))
  RETURNING id INTO v_group_id;

  IF p_member_auth_ids IS NOT NULL THEN
    FOREACH v_member_id IN ARRAY p_member_auth_ids LOOP
      IF v_member_id IS NOT NULL AND v_member_id <> v_uid THEN
        IF EXISTS (
          SELECT 1
          FROM public.personal_connections pc
          WHERE pc.status = 'accepted'
            AND (
              (pc.requester_id = v_uid AND pc.addressee_id = v_member_id)
              OR (pc.addressee_id = v_uid AND pc.requester_id = v_member_id)
            )
        ) THEN
          INSERT INTO public.personal_group_members (group_id, member_auth_id)
          VALUES (v_group_id, v_member_id)
          ON CONFLICT DO NOTHING;
          v_eklenen_idler := array_append(v_eklenen_idler, v_member_id);
        END IF;
      END IF;
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'id', v_group_id,
    'owner_id', v_uid,
    'name', left(v_clean_name, 80),
    'member_auth_ids', to_jsonb(v_eklenen_idler),
    'created_at', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_personal_group(
  p_group_id uuid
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

  DELETE FROM public.personal_groups
  WHERE id = p_group_id AND owner_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grup bulunamadı veya silme yetkiniz yok.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_my_personal_groups()
RETURNS TABLE(
  id uuid,
  owner_id uuid,
  name text,
  member_auth_ids uuid[],
  created_at timestamptz
)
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

  RETURN QUERY
  SELECT
    pg.id,
    pg.owner_id,
    pg.name,
    COALESCE(
      ARRAY(
        SELECT pgm.member_auth_id
        FROM public.personal_group_members pgm
        WHERE pgm.group_id = pg.id
        ORDER BY pgm.added_at ASC
      ),
      ARRAY[]::uuid[]
    ) AS member_auth_ids,
    pg.created_at
  FROM public.personal_groups pg
  WHERE pg.owner_id = v_uid
  ORDER BY pg.created_at DESC;
END;
$$;

-- ============================================================================
-- B. İZOLE KARTLARA GÖRSEL, KARŞI ONAY VE GEREKÇELİ İTİRAZ DESTEĞİ
-- ============================================================================
ALTER TABLE public.private_cards
  ADD COLUMN IF NOT EXISTS kapanis text NOT NULL DEFAULT 'tekil',
  ADD COLUMN IF NOT EXISTS itiraz_gerekcesi text NULL,
  ADD COLUMN IF NOT EXISTS acil_mi boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tutar numeric(12,2) NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'private_cards_kapanis_check'
  ) THEN
    ALTER TABLE public.private_cards
      ADD CONSTRAINT private_cards_kapanis_check
      CHECK (kapanis IN ('tekil', 'ikili_mutabakat'));
  END IF;
END $$;

ALTER TABLE public.private_cards DROP CONSTRAINT IF EXISTS private_cards_status_check;
ALTER TABLE public.private_cards
  ADD CONSTRAINT private_cards_status_check
  CHECK (status IN ('active', 'pending_confirm', 'disputed', 'completed'));

CREATE TABLE IF NOT EXISTS public.private_card_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.private_cards(id) ON DELETE CASCADE,
  uploader_auth_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ek_tipi text NOT NULL DEFAULT 'foto' CHECK (ek_tipi IN ('dekont', 'foto', 'belge')),
  dosya_yolu text NOT NULL UNIQUE,
  dosya_boyutu integer NULL,
  mime_tipi text NOT NULL DEFAULT 'image/jpeg',
  kvkk_onayli boolean NOT NULL DEFAULT true,
  sansur_uygulandi boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_private_card_attachments_card_id
  ON public.private_card_attachments (card_id, created_at DESC);

ALTER TABLE public.private_card_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS private_card_attachments_select ON public.private_card_attachments;
CREATE POLICY private_card_attachments_select
  ON public.private_card_attachments
  FOR SELECT
  TO authenticated
  USING (public.private_card_erisimi_var_mi(card_id));

-- Storage politikaları (kart-ekleri/private/<card_id>/...)
DROP POLICY IF EXISTS "private_card_ekleri_storage_yukle" ON storage.objects;
CREATE POLICY "private_card_ekleri_storage_yukle"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'private'
    AND CASE
      WHEN split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
        THEN public.private_card_erisimi_var_mi(split_part(name, '/', 2)::uuid)
      ELSE false
    END
  );

DROP POLICY IF EXISTS "private_card_ekleri_storage_oku" ON storage.objects;
CREATE POLICY "private_card_ekleri_storage_oku"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'private'
    AND CASE
      WHEN split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
        THEN public.private_card_erisimi_var_mi(split_part(name, '/', 2)::uuid)
      ELSE false
    END
  );

DROP POLICY IF EXISTS "private_card_ekleri_storage_sil" ON storage.objects;
CREATE POLICY "private_card_ekleri_storage_sil"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'kart-ekleri'
    AND split_part(name, '/', 1) = 'private'
    AND CASE
      WHEN split_part(name, '/', 2) ~* '^[0-9a-f-]{36}$'
        THEN public.private_card_erisimi_var_mi(split_part(name, '/', 2)::uuid)
      ELSE false
    END
  );

CREATE OR REPLACE FUNCTION public.create_isolated_card_v2(
  p_template text,
  p_title text,
  p_content jsonb DEFAULT '{}'::jsonb,
  p_target_member_ids uuid[] DEFAULT ARRAY[]::uuid[],
  p_kapanis text DEFAULT 'tekil',
  p_tutar numeric DEFAULT NULL,
  p_acil_mi boolean DEFAULT false
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card_id uuid;
  v_kapanis text;
BEGIN
  v_card_id := public.create_isolated_card(
    p_template := p_template,
    p_title := p_title,
    p_content := COALESCE(p_content, '{}'::jsonb),
    p_target_member_ids := COALESCE(p_target_member_ids, ARRAY[]::uuid[])
  );

  v_kapanis := CASE
    WHEN p_kapanis = 'ikili_mutabakat' THEN 'ikili_mutabakat'
    ELSE 'tekil'
  END;

  UPDATE public.private_cards
  SET
    kapanis = v_kapanis,
    tutar = p_tutar,
    acil_mi = COALESCE(p_acil_mi, false)
  WHERE id = v_card_id;

  RETURN v_card_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.private_card_action(
  p_card_id uuid,
  p_action text,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_card record;
  v_temiz_not text;
  v_yeni_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_action NOT IN ('complete', 'dispute', 'reopen') THEN
    RAISE EXCEPTION 'Geçersiz izole kart aksiyonu.';
  END IF;

  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta erişim yetkiniz yok.';
  END IF;

  SELECT * INTO v_card
  FROM public.private_cards
  WHERE id = p_card_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'İzole kart bulunamadı.';
  END IF;

  v_temiz_not := NULLIF(btrim(COALESCE(p_note, '')), '');

  IF p_action = 'complete' THEN
    IF v_card.status = 'disputed' THEN
      RAISE EXCEPTION 'İhtilaflı kart doğrudan tamamlanamaz.';
    END IF;

    IF v_card.kapanis = 'ikili_mutabakat' THEN
      IF v_card.status = 'active' THEN
        IF v_card.creator_id = v_uid THEN
          RAISE EXCEPTION 'Karşı onaylı kart gönderen tarafından tek taraflı kapatılamaz. Karşı tarafın işlemi bekleniyor.' USING ERRCODE = 'P0001';
        END IF;
        v_yeni_status := 'pending_confirm';
        UPDATE public.private_cards
        SET status = v_yeni_status
        WHERE id = p_card_id;
      ELSIF v_card.status = 'pending_confirm' THEN
        IF v_card.creator_id <> v_uid THEN
          RAISE EXCEPTION 'Onayınız zaten kaydedildi, gönderenin son onayı bekleniyor.' USING ERRCODE = 'P0001';
        END IF;
        v_yeni_status := 'completed';
        UPDATE public.private_cards
        SET status = v_yeni_status, completed_at = now(), completed_by = v_uid
        WHERE id = p_card_id;
      ELSE
        v_yeni_status := v_card.status;
      END IF;
    ELSE
      v_yeni_status := 'completed';
      UPDATE public.private_cards
      SET status = v_yeni_status, completed_at = now(), completed_by = v_uid
      WHERE id = p_card_id;
    END IF;

  ELSIF p_action = 'dispute' THEN
    IF v_card.status = 'completed' THEN
      RAISE EXCEPTION 'Tamamlanmış kartta itiraz edilemez.';
    END IF;
    IF v_temiz_not IS NULL THEN
      RAISE EXCEPTION 'İtiraz için gerekçe yazmanız zorunludur.';
    END IF;
    v_yeni_status := 'disputed';
    UPDATE public.private_cards
    SET status = v_yeni_status, itiraz_gerekcesi = left(v_temiz_not, 300)
    WHERE id = p_card_id;

  ELSIF p_action = 'reopen' THEN
    IF v_card.creator_id <> v_uid THEN
      RAISE EXCEPTION 'Kartı yalnızca oluşturan kişi yeniden açabilir.';
    END IF;
    v_yeni_status := 'active';
    UPDATE public.private_cards
    SET
      status = v_yeni_status,
      itiraz_gerekcesi = NULL,
      completed_at = NULL,
      completed_by = NULL
    WHERE id = p_card_id;
  END IF;

  RETURN jsonb_build_object('card_id', p_card_id, 'status', v_yeni_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.private_card_attachment_save(
  p_card_id uuid,
  p_ek_tipi text,
  p_dosya_yolu text,
  p_dosya_boyutu integer DEFAULT NULL,
  p_mime_tipi text DEFAULT 'image/jpeg',
  p_kvkk_onayli boolean DEFAULT true,
  p_sansur_uygulandi boolean DEFAULT false
)
RETURNS public.private_card_attachments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_kayit public.private_card_attachments;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;
  IF coalesce(p_kvkk_onayli, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'KVKK onayı olmadan görsel eklenemez.';
  END IF;
  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta ek yükleme yetkiniz yok.';
  END IF;

  INSERT INTO public.private_card_attachments (
    card_id, uploader_auth_id, ek_tipi, dosya_yolu, dosya_boyutu,
    mime_tipi, kvkk_onayli, sansur_uygulandi
  )
  VALUES (
    p_card_id,
    v_uid,
    CASE WHEN lower(coalesce(p_ek_tipi, 'foto')) IN ('dekont', 'foto', 'belge') THEN lower(p_ek_tipi) ELSE 'foto' END,
    btrim(p_dosya_yolu),
    p_dosya_boyutu,
    COALESCE(NULLIF(lower(btrim(coalesce(p_mime_tipi, ''))), ''), 'image/jpeg'),
    true,
    coalesce(p_sansur_uygulandi, false)
  )
  RETURNING * INTO v_kayit;

  RETURN v_kayit;
END;
$$;

CREATE OR REPLACE FUNCTION public.private_card_attachments_list(
  p_card_id uuid
)
RETURNS SETOF public.private_card_attachments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;
  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole kart eklerini görme yetkiniz yok.';
  END IF;

  RETURN QUERY
  SELECT *
  FROM public.private_card_attachments
  WHERE card_id = p_card_id
  ORDER BY created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.private_card_attachment_delete(
  p_attachment_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_card_id uuid;
  v_uploader uuid;
  v_creator uuid;
  v_dosya_yolu text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT a.card_id, a.uploader_auth_id, a.dosya_yolu, c.creator_id
  INTO v_card_id, v_uploader, v_dosya_yolu, v_creator
  FROM public.private_card_attachments a
  INNER JOIN public.private_cards c ON c.id = a.card_id
  WHERE a.id = p_attachment_id;

  IF v_card_id IS NULL THEN
    RAISE EXCEPTION 'Ek kaydı bulunamadı.';
  END IF;

  IF v_uploader <> v_uid AND v_creator <> v_uid THEN
    RAISE EXCEPTION 'Bu eki yalnızca yükleyen veya kart sahibi silebilir.';
  END IF;

  DELETE FROM public.private_card_attachments WHERE id = p_attachment_id;
  RETURN v_dosya_yolu;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'private_card_attachments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.private_card_attachments;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'personal_groups'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.personal_groups;
  END IF;
END $$;

-- ============================================================================
-- C. KURUMSAL PANEL AYARLARI, ÜYE YÖNETİMİ VE GERÇEK KÖPRÜ KART AKTARIMI
-- ============================================================================
CREATE OR REPLACE FUNCTION public.panel_ayarlari_guncelle(
  p_panel_id uuid,
  p_ad text,
  p_finans_katmani_aktif boolean,
  p_aktif_arketipler text[],
  p_etiket_basligi text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_rol text;
  v_temiz_ad text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  SELECT pu.rol::text INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Panel ayarlarını güncelleme yetkiniz yok.';
  END IF;

  v_temiz_ad := NULLIF(btrim(coalesce(p_ad, '')), '');
  IF v_temiz_ad IS NULL THEN
    RAISE EXCEPTION 'Panel adı boş bırakılamaz.';
  END IF;

  UPDATE public.paneller
  SET
    ad = v_temiz_ad,
    finans_katmani_aktif = COALESCE(p_finans_katmani_aktif, true),
    aktif_arketipler = COALESCE(p_aktif_arketipler, ARRAY['surec_gorev']),
    etiket_basligi = NULLIF(btrim(coalesce(p_etiket_basligi, '')), '')
  WHERE id = p_panel_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.panel_uye_rol_guncelle(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid,
  p_yeni_rol text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_hedef_rol text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_yeni_rol NOT IN ('yedek_sahip', 'saha_gorevlisi', 'katilimci', 'mali_musavir_denetci') THEN
    RAISE EXCEPTION 'Geçersiz rol seçimi.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_benim_rol, '') NOT IN ('sahip', 'yedek_sahip') THEN
    RAISE EXCEPTION 'Üye rolünü yalnızca panel sahibi veya yedek sahip değiştirebilir.';
  END IF;

  SELECT pu.rol::text INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = p_hedef_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_hedef_rol IS NULL THEN
    RAISE EXCEPTION 'Üye bu panelde bulunamadı.';
  END IF;

  IF v_hedef_rol = 'sahip' THEN
    RAISE EXCEPTION 'Panel sahibinin rolü değiştirilemez.';
  END IF;

  UPDATE public.panel_uyelikleri
  SET rol = p_yeni_rol
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.panel_uyeden_cikar(
  p_panel_id uuid,
  p_hedef_kullanici_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_benim_rol text;
  v_hedef_rol text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF p_hedef_kullanici_id = v_uid THEN
    RAISE EXCEPTION 'Kendinizi bu ekrandan çıkaramazsınız.';
  END IF;

  SELECT pu.rol::text INTO v_benim_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF coalesce(v_benim_rol, '') NOT IN ('sahip', 'yedek_sahip') THEN
    RAISE EXCEPTION 'Üye çıkarma yetkiniz yok.';
  END IF;

  SELECT pu.rol::text INTO v_hedef_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_panel_id
    AND pu.kullanici_id = p_hedef_kullanici_id
    AND pu.ayrilma_tarihi IS NULL
  LIMIT 1;

  IF v_hedef_rol IS NULL THEN
    RAISE EXCEPTION 'Üye bulunamadı.';
  END IF;

  IF v_hedef_rol = 'sahip' THEN
    RAISE EXCEPTION 'Panel sahibi panelden çıkarılamaz.';
  END IF;

  UPDATE public.panel_uyelikleri
  SET ayrilma_tarihi = now()
  WHERE panel_id = p_panel_id
    AND kullanici_id = p_hedef_kullanici_id
    AND ayrilma_tarihi IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.kopru_karti_aktar(
  p_kaynak_kart_id uuid,
  p_hedef_panel_id uuid,
  p_not text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
  v_kaynak record;
  v_rol text;
  v_hedef_kullanici_id uuid;
  v_yeni_kart_id uuid;
  v_temiz_not text;
  v_aciklama text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT id INTO v_uid
  FROM public.kullanicilar
  WHERE auth_user_id = auth.uid() AND aktif_mi = true
  LIMIT 1;

  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Kullanıcı profili bulunamadı.';
  END IF;

  SELECT * INTO v_kaynak
  FROM public.kartlar
  WHERE id = p_kaynak_kart_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kaynak kart bulunamadı.';
  END IF;

  SELECT pu.rol::text INTO v_rol
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = v_kaynak.panel_id
    AND pu.kullanici_id = v_uid
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
  LIMIT 1;

  IF v_kaynak.gonderen_kullanici_id IS DISTINCT FROM v_uid
     AND coalesce(v_rol, '') NOT IN ('sahip', 'yedek_sahip', 'yonetici') THEN
    RAISE EXCEPTION 'Bu kartı bağlı panele aktarma yetkiniz yok.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.panel_kopruleri pk
    WHERE pk.durum = 'aktif'
      AND (
        (pk.kaynak_panel_id = v_kaynak.panel_id AND pk.hedef_panel_id = p_hedef_panel_id)
        OR (pk.hedef_panel_id = v_kaynak.panel_id AND pk.kaynak_panel_id = p_hedef_panel_id)
      )
  ) THEN
    RAISE EXCEPTION 'Seçilen paneller arasında aktif bir köprü bulunmuyor.';
  END IF;

  SELECT pu.kullanici_id INTO v_hedef_kullanici_id
  FROM public.panel_uyelikleri pu
  WHERE pu.panel_id = p_hedef_panel_id
    AND pu.ayrilma_tarihi IS NULL
    AND coalesce(pu.engellendi_mi, false) = false
    AND pu.rol::text IN ('sahip', 'yedek_sahip', 'yonetici')
  ORDER BY CASE pu.rol::text WHEN 'sahip' THEN 1 WHEN 'yedek_sahip' THEN 2 ELSE 3 END
  LIMIT 1;

  IF v_hedef_kullanici_id IS NULL THEN
    RAISE EXCEPTION 'Hedef panelde yetkili yönetici bulunamadı.';
  END IF;

  v_temiz_not := NULLIF(btrim(COALESCE(p_not, '')), '');
  v_aciklama := COALESCE(
    CASE
      WHEN v_temiz_not IS NOT NULL AND v_kaynak.aciklama IS NOT NULL THEN v_kaynak.aciklama || E'\n\nKöprü Notu: ' || v_temiz_not
      WHEN v_temiz_not IS NOT NULL THEN 'Köprü Notu: ' || v_temiz_not
      ELSE v_kaynak.aciklama
    END,
    ''
  );

  INSERT INTO public.kartlar (
    panel_id,
    gonderen_kullanici_id,
    hedef_kullanici_id,
    ust_kart_id,
    kalip,
    arketip,
    kapanis,
    mali_kritik,
    durum,
    baslik,
    aciklama,
    ozel_alanlar,
    tutar,
    para_birimi,
    acil_mi,
    bildirim_kademesi
  )
  VALUES (
    p_hedef_panel_id,
    v_uid,
    v_hedef_kullanici_id,
    p_kaynak_kart_id,
    v_kaynak.kalip,
    COALESCE(v_kaynak.arketip, 'surec_gorev'),
    'ikili_mutabakat',
    COALESCE(v_kaynak.mali_kritik, false),
    'teyit_bekliyor',
    v_kaynak.baslik,
    NULLIF(v_aciklama, ''),
    COALESCE(v_kaynak.ozel_alanlar, '{}'::jsonb),
    v_kaynak.tutar,
    COALESCE(v_kaynak.para_birimi, 'TRY'),
    COALESCE(v_kaynak.acil_mi, false),
    CASE WHEN COALESCE(v_kaynak.acil_mi, false) THEN 'acil' ELSE 'standart' END
  )
  RETURNING id INTO v_yeni_kart_id;

  INSERT INTO public.kart_katilimcilari (
    kart_id, kullanici_id, katilim_tipi, sira_no, karar
  )
  VALUES (
    v_yeni_kart_id, v_hedef_kullanici_id, 'onayci', 1, 'bekliyor'
  );

  BEGIN
    INSERT INTO public.kayit_hareketleri (
      kart_id, yapan_kullanici_id, kanal, aksiyon_etiketi, aciklama_notu,
      onay_gerektirir_mi, karsi_onay_durumu
    )
    VALUES (
      v_yeni_kart_id, v_uid, 'mobil', 'kart_olusturuldu',
      'Köprü ile aktarıldı: ' || v_kaynak.baslik, true, 'bekliyor'
    );
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN jsonb_build_object(
    'kart_id', v_yeni_kart_id,
    'hedef_kullanici_id', v_hedef_kullanici_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_personal_group(text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_personal_group(text, uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_personal_group(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_personal_group(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.list_my_personal_groups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_personal_groups() TO authenticated;

REVOKE ALL ON FUNCTION public.create_isolated_card_v2(text, text, jsonb, uuid[], text, numeric, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_isolated_card_v2(text, text, jsonb, uuid[], text, numeric, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.private_card_action(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_action(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.private_card_attachment_save(uuid, text, text, integer, text, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_attachment_save(uuid, text, text, integer, text, boolean, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.private_card_attachments_list(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_attachments_list(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.private_card_attachment_delete(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.private_card_attachment_delete(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_ayarlari_guncelle(uuid, text, boolean, text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_ayarlari_guncelle(uuid, text, boolean, text[], text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uye_rol_guncelle(uuid, uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.panel_uyeden_cikar(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.panel_uyeden_cikar(uuid, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.kopru_karti_aktar(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kopru_karti_aktar(uuid, uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
