import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabase';
import {
  ConnectionPrivacyControlRow,
  ConnectionsWithPrivacyResult,
  HazirKartEki,
  IzoleAltMadde,
  PersonalConnectionRow,
  PersonalConnectionWithPrivacy,
  PersonalGroupRow,
  PersonalInvitePreview,
  PersonalInviteRow,
  PersonalRelationType,
  PrivacyVisibilityMode,
  PrivateCardAttachmentRow,
  PrivateCardMemberRow,
  PrivateCardNoteRow,
  PrivateCardRow,
  PrivateCardTemplate,
  PrivateCardWithMembers,
  RedeemPersonalInviteResult,
} from '../types';
import {
  AG_BAGLANTISI_YOK_MESAJI,
  kullaniciDostuHataMesaji,
} from '../utils/helpers';
import { izlemeliRpc, logKaydet } from './logServisi';

export const BAGLI_ADLAR_ONBELLEK_ANAHTARI = 'aksiyon_agi_bagli_adlar_v1';
let bellekAdOnbellegi: Record<string, string> = {};
let adOnbellegiYuklendiMi = false;

export function bagliAdOnbelleginiSifirla(): void {
  bellekAdOnbellegi = {};
  adOnbellegiYuklendiMi = false;
}

async function onbellegiYukle(): Promise<void> {
  if (adOnbellegiYuklendiMi) return;
  try {
    const ham = await AsyncStorage.getItem(BAGLI_ADLAR_ONBELLEK_ANAHTARI);
    if (ham) {
      const cozumlenen = JSON.parse(ham) as unknown;
      if (cozumlenen && typeof cozumlenen === 'object') {
        bellekAdOnbellegi = {
          ...(cozumlenen as Record<string, string>),
          ...bellekAdOnbellegi,
        };
      }
    }
  } catch (err: any) {
    console.warn('[personalPrivacyService] İsim önbelleği okunamadı:', err);
    logKaydet('warn', 'personalPrivacyService', 'İsim önbelleği okunamadı', {
      hata: err?.message ?? String(err),
    });
  } finally {
    adOnbellegiYuklendiMi = true;
  }
}

async function requireAuthUserId(): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user?.id) {
    return sessionData.session.user.id;
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) {
    throw new Error('Oturum bulunamadı. Lütfen tekrar giriş yapın.');
  }
  return data.user.id;
}

function hataMesajiniCevir(err: unknown, varsayilan: string): Error {
  const dostuMesaj = kullaniciDostuHataMesaji(err, varsayilan);
  if (dostuMesaj === AG_BAGLANTISI_YOK_MESAJI) {
    return new Error(
      'İnternet bağlantısı yok. İzole kart ve gizlilik işlemleri için bağlantı gereklidir.'
    );
  }

  const kucuk = dostuMesaj.toLowerCase();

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
  if (
    kucuk.includes('could not find the function') ||
    kucuk.includes('schema cache')
  ) {
    return new Error(
      'Veritabanı güncellemesi (SQL 20/21) henüz uygulanmamış. Lütfen SQL dosyasını çalıştırın.'
    );
  }

  return new Error(dostuMesaj);
}

