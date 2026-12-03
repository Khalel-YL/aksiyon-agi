import { supabase } from '../supabase';
import {
  AuditLogEntry,
  CollectionStatus,
  ContextScaleTier,
  ContextType,
  CoreContext,
  CoreRecord,
  CoreRecordKind,
  CoreScheduleRule,
  KvkkConsent,
  KvkkTriggerAction,
  RuleCategory,
  ScheduleRuleType,
  TunnelConsolidationRow,
  VoiceDraftItem,
} from '../types/coreTypes';
import {
  evaluateVoiceDraft,
  validateCollectionTransition,
  validateLockTransition,
  validateRevisionCreation,
} from '../utils/coreStateMachine';

const CONTEXT_COLUMNS =
  'id, owner_user_id, parent_context_id, name, context_type, scale_tier, is_isolated_island, created_at, updated_at';

const RECORD_COLUMNS =
  'id, context_id, created_by, record_kind, title, description, amount, estimated_cost, currency, lock_status, collection_status, collected_amount, parent_record_id, voice_transcript, voice_items, voice_threshold_amount, voice_threshold_exceeded, locked_at, locked_by, created_at, updated_at';

const AUDIT_COLUMNS =
  'id, context_id, record_id, actor_user_id, action, previous_state, new_state, created_at';

const SCHEDULE_RULE_COLUMNS =
  'id, context_id, record_id, created_by, rule_category, rule_type, title, sector_label, base_value_numeric, interval_numeric, next_threshold_numeric, target_value, step_delta, last_observed_value, base_date, interval_days, next_due_date, verified_by, status, created_at, updated_at';

/**
 * Hem kullanicilar.id hem de auth.getUser().id adaylarını benzersiz liste olarak döndürür.
 */
async function resolveCandidateUserIds(
  primaryUserId?: string | null
): Promise<{ primaryId: string | null; authUserId: string | null; candidates: string[] }> {
  let authUserId: string | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      console.warn('[coreModuleService] auth.getUser hatası:', error.message);
    } else {
      authUserId = data?.user?.id ?? null;
    }
  } catch (err) {
    console.warn('[coreModuleService] auth.getUser istisnası:', err);
  }

  const candidates = Array.from(
    new Set([primaryUserId, authUserId].filter((v): v is string => Boolean(v)))
  );

  return {
    primaryId: primaryUserId ?? authUserId ?? null,
    authUserId,
    candidates,
  };
}

/**
 * Veritabanı / şema / RLS hatalarını anlaşılır Türkçe mesaja çevirir.
 */
function formatSchemaError(message: string | undefined, fallback: string): string {
  if (!message) return fallback;
  const lower = message.toLowerCase();
  if (
    lower.includes('does not exist') ||
    lower.includes('schema cache') ||
    lower.includes('could not find') ||
    lower.includes('pgrst')
  ) {
    return 'Veritabanı şeması eksik veya güncel değil. Lütfen ilgili SQL dosyalarını Supabase üzerinde çalıştırın.';
  }
  if (lower.includes('row-level security') || lower.includes('permission denied')) {
    return 'Yetki doğrulaması başarısız (RLS). Lütfen tekrar giriş yapıp deneyin.';
  }
  if (lower.includes('foreign key')) {
    return 'Kullanıcı veya bağlam kimliği veritabanında eşleşmedi.';
  }
  return message;
}

/**
 * Kullanıcının tek adımlı KVKK onay kaydını hem kullanici.id hem auth.user.id üzerinden kontrol eder.
 */
export async function fetchKvkkConsent(userId: string): Promise<KvkkConsent | null> {
  const { candidates } = await resolveCandidateUserIds(userId);
  if (candidates.length === 0) return null;

  const { data, error } = await supabase
    .from('kvkk_consents')
    .select('id, user_id, context_id, consent_version, trigger_action, accepted_at')
    .in('user_id', candidates)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn('[coreModuleService] KVKK onay sorgusu hatası:', error.message);
    throw new Error(formatSchemaError(error.message, 'KVKK onay durumu okunamadı.'));
  }

  return data as KvkkConsent | null;
}

