import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from '../supabase';
import { BildirimOlayTipi, BildirimVerisi, HedefPushTokenKaydi } from '../types';
import { sessizSaatteMi } from '../utils/helpers';

export const ACIL_KANAL_ID = 'acil-kanal';
export const GENEL_KANAL_ID = 'genel-kanal';
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

let handlerKuruldu = false;

/** Ön plan bildirim davranışını güvenli biçimde bir kez yapılandırır. */
export function bildirimIsleyiciyiKur(): void {
  if (handlerKuruldu || Platform.OS === 'web') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerKuruldu = true;
  } catch (hata) {
    console.warn('[Bildirim] İşleyici kurulamadı:', hata);
  }
}

/** Android için yüksek öncelikli acil ve standart genel bildirim kanallarını oluşturur. */
export async function androidKanallariniHazirla(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ACIL_KANAL_ID, {
      name: 'Acil Bildirimler',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#FF385C',
      sound: 'default',
      enableVibrate: true,
      bypassDnd: true,
    });

    await Notifications.setNotificationChannelAsync(GENEL_KANAL_ID, {
      name: 'Genel Bildirimler',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      enableVibrate: true,
    });
  } catch (hata) {
    console.warn('[Bildirim] Android kanalları hazırlanamadı:', hata);
  }
}

/** Bildirim izni ister ve mümkünse Expo push token'ı döner; hata durumunda null döner. */
export async function bildirimIzniVeTokenAl(): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    bildirimIsleyiciyiKur();
    await androidKanallariniHazirla();

    const mevcutIzin = await Notifications.getPermissionsAsync();
    let sonDurum = mevcutIzin.status;

    if (sonDurum !== 'granted') {
      const istenenIzin = await Notifications.requestPermissionsAsync();
      sonDurum = istenenIzin.status;
    }

    if (sonDurum !== 'granted') {
      return null;
    }

    if (!Device.isDevice) {
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;

    const tokenYaniti = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    return tokenYaniti.data || null;
  } catch (hata) {
    console.warn('[Bildirim] Push token alınamadı (yerel bildirim fallback aktif):', hata);
    return null;
  }
}

/** Kullanıcının aktif cihaz token'ını Supabase'e kaydeder ve token'ı döner. */
export async function kullaniciPushTokeniniKaydet(): Promise<string | null> {
  try {
    const token = await bildirimIzniVeTokenAl();
    if (!token) return null;

    const cihazEtiketi = Device.modelName || Device.deviceName || null;
    const { error } = await supabase.rpc('push_token_kaydet', {
      p_expo_push_token: token,
      p_platform: Platform.OS,
      p_cihaz_etiketi: cihazEtiketi,
    });

    if (error) {
      console.warn('[Bildirim] Token veritabanına kaydedilemedi:', error.message);
      return null;
    }

    return token;
  } catch (hata) {
    console.warn('[Bildirim] Token kayıt sürecinde hata:', hata);
    return null;
  }
}

/** Çıkışta veya devre dışı bırakmada mevcut cihazın (veya tüm cihazların) push token'ını pasife çeker. */
export async function kullaniciPushTokeniniSil(token?: string | null): Promise<void> {
  try {
    const { error } = await supabase.rpc('push_token_sil', {
      p_expo_push_token: token ?? null,
    });
    if (error) {
      console.warn('[Bildirim] Token pasife çekilemedi:', error.message);
    }
  } catch (hata) {
    console.warn('[Bildirim] Token temizleme hatası:', hata);
  }
}

/** Alıcının sessiz saat kuralına göre bildirimin susturulup susturulmayacağını belirler. */
export function aliciSessizSaatteMi(
  alici: Pick<
    HedefPushTokenKaydi,
    | 'sessiz_saat_engelli'
    | 'sessiz_saat_aktif'
    | 'sessiz_baslangic'
    | 'sessiz_bitis'
    | 'hafta_sonu_sessiz'
  >,
  acilMi: boolean
): boolean {
  if (acilMi) return false;
  if (alici.sessiz_saat_engelli) return true;
  return sessizSaatteMi(
    alici.sessiz_saat_aktif,
    alici.sessiz_baslangic,
    alici.sessiz_bitis,
    alici.hafta_sonu_sessiz
  );
}

