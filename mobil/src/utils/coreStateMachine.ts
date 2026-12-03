import {
  CollectionStatus,
  CoreContext,
  CoreRecord,
  CoreSummary,
  LockStatus,
  StateValidationResult,
  VoiceDraftItem,
} from '../types/coreTypes';

/**
 * Kilitli kaydın temel iş alanları (tutar, tür, üst kayıt, bağlam) değiştirilemez.
 */
export function canMutateRecordCoreFields(record: CoreRecord): StateValidationResult {
  if (record.lock_status === 'locked') {
    return {
      allowed: false,
      reason:
        'Kilitli kaydın tutarı, türü veya üst kaydı değiştirilemez. Değişiklik için revizyon kaydı açın.',
    };
  }
  return { allowed: true };
}

/**
 * Kilitli kayıt silinemez.
 */
export function canDeleteRecord(record: CoreRecord): StateValidationResult {
  if (record.lock_status === 'locked') {
    return {
      allowed: false,
      reason: 'Kilitli kayıt silinemez; itiraz veya düzeltme için revizyon açın.',
    };
  }
  return { allowed: true };
}

/**
 * Taslak veya onay bekleyen kaydın kilitlenebilirliğini doğrular.
 * Sesli taslaklar doğrudan kilitli başlamaz; kullanıcı onayı + KVKK onayı şarttır.
 */
export function validateLockTransition(
  record: CoreRecord,
  kvkkAccepted: boolean,
  targetStatus: LockStatus = 'locked'
): StateValidationResult {
  if (!kvkkAccepted) {
    return {
      allowed: false,
      reason: 'İlk işlem veya kilitleme öncesinde tek adımlı KVKK onayı gereklidir.',
    };
  }

  if (record.lock_status === 'locked') {
    return {
      allowed: false,
      reason: 'Kayıt zaten kilitli.',
    };
  }

  if (targetStatus !== 'locked' && targetStatus !== 'pending_approval') {
    return {
      allowed: false,
      reason: 'Geçersiz hedef kilit durumu.',
    };
  }

  if (!record.title || !record.title.trim()) {
    return {
      allowed: false,
      reason: 'Başlığı boş olan bir kayıt kilitlenemez.',
    };
  }

  if (record.amount <= 0 || Number.isNaN(record.amount)) {
    return {
      allowed: false,
      reason: 'Tutarı 0 veya altında olan bir kayıt kilitlenemez.',
    };
  }

  return { allowed: true };
}

/**
 * Kilitli kayıt için revizyon açma kuralını doğrular.
 */
export function validateRevisionCreation(
  parentRecord: CoreRecord,
  revisionTitle: string,
  revisionAmount: number
): StateValidationResult {
  if (parentRecord.lock_status !== 'locked') {
    return {
      allowed: false,
      reason: 'Yalnızca kilitli (locked) kayıtlar için revizyon kaydı açılabilir.',
    };
  }

  if (!revisionTitle.trim()) {
    return {
      allowed: false,
      reason: 'Revizyon başlığı boş bırakılamaz.',
    };
  }

  if (revisionAmount <= 0 || Number.isNaN(revisionAmount)) {
    return {
      allowed: false,
      reason: "Revizyon tutarı 0'dan büyük olmalıdır.",
    };
  }

  return { allowed: true };
}

/**
 * Bir ana kayda bağlı onaylı (locked) revizyon tutarlarının toplamını hesaplar.
 */
export function computeApprovedRevisionTotal(
  parentRecordId: string,
  records: CoreRecord[]
): number {
  return records
    .filter(
      (r) =>
        r.parent_record_id === parentRecordId &&
        r.record_kind === 'revision' &&
        r.lock_status === 'locked'
    )
    .reduce((sum, r) => sum + Math.max(0, Number(r.amount) || 0), 0);
}

/**
 * Tahsilat durumunu iş kilidinden bağımsız olarak doğrular.
 * Tahsil edilen tutar, kayıt + onaylı revizyon toplamını aşamaz.
 */
