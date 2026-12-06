import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from '../supabase';
import { BildirimOlayTipi, BildirimVerisi, HedefPushTokenKaydi } from '../types';
import { sessizSaatteMi } from '../utils/helpers';

export const ACIL_KANAL_ID = 'acil-kanal-v3';
export const GENEL_KANAL_ID = 'genel-kanal-v3';
const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

/**
 * Uygulamaya özel bildirim sesleri tek noktadan yönetilir.
 * Ses dosyaları `mobil/assets/sounds/` altına eklendiğinde ilgili `aktif` alanı `true` yapılarak
 * başka hiçbir dosyaya dokunmadan özel sesler devreye alınabilir.
 */
export const OZEL_SESLER = {
  genel: {
    dosyaAdi: 'genel_bildirim.wav',
    aktif: false,
  },
  acil: {
    dosyaAdi: 'acil_bildirim.wav',
    aktif: false,
  },
} as const;

let handlerKuruldu = false;

export interface BildirimTeshisDurumu {
  aktifMi: boolean;
  etiket: string;
  sebep: string;
  guncellenmeZamani: number;
}

let sonBildirimTeshisi: BildirimTeshisDurumu = {
  aktifMi: false,
  etiket: 'Kontrol Edilmedi',
  sebep: 'Push token durumu henüz kontrol edilmedi.',
  guncellenmeZamani: 0,
};

function bildirimTeshisGuncelle(
  aktifMi: boolean,
  etiket: string,
  sebep: string
): void {
  sonBildirimTeshisi = {
    aktifMi,
    etiket,
    sebep,
    guncellenmeZamani: Date.now(),
  };
}

/** En son push token kayıt / izin teşhis sonucunu döndürür. */
export function bildirimTeshisDurumuGetir(): BildirimTeshisDurumu {
  return sonBildirimTeshisi;
}

/** Acil durum bilgisine göre özel ses dosyasını veya güvenli `'default'` sesini döner. */
export function bildirimSesiGetir(acilMi = false): string {
  const secim = acilMi ? OZEL_SESLER.acil : OZEL_SESLER.genel;
  if (secim.aktif && secim.dosyaAdi.trim().length > 0) {
    return secim.dosyaAdi.trim();
  }
  return 'default';
}

/** Acil durum bilgisine göre Android bildirim kanal ID'sini döner. */
export function kanalIdGetir(acilMi = false): string {
  return acilMi ? ACIL_KANAL_ID : GENEL_KANAL_ID;
}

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
    console.warn('[Bildirim] Ön plan işleyicisi kurulamadı:', hata);
  }
}

/** Android için yüksek öncelikli acil ve genel bildirim kanallarını oluşturur. */
export async function androidKanallariniHazirla(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(ACIL_KANAL_ID, {
      name: 'Acil Bildirimler',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#FF385C',
      sound: bildirimSesiGetir(true),
      enableVibrate: true,
      showBadge: true,
      bypassDnd: true,
    });

    await Notifications.setNotificationChannelAsync(GENEL_KANAL_ID, {
      name: 'Genel Bildirimler',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 200, 100, 200],
      sound: bildirimSesiGetir(false),
      enableVibrate: true,
      showBadge: true,
    });
  } catch (hata) {
    console.warn('[Bildirim] Android kanalları hazırlanamadı:', hata);
  }
}