async function kullaniciAdlariniGetir(
  authUserIds: string[]
): Promise<Record<string, string>> {
  const benzersiz = Array.from(new Set(authUserIds.filter(Boolean)));
  if (benzersiz.length === 0) return {};

  await onbellegiYukle();

  const { data, error } = await izlemeliRpc(
    'personalPrivacyService',
    'get_connected_user_names',
    () =>
      supabase.rpc('get_connected_user_names', {
        p_auth_user_ids: benzersiz,
      })
  );

  if (error || !data) {
    if (error) {
      console.warn('get_connected_user_names RPC hatası:', error);
    }
    const yedekHarita: Record<string, string> = {};
    for (const id of benzersiz) {
      if (bellekAdOnbellegi[id]) {
        yedekHarita[id] = bellekAdOnbellegi[id];
      }
    }
    return yedekHarita;
  }

  const harita: Record<string, string> = {};
  const satirlar = Array.isArray(data) ? data : [];
  let guncellendiMi = false;
  for (const satir of satirlar as Array<{
    auth_user_id?: string | null;
    full_name?: string | null;
    ad_soyad?: string | null;
  }>) {
    if (satir.auth_user_id) {
      const gercekAd = (satir.full_name || satir.ad_soyad || '').trim();
      if (gercekAd) {
        harita[satir.auth_user_id] = gercekAd;
        if (bellekAdOnbellegi[satir.auth_user_id] !== gercekAd) {
          bellekAdOnbellegi[satir.auth_user_id] = gercekAd;
          guncellendiMi = true;
        }
      } else if (bellekAdOnbellegi[satir.auth_user_id]) {
        harita[satir.auth_user_id] = bellekAdOnbellegi[satir.auth_user_id];
      } else {
        harita[satir.auth_user_id] = 'Kullanıcı';
      }
    }
  }

  if (guncellendiMi) {
    try {
      await AsyncStorage.setItem(
        BAGLI_ADLAR_ONBELLEK_ANAHTARI,
        JSON.stringify(bellekAdOnbellegi)
      );
    } catch (err: any) {
      console.warn('[personalPrivacyService] İsim önbelleği yazılamadı:', err);
      logKaydet('warn', 'personalPrivacyService', 'İsim önbelleği yazılamadı', {
        hata: err?.message ?? String(err),
      });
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
    .select(
      'id, creator_id, template, title, content, status, kapanis, itiraz_gerekcesi, acil_mi, tutar, completed_at, completed_by, created_at'
    )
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
      .select('card_id, member_id, added_at')
      .in('card_id', kartIdleri),
    kullaniciAdlariniGetir(olusturanIdleri),
  ]);

  if (uyelerYaniti.error) {
    console.warn('private_card_members sorgu hatası:', uyelerYaniti.error);
  }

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

/** Süreli bireysel davet bağlantısı / kodu oluşturur (`create_personal_invite`). */
export async function createPersonalInvite(
  relationType: PersonalRelationType,
  expiresMinutes?: number,
  note?: string | null
): Promise<PersonalInviteRow> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('create_personal_invite', {
    p_relation_type: relationType,
    ...(expiresMinutes !== undefined
      ? { p_expires_minutes: expiresMinutes }
      : {}),
    p_note: note?.trim() || null,
  });

  const kayit = Array.isArray(data) ? data[0] : data;
  if (error || !kayit) {
    throw hataMesajiniCevir(error, 'Kişisel davet oluşturulamadı.');
  }

  return kayit as PersonalInviteRow;
}

/** Kullanıcının oluşturduğu kişisel davetleri listeler (`list_my_personal_invites`). */
export async function listMyPersonalInvites(): Promise<PersonalInviteRow[]> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('list_my_personal_invites');

  if (error) {
    throw hataMesajiniCevir(error, 'Kişisel davetler yüklenemedi.');
  }

  return (Array.isArray(data) ? data : []) as PersonalInviteRow[];
}

/** Aktif bir kişisel daveti iptal eder (`revoke_personal_invite`). */
export async function revokePersonalInvite(
  inviteId: string
): Promise<PersonalInviteRow> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('revoke_personal_invite', {
    p_invite_id: inviteId,
  });

  const kayit = Array.isArray(data) ? data[0] : data;
  if (error || !kayit) {
    throw hataMesajiniCevir(error, 'Davet iptal edilemedi.');
  }

  return kayit as PersonalInviteRow;
}

/** Kişisel davet kodunu önizler (`preview_personal_invite`). */
export async function previewPersonalInvite(
  inviteCode: string
): Promise<PersonalInvitePreview> {
  await requireAuthUserId();

  const temizKod = inviteCode.trim();
  if (!temizKod) {
    throw new Error('Davet kodu boş bırakılamaz.');
  }

  const { data, error } = await supabase.rpc('preview_personal_invite', {
    p_invite_code: temizKod,
  });

  const kayit = Array.isArray(data) ? data[0] : data;
  if (error || !kayit) {
    throw hataMesajiniCevir(error, 'Davet önizlemesi alınamadı.');
  }

  return kayit as PersonalInvitePreview;
}

