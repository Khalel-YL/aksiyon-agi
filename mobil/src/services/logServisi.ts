import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { supabase } from '../supabase';

export type LogSeviyesi = 'info' | 'warn' | 'error';

export interface SistemLogKaydi {
  id: string;
  zaman: string;
  seviye: LogSeviyesi;
  kaynak: string;
  mesaj: string;
  detay?: Record<string, unknown>;
  platform: string;
}

const LOG_DEPOLAMA_ANAHTARI = 'aksiyon_agi_yerel_sistem_loglari_v1';
const MAKSIMUM_YEREL_LOG = 150;
export const YAVAS_RPC_ESIK_MS = 2500;

let yazmaKuyrugu: Promise<void> = Promise.resolve();

function platformEtiketiGetir(): string {
  const surum = Platform.Version != null ? String(Platform.Version) : '';
  return surum ? `${Platform.OS}-${surum}` : Platform.OS;
}

function guvenliDetayTemizle(detay: unknown): Record<string, unknown> | undefined {
  if (!detay || typeof detay !== 'object') {
    return undefined;
  }
  try {
    const serilestirilmis = JSON.stringify(detay);
    if (!serilestirilmis || serilestirilmis === '{}') {
      return undefined;
    }
    const kirpilmis =
      serilestirilmis.length > 2000
        ? { ozet: `${serilestirilmis.slice(0, 1980)}...` }
        : (JSON.parse(serilestirilmis) as Record<string, unknown>);
    return kirpilmis;
  } catch {
    return { not: 'Detay serileştirilemedi' };
  }
}

async function uzakLogGonderSessiz(kayit: SistemLogKaydi): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session?.user) {
      return;
    }
    const { error } = await supabase.rpc('sistem_log_kaydet', {
      p_seviye: kayit.seviye,
      p_kaynak: kayit.kaynak,
      p_mesaj: kayit.mesaj,
      p_detay: kayit.detay ?? {},
      p_platform: kayit.platform,
    });
    if (error && __DEV__) {
      console.warn('[logServisi] Uzak log kaydı gönderilemedi:', error.message);
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[logServisi] Uzak log gönderim istisnası:', err);
    }
  }
}

/**
 * Cihaz içi halka tampona (maksimum 150 kayıt) log ekler.
 * 'warn' ve 'error' seviyelerini arka planda sessizce Supabase sistem_log_kaydet RPC'sine gönderir.
 */
export function logKaydet(
  seviye: LogSeviyesi,
  kaynak: string,
  mesaj: string,
  detay?: Record<string, unknown>
): void {
  const temizKaynak = (kaynak || 'uygulama').trim().slice(0, 120);
  const temizMesaj = (mesaj || 'Bilinmeyen olay').trim().slice(0, 1000);
  const temizDetay = guvenliDetayTemizle(detay);
  const platform = platformEtiketiGetir();

  const yeniKayit: SistemLogKaydi = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    zaman: new Date().toISOString(),
    seviye,
    kaynak: temizKaynak,
    mesaj: temizMesaj,
    ...(temizDetay ? { detay: temizDetay } : {}),
    platform,
  };

  yazmaKuyrugu = yazmaKuyrugu
    .then(async () => {
      try {
        const mevcut = await yerelLoglariGetir();
        const guncel = [yeniKayit, ...mevcut].slice(0, MAKSIMUM_YEREL_LOG);
        await AsyncStorage.setItem(LOG_DEPOLAMA_ANAHTARI, JSON.stringify(guncel));
      } catch (err) {
        if (__DEV__) {
          console.warn('[logServisi] Yerel log yazılamadı:', err);
        }
      }
    })
    .catch(() => {});

  if (seviye === 'warn' || seviye === 'error') {
    void uzakLogGonderSessiz(yeniKayit);
  }
}

export async function yerelLoglariGetir(): Promise<SistemLogKaydi[]> {
  try {
    const ham = await AsyncStorage.getItem(LOG_DEPOLAMA_ANAHTARI);
    if (!ham) {
      return [];
    }
    const parsed = JSON.parse(ham);
    return Array.isArray(parsed) ? (parsed as SistemLogKaydi[]) : [];
  } catch (err) {
    if (__DEV__) {
      console.warn('[logServisi] Yerel loglar okunamadı:', err);
    }
    return [];
  }
}

export async function yerelLoglariTemizle(): Promise<void> {
  try {
    await AsyncStorage.removeItem(LOG_DEPOLAMA_ANAHTARI);
  } catch (err) {
    if (__DEV__) {
      console.warn('[logServisi] Yerel loglar temizlenemedi:', err);
    }
  }
}

export async function logMetniUret(): Promise<string> {
  const kayitlar = await yerelLoglariGetir();
  if (kayitlar.length === 0) {
    return 'Aksiyon Ağı Tanı Kayıtları: Kayıt bulunmuyor.';
  }
  const baslik = `Aksiyon Ağı Tanı Kayıtları (${kayitlar.length} kayıt)\nPlatform: ${platformEtiketiGetir()}\nOluşturulma: ${new Date().toISOString()}\n${'='.repeat(40)}`;
  const satirlar = kayitlar.map((k) => {
    const detayStr = k.detay ? ` | ${JSON.stringify(k.detay)}` : '';
    return `[${k.zaman}] [${k.seviye.toUpperCase()}] [${k.kaynak}] ${k.mesaj}${detayStr}`;
  });
  return `${baslik}\n${satirlar.join('\n')}`;
}

/**
 * RPC çağrısının süresini ve sonucunu izler; hata durumunda 'error',
 * 2500 ms üzerindeki gecikmelerde 'warn' kaydı oluşturur.
 */
export async function izlemeliRpc<T, E extends { message?: string; code?: string }>(
  kaynak: string,
  rpcAdi: string,
  cagri: () => PromiseLike<{ data: T; error: E | null }>
): Promise<{ data: T; error: E | null }> {
  const baslangic = Date.now();
  try {
    const sonuc = await cagri();
    const sureMs = Date.now() - baslangic;
    if (sonuc.error) {
      logKaydet('error', kaynak, `${rpcAdi} RPC hatası: ${sonuc.error.message ?? 'Bilinmeyen hata'}`, {
        rpc: rpcAdi,
        kod: sonuc.error.code,
        sureMs,
      });
    } else if (sureMs > YAVAS_RPC_ESIK_MS) {
      logKaydet('warn', kaynak, `Yavaş RPC çağrısı: ${rpcAdi} (${sureMs} ms)`, {
        rpc: rpcAdi,
        sureMs,
      });
    }
    return sonuc;
  } catch (err: any) {
    const sureMs = Date.now() - baslangic;
    logKaydet('error', kaynak, `${rpcAdi} RPC istisnası: ${err?.message ?? String(err)}`, {
      rpc: rpcAdi,
      sureMs,
    });
    throw err;
  }
}
