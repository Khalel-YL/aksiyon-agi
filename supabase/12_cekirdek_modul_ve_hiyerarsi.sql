-- ============================================================================
-- 12: Çekirdek Modül, Kilitli Kayıt/Revizyon, Tahsilat Ayrımı, Sesli Taslak,
--     KVKK Onayı ve Hiyerarşi (Adalar + Tek Çatı Başlık / Veri Tüneli)
-- ============================================================================

-- 1. Bağlamlar (Contexts) — Küçük (micro) düz; Büyük/Site çok katmanlı izole adalar
CREATE TABLE IF NOT EXISTS public.contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  parent_context_id UUID REFERENCES public.contexts(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  context_type TEXT NOT NULL CHECK (context_type IN ('individual', 'business', 'site')),
  scale_tier TEXT NOT NULL DEFAULT 'micro' CHECK (scale_tier IN ('micro', 'medium', 'enterprise')),
  is_isolated_island BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_micro_no_parent CHECK (
    NOT (scale_tier = 'micro' AND parent_context_id IS NOT NULL)
  ),
  CONSTRAINT chk_no_self_parent CHECK (parent_context_id IS DISTINCT FROM id)
);

CREATE INDEX IF NOT EXISTS idx_contexts_owner ON public.contexts(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_contexts_parent ON public.contexts(parent_context_id);

-- 2. Tek Adımlı KVKK Onay Kaydı
CREATE TABLE IF NOT EXISTS public.kvkk_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  context_id UUID REFERENCES public.contexts(id) ON DELETE SET NULL,
  consent_version TEXT NOT NULL DEFAULT 'v1.0',
  trigger_action TEXT NOT NULL CHECK (trigger_action IN ('first_contact', 'transaction', 'payment')),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, consent_version)
);

CREATE INDEX IF NOT EXISTS idx_kvkk_consents_user ON public.kvkk_consents(user_id);

