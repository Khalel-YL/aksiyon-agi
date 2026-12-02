import { supabase } from '../supabase';
import {
  ConnectionPrivacyControlRow,
  ConnectionsWithPrivacyResult,
  PersonalConnectionRow,
  PersonalConnectionWithPrivacy,
  PersonalRelationType,
  PrivacyVisibilityMode,
  PrivateCardMemberRow,
  PrivateCardRow,
  PrivateCardTemplate,
  PrivateCardWithMembers,
} from '../types';

async function requireAuthUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) {
    throw new Error('Oturum bulunamadı. Lütfen tekrar giriş yapın.');
  }
  return data.user.id;
}

function hataMesajiniCevir(err: unknown, varsayilan: string): Error {
  const ham =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  const kucuk = ham.toLowerCase();

  if (kucuk.includes('eş kaydı var') || kucuk.includes('es kaydi var')) {
    return new Error(
      'Zaten aktif bir eş kaydınız bulunuyor. İkinci bir eş bağlantısı eklenemez.'
    );
  }
  if (kucuk.includes('duplicate key') || kucuk.includes('unique')) {
    return new Error('Bu kişiyle zaten mevcut bir bağlantı veya davet kaydı var.');
  }
  if (kucuk.includes('row-level security') || kucuk.includes('permission denied')) {
    return new Error('Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor.');
  }

  return new Error(ham.trim() || varsayilan);
}

async function kullaniciAdlariniGetir(
  authUserIds: string[]
): Promise<Record<string, string>> {
  const benzersiz = Array.from(new Set(authUserIds.filter(Boolean)));
  if (benzersiz.length === 0) return {};

  const { data, error } = await supabase
    .from('kullanicilar')
    .select('auth_user_id, ad_soyad')
    .in('auth_user_id', benzersiz);

  if (error || !data) return {};

  const harita: Record<string, string> = {};
  for (const satir of data) {
    if (satir.auth_user_id) {
      harita[satir.auth_user_id] = satir.ad_soyad || 'Kullanıcı';
    }
  }
  return harita;
}

/**
 * Kullanıcının bireysel bağlantılarını (kabul edilenler, gelen bekleyenler, giden bekleyenler)
 * karşı tarafın `ad_soyad` bilgisi (`kullanicilar.auth_user_id`) ve kendi tek taraflı
 * gizlilik ayarlarıyla birleştirerek döndürür.
 */
export async function getMyConnectionsWithPrivacy(): Promise<ConnectionsWithPrivacyResult> {
  const uid = await requireAuthUserId();

  const [baglantiYaniti, gizlilikYaniti] = await Promise.all([
    supabase
      .from('personal_connections')
      .select(
        'id, requester_id, addressee_id, relation_type, status, created_at, updated_at'
      )
      .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
      .order('updated_at', { ascending: false }),
    supabase
      .from('connection_privacy_controls')
      .select(
        'owner_id, target_id, visibility_mode, allowed_start_time, allowed_end_time, timezone, mute_notifications, updated_at'
      )
      .eq('owner_id', uid),
  ]);

  if (baglantiYaniti.error) {
    throw hataMesajiniCevir(baglantiYaniti.error, 'Bağlantılar yüklenemedi.');
  }
  if (gizlilikYaniti.error) {
    throw hataMesajiniCevir(
      gizlilikYaniti.error,
      'Gizlilik ayarları yüklenemedi.'
    );
  }

  const baglantilar = (baglantiYaniti.data ?? []) as PersonalConnectionRow[];
  const gizlilikler = (gizlilikYaniti.data ??
    []) as ConnectionPrivacyControlRow[];

  const gizlilikHaritasi = new Map<string, ConnectionPrivacyControlRow>();
  for (const g of gizlilikler) {
    gizlilikHaritasi.set(g.target_id, g);
  }

  const karsiTarafIdleri = baglantilar.map((b) =>
    b.requester_id === uid ? b.addressee_id : b.requester_id
  );
  const adHaritasi = await kullaniciAdlariniGetir(karsiTarafIdleri);

  const accepted: PersonalConnectionWithPrivacy[] = [];
  const incomingPending: PersonalConnectionWithPrivacy[] = [];
  const outgoingPending: PersonalConnectionWithPrivacy[] = [];

  for (const connection of baglantilar) {
    if (connection.status === 'rejected') continue;

    const isIncoming = connection.addressee_id === uid;
    const otherAuthUserId = isIncoming
      ? connection.requester_id
      : connection.addressee_id;

    const kayit: PersonalConnectionWithPrivacy = {
      connection,
      otherAuthUserId,
      otherFullName: adHaritasi[otherAuthUserId] ?? 'Kullanıcı',
      isIncoming,
      privacyControl: gizlilikHaritasi.get(otherAuthUserId) ?? null,
    };

    if (connection.status === 'accepted') {
      accepted.push(kayit);
    } else if (connection.status === 'pending') {
      if (isIncoming) {
        incomingPending.push(kayit);
      } else {
        outgoingPending.push(kayit);
      }
    }
  }

  return { accepted, incomingPending, outgoingPending };
}