/** Kişisel davet kodunu kullanarak bağlantıyı kurar (`redeem_personal_invite`). */
export async function redeemPersonalInvite(
  inviteCode: string
): Promise<RedeemPersonalInviteResult> {
  await requireAuthUserId();

  const temizKod = inviteCode.trim();
  if (!temizKod) {
    throw new Error('Davet kodu boş bırakılamaz.');
  }

  const { data, error } = await supabase.rpc('redeem_personal_invite', {
    p_invite_code: temizKod,
  });

  const kayit = Array.isArray(data) ? data[0] : data;
  if (error || !kayit) {
    throw hataMesajiniCevir(error, 'Davet kodu kullanılamadı.');
  }

  return kayit as RedeemPersonalInviteResult;
}

/** İzole kartın yanıt notlarını yazar adlarıyla birlikte getirir. */
export async function getPrivateCardNotes(
  cardId: string
): Promise<PrivateCardNoteRow[]> {
  await requireAuthUserId();

  const { data, error } = await supabase
    .from('private_card_notes')
    .select('id, card_id, user_id, note_text, updated_at')
    .eq('card_id', cardId)
    .order('updated_at', { ascending: true });

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart notları yüklenemedi.');
  }

  const notlar = (data ?? []) as PrivateCardNoteRow[];
  if (notlar.length === 0) return [];

  const adHaritasi = await kullaniciAdlariniGetir(notlar.map((n) => n.user_id));
  return notlar.map((n) => ({
    ...n,
    authorFullName: adHaritasi[n.user_id] ?? 'Kullanıcı',
  }));
}

/** İzole kart durumunu ('active' / 'completed') günceller. */
export async function togglePrivateCardStatus(
  cardId: string,
  status: 'active' | 'completed'
): Promise<void> {
  await requireAuthUserId();

  const { error } = await supabase.rpc('toggle_private_card_status', {
    p_card_id: cardId,
    p_status: status,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart durumu güncellenemedi.');
  }
}

/** İzole karta kullanıcı yanıt notu ekler veya günceller. */
export async function upsertPrivateCardNote(
  cardId: string,
  noteText: string
): Promise<void> {
  await requireAuthUserId();

  const temizNot = noteText.trim();
  if (!temizNot) {
    throw new Error('Yanıt notu boş bırakılamaz.');
  }

  const { error } = await supabase.rpc('upsert_private_card_note', {
    p_card_id: cardId,
    p_note_text: temizNot,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'Yanıt notu kaydedilemedi.');
  }
}

/** İzole kartı kalıcı olarak siler (yalnızca oluşturan kullanıcı). */
export async function deletePrivateCard(cardId: string): Promise<void> {
  await requireAuthUserId();

  const { error } = await supabase.rpc('delete_private_card', {
    p_card_id: cardId,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart silinemedi.');
  }
}

/** İzole kartın kontrol listesini (alt maddeler) günceller. */
export async function updatePrivateCardChecklist(
  cardId: string,
  maddeler: IzoleAltMadde[]
): Promise<void> {
  await requireAuthUserId();

  const temizListe = maddeler
    .map((m) => ({
      baslik: m.baslik.trim(),
      tamamlandi: Boolean(m.tamamlandi),
      mazeret_notu: m.mazeret_notu?.trim() || null,
    }))
    .filter((m) => m.baslik.length > 0);

  const { error } = await supabase.rpc('update_private_card_checklist', {
    p_card_id: cardId,
    p_maddeler: temizListe,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'Kontrol listesi güncellenemedi.');
  }
}

export interface CreateIsolatedCardV2Params {
  template: PrivateCardTemplate;
  title: string;
  content?: Record<string, unknown>;
  targetMemberIds?: string[];
  kapanis?: 'tekil' | 'ikili_mutabakat';
  tutar?: number | null;
  acilMi?: boolean;
}

/**
 * İzole özel kartı dinamik kapanış kuralı, tutar ve acil bayrağıyla oluşturur (`create_isolated_card_v2`).
 */
export async function createIsolatedCardV2(
  params: CreateIsolatedCardV2Params
): Promise<string> {
  await requireAuthUserId();

  const temizBaslik = params.title.trim();
  if (!temizBaslik) {
    throw new Error('Kart başlığı boş bırakılamaz.');
  }

  const hedefUyeler =
    params.template === 'spouse_only' ? [] : params.targetMemberIds ?? [];

  const { data, error } = await izlemeliRpc(
    'personalPrivacyService',
    'create_isolated_card_v2',
    () =>
      supabase.rpc('create_isolated_card_v2', {
        p_template: params.template,
        p_title: temizBaslik,
        p_content: params.content ?? {},
        p_target_member_ids: hedefUyeler,
        p_kapanis: params.kapanis ?? 'tekil',
        p_tutar: params.tutar ?? null,
        p_acil_mi: Boolean(params.acilMi),
      })
  );

  if (error || !data) {
    throw hataMesajiniCevir(error, 'İzole kart oluşturulamadı.');
  }

  return String(data);
}

/** İzole kart üzerinde onay/kapatma/itiraz/yeniden açma aksiyonu yürütür (`private_card_action`). */
export async function privateCardAction(
  cardId: string,
  action: 'complete' | 'confirm' | 'dispute' | 'reopen',
  note?: string | null
): Promise<{ card_id: string; status: string }> {
  await requireAuthUserId();

  const { data, error } = await izlemeliRpc(
    'personalPrivacyService',
    'private_card_action',
    () =>
      supabase.rpc('private_card_action', {
        p_card_id: cardId,
        p_action: action,
        p_note: note?.trim() || null,
      })
  );

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart aksiyonu işlenemedi.');
  }

  const kayit = Array.isArray(data) ? data[0] : data;
  return (kayit as { card_id: string; status: string }) ?? {
    card_id: cardId,
    status: 'active',
  };
}

/** Kullanıcının bireysel özel gruplarını getirir (`list_my_personal_groups`). */
export async function listMyPersonalGroups(): Promise<PersonalGroupRow[]> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('list_my_personal_groups');
  if (error) {
    throw hataMesajiniCevir(error, 'Özel gruplar yüklenemedi.');
  }

  return ((data ?? []) as PersonalGroupRow[]).map((g) => ({
    ...g,
    member_auth_ids: Array.isArray(g.member_auth_ids) ? g.member_auth_ids : [],
  }));
}

