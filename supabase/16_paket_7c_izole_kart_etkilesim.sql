-- ============================================================================
-- Paket 7C: Etkileşimli İzole Kart Durumları, Yanıt Notları ve Silme RPC'leri
-- ============================================================================

-- 1. private_cards durum sütunları
ALTER TABLE public.private_cards
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS completed_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS completed_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'private_cards_status_check'
  ) THEN
    ALTER TABLE public.private_cards
      ADD CONSTRAINT private_cards_status_check
      CHECK (status IN ('active', 'completed'));
  END IF;
END $$;

-- 2. private_card_notes tablosu
CREATE TABLE IF NOT EXISTS public.private_card_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id uuid NOT NULL REFERENCES public.private_cards(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_text text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT private_card_notes_card_user_unique UNIQUE (card_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_private_card_notes_card_id
  ON public.private_card_notes (card_id);

ALTER TABLE public.private_card_notes ENABLE ROW LEVEL SECURITY;

-- Yetkili erişim yardımcısı: kart sahibi veya kart üyesi mi?
CREATE OR REPLACE FUNCTION public.private_card_erisimi_var_mi(p_card_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.private_cards c
    WHERE c.id = p_card_id
      AND (
        c.creator_id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM public.private_card_members m
          WHERE m.card_id = c.id
            AND m.member_id = auth.uid()
        )
      )
  );
$$;

DROP POLICY IF EXISTS private_card_notes_select ON public.private_card_notes;
CREATE POLICY private_card_notes_select
  ON public.private_card_notes
  FOR SELECT
  TO authenticated
  USING (public.private_card_erisimi_var_mi(card_id));

DROP POLICY IF EXISTS private_card_notes_insert ON public.private_card_notes;
CREATE POLICY private_card_notes_insert
  ON public.private_card_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.private_card_erisimi_var_mi(card_id)
  );

DROP POLICY IF EXISTS private_card_notes_update ON public.private_card_notes;
CREATE POLICY private_card_notes_update
  ON public.private_card_notes
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid() AND public.private_card_erisimi_var_mi(card_id))
  WITH CHECK (user_id = auth.uid() AND public.private_card_erisimi_var_mi(card_id));

-- 3. RPC: toggle_private_card_status
CREATE OR REPLACE FUNCTION public.toggle_private_card_status(
  p_card_id uuid,
  p_status text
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

  IF p_status NOT IN ('active', 'completed') THEN
    RAISE EXCEPTION 'Geçersiz izole kart durumu.';
  END IF;

  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta erişim yetkiniz yok.';
  END IF;

  UPDATE public.private_cards
  SET
    status = p_status,
    completed_at = CASE WHEN p_status = 'completed' THEN now() ELSE NULL END,
    completed_by = CASE WHEN p_status = 'completed' THEN v_uid ELSE NULL END
  WHERE id = p_card_id;
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_private_card_status(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_private_card_status(uuid, text) TO authenticated;

-- 4. RPC: upsert_private_card_note
CREATE OR REPLACE FUNCTION public.upsert_private_card_note(
  p_card_id uuid,
  p_note_text text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_temiz text := btrim(coalesce(p_note_text, ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  IF v_temiz = '' THEN
    RAISE EXCEPTION 'Yanıt notu boş bırakılamaz.';
  END IF;

  IF NOT public.private_card_erisimi_var_mi(p_card_id) THEN
    RAISE EXCEPTION 'Bu izole karta erişim yetkiniz yok.';
  END IF;

  INSERT INTO public.private_card_notes (card_id, user_id, note_text, updated_at)
  VALUES (p_card_id, v_uid, v_temiz, now())
  ON CONFLICT (card_id, user_id)
  DO UPDATE SET
    note_text = EXCLUDED.note_text,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_private_card_note(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_private_card_note(uuid, text) TO authenticated;

-- 5. RPC: delete_private_card
CREATE OR REPLACE FUNCTION public.delete_private_card(
  p_card_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_silinen int := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Oturum gerekli.';
  END IF;

  DELETE FROM public.private_cards
  WHERE id = p_card_id
    AND creator_id = v_uid;

  GET DIAGNOSTICS v_silinen = ROW_COUNT;
  IF v_silinen = 0 THEN
    RAISE EXCEPTION 'İzole kart bulunamadı veya silme yetkiniz yok.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_private_card(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_private_card(uuid) TO authenticated;

-- 6. Realtime yayını
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.private_cards;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.private_card_notes;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;
