-- 11: Kişisel Davetler (QR / Link / Kod) ve İsim Çözümleme RPC'leri
-- Bireysel Mahremiyet ve İzole Kart modülü için trigger, isim çözümleme ve süreli kişisel davet altyapısı.

-- 1. Ortak updated_at trigger fonksiyonu ve bireysel mahremiyet tablolarına bağlanması
CREATE OR REPLACE FUNCTION public.set_updated_at_timestamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_personal_connections_updated_at ON public.personal_connections;
CREATE TRIGGER trg_personal_connections_updated_at
  BEFORE UPDATE ON public.personal_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_connection_privacy_controls_updated_at ON public.connection_privacy_controls;
CREATE TRIGGER trg_connection_privacy_controls_updated_at
  BEFORE UPDATE ON public.connection_privacy_controls
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

-- 2. Bağlı kullanıcı adlarını SECURITY DEFINER ile güvenli döndüren RPC
CREATE OR REPLACE FUNCTION public.get_connected_user_names(p_auth_user_ids uuid[])
RETURNS TABLE (
  auth_user_id uuid,
  full_name text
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

  IF p_auth_user_ids IS NULL OR array_length(p_auth_user_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT k.auth_user_id, k.ad_soyad AS full_name
  FROM public.kullanicilar k
  WHERE k.auth_user_id = ANY(p_auth_user_ids)
    AND (
      k.auth_user_id = v_uid
      OR EXISTS (
        SELECT 1
        FROM public.personal_connections pc
        WHERE (pc.requester_id = v_uid AND pc.addressee_id = k.auth_user_id)
           OR (pc.addressee_id = v_uid AND pc.requester_id = k.auth_user_id)
      )
      OR EXISTS (
        SELECT 1
        FROM public.private_card_members pcm
        JOIN public.private_cards prc ON prc.id = pcm.card_id
        WHERE (prc.creator_id = v_uid AND pcm.member_id = k.auth_user_id)
           OR (pcm.member_id = v_uid AND prc.creator_id = k.auth_user_id)
      )
    );
END;
$$;

-- 3. Süreli ve tek kullanımlık kişisel davet tablosu + RLS
CREATE TABLE IF NOT EXISTS public.personal_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invite_code text NOT NULL UNIQUE,
  relation_type text NOT NULL CHECK (
    relation_type IN ('spouse', 'sibling', 'parent', 'child', 'in_law', 'relative', 'close_friend')
  ),
  note text,
  expires_at timestamptz NOT NULL,
  used_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  used_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_personal_invites_creator_created
  ON public.personal_invites (creator_id, created_at DESC);

ALTER TABLE public.personal_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS personal_invites_owner_select ON public.personal_invites;
CREATE POLICY personal_invites_owner_select
  ON public.personal_invites
  FOR SELECT
  USING (creator_id = auth.uid());

DROP POLICY IF EXISTS personal_invites_owner_insert ON public.personal_invites;
CREATE POLICY personal_invites_owner_insert
  ON public.personal_invites
  FOR INSERT
  WITH CHECK (creator_id = auth.uid());

DROP POLICY IF EXISTS personal_invites_owner_update ON public.personal_invites;
CREATE POLICY personal_invites_owner_update
  ON public.personal_invites
  FOR UPDATE
  USING (creator_id = auth.uid())
  WITH CHECK (creator_id = auth.uid());

-- 4. Tek kullanımlık KIS- davet kodu oluşturma RPC'si
CREATE OR REPLACE FUNCTION public.create_personal_invite(
  p_relation_type text,
  p_expires_minutes integer DEFAULT 1440,
  p_note text DEFAULT NULL
)
RETURNS public.personal_invites
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.personal_invites;
  v_minutes integer := GREATEST(5, LEAST(COALESCE(p_expires_minutes, 1440), 10080));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF p_relation_type NOT IN ('spouse', 'sibling', 'parent', 'child', 'in_law', 'relative', 'close_friend') THEN
    RAISE EXCEPTION 'Geçersiz yakınlık türü.';
  END IF;

  LOOP
    v_code := 'KIS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.personal_invites pi WHERE pi.invite_code = v_code
    );
  END LOOP;

  INSERT INTO public.personal_invites (
    creator_id,
    invite_code,
    relation_type,
    note,
    expires_at,
    is_active
  )
  VALUES (
    v_uid,
    v_code,
    p_relation_type,
    NULLIF(btrim(COALESCE(p_note, '')), ''),
    now() + make_interval(mins => v_minutes),
    true
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- 5. Oluşturulan kişisel davetleri listeleme RPC'si
CREATE OR REPLACE FUNCTION public.list_my_personal_invites()
RETURNS SETOF public.personal_invites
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
  SELECT *
  FROM public.personal_invites pi
  WHERE pi.creator_id = v_uid
  ORDER BY pi.created_at DESC
  LIMIT 30;
END;
$$;

-- 6. Aktif kişisel daveti iptal etme RPC'si
CREATE OR REPLACE FUNCTION public.revoke_personal_invite(p_invite_id uuid)
RETURNS public.personal_invites
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.personal_invites;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  UPDATE public.personal_invites
  SET is_active = false
  WHERE id = p_invite_id
    AND creator_id = v_uid
  RETURNING * INTO v_row;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'Davet bulunamadı veya iptal yetkiniz yok.';
  END IF;

  RETURN v_row;
END;
$$;

-- 7. Kişisel davet kodunu önizleme RPC'si
CREATE OR REPLACE FUNCTION public.preview_personal_invite(p_invite_code text)
RETURNS TABLE (
  invite_code text,
  creator_full_name text,
  relation_type text,
  note text,
  expires_at timestamptz,
  is_own_invite boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_code text := upper(btrim(COALESCE(p_invite_code, '')));
  v_invite public.personal_invites;
  v_creator_name text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF v_clean_code = '' THEN
    RAISE EXCEPTION 'Geçerli bir davet kodu giriniz.';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.personal_invites pi
  WHERE pi.invite_code = v_clean_code;

  IF v_invite.id IS NULL THEN
    RAISE EXCEPTION 'Davet kodu bulunamadı.';
  END IF;

  IF NOT v_invite.is_active OR v_invite.used_by IS NOT NULL THEN
    RAISE EXCEPTION 'Bu davet kodu artık aktif değil.';
  END IF;

  IF v_invite.expires_at <= now() THEN
    RAISE EXCEPTION 'Bu davet kodunun süresi dolmuş.';
  END IF;

  SELECT k.ad_soyad
  INTO v_creator_name
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_invite.creator_id
  LIMIT 1;

  RETURN QUERY
  SELECT
    v_invite.invite_code,
    COALESCE(v_creator_name, 'Kullanıcı'),
    v_invite.relation_type,
    v_invite.note,
    v_invite.expires_at,
    (v_invite.creator_id = v_uid);
END;
$$;

-- 8. Kişisel davet kodunu kullanarak bağlantı talebi oluşturma RPC'si
CREATE OR REPLACE FUNCTION public.redeem_personal_invite(p_invite_code text)
RETURNS TABLE (
  connection_id uuid,
  target_full_name text,
  relation_type text,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_code text := upper(btrim(COALESCE(p_invite_code, '')));
  v_invite public.personal_invites;
  v_connection_id uuid;
  v_target_name text;
  v_existing_status text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  SELECT *
  INTO v_invite
  FROM public.personal_invites pi
  WHERE pi.invite_code = v_clean_code
  FOR UPDATE;

  IF v_invite.id IS NULL THEN
    RAISE EXCEPTION 'Davet kodu bulunamadı.';
  END IF;

  IF v_invite.creator_id = v_uid THEN
    RAISE EXCEPTION 'Kendi oluşturduğunuz davet kodunu kullanamazsınız.';
  END IF;

  IF NOT v_invite.is_active OR v_invite.used_by IS NOT NULL THEN
    RAISE EXCEPTION 'Bu davet kodu daha önce kullanılmış veya iptal edilmiş.';
  END IF;

  IF v_invite.expires_at <= now() THEN
    RAISE EXCEPTION 'Bu davet kodunun süresi dolmuş.';
  END IF;

  SELECT pc.id, pc.status::text
  INTO v_connection_id, v_existing_status
  FROM public.personal_connections pc
  WHERE (pc.requester_id = v_invite.creator_id AND pc.addressee_id = v_uid)
     OR (pc.requester_id = v_uid AND pc.addressee_id = v_invite.creator_id)
  LIMIT 1;

  IF v_connection_id IS NOT NULL AND v_existing_status IN ('accepted', 'pending') THEN
    RAISE EXCEPTION 'Bu kişiyle zaten aktif veya bekleyen bir bağlantınız var.';
  END IF;

  IF v_connection_id IS NOT NULL THEN
    UPDATE public.personal_connections
    SET
      requester_id = v_uid,
      addressee_id = v_invite.creator_id,
      relation_type = v_invite.relation_type::public.relation_type_enum,
      status = 'pending'
    WHERE id = v_connection_id;
  ELSE
    INSERT INTO public.personal_connections (
      requester_id,
      addressee_id,
      relation_type,
      status
    )
    VALUES (
      v_uid,
      v_invite.creator_id,
      v_invite.relation_type::public.relation_type_enum,
      'pending'
    )
    RETURNING id INTO v_connection_id;
  END IF;

  UPDATE public.personal_invites
  SET
    used_by = v_uid,
    used_at = now(),
    is_active = false
  WHERE id = v_invite.id;

  SELECT k.ad_soyad
  INTO v_target_name
  FROM public.kullanicilar k
  WHERE k.auth_user_id = v_invite.creator_id
  LIMIT 1;

  RETURN QUERY
  SELECT
    v_connection_id,
    COALESCE(v_target_name, 'Kullanıcı'),
    v_invite.relation_type,
    'pending'::text;
END;
$$;