/** Yeni bireysel özel grup oluşturur (`create_personal_group`). */
export async function createPersonalGroup(
  name: string,
  memberAuthIds: string[]
): Promise<PersonalGroupRow> {
  await requireAuthUserId();

  const temizAd = name.trim();
  if (!temizAd) {
    throw new Error('Grup adı boş bırakılamaz.');
  }

  const { data, error } = await supabase.rpc('create_personal_group', {
    p_name: temizAd,
    p_member_auth_ids: memberAuthIds,
  });

  const kayit = Array.isArray(data) ? data[0] : data;
  if (error || !kayit) {
    throw hataMesajiniCevir(error, 'Özel grup oluşturulamadı.');
  }

  return kayit as PersonalGroupRow;
}

/** Bireysel özel grubu siler (`delete_personal_group`). */
export async function deletePersonalGroup(groupId: string): Promise<void> {
  await requireAuthUserId();

  const { error } = await supabase.rpc('delete_personal_group', {
    p_group_id: groupId,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'Özel grup silinemedi.');
  }
}

const KART_EKLERI_BUCKET = 'kart-ekleri';

function rastgeleEkDosyaAdi(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 10)}.jpg`;
}

/** İzole karta KVKK onaylı görsel/belge eki yükler ve kaydeder. */
export async function uploadPrivateCardAttachment(params: {
  cardId: string;
  ek: HazirKartEki;
}): Promise<PrivateCardAttachmentRow> {
  await requireAuthUserId();
  const { cardId, ek } = params;
  if (!ek.kvkkOnayli) {
    throw new Error('KVKK onayı olmadan dosya yüklenemez.');
  }

  const dosyaYolu = `private/${cardId}/${rastgeleEkDosyaAdi()}`;
  const arrayBuffer = ek.bytes.buffer.slice(
    ek.bytes.byteOffset,
    ek.bytes.byteOffset + ek.bytes.byteLength
  );

  const { error: yuklemeHatasi } = await supabase.storage
    .from(KART_EKLERI_BUCKET)
    .upload(dosyaYolu, arrayBuffer, {
      contentType: ek.mimeTipi || 'image/jpeg',
      upsert: false,
    });

  if (yuklemeHatasi) {
    throw new Error('Görsel yüklenemedi: ' + yuklemeHatasi.message);
  }

  const { data, error: rpcHatasi } = await izlemeliRpc(
    'personalPrivacyService',
    'private_card_attachment_save',
    () =>
      supabase.rpc('private_card_attachment_save', {
        p_card_id: cardId,
        p_ek_tipi: ek.ekTipi,
        p_dosya_yolu: dosyaYolu,
        p_dosya_boyutu: ek.dosyaBoyutu,
        p_mime_tipi: ek.mimeTipi || 'image/jpeg',
        p_kvkk_onayli: true,
        p_sansur_uygulandi: ek.sansurUygulandi,
      })
  );

  if (rpcHatasi) {
    await supabase.storage
      .from(KART_EKLERI_BUCKET)
      .remove([dosyaYolu])
      .catch((err) => {
        if (__DEV__) {
          console.warn('[personalPrivacyService] Hata sonrası storage silme başarısız:', err);
        }
      });
    throw hataMesajiniCevir(rpcHatasi, 'Görsel eki kaydedilemedi.');
  }

  const satir = Array.isArray(data) ? data[0] : data;
  return satir as PrivateCardAttachmentRow;
}

/** İzole kart eklerini imzalı URL'leriyle listeler (`private_card_attachments_list`). */
export async function listPrivateCardAttachments(
  cardId: string
): Promise<PrivateCardAttachmentRow[]> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('private_card_attachments_list', {
    p_card_id: cardId,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart ekleri yüklenemedi.');
  }

  const kayitlar = (data ?? []) as PrivateCardAttachmentRow[];
  if (kayitlar.length === 0) return [];

  const imzali = await Promise.all(
    kayitlar.map(async (ek) => {
      const { data: urlVerisi, error: urlHata } = await supabase.storage
        .from(KART_EKLERI_BUCKET)
        .createSignedUrl(ek.dosya_yolu, 60 * 30);
      if (urlHata) {
        console.warn('[personalPrivacyService] İmzalı URL hatası:', urlHata.message);
      }
      return {
        ...ek,
        imzali_url: urlVerisi?.signedUrl ?? null,
      };
    })
  );

  return imzali;
}

/** İzole kart ekini DB ve Storage'dan siler (`private_card_attachment_delete`). */
export async function deletePrivateCardAttachment(
  attachmentId: string
): Promise<void> {
  await requireAuthUserId();

  const { data, error } = await supabase.rpc('private_card_attachment_delete', {
    p_attachment_id: attachmentId,
  });

  if (error) {
    throw hataMesajiniCevir(error, 'İzole kart eki silinemedi.');
  }

  if (typeof data === 'string' && data.trim().length > 0) {
    const { error: storageHata } = await supabase.storage
      .from(KART_EKLERI_BUCKET)
      .remove([data]);
    if (storageHata) {
      console.warn('[personalPrivacyService] Storage eki silme uyarısı:', storageHata.message);
    }
  }
}

export const personalPrivacyService = {
  getMyConnectionsWithPrivacy,
  sendConnectionInvite,
  respondToConnectionInvite,
  removeConnection,
  upsertPrivacyControl,
  createIsolatedCard,
  createIsolatedCardV2,
  privateCardAction,
  getMyPrivateCards,
  getPrivateCardNotes,
  togglePrivateCardStatus,
  upsertPrivateCardNote,
  deletePrivateCard,
  updatePrivateCardChecklist,
  createPersonalInvite,
  listMyPersonalInvites,
  revokePersonalInvite,
  previewPersonalInvite,
  redeemPersonalInvite,
  listMyPersonalGroups,
  createPersonalGroup,
  deletePersonalGroup,
  uploadPrivateCardAttachment,
  listPrivateCardAttachments,
  deletePrivateCardAttachment,
};
