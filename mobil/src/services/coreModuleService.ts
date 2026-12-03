import { supabase } from '../supabase';
import {
  AuditLogEntry,
  CollectionStatus,
  ContextScaleTier,
  ContextType,
  CoreContext,
  CoreRecord,
  CoreRecordKind,
  KvkkConsent,
  KvkkTriggerAction,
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

/**
 * Kullanıcının tek adımlı KVKK onay kaydını kontrol eder.
 */
export async function fetchKvkkConsent(userId: string): Promise<KvkkConsent | null> {
  const { data, error } = await supabase
    .from('kvkk_consents')
    .select('id, user_id, context_id, consent_version, trigger_action, accepted_at')
    .eq('user_id', userId)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn('[coreModuleService] KVKK onay sorgusu hatası:', error.message);
    throw new Error('KVKK onay durumu okunamadı: ' + error.message);
  }

  return data as KvkkConsent | null;
}

/**
 * İlk temas, işlem veya ödeme anında tek adımlı KVKK onayını kayda işler.
 */
export async function recordKvkkConsent(
  triggerAction: KvkkTriggerAction = 'first_contact',
  contextId: string | null = null
): Promise<KvkkConsent> {
  const { data, error } = await supabase.rpc('kvkk_onay_isle', {
    p_trigger_action: triggerAction,
    p_context_id: contextId,
    p_consent_version: 'v1.0',
  });

  if (error || !data) {
    console.warn('[coreModuleService] KVKK onay kayıt hatası:', error?.message);
    throw new Error(error?.message || 'KVKK onayı kaydedilemedi.');
  }

  return data as KvkkConsent;
}

/**
 * Kullanıcının sahip olduğu bağlamları (bireysel / işletme / site + alt adalar) getirir.
 */
export async function fetchUserContexts(userId: string): Promise<CoreContext[]> {
  const { data, error } = await supabase
    .from('contexts')
    .select(CONTEXT_COLUMNS)
    .eq('owner_user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    console.warn('[coreModuleService] Bağlam listesi hatası:', error.message);
    throw new Error('Bağlamlar yüklenemedi: ' + error.message);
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

  const { data, error } = await supabase
    .from('contexts')
    .insert({
      owner_user_id: params.ownerUserId,
      parent_context_id: safeParentId,
      name: params.name.trim(),
      context_type: params.contextType,
      scale_tier: params.scaleTier,
      is_isolated_island: true,
    })
    .select(CONTEXT_COLUMNS)
    .single();

  if (error || !data) {
    console.warn('[coreModuleService] Bağlam oluşturma hatası:', error?.message);
    throw new Error(error?.message || 'Bağlam oluşturulamadı.');
  }

  return data as CoreContext;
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
}): Promise<CoreRecord> {
  const check = validateCollectionTransition(
    params.record,
    params.nextStatus,
    params.collectedAmount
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