/**
 * İlk temas, işlem veya ödeme anında tek adımlı KVKK onayını kalıcı olarak kayda işler.
 */
export async function recordKvkkConsent(
  triggerAction: KvkkTriggerAction = 'first_contact',
  contextId: string | null = null,
  userId?: string | null
): Promise<KvkkConsent> {
  const { data: rpcData, error: rpcError } = await supabase.rpc('kvkk_onay_isle', {
    p_trigger_action: triggerAction,
    p_context_id: contextId,
    p_consent_version: 'v1.0',
  });

  if (!rpcError && rpcData) {
    return rpcData as KvkkConsent;
  }

  console.warn('[coreModuleService] kvkk_onay_isle RPC fallback:', rpcError?.message);

  const { candidates } = await resolveCandidateUserIds(userId);
  let lastErrorMessage = rpcError?.message;

  for (const candidateId of candidates) {
    const { data, error } = await supabase
      .from('kvkk_consents')
      .upsert(
        {
          user_id: candidateId,
          context_id: contextId,
          consent_version: 'v1.0',
          trigger_action: triggerAction,
        },
        { onConflict: 'user_id,consent_version' }
      )
      .select('id, user_id, context_id, consent_version, trigger_action, accepted_at')
      .single();

    if (!error && data) {
      return data as KvkkConsent;
    }
    if (error) {
      lastErrorMessage = error.message;
      console.warn('[coreModuleService] KVKK direct upsert denemesi başarısız:', error.message);
    }
  }

  throw new Error(formatSchemaError(lastErrorMessage, 'KVKK onayı kaydedilemedi.'));
}

/**
 * Kullanıcının sahip olduğu bağlamları (kullanici.id ve auth.user.id ile uyumlu) getirir.
 */
export async function fetchUserContexts(userId: string): Promise<CoreContext[]> {
  const { candidates } = await resolveCandidateUserIds(userId);
  if (candidates.length === 0) return [];

  const { data, error } = await supabase
    .from('contexts')
    .select(CONTEXT_COLUMNS)
    .in('owner_user_id', candidates)
    .order('created_at', { ascending: true });

  if (error) {
    console.warn('[coreModuleService] Bağlam listesi hatası:', error.message);
    throw new Error(formatSchemaError(error.message, 'Bağlamlar yüklenemedi.'));
  }

  return (data ?? []) as CoreContext[];
}

/**
 * Yeni bağlam oluşturur. Küçük ölçekte (micro) parent_context_id zorla null tutulur.
 */
export async function createCoreContext(params: {
  ownerUserId: string;
  name: string;
  contextType: ContextType;
  scaleTier: ContextScaleTier;
  parentContextId?: string | null;
}): Promise<CoreContext> {
  const safeParentId =
    params.scaleTier === 'micro' ? null : (params.parentContextId ?? null);

  const { candidates } = await resolveCandidateUserIds(params.ownerUserId);
  let lastErrorMessage: string | undefined;

  for (const ownerId of candidates) {
    const { data, error } = await supabase
      .from('contexts')
      .insert({
        owner_user_id: ownerId,
        parent_context_id: safeParentId,
        name: params.name.trim(),
        context_type: params.contextType,
        scale_tier: params.scaleTier,
        is_isolated_island: true,
      })
      .select(CONTEXT_COLUMNS)
      .single();

    if (!error && data) {
      return data as CoreContext;
    }

    if (error) {
      lastErrorMessage = error.message;
      console.warn('[coreModuleService] Bağlam oluşturma denemesi hatası:', error.message);
    }
  }

  throw new Error(formatSchemaError(lastErrorMessage, 'Bağlam oluşturulamadı.'));
}

/**
 * Seçili bağlamın çekirdek kayıtlarını getirir.
 */
