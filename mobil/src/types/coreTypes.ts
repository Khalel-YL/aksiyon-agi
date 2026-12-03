export type ContextType = 'individual' | 'business' | 'site';
export type ContextScaleTier = 'micro' | 'medium' | 'enterprise';
export type LockStatus = 'draft' | 'pending_approval' | 'locked';
export type CollectionStatus = 'pending' | 'partial' | 'paid';
export type CoreRecordKind = 'action' | 'collection' | 'expense' | 'revision';
export type KvkkTriggerAction = 'first_contact' | 'transaction' | 'payment';
export type AuditAction =
  | 'kvkk_accepted'
  | 'draft_created'
  | 'record_locked'
  | 'revision_created'
  | 'collection_updated'
  | 'tunnel_read'
  | 'threshold_updated';

export type RuleCategory = 'sector_threshold' | 'official_fiscal_calendar';
export type ScheduleRuleType =
  | 'odometer_km'
  | 'interval_days'
  | 'date'
  | 'tax_official_date';
export type ScheduleRuleStatus = 'active' | 'due' | 'completed';

export interface CoreScheduleRule {
  id: string;
  context_id: string;
  record_id: string | null;
  created_by: string;
  rule_category: RuleCategory;
  rule_type: ScheduleRuleType;
  title: string;
  sector_label: string | null;
  base_value_numeric: number | null;
  interval_numeric: number | null;
  next_threshold_numeric: number | null;
  target_value: number | null;
  step_delta: number | null;
  last_observed_value: number | null;
  base_date: string | null;
  interval_days: number | null;
  next_due_date: string | null;
  verified_by: string | null;
  status: ScheduleRuleStatus;
  created_at: string;
  updated_at: string;
}

export interface CoreContext {
  id: string;
  owner_user_id: string;
  parent_context_id: string | null;
  name: string;
  context_type: ContextType;
  scale_tier: ContextScaleTier;
  is_isolated_island: boolean;
  created_at: string;
  updated_at: string;
}

export interface KvkkConsent {
  id: string;
  user_id: string;
  context_id: string | null;
  consent_version: string;
  trigger_action: KvkkTriggerAction;
  accepted_at: string;
}

export interface VoiceDraftItem {
  label: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface CoreRecord {
  id: string;
  context_id: string;
  created_by: string;
  record_kind: CoreRecordKind;
  title: string;
  description: string | null;
  amount: number;
  estimated_cost: number;
  currency: string;
  lock_status: LockStatus;
  collection_status: CollectionStatus;
  collected_amount: number;
  parent_record_id: string | null;
  voice_transcript: string | null;
  voice_items: VoiceDraftItem[];
  voice_threshold_amount: number | null;
  voice_threshold_exceeded: boolean;
  locked_at: string | null;
  locked_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  id: string;
  context_id: string;
  record_id: string | null;
  actor_user_id: string;
  action: AuditAction;
  previous_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
  created_at: string;
}

export interface CoreSummary {
  lockedTotal: number;
  pendingCollectionTotal: number;
  collectedTotal: number;
  estimatedCostTotal: number;
  estimatedProfitTotal: number;
  lockedCount: number;
  draftCount: number;
}

export interface TunnelConsolidationRow {
  child_context_id: string;
  child_name: string;
  child_type: ContextType;
  locked_total: number;
  pending_collection_total: number;
  collected_total: number;
  estimated_cost_total: number;
  estimated_profit_total: number;
  locked_record_count: number;
}

export interface StateValidationResult {
  allowed: boolean;
  reason?: string;
}
