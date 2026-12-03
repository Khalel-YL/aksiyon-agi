-- ============================================================================
-- 13: Sektörel Dinamik Eşikler ve Doğrulanmış Mali / Resmî Takvim
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.core_schedule_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  context_id UUID NOT NULL REFERENCES public.contexts(id) ON DELETE RESTRICT,
  record_id UUID REFERENCES public.core_records(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  rule_category TEXT NOT NULL CHECK (rule_category IN ('sector_threshold', 'official_fiscal_calendar')),
  rule_type TEXT NOT NULL CHECK (rule_type IN ('odometer_km', 'interval_days', 'date', 'tax_official_date')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  sector_label TEXT,
  -- Sayısal eşikler (ör. odometer_km için gözlenen km + periyot km)
  base_value_numeric NUMERIC(14, 2),
  interval_numeric NUMERIC(14, 2),
  next_threshold_numeric NUMERIC(14, 2),
  target_value NUMERIC(14, 2),
  step_delta NUMERIC(14, 2),
  last_observed_value NUMERIC(14, 2),
  -- Tarih eşikleri (interval_days, date, tax_official_date)
  base_date DATE,
  interval_days INTEGER CHECK (interval_days IS NULL OR interval_days >= 0),
  next_due_date DATE,
  verified_by TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'due', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_official_calendar_type CHECK (
    (rule_category = 'official_fiscal_calendar' AND rule_type = 'tax_official_date' AND next_due_date IS NOT NULL)
    OR (rule_category = 'sector_threshold' AND rule_type IN ('odometer_km', 'interval_days', 'date'))
  )
);

CREATE INDEX IF NOT EXISTS idx_core_schedule_rules_context ON public.core_schedule_rules(context_id, created_at DESC);

ALTER TABLE public.core_schedule_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS core_schedule_rules_select_policy ON public.core_schedule_rules;
CREATE POLICY core_schedule_rules_select_policy ON public.core_schedule_rules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_schedule_rules.context_id
        AND (
          c.owner_user_id = public.aktif_kullanici_id()
          OR EXISTS (
            SELECT 1 FROM public.contexts parent_c
            WHERE parent_c.id = c.parent_context_id
              AND parent_c.owner_user_id = public.aktif_kullanici_id()
          )
        )
    )
  );

DROP POLICY IF EXISTS core_schedule_rules_insert_policy ON public.core_schedule_rules;
CREATE POLICY core_schedule_rules_insert_policy ON public.core_schedule_rules
  FOR INSERT WITH CHECK (
    created_by = public.aktif_kullanici_id()
    AND EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_schedule_rules.context_id
        AND c.owner_user_id = public.aktif_kullanici_id()
    )
  );

DROP POLICY IF EXISTS core_schedule_rules_update_policy ON public.core_schedule_rules;
CREATE POLICY core_schedule_rules_update_policy ON public.core_schedule_rules
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_schedule_rules.context_id
        AND c.owner_user_id = public.aktif_kullanici_id()
    )
  );

-- Audit action CHECK kısıtına threshold_updated ekle (idempotent)
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_check;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_action_check CHECK (
  action IN (
    'kvkk_accepted',
    'draft_created',
    'record_locked',
    'revision_created',
    'collection_updated',
    'tunnel_read',
    'threshold_updated'
  )
);

-- ============================================================================
-- cekirdek_esik_guncelle RPC:
-- Gözlenen km / tarih / değer ile bir sonraki eşiği hesaplar ve audit_logs'a yazar.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cekirdek_esik_guncelle(
  p_rule_id UUID,
  p_observed_numeric NUMERIC DEFAULT NULL,
  p_observed_date DATE DEFAULT NULL,
  p_verified_by TEXT DEFAULT NULL
)
RETURNS public.core_schedule_rules
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
  v_rule public.core_schedule_rules;
  v_updated public.core_schedule_rules;
  v_next_num NUMERIC(14, 2);
  v_next_date DATE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT r.* INTO v_rule
  FROM public.core_schedule_rules r
  JOIN public.contexts c ON c.id = r.context_id
  WHERE r.id = p_rule_id
    AND c.owner_user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Eşik kuralı bulunamadı veya güncelleme yetkiniz yok.';
  END IF;

  IF v_rule.rule_type = 'odometer_km' THEN
    IF p_observed_numeric IS NULL OR p_observed_numeric < 0 THEN
      RAISE EXCEPTION 'Geçerli bir gözlenen km değeri girin.';
    END IF;
    v_next_num := p_observed_numeric + COALESCE(v_rule.step_delta, v_rule.interval_numeric, 0);

    UPDATE public.core_schedule_rules
    SET base_value_numeric = p_observed_numeric,
        last_observed_value = p_observed_numeric,
        next_threshold_numeric = v_next_num,
        target_value = v_next_num,
        status = 'active',
        updated_at = now()
    WHERE id = p_rule_id
    RETURNING * INTO v_updated;

  ELSIF v_rule.rule_type = 'interval_days' THEN
    v_next_date := COALESCE(p_observed_date, CURRENT_DATE) + COALESCE(v_rule.interval_days, 0);

    UPDATE public.core_schedule_rules
    SET base_date = COALESCE(p_observed_date, CURRENT_DATE),
        next_due_date = v_next_date,
        status = 'active',
        updated_at = now()
    WHERE id = p_rule_id
    RETURNING * INTO v_updated;

  ELSIF v_rule.rule_type IN ('date', 'tax_official_date') THEN
    IF p_observed_date IS NULL THEN
      RAISE EXCEPTION 'Doğrulanmış yeni tarih girilmelidir.';
    END IF;

    UPDATE public.core_schedule_rules
    SET next_due_date = p_observed_date,
        verified_by = COALESCE(NULLIF(trim(p_verified_by), ''), v_rule.verified_by),
        status = 'active',
        updated_at = now()
    WHERE id = p_rule_id
    RETURNING * INTO v_updated;
  END IF;

  INSERT INTO public.audit_logs (context_id, record_id, actor_user_id, action, previous_state, new_state)
  VALUES (
    v_updated.context_id,
    v_updated.record_id,
    v_user_id,
    'threshold_updated',
    jsonb_build_object(
      'rule_id', v_rule.id,
      'next_threshold_numeric', v_rule.next_threshold_numeric,
      'next_due_date', v_rule.next_due_date
    ),
    jsonb_build_object(
      'rule_id', v_updated.id,
      'next_threshold_numeric', v_updated.next_threshold_numeric,
      'next_due_date', v_updated.next_due_date,
      'verified_by', v_updated.verified_by
    )
  );

  RETURN v_updated;
END;
$$;