export function validateCollectionTransition(
  record: CoreRecord,
  nextStatus: CollectionStatus,
  collectedAmount: number,
  approvedRevisionTotal = 0
): StateValidationResult {
  const effectiveTotal =
    Math.max(0, Number(record.amount) || 0) +
    Math.max(0, Number(approvedRevisionTotal) || 0);

  if (collectedAmount < 0 || Number.isNaN(collectedAmount)) {
    return {
      allowed: false,
      reason: 'Tahsil edilen tutar sıfırdan küçük olamaz.',
    };
  }

  if (collectedAmount > effectiveTotal) {
    return {
      allowed: false,
      reason: 'Tahsil edilen tutar kayıt ve onaylı revizyon toplamını aşamaz.',
    };
  }

  if (nextStatus === 'pending' && collectedAmount !== 0) {
    return {
      allowed: false,
      reason: 'Bekleyen (pending) tahsilatta tahsil edilen tutar 0 olmalıdır.',
    };
  }

  if (nextStatus === 'partial' && (collectedAmount <= 0 || collectedAmount >= effectiveTotal)) {
    return {
      allowed: false,
      reason: 'Kısmi (partial) tahsilatta tutar 0 ile kayıt + onaylı revizyon toplamı arasında olmalıdır.',
    };
  }

  if (nextStatus === 'paid' && collectedAmount !== effectiveTotal) {
    return {
      allowed: false,
      reason: 'Tamamlanan (paid) tahsilatta tutar kayıt + onaylı revizyon toplamına eşit olmalıdır.',
    };
  }

  return { allowed: true };
}

/**
 * Küçük işletmede (micro) hiyerarşi gizlidir; orta/büyük ve site yapısında görünür.
 */
export function shouldShowHierarchy(context: CoreContext | null | undefined): boolean {
  if (!context) return false;
  return context.scale_tier !== 'micro';
}

/**
 * Üst bağlamın alt adaya yalnızca veri tüneliyle (salt-okunur) erişebildiğini doğrular.
 */
export function canReadViaDataTunnel(
  parentContext: CoreContext,
  childContext: CoreContext
): StateValidationResult {
  if (parentContext.scale_tier === 'micro') {
    return {
      allowed: false,
      reason: 'Küçük (micro) bağlamlarda veri tüneli hiyerarşisi kapalıdır.',
    };
  }

  if (childContext.parent_context_id !== parentContext.id) {
    return {
      allowed: false,
      reason: 'Seçilen alt bağlam bu çatı başlığa bağlı değil.',
    };
  }

  return { allowed: true };
}

/**
 * Sesli giriş kalemlerinden toplam tutarı ve eşik aşımını hesaplar.
 * Sesli giriş her zaman 'draft' veya 'pending_approval' olarak başlar, asla 'locked' başlamaz.
 */
export function evaluateVoiceDraft(
  items: VoiceDraftItem[],
  thresholdAmount: number | null
): {
  totalAmount: number;
  thresholdExceeded: boolean;
  initialLockStatus: Exclude<LockStatus, 'locked'>;
} {
  const totalAmount = items.reduce((sum, item) => sum + Math.max(0, Number(item.total) || 0), 0);
  const thresholdExceeded =
    thresholdAmount !== null && thresholdAmount >= 0 && totalAmount > thresholdAmount;

  return {
    totalAmount,
    thresholdExceeded,
    initialLockStatus: thresholdExceeded ? 'pending_approval' : 'draft',
  };
}

/**
 * Ana sayfa sade özet metriklerini hesaplar:
 * Kilitli tutar, bekleyen tahsilat, tahsil edilen ve tahmini maliyet/kâr farkı.
 */
export function computeCoreSummary(records: CoreRecord[]): CoreSummary {
  let lockedTotal = 0;
  let pendingCollectionTotal = 0;
  let collectedTotal = 0;
  let estimatedCostTotal = 0;
  let lockedCount = 0;
  let draftCount = 0;

  for (const record of records) {
    if (record.lock_status === 'locked') {
      lockedCount += 1;
      const amount = Number(record.amount) || 0;
      const collected = Number(record.collected_amount) || 0;
      const estCost = Number(record.estimated_cost) || 0;

      lockedTotal += amount;
      collectedTotal += collected;
      estimatedCostTotal += estCost;

      if (record.collection_status !== 'paid') {
        pendingCollectionTotal += Math.max(0, amount - collected);
      }
    } else {
      draftCount += 1;
    }
  }

  return {
    lockedTotal,
    pendingCollectionTotal,
    collectedTotal,
    estimatedCostTotal,
    estimatedProfitTotal: lockedTotal - estimatedCostTotal,
    lockedCount,
    draftCount,
  };
}