/** Cihaz içi yerel bildirim gösterir (Expo Go / token yokluğu / test fallback'i). */
export async function yerelBildirimGoster(params: {
  baslik: string;
  mesaj: string;
  acilMi?: boolean;
  veri?: BildirimVerisi;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    bildirimIsleyiciyiKur();
    await androidKanallariniHazirla();

    const acilMi = Boolean(params.acilMi);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.baslik,
        body: params.mesaj,
        data: (params.veri ?? {}) as Record<string, unknown>,
        sound: 'default',
        priority: acilMi
          ? Notifications.AndroidNotificationPriority.MAX
          : Notifications.AndroidNotificationPriority.DEFAULT,
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: acilMi ? ACIL_KANAL_ID : GENEL_KANAL_ID }
          : null,
    });
  } catch (hata) {
    console.warn('[Bildirim] Yerel bildirim gösterilemedi:', hata);
  }
}

function gecerliExpoTokenMu(token: string): boolean {
  return (
    token.startsWith('ExponentPushToken[') ||
    token.startsWith('ExpoPushToken[')
  );
}

/** Hedef kullanıcılara Expo Push API üzerinden bildirim gönderir; ana iş akışını asla engellemez. */
export async function olayBildirimiTetikle(params: {
  hedefKullaniciIdleri?: string[] | null;
  panelId?: string | null;
  baslik: string;
  mesaj: string;
  acilMi?: boolean;
  kartId?: string | null;
  tip?: BildirimOlayTipi;
}): Promise<void> {
  try {
    const acilMi = Boolean(params.acilMi);
    const { data, error } = await supabase.rpc('hedef_push_tokenlarini_getir', {
      p_hedef_kullanici_idleri:
        params.hedefKullaniciIdleri && params.hedefKullaniciIdleri.length > 0
          ? params.hedefKullaniciIdleri
          : null,
      p_panel_id: params.panelId ?? null,
      p_acil_mi: acilMi,
    });

    if (error) {
      console.warn('[Bildirim] Hedef tokenları alınamadı:', error.message);
      return;
    }

    const kayitlar = (data ?? []) as HedefPushTokenKaydi[];
    const gonderilecekTokenlar = Array.from(
      new Set(
        kayitlar
          .filter((k) => !aliciSessizSaatteMi(k, acilMi))
          .map((k) => k.expo_push_token)
          .filter(gecerliExpoTokenMu)
      )
    );

    if (gonderilecekTokenlar.length === 0) {
      return;
    }

    const kanalId = acilMi ? ACIL_KANAL_ID : GENEL_KANAL_ID;
    const bildirimVerisi: BildirimVerisi = {
      kartId: params.kartId ?? null,
      panelId: params.panelId ?? null,
      acilMi,
      tip: params.tip,
    };

    const mesajPaketleri = gonderilecekTokenlar.map((token) => ({
      to: token,
      title: params.baslik,
      body: params.mesaj,
      sound: 'default',
      priority: acilMi ? 'high' : 'default',
      channelId: kanalId,
      data: bildirimVerisi,
    }));

    const yanit = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(mesajPaketleri),
    });

    if (!yanit.ok) {
      console.warn('[Bildirim] Expo Push API yanıt hatası:', yanit.status);
    }
  } catch (hata) {
    console.warn('[Bildirim] Push gönderimi sırasında hata:', hata);
  }
}

/** Bildirime tıklandığında ilgili kart ID'sini güvenli biçimde çıkarır. */
export function bildirimdenKartIdAl(
  response: Notifications.NotificationResponse | null | undefined
): string | null {
  const veri = response?.notification?.request?.content?.data as
    | BildirimVerisi
    | undefined;
  return typeof veri?.kartId === 'string' && veri.kartId.trim()
    ? veri.kartId.trim()
    : null;
}