/** Bildirim izni ister ve mümkünse Expo push token'ı döner; hata durumunda null döner. */
export async function bildirimIzniVeTokenAl(): Promise<string | null> {
  if (Platform.OS === 'web') {
    bildirimTeshisGuncelle(false, 'Web Ortamı', 'Web tarayıcısında mobil push desteklenmiyor.');
    return null;
  }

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
      if (__DEV__) {
        console.info('[Bildirim] Bildirim izni verilmedi:', sonDurum);
      }
      bildirimTeshisGuncelle(
        false,
        'Bildirim İzni Kapalı',
        'Cihaz ayarlarından bildirim iznini açmanız gerekiyor.'
      );
      return null;
    }

    if (!Device.isDevice) {
      if (__DEV__) {
        console.info('[Bildirim] Fiziksel cihaz olmadığı için uzaktan push token atlandı.');
      }
      bildirimTeshisGuncelle(
        false,
        'Simülatör / Emülatör',
        'Uzaktan push token yalnızca fiziksel cihazlarda alınabilir.'
      );
      return null;
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId;

    const tokenYaniti = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const sonucToken = tokenYaniti.data || null;
    if (sonucToken && __DEV__) {
      console.info('[Bildirim] Expo push token alındı.');
    }

    if (!sonucToken) {
      if (Platform.OS === 'android') {
        console.warn(
          '[Bildirim] Android fiziksel cihazda Expo push token boş döndü (FCM / google-services.json yapılandırması eksik olabilir).'
        );
        bildirimTeshisGuncelle(
          false,
          'Android FCM (google-services.json) Eksik',
          'Android cihazda uzaktan push token için Firebase FCM yapılandırması gerekli.'
        );
      } else {
        bildirimTeshisGuncelle(
          false,
          'Push Token Alınamadı',
          'Expo push token boş döndü.'
        );
      }
    }
    return sonucToken;
  } catch (hata: any) {
    console.warn(
      Platform.OS === 'android'
        ? '[Bildirim] Android push token alınamadı (FCM eksikliği veya izin reddi):'
        : '[Bildirim] Push token alınamadı (yerel bildirim fallback aktif):',
      hata
    );
    const hamMesaj = String(hata?.message ?? hata ?? '').toLowerCase();
    if (
      Platform.OS === 'android' &&
      (hamMesaj.includes('fcm') ||
        hamMesaj.includes('firebase') ||
        hamMesaj.includes('google-services') ||
        hamMesaj.includes('default firebaseapp'))
    ) {
      bildirimTeshisGuncelle(
        false,
        'Android FCM (google-services.json) Eksik',
        'Firebase FCM yapılandırması olmadığı için Android push token alınamadı.'
      );
    } else {
      bildirimTeshisGuncelle(
        false,
        'Push Token Alınamadı',
        Platform.OS === 'android'
          ? 'Android push token alınamadı (FCM yapılandırması veya ağ hatası).'
          : 'Push token alınamadı (yerel bildirim fallback aktif).'
      );
    }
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
      bildirimTeshisGuncelle(
        false,
        'Token Kaydedilemedi',
        'Token alındı ancak sunucuya kaydedilemedi.'
      );
      return null;
    }

    bildirimTeshisGuncelle(
      true,
      'Aktif (Push Token Kayıtlı)',
      `${Platform.OS === 'ios' ? 'iOS' : 'Android'} cihaz bildirimleri aktif.`
    );

    if (__DEV__) {
      console.info('[Bildirim] Push token veritabanına kaydedildi.');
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
    } else if (__DEV__) {
      console.info('[Bildirim] Push token pasife çekildi.');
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
        sound: bildirimSesiGetir(acilMi),
        priority: acilMi
          ? Notifications.AndroidNotificationPriority.MAX
          : Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: kanalIdGetir(acilMi) }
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