/** Yeni bir bireysel bağlantı daveti gönderir (`status: 'pending'`). */
export async function sendConnectionInvite(
  targetAuthUserId: string,
  relationType: PersonalRelationType
): Promise<PersonalConnectionRow> {
  const uid = await requireAuthUserId();
  const temizHedef = targetAuthUserId.trim();

  if (!temizHedef) {
    throw new Error('Geçerli bir hedef kullanıcı seçiniz.');
  }
  if (temizHedef === uid) {
    throw new Error('Kendinize bağlantı daveti gönderemezsiniz.');
  }

  const { data, error } = await supabase
    .from('personal_connections')
    .insert({
      requester_id: uid,
      addressee_id: temizHedef,
      relation_type: relationType,
      status: 'pending',
    })
    .select(
      'id, requester_id, addressee_id, relation_type, status, created_at, updated_at'
    )
    .single();

  if (error || !data) {
    throw hataMesajiniCevir(error, 'Bağlantı daveti gönderilemedi.');
  }

  return data as PersonalConnectionRow;
}

/** Gelen bağlantı davetini kabul veya reddeder (yalnızca `addressee_id` yapabilir). */
export async function respondToConnectionInvite(
  connectionId: string,
  decision: 'accepted' | 'rejected'
): Promise<PersonalConnectionRow> {
  const uid = await requireAuthUserId();

  const { data, error } = await supabase
    .from('personal_connections')
    .update({ status: decision })
    .eq('id', connectionId)
    .eq('addressee_id', uid)
    .eq('status', 'pending')
    .select(
      'id, requester_id, addressee_id, relation_type, status, created_at, updated_at'
    )
    .single();

  if (error || !data) {
    throw hataMesajiniCevir(
      error,
      'Davet yanıtlanamadı. Yalnızca size gelen bekleyen davetleri yanıtlayabilirsiniz.'
    );
  }

  return data as PersonalConnectionRow;
}

/** Mevcut bağlantıyı veya bekleyen daveti kaldırır. */
export async function removeConnection(connectionId: string): Promise<void> {
  await requireAuthUserId();

  const { error } = await supabase
    .from('personal_connections')
    .delete()
    .eq('id', connectionId);

  if (error) {
    throw hataMesajiniCevir(error, 'Bağlantı kaldırılamadı.');
  }
}

export interface UpsertPrivacyControlParams {
  targetAuthUserId: string;
  visibilityMode: PrivacyVisibilityMode;
  allowedStartTime?: string | null;
  allowedEndTime?: string | null;
  timezone?: string;
  muteNotifications?: boolean;
}

/**
 * Tek taraflı gizlilik kontrolünü kaydeder/günceller (`onConflict: 'owner_id,target_id'`).
 * Yalnızca `time_window` modunda saat aralığı gönderilir; diğer modlarda `null` gider.
 */