-- 3. Çekirdek İş & Tahsilat Kayıtları
CREATE TABLE IF NOT EXISTS public.core_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  context_id UUID NOT NULL REFERENCES public.contexts(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  record_kind TEXT NOT NULL CHECK (record_kind IN ('action', 'collection', 'expense', 'revision')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  estimated_cost NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  currency TEXT NOT NULL DEFAULT 'TRY',
  lock_status TEXT NOT NULL DEFAULT 'draft' CHECK (lock_status IN ('draft', 'pending_approval', 'locked')),
  collection_status TEXT NOT NULL DEFAULT 'pending' CHECK (collection_status IN ('pending', 'partial', 'paid')),
  collected_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (collected_amount >= 0),
  parent_record_id UUID REFERENCES public.core_records(id) ON DELETE RESTRICT,
  voice_transcript TEXT,
  voice_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  voice_threshold_amount NUMERIC(14, 2),
  voice_threshold_exceeded BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by UUID REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_revision_requires_parent CHECK (
    (record_kind = 'revision' AND parent_record_id IS NOT NULL)
    OR (record_kind <> 'revision' AND parent_record_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_core_records_context ON public.core_records(context_id);
CREATE INDEX IF NOT EXISTS idx_core_records_parent ON public.core_records(parent_record_id);
CREATE INDEX IF NOT EXISTS idx_core_records_lock ON public.core_records(lock_status);

-- 4. Değiştirilemez Denetim İzi (Audit Logs)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  context_id UUID NOT NULL REFERENCES public.contexts(id) ON DELETE RESTRICT,
  record_id UUID REFERENCES public.core_records(id) ON DELETE RESTRICT,
  actor_user_id UUID NOT NULL REFERENCES public.kullanicilar(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK (
    action IN (
      'kvkk_accepted',
      'draft_created',
      'record_locked',
      'revision_created',
      'collection_updated',
      'tunnel_read'
    )
  ),
  previous_state JSONB,
  new_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_context ON public.audit_logs(context_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_record ON public.audit_logs(record_id);

-- ============================================================================
-- 5. Kilitli Kayıt Değişmezlik ve Revizyon Trigger'ları (%0 Hata Payı)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.core_records_immutability_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.lock_status = 'locked' THEN
      RAISE EXCEPTION 'Kilitli kayıt silinemez; değişiklik için revizyon kaydı açın.';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();

    IF OLD.lock_status = 'locked' THEN
      -- Kilitli kaydın tutarı, türü, üst kaydı, bağlamı ve başlığı değiştirilemez
      IF NEW.amount IS DISTINCT FROM OLD.amount
        OR NEW.record_kind IS DISTINCT FROM OLD.record_kind
        OR NEW.parent_record_id IS DISTINCT FROM OLD.parent_record_id
        OR NEW.context_id IS DISTINCT FROM OLD.context_id
        OR NEW.title IS DISTINCT FROM OLD.title
        OR NEW.lock_status IS DISTINCT FROM OLD.lock_status
      THEN
        RAISE EXCEPTION 'Kilitli kayıt doğrudan değiştirilemez. parent_record_id ile yeni bir revision kaydı açın.';
      END IF;
    END IF;

    -- Sesli taslak kilitleniyorsa kilitleme zamanını damgala
    IF OLD.lock_status <> 'locked' AND NEW.lock_status = 'locked' THEN
      IF NEW.locked_at IS NULL THEN
        NEW.locked_at := now();
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_core_records_immutability ON public.core_records;
CREATE TRIGGER trg_core_records_immutability
  BEFORE UPDATE OR DELETE ON public.core_records
  FOR EACH ROW
  EXECUTE FUNCTION public.core_records_immutability_guard();

-- Audit logs tablosu append-only kalır
CREATE OR REPLACE FUNCTION public.audit_logs_append_only_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Denetim kayıtları (audit_logs) değiştirilemez veya silinemez.';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_logs_append_only_guard();

-- ============================================================================
-- 6. RLS Politikaları (İzole Adalar + Üst Bağlam Veri Tüneli Salt Okuma)
-- ============================================================================

ALTER TABLE public.contexts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kvkk_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.core_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Yardımcı: Giriş yapan auth.uid() -> kullanicilar.id
CREATE OR REPLACE FUNCTION public.aktif_kullanici_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM public.kullanicilar WHERE auth_user_id = auth.uid() LIMIT 1;
$$;

-- Contexts: Kendi bağlamlarını görür/yönetir; üst bağlam sahibi alt bağlamı yalnızca okur
DROP POLICY IF EXISTS contexts_select_policy ON public.contexts;
CREATE POLICY contexts_select_policy ON public.contexts
  FOR SELECT USING (
    owner_user_id = public.aktif_kullanici_id()
    OR EXISTS (
      SELECT 1 FROM public.contexts parent_c
      WHERE parent_c.id = contexts.parent_context_id
        AND parent_c.owner_user_id = public.aktif_kullanici_id()
    )
  );

DROP POLICY IF EXISTS contexts_insert_policy ON public.contexts;
CREATE POLICY contexts_insert_policy ON public.contexts
  FOR INSERT WITH CHECK (owner_user_id = public.aktif_kullanici_id());

DROP POLICY IF EXISTS contexts_update_policy ON public.contexts;
CREATE POLICY contexts_update_policy ON public.contexts
  FOR UPDATE USING (owner_user_id = public.aktif_kullanici_id());

-- KVKK Consents: Kullanıcı kendi onayını görür ve ekler
DROP POLICY IF EXISTS kvkk_select_policy ON public.kvkk_consents;
CREATE POLICY kvkk_select_policy ON public.kvkk_consents
  FOR SELECT USING (user_id = public.aktif_kullanici_id());

DROP POLICY IF EXISTS kvkk_insert_policy ON public.kvkk_consents;
CREATE POLICY kvkk_insert_policy ON public.kvkk_consents
  FOR INSERT WITH CHECK (user_id = public.aktif_kullanici_id());

-- Core Records: Yalnızca bağlam sahibi yazar/günceller; üst bağlam yalnızca SELECT (veri tüneli) yapar
DROP POLICY IF EXISTS core_records_select_policy ON public.core_records;
CREATE POLICY core_records_select_policy ON public.core_records
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_records.context_id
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

DROP POLICY IF EXISTS core_records_insert_policy ON public.core_records;
CREATE POLICY core_records_insert_policy ON public.core_records
  FOR INSERT WITH CHECK (
    created_by = public.aktif_kullanici_id()
    AND EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_records.context_id
        AND c.owner_user_id = public.aktif_kullanici_id()
    )
  );

DROP POLICY IF EXISTS core_records_update_policy ON public.core_records;
CREATE POLICY core_records_update_policy ON public.core_records
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_records.context_id
        AND c.owner_user_id = public.aktif_kullanici_id()
    )
  );

DROP POLICY IF EXISTS core_records_delete_policy ON public.core_records;
CREATE POLICY core_records_delete_policy ON public.core_records
  FOR DELETE USING (
    lock_status <> 'locked'
    AND EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = core_records.context_id
        AND c.owner_user_id = public.aktif_kullanici_id()
    )
  );

-- Audit Logs: Bağlam sahibi veya üst bağlam sahibi okur; ekleme RPC/owner ile yapılır
DROP POLICY IF EXISTS audit_logs_select_policy ON public.audit_logs;
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.contexts c
      WHERE c.id = audit_logs.context_id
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

DROP POLICY IF EXISTS audit_logs_insert_policy ON public.audit_logs;
CREATE POLICY audit_logs_insert_policy ON public.audit_logs
  FOR INSERT WITH CHECK (actor_user_id = public.aktif_kullanici_id());

-- ============================================================================
-- 7. SECURITY DEFINER RPC Fonksiyonları
-- ============================================================================

-- 7.1 Tek Adımlı KVKK Onayı
CREATE OR REPLACE FUNCTION public.kvkk_onay_isle(
  p_trigger_action TEXT DEFAULT 'first_contact',
  p_context_id UUID DEFAULT NULL,
  p_consent_version TEXT DEFAULT 'v1.0'
)
RETURNS public.kvkk_consents
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
  v_consent public.kvkk_consents;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum açmış kullanıcı bulunamadı.';
  END IF;

  INSERT INTO public.kvkk_consents (user_id, context_id, consent_version, trigger_action)
  VALUES (v_user_id, p_context_id, p_consent_version, p_trigger_action)
  ON CONFLICT (user_id, consent_version)
  DO UPDATE SET accepted_at = COALESCE(kvkk_consents.accepted_at, now())
  RETURNING * INTO v_consent;

  IF p_context_id IS NOT NULL THEN
    INSERT INTO public.audit_logs (context_id, record_id, actor_user_id, action, new_state)
    VALUES (
      p_context_id,
      NULL,
      v_user_id,
      'kvkk_accepted',
      jsonb_build_object('consent_version', p_consent_version, 'trigger_action', p_trigger_action)
    );
  END IF;

  RETURN v_consent;
END;
$$;

-- 7.2 Taslak/Onay Bekleyen Kaydı Kilitleme ve Audit Log Yazma
CREATE OR REPLACE FUNCTION public.cekirdek_kayit_kilitle(
  p_record_id UUID
)
RETURNS public.core_records
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
  v_record public.core_records;
  v_updated public.core_records;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.kvkk_consents WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'İşlem kilitlemek için tek adımlı KVKK onayı gereklidir.';
  END IF;

  SELECT r.* INTO v_record
  FROM public.core_records r
  JOIN public.contexts c ON c.id = r.context_id
  WHERE r.id = p_record_id
    AND c.owner_user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kayıt bulunamadı veya kilitleme yetkiniz yok.';
  END IF;

  IF v_record.lock_status = 'locked' THEN
    RETURN v_record;
  END IF;

  IF v_record.amount <= 0 OR char_length(trim(v_record.title)) = 0 THEN
    RAISE EXCEPTION 'Tutar 0 veya altında olan ya da başlığı boş kayıt kilitlenemez.';
  END IF;

  UPDATE public.core_records
  SET lock_status = 'locked',
      locked_at = now(),
      locked_by = v_user_id
  WHERE id = p_record_id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (context_id, record_id, actor_user_id, action, previous_state, new_state)
  VALUES (
    v_updated.context_id,
    v_updated.id,
    v_user_id,
    'record_locked',
    jsonb_build_object('lock_status', v_record.lock_status, 'amount', v_record.amount),
    jsonb_build_object('lock_status', v_updated.lock_status, 'amount', v_updated.amount)
  );

  RETURN v_updated;
END;
$$;

-- 7.3 Kilitli Kayıt İçin Revizyon Kaydı Açma
CREATE OR REPLACE FUNCTION public.cekirdek_revizyon_olustur(
  p_parent_record_id UUID,
  p_title TEXT,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL
)
RETURNS public.core_records
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
  v_parent public.core_records;
  v_revision public.core_records;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  SELECT r.* INTO v_parent
  FROM public.core_records r
  JOIN public.contexts c ON c.id = r.context_id
  WHERE r.id = p_parent_record_id
    AND c.owner_user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Üst kayıt bulunamadı veya yetkiniz yok.';
  END IF;

  IF v_parent.lock_status <> 'locked' THEN
    RAISE EXCEPTION 'Yalnızca kilitli (locked) kayıtlar için revizyon açılabilir.';
  END IF;

  IF p_amount <= 0 OR char_length(trim(COALESCE(p_title, ''))) = 0 THEN
    RAISE EXCEPTION 'Revizyon başlığı boş olamaz ve tutar 0''dan büyük olmalıdır.';
  END IF;

  INSERT INTO public.core_records (
    context_id,
    created_by,
    record_kind,
    title,
    description,
    amount,
    estimated_cost,
    currency,
    lock_status,
    parent_record_id
  )
  VALUES (
    v_parent.context_id,
    v_user_id,
    'revision',
    p_title,
    p_description,
    p_amount,
    0,
    v_parent.currency,
    'pending_approval',
    v_parent.id
  )
  RETURNING * INTO v_revision;

  INSERT INTO public.audit_logs (context_id, record_id, actor_user_id, action, new_state)
  VALUES (
    v_revision.context_id,
    v_revision.id,
    v_user_id,
    'revision_created',
    jsonb_build_object('parent_record_id', v_parent.id, 'amount', p_amount, 'title', p_title)
  );

  RETURN v_revision;
END;
$$;

-- 7.4 Tahsilat Durumunu İş Kilidinden Bağımsız Güncelleme
CREATE OR REPLACE FUNCTION public.cekirdek_tahsilat_guncelle(
  p_record_id UUID,
  p_collection_status TEXT,
  p_collected_amount NUMERIC
)
RETURNS public.core_records
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
  v_record public.core_records;
  v_updated public.core_records;
  v_effective_total NUMERIC(14, 2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF p_collection_status NOT IN ('pending', 'partial', 'paid') THEN
    RAISE EXCEPTION 'Geçersiz tahsilat durumu.';
  END IF;

  SELECT r.* INTO v_record
  FROM public.core_records r
  JOIN public.contexts c ON c.id = r.context_id
  WHERE r.id = p_record_id
    AND c.owner_user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kayıt bulunamadı veya yetkiniz yok.';
  END IF;

  SELECT v_record.amount + COALESCE(SUM(rev.amount), 0)
  INTO v_effective_total
  FROM public.core_records rev
  WHERE rev.parent_record_id = v_record.id
    AND rev.record_kind = 'revision'
    AND rev.lock_status = 'locked';

  IF p_collected_amount < 0 OR p_collected_amount > v_effective_total THEN
    RAISE EXCEPTION 'Tahsil edilen tutar 0 ile kayıt + onaylı revizyon toplamı (%) arasında olmalıdır.', v_effective_total;
  END IF;

  UPDATE public.core_records
  SET collection_status = p_collection_status,
      collected_amount = p_collected_amount
  WHERE id = p_record_id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (context_id, record_id, actor_user_id, action, previous_state, new_state)
  VALUES (
    v_updated.context_id,
    v_updated.id,
    v_user_id,
    'collection_updated',
    jsonb_build_object('collection_status', v_record.collection_status, 'collected_amount', v_record.collected_amount),
    jsonb_build_object('collection_status', v_updated.collection_status, 'collected_amount', v_updated.collected_amount)
  );

  RETURN v_updated;
END;
$$;

-- 7.5 Veri Tüneli Konsolidasyon Özeti (Üst bağlam yalnızca okur, alt adayı ezmez)
CREATE OR REPLACE FUNCTION public.veri_tuneli_konsolidasyon_getir(
  p_parent_context_id UUID
)
RETURNS TABLE (
  child_context_id UUID,
  child_name TEXT,
  child_type TEXT,
  locked_total NUMERIC,
  pending_collection_total NUMERIC,
  collected_total NUMERIC,
  estimated_cost_total NUMERIC,
  estimated_profit_total NUMERIC,
  locked_record_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID := public.aktif_kullanici_id();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Oturum bulunamadı.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.contexts p
    WHERE p.id = p_parent_context_id
      AND p.owner_user_id = v_user_id
      AND p.scale_tier <> 'micro'
  ) THEN
    RAISE EXCEPTION 'Veri tüneli yalnızca micro dışındaki üst bağlam sahibi için okunabilir.';
  END IF;

  RETURN QUERY
  SELECT
    c.id AS child_context_id,
    c.name AS child_name,
    c.context_type AS child_type,
    COALESCE(SUM(CASE WHEN r.lock_status = 'locked' THEN r.amount ELSE 0 END), 0) AS locked_total,
    COALESCE(SUM(CASE WHEN r.lock_status = 'locked' AND r.collection_status <> 'paid' THEN (r.amount - r.collected_amount) ELSE 0 END), 0) AS pending_collection_total,
    COALESCE(SUM(CASE WHEN r.lock_status = 'locked' THEN r.collected_amount ELSE 0 END), 0) AS collected_total,
    COALESCE(SUM(CASE WHEN r.lock_status = 'locked' THEN r.estimated_cost ELSE 0 END), 0) AS estimated_cost_total,
    COALESCE(SUM(CASE WHEN r.lock_status = 'locked' THEN (r.amount - r.estimated_cost) ELSE 0 END), 0) AS estimated_profit_total,
    COUNT(CASE WHEN r.lock_status = 'locked' THEN 1 END) AS locked_record_count
  FROM public.contexts c
  LEFT JOIN public.core_records r ON r.context_id = c.id
  WHERE c.parent_context_id = p_parent_context_id
  GROUP BY c.id, c.name, c.context_type
  ORDER BY c.name;
END;
$$;