export async function fetchContextRecords(contextId: string): Promise<CoreRecord[]> {
  const { data, error } = await supabase
    .from('core_records')
    .select(RECORD_COLUMNS)
    .eq('context_id', contextId)
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[coreModuleService] Kayıt listesi hatası:', error.message);
    throw new Error('Kayıtlar yüklenemedi: ' + error.message);
  }

  return (data ?? []) as CoreRecord[];
}

/**
 * Sesli girişi veya standart işlemi doğrudan kilitlemeden taslak (draft / pending_approval) olarak oluşturur.
 */
export async function createDraftRecord(params: {
  contextId: string;
  createdBy: string;
  recordKind: Exclude<CoreRecordKind, 'revision'>;
  title: string;
  description?: string | null;
  estimatedCost?: number;
  voiceTranscript?: string | null;
  voiceItems?: VoiceDraftItem[];
  voiceThresholdAmount?: number | null;
  manualAmount?: number;
}): Promise<CoreRecord> {
  const items = params.voiceItems ?? [];
  const hasVoiceItems = items.length > 0;
  const evaluation = hasVoiceItems
    ? evaluateVoiceDraft(items, params.voiceThresholdAmount ?? null)
    : {
        totalAmount: Math.max(0, params.manualAmount ?? 0),
        thresholdExceeded: false,
        initialLockStatus: 'draft' as const,
      };

  const { data, error } = await supabase
    .from('core_records')
    .insert({
      context_id: params.contextId,
      created_by: params.createdBy,
      record_kind: params.recordKind,
      title: params.title.trim(),
      description: params.description?.trim() || null,
      amount: evaluation.totalAmount,
      estimated_cost: Math.max(0, params.estimatedCost ?? 0),
      currency: 'TRY',
      lock_status: evaluation.initialLockStatus,
      collection_status: 'pending',
      collected_amount: 0,
      parent_record_id: null,
      voice_transcript: params.voiceTranscript?.trim() || null,
      voice_items: items,
      voice_threshold_amount: params.voiceThresholdAmount ?? null,
      voice_threshold_exceeded: evaluation.thresholdExceeded,
    })
    .select(RECORD_COLUMNS)
    .single();

  if (error || !data) {
    console.warn('[coreModuleService] Taslak oluşturma hatası:', error?.message);
    throw new Error(error?.message || 'Taslak kayıt oluşturulamadı.');
  }

  const { error: auditErr } = await supabase.from('audit_logs').insert({
    context_id: params.contextId,
    record_id: (data as CoreRecord).id,
    actor_user_id: params.createdBy,
    action: 'draft_created',
    new_state: {
      lock_status: evaluation.initialLockStatus,
      amount: evaluation.totalAmount,
      threshold_exceeded: evaluation.thresholdExceeded,
    },
  });

  if (auditErr) {
    console.warn('[coreModuleService] Taslak audit log yazılamadı:', auditErr.message);
  }

  return data as CoreRecord;
}

/**
 * Tek ekrandan kullanıcı onayıyla kaydı 'locked' durumuna geçirir ve audit_logs'a iz düşer.
 */
export async function approveAndLockRecord(
  record: CoreRecord,
  kvkkAccepted: boolean
): Promise<CoreRecord> {
  const check = validateLockTransition(record, kvkkAccepted, 'locked');
  if (!check.allowed) {
    throw new Error(check.reason || 'Kayıt kilitlenemez.');
  }

  const { data, error } = await supabase.rpc('cekirdek_kayit_kilitle', {
    p_record_id: record.id,
  });

  if (error || !data) {
    console.warn('[coreModuleService] Kayıt kilitleme RPC hatası:', error?.message);
    throw new Error(error?.message || 'Kayıt kilitlenemedi.');
  }

  return data as CoreRecord;
}

/**
 * Kilitli kaydı bozmadan parent_record_id dolu yeni bir 'revision' kaydı açar.
 */