async function expoPushPaketleriniGonder(
  kayitlar: HedefPushTokenKaydi[],
  params: {
    baslik: string;
    mesaj: string;
    acilMi?: boolean;
    veri: BildirimVerisi;
  }
): Promise<void> {
  const acilMi = Boolean(params.acilMi);
  let sessizAtlananSayisi = 0;

  const uygunKayitlar = kayitlar.filter((k) => {
    if (aliciSessizSaatteMi(k, acilMi)) {
      sessizAtlananSayisi += 1;
      return false;
    }
    return true;
  });

  if (sessizAtlananSayisi > 0 && __DEV__) {
    console.info(
      `[Bildirim] Sessiz saat nedeniyle ${sessizAtlananSayisi} alıcı atlandı.`
    );
  }

  const gonderilecekTokenlar = Array.from(
    new Set(
      uygunKayitlar
        .map((k) => k.expo_push_token)
        .filter(gecerliExpoTokenMu)
    )
  );

  if (gonderilecekTokenlar.length === 0) {
    if (__DEV__) {
      console.info(
        '[Bildirim] Gönderilecek aktif uzaktan push tokenı bulunamadı; ana akış kesilmeden devam ediyor.'
      );
    }
    return;
  }

  const kanalId = kanalIdGetir(acilMi);
  const ses = bildirimSesiGetir(acilMi);

  const mesajPaketleri = gonderilecekTokenlar.map((token) => ({
    to: token,
    title: params.baslik,
    body: params.mesaj,
    sound: ses,
    priority: 'high' as const,
    channelId: kanalId,
    data: params.veri,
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
    return;
  }

  const yanitVerisi = (await yanit.json().catch(() => null)) as {
    data?: Array<{
      status?: string;
      message?: string;
      details?: { error?: string };
    }>;
  } | null;

  if (Array.isArray(yanitVerisi?.data)) {
    for (const bilet of yanitVerisi.data) {
      if (bilet?.status === 'error') {
        console.warn('[Bildirim] Expo Push teslimat hatası:', {
          message: bilet.message,
          error: bilet.details?.error,
        });
      }
    }
  }

  if (__DEV__) {
    console.info(
      `[Bildirim] ${gonderilecekTokenlar.length} hedef cihaza push gönderildi (kanal: ${kanalId}, ses: ${ses}).`
    );
  }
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

    await expoPushPaketleriniGonder((data ?? []) as HedefPushTokenKaydi[], {
      baslik: params.baslik,
      mesaj: params.mesaj,
      acilMi,
      veri: {
        kartId: params.kartId ?? null,
        panelId: params.panelId ?? null,
        acilMi,
        tip: params.tip,
      },
    });
  } catch (hata) {
    console.warn('[Bildirim] Push gönderimi sırasında hata:', hata);
  }
}

/** İzole kart taraflarına Expo Push API üzerinden bildirim gönderir; mahremiyet ve sessiz saati korur. */
export async function izoleKartBildirimiTetikle(params: {
  izoleKartId: string;
  baslik: string;
  mesaj: string;
  tip?: BildirimOlayTipi;
}): Promise<void> {
  try {
    const { data, error } = await supabase.rpc(
      'izole_kart_push_tokenlarini_getir',
      {
        p_card_id: params.izoleKartId,
      }
    );

    if (error) {
      console.warn(
        '[Bildirim] İzole kart hedef tokenları alınamadı:',
        error.message
      );
      return;
    }

    await expoPushPaketleriniGonder((data ?? []) as HedefPushTokenKaydi[], {
      baslik: params.baslik,
      mesaj: params.mesaj,
      acilMi: false,
      veri: {
        izoleKartId: params.izoleKartId,
        acilMi: false,
        tip: params.tip ?? 'izole_kart',
      },
    });
  } catch (hata) {
    console.warn('[Bildirim] İzole kart push gönderimi sırasında hata:', hata);
  }
}

/** Bildirime tıklandığında ilgili normal veya izole kart ID'sini güvenli biçimde çıkarır. */
export function bildirimdenHedefAl(
  response: Notifications.NotificationResponse | null | undefined
): { kartId: string | null; izoleKartId: string | null } {
  const veri = response?.notification?.request?.content?.data as
    | BildirimVerisi
    | undefined;
  const kartId =
    typeof veri?.kartId === 'string' && veri.kartId.trim()
      ? veri.kartId.trim()
      : null;
  const izoleKartId =
    typeof veri?.izoleKartId === 'string' && veri.izoleKartId.trim()
      ? veri.izoleKartId.trim()
      : null;
  return { kartId, izoleKartId };
}

/** Bildirime tıklandığında ilgili kart ID'sini güvenli biçimde çıkarır. */
export function bildirimdenKartIdAl(
  response: Notifications.NotificationResponse | null | undefined
): string | null {
  return bildirimdenHedefAl(response).kartId;
}