export async function upsertPrivacyControl(
  params: UpsertPrivacyControlParams
): Promise<ConnectionPrivacyControlRow> {
  const uid = await requireAuthUserId();
  const saatPencereliMi = params.visibilityMode === 'time_window';

  if (
    saatPencereliMi &&
    (!params.allowedStartTime?.trim() || !params.allowedEndTime?.trim())
  ) {
    throw new Error(
      'Saat pencereli görünürlük için başlangıç ve bitiş saatini giriniz.'
    );
  }

  const { data, error } = await supabase
    .from('connection_privacy_controls')
    .upsert(
      {
        owner_id: uid,
        target_id: params.targetAuthUserId,
        visibility_mode: params.visibilityMode,
        allowed_start_time: saatPencereliMi
          ? params.allowedStartTime?.trim() ?? null
          : null,
        allowed_end_time: saatPencereliMi
          ? params.allowedEndTime?.trim() ?? null
          : null,
        timezone: params.timezone?.trim() || 'Europe/Istanbul',
        mute_notifications: Boolean(params.muteNotifications),
      },
      { onConflict: 'owner_id,target_id' }
    )
    .select(
      'owner_id, target_id, visibility_mode, allowed_start_time, allowed_end_time, timezone, mute_notifications, updated_at'
    )
    .single();

  if (error || !data) {
    throw hataMesajiniCevir(error, 'Gizlilik ayarı kaydedilemedi.');
  }

  return data as ConnectionPrivacyControlRow;
}

export interface CreateIsolatedCardParams {
  template: PrivateCardTemplate;
  title: string;
  content?: Record<string, unknown>;
  targetMemberIds?: string[];
}

/**
 * İzole özel kartı `create_isolated_card` RPC'si üzerinden oluşturur.
 * `spouse_only` şablonunda `p_target_member_ids` daima boş dizi `[]` gönderilir.
 */
export async function createIsolatedCard(
  params: CreateIsolatedCardParams
): Promise<string> {
  await requireAuthUserId();

  const temizBaslik = params.title.trim();
  if (!temizBaslik) {
    throw new Error('Kart başlığı boş bırakılamaz.');
  }

  const hedefUyeler =
    params.template === 'spouse_only' ? [] : params.targetMemberIds ?? [];

  const { data, error } = await supabase.rpc('create_isolated_card', {
    p_template: params.template,
    p_title: temizBaslik,
    p_content: params.content ?? {},
    p_target_member_ids: hedefUyeler,
  });

  if (error || !data) {
    throw hataMesajiniCevir(error, 'İzole kart oluşturulamadı.');
  }

  return String(data);
}

/** Kullanıcının erişebildiği izole özel kartları ve üyelerini getirir. */
export async function getMyPrivateCards(): Promise<PrivateCardWithMembers[]> {
  await requireAuthUserId();

  const { data: kartlarData, error: kartlarHata } = await supabase
    .from('private_cards')
    .select('id, creator_id, template, title, content, created_at')
    .order('created_at', { ascending: false });

  if (kartlarHata) {
    throw hataMesajiniCevir(kartlarHata, 'Özel kartlar yüklenemedi.');
  }

  const kartlar = (kartlarData ?? []) as PrivateCardRow[];
  if (kartlar.length === 0) return [];

  const kartIdleri = kartlar.map((k) => k.id);
  const olusturanIdleri = kartlar.map((k) => k.creator_id);

  const [uyelerYaniti, adHaritasi] = await Promise.all([
    supabase
      .from('private_card_members')
      .select('card_id, member_id, role, added_at')
      .in('card_id', kartIdleri),
    kullaniciAdlariniGetir(olusturanIdleri),
  ]);

  const uyeHaritasi = new Map<string, PrivateCardMemberRow[]>();
  if (!uyelerYaniti.error && uyelerYaniti.data) {
    for (const uye of uyelerYaniti.data as PrivateCardMemberRow[]) {
      const mevcut = uyeHaritasi.get(uye.card_id) ?? [];
      mevcut.push(uye);
      uyeHaritasi.set(uye.card_id, mevcut);
    }
  }

  return kartlar.map((kart) => ({
    ...kart,
    members: uyeHaritasi.get(kart.id) ?? [],
    creatorFullName: adHaritasi[kart.creator_id] ?? 'Kullanıcı',
  }));
}

export const personalPrivacyService = {
  getMyConnectionsWithPrivacy,
  sendConnectionInvite,
  respondToConnectionInvite,
  removeConnection,
  upsertPrivacyControl,
  createIsolatedCard,
  getMyPrivateCards,
};