export async function createRevisionRecord(params: {
  parentRecord: CoreRecord;
  title: string;
  amount: number;
  description?: string | null;
}): Promise<CoreRecord> {
  const check = validateRevisionCreation(
    params.parentRecord,
    params.title,
    params.amount
  );
  if (!check.allowed) {
    throw new Error(check.reason || 'Revizyon açılamaz.');
  }

  const { data, error } = await supabase.rpc('cekirdek_revizyon_olustur', {
    p_parent_record_id: params.parentRecord.id,
    p_title: params.title.trim(),
    p_amount: params.amount,
    p_description: params.description?.trim() || null,
  });

  if (error || !data) {
    console.warn('[coreModuleService] Revizyon RPC hatası:', error?.message);
    throw new Error(error?.message || 'Revizyon kaydı oluşturulamadı.');
  }

  return data as CoreRecord;
}

/**
 * Tahsilat durumunu (pending / partial / paid) iş kilidinden bağımsız günceller.
 */
export async function updateCollectionStatus(params: {
  record: CoreRecord;
  nextStatus: CollectionStatus;
  collectedAmount: number;
  approvedRevisionTotal?: number;
}): Promise<CoreRecord> {
  const check = validateCollectionTransition(
    params.record,
    params.nextStatus,
    params.collectedAmount,
    params.approvedRevisionTotal ?? 0
  );
  if (!check.allowed) {
    throw new Error(check.reason || 'Tahsilat güncellenemez.');
  }

  const { data, error } = await supabase.rpc('cekirdek_tahsilat_guncelle', {
    p_record_id: params.record.id,
    p_collection_status: params.nextStatus,
    p_collected_amount: params.collectedAmount,
  });

  if (error || !data) {
    console.warn('[coreModuleService] Tahsilat RPC hatası:', error?.message);
    throw new Error(error?.message || 'Tahsilat güncellenemedi.');
  }

  return data as CoreRecord;
}

/**
 * Üst bağlam için "Veri Tüneli" üzerinden salt-okunur alt ada konsolidasyonunu getirir.
 */
export async function fetchTunnelConsolidation(
  parentContextId: string
): Promise<TunnelConsolidationRow[]> {
  const { data, error } = await supabase.rpc('veri_tuneli_konsolidasyon_getir', {
    p_parent_context_id: parentContextId,
  });

  if (error) {
    console.warn('[coreModuleService] Veri tüneli konsolidasyon hatası:', error.message);
    throw new Error('Veri tüneli özeti alınamadı: ' + error.message);
  }

  return (data ?? []) as TunnelConsolidationRow[];
}

/**
 * Bağlamın denetim izi (audit_logs) kayıtlarını getirir.
 */
export async function fetchContextAuditLogs(contextId: string): Promise<AuditLogEntry[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select(AUDIT_COLUMNS)
    .eq('context_id', contextId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.warn('[coreModuleService] Audit log okuma hatası:', error.message);
    throw new Error('Denetim kayıtları yüklenemedi: ' + error.message);
  }

  return (data ?? []) as AuditLogEntry[];
}

/**
 * Bağlamın sektörel dinamik eşik ve doğrulanmış mali/resmî takvim kurallarını listeler.
 */
export async function fetchContextScheduleRules(
  contextId: string
): Promise<CoreScheduleRule[]> {
  const { data, error } = await supabase
    .from('core_schedule_rules')
    .select(SCHEDULE_RULE_COLUMNS)
    .eq('context_id', contextId)
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[coreModuleService] Eşik/takvim okuma hatası:', error.message);
    throw new Error('Eşik ve mali takvim kuralları yüklenemedi: ' + error.message);
  }

  return (data ?? []) as CoreScheduleRule[];
}

/**
 * Sektörel dinamik eşik veya doğrulanmış mali/resmî takvim kuralı oluşturur.
 * Sistem tarih uydurmaz; resmi/mali tarih kullanıcı veya müşavir tarafından girilir.
 */
export async function createScheduleRule(params: {
  contextId: string;
  createdBy: string;
  ruleCategory: RuleCategory;
  ruleType: ScheduleRuleType;
  title: string;
  sectorLabel?: string | null;
  baseValueNumeric?: number | null;
  intervalNumeric?: number | null;
  baseDate?: string | null;
  intervalDays?: number | null;
  nextDueDate?: string | null;
  verifiedBy?: string | null;
}): Promise<CoreScheduleRule> {
  if (!params.title.trim()) {
    throw new Error('Kural başlığı boş bırakılamaz.');
  }

  let nextThresholdNumeric: number | null = null;
  let computedDueDate: string | null = params.nextDueDate?.trim() || null;

  if (params.ruleType === 'odometer_km') {
    const baseKm = Math.max(0, Number(params.baseValueNumeric) || 0);
    const intervalKm = Math.max(0, Number(params.intervalNumeric) || 0);
    if (intervalKm <= 0) {
      throw new Error('KM periyodu sıfırdan büyük olmalıdır.');
    }
    nextThresholdNumeric = baseKm + intervalKm;
  } else if (params.ruleType === 'interval_days') {
    const days = Math.max(0, Math.round(Number(params.intervalDays) || 0));
    if (days <= 0) {
      throw new Error('Gün periyodu sıfırdan büyük olmalıdır.');
    }
    const base = params.baseDate ? new Date(params.baseDate) : new Date();
    if (Number.isNaN(base.getTime())) {
      throw new Error('Başlangıç tarihi geçersiz (YYYY-AA-GG).');
    }
    base.setDate(base.getDate() + days);
    computedDueDate = base.toISOString().slice(0, 10);
  } else {
    if (!computedDueDate || !/^\d{4}-\d{2}-\d{2}$/.test(computedDueDate)) {
      throw new Error('Doğrulanmış tarih YYYY-AA-GG formatında girilmelidir.');
    }
  }

  const { data, error } = await supabase
    .from('core_schedule_rules')
    .insert({
      context_id: params.contextId,
      created_by: params.createdBy,
      rule_category: params.ruleCategory,
      rule_type: params.ruleType,
      title: params.title.trim(),
      sector_label: params.sectorLabel?.trim() || null,
      base_value_numeric: params.baseValueNumeric ?? null,
      interval_numeric: params.intervalNumeric ?? null,
      next_threshold_numeric: nextThresholdNumeric,
      target_value: nextThresholdNumeric,
      step_delta: params.intervalNumeric ?? null,
      last_observed_value: params.baseValueNumeric ?? null,
      base_date: params.baseDate ?? null,
      interval_days: params.intervalDays ?? null,
      next_due_date: computedDueDate,
      verified_by: params.verifiedBy?.trim() || null,
      status: 'active',
    })
    .select(SCHEDULE_RULE_COLUMNS)
    .single();

  if (error || !data) {
    console.warn('[coreModuleService] Eşik/takvim ekleme hatası:', error?.message);
    throw new Error(error?.message || 'Eşik veya mali takvim kuralı eklenemedi.');
  }

  return data as CoreScheduleRule;
}

/**
 * Gözlenen km, tarih veya doğrulanmış yeni değer ile cekirdek_esik_guncelle RPC'sini çağırır.
 */
export async function updateScheduleThreshold(params: {
  ruleId: string;
  observedNumeric?: number | null;
  observedDate?: string | null;
  verifiedBy?: string | null;
}): Promise<CoreScheduleRule> {
  const { data, error } = await supabase.rpc('cekirdek_esik_guncelle', {
    p_rule_id: params.ruleId,
    p_observed_numeric: params.observedNumeric ?? null,
    p_observed_date: params.observedDate ?? null,
    p_verified_by: params.verifiedBy ?? null,
  });

  if (error || !data) {
    console.warn('[coreModuleService] cekirdek_esik_guncelle RPC hatası:', error?.message);
    throw new Error(error?.message || 'Eşik güncellenemedi.');
  }

  return data as CoreScheduleRule;
}
