import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../supabase';

const KUYRUK_ANAHTARI = 'aksiyon_agi_offline_kuyruk_v1';

export const IZINLI_KUYRUK_RPCLERI = new Set([
  'evrensel_kart_olustur',
  'kart_aksiyon_isle',
  'kart_kismi_ilerleme_ekle',
  'toplu_kart_dagit',
  'finans_hareketi_ekle',
  'finans_hareketi_ters_kayit',
]);

export interface KuyrukIslemKaydi {
  istemciIslemId: string;
  rpcAdi: string;
  payload: Record<string, unknown>;
  olusturulmaZamani: string;
}

export interface IdempotentRpcSonucu<T = any> {
  kuyrugaAlindi: boolean;
  istemciIslemId: string;
  veri?: T;
}

export class RpcIsKuraliHatasi extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'RpcIsKuraliHatasi';
    this.code = code;
  }
}

type KuyrukDinleyici = (bekleyenSayisi: number) => void;
const dinleyiciler = new Set<KuyrukDinleyici>();
let bosaltmaKilidi = false;

export function kuyrukDinleyicisiEkle(dinleyici: KuyrukDinleyici): () => void {
  dinleyiciler.add(dinleyici);
  return () => {
    dinleyiciler.delete(dinleyici);
  };
}

function dinleyicileriBilgilendir(sayi: number) {
  dinleyiciler.forEach((fn) => {
    try {
      fn(sayi);
    } catch (err) {
      console.warn('[offlineKuyruk] Dinleyici hatası:', err);
    }
  });
}

/**
 * Harici paket gerektirmeyen saf TypeScript UUID v4 üreticisi.
 */
export function yeniIslemIdUret(): string {
  const hex = '0123456789abcdef';
  let uuid = '';
  for (let i = 0; i < 36; i += 1) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      uuid += '-';
    } else if (i === 14) {
      uuid += '4';
    } else if (i === 19) {
      const r = Math.floor(Math.random() * 16);
      uuid += hex[(r & 0x3) | 0x8];
    } else {
      uuid += hex[Math.floor(Math.random() * 16)];
    }
  }
  return uuid;
}

const IS_KURALI_KODLARI = new Set([
  'P0001',
  '42501',
  '40001',
  '23505',
  '23503',
  '23514',
  '22P02',
]);

function isKuraliHatasiMi(error: any): boolean {
  if (!error) return false;
  const code = String(error.code ?? '').toUpperCase();
  if (IS_KURALI_KODLARI.has(code)) return true;

  const msg = String(error.message ?? '').toLowerCase();
  if (
    msg.includes('p0001') ||
    msg.includes('42501') ||
    msg.includes('40001') ||
    msg.includes('row-level security') ||
    msg.includes('permission denied') ||
    msg.includes('versiyon') ||
    msg.includes('yetki')
  ) {
    return true;
  }
  return false;
}

function agBaglantiHatasiMi(error: any): boolean {
  if (!error) return false;
  if (isKuraliHatasiMi(error)) return false;

  const msg = String(error.message ?? error ?? '').toLowerCase();
  const status = Number(error.status ?? error.statusCode ?? 0);

  if (status === 0 || status >= 502) {
    if (
      msg.includes('network') ||
      msg.includes('fetch') ||
      msg.includes('timeout') ||
      msg.includes('timed out') ||
      msg.includes('offline') ||
      msg.includes('failed to fetch') ||
      msg.includes('connection') ||
      msg.includes('internet') ||
      status >= 502
    ) {
      return true;
    }
  }

  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network error') ||
    msg.includes('timeout') ||
    msg.includes('aborterror')
  );
}

async function kuyruguOku(): Promise<KuyrukIslemKaydi[]> {
  try {
    const ham = await AsyncStorage.getItem(KUYRUK_ANAHTARI);
    if (!ham) return [];
    const parsed = JSON.parse(ham);
    return Array.isArray(parsed) ? (parsed as KuyrukIslemKaydi[]) : [];
  } catch (err) {
    console.warn('[offlineKuyruk] Kuyruk okunamadı:', err);
    return [];
  }
}

async function kuyrugaYaz(liste: KuyrukIslemKaydi[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KUYRUK_ANAHTARI, JSON.stringify(liste));
    dinleyicileriBilgilendir(liste.length);
  } catch (err) {
    console.warn('[offlineKuyruk] Kuyruk yazılamadı:', err);
  }
}

export async function bekleyenKuyrukSayisiGetir(): Promise<number> {
  const liste = await kuyruguOku();
  return liste.length;
}

export async function kuyruguTemizle(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KUYRUK_ANAHTARI);
    dinleyicileriBilgilendir(0);
  } catch (err) {
    console.warn('[offlineKuyruk] Kuyruk temizlenemedi:', err);
  }
}

/**
 * Önce doğrudan Supabase RPC çağırır; ağ/bağlantı hatasında işlemi AsyncStorage kuyruğuna alır.
 * İş kuralı / yetki / versiyon çakışması hatalarında (P0001, 42501, 40001) kuyruğa atmaz, hatayı fırlatır.
 */
export async function idempotentRpcCalistir<T = any>(
  rpcAdi: string,
  payload: Record<string, unknown>
): Promise<IdempotentRpcSonucu<T>> {
  const istemciIslemId =
    typeof payload.p_istemci_islem_id === 'string' && payload.p_istemci_islem_id
      ? payload.p_istemci_islem_id
      : yeniIslemIdUret();

  const tamPayload: Record<string, unknown> = {
    ...payload,
    p_istemci_islem_id: istemciIslemId,
  };

  try {
    const { data, error } = await supabase.rpc(rpcAdi, tamPayload);

    if (error) {
      if (isKuraliHatasiMi(error)) {
        console.warn(`[offlineKuyruk] İş kuralı hatası (${rpcAdi}):`, error.code, error.message);
        throw new RpcIsKuraliHatasi(
          error.message || 'İşlem gerçekleştirilemedi.',
          error.code
        );
      }

      if (agBaglantiHatasiMi(error)) {
        const mevcut = await kuyruguOku();
        mevcut.push({
          istemciIslemId,
          rpcAdi,
          payload: tamPayload,
          olusturulmaZamani: new Date().toISOString(),
        });
        await kuyrugaYaz(mevcut);
        return { kuyrugaAlindi: true, istemciIslemId };
      }

      console.warn(`[offlineKuyruk] RPC hatası (${rpcAdi}):`, error.code, error.message);
      throw new RpcIsKuraliHatasi(
        error.message || 'İşlem gerçekleştirilemedi.',
        error.code
      );
    }

    return {
      kuyrugaAlindi: false,
      istemciIslemId,
      veri: data as T,
    };
  } catch (err: any) {
    if (err instanceof RpcIsKuraliHatasi) {
      throw err;
    }

    if (agBaglantiHatasiMi(err)) {
      const mevcut = await kuyruguOku();
      const zatenVar = mevcut.some((k) => k.istemciIslemId === istemciIslemId);
      if (!zatenVar) {
        mevcut.push({
          istemciIslemId,
          rpcAdi,
          payload: tamPayload,
          olusturulmaZamani: new Date().toISOString(),
        });
        await kuyrugaYaz(mevcut);
      }
      return { kuyrugaAlindi: true, istemciIslemId };
    }

    console.warn(`[offlineKuyruk] Beklenmeyen RPC istisnası (${rpcAdi}):`, err);
    throw err;
  }
}

/**
 * Bekleyen çevrimdışı işlemleri sırayla Supabase'e gönderir.
 * Başarılı veya `tekrar_islem: true` dönenleri kuyruktan siler.
 */
export async function kuyruguBosalt(): Promise<{
  gonderilen: number;
  kalan: number;
  hatalar: string[];
}> {
  if (bosaltmaKilidi) {
    const kalan = await bekleyenKuyrukSayisiGetir();
    return { gonderilen: 0, kalan, hatalar: [] };
  }

  bosaltmaKilidi = true;
  let gonderilen = 0;
  const hatalar: string[] = [];

  try {
    const liste = await kuyruguOku();
    if (liste.length === 0) {
      dinleyicileriBilgilendir(0);
      return { gonderilen: 0, kalan: 0, hatalar: [] };
    }

    const kalanListe: KuyrukIslemKaydi[] = [];

    for (let i = 0; i < liste.length; i += 1) {
      const islem = liste[i];
      try {
        const { data, error } = await supabase.rpc(islem.rpcAdi, islem.payload);
        if (!error) {
          gonderilen += 1;
          continue;
        }

        const satir = Array.isArray(data) ? data[0] : data;
        if (
          satir &&
          typeof satir === 'object' &&
          'tekrar_islem' in satir &&
          (satir as Record<string, unknown>).tekrar_islem === true
        ) {
          gonderilen += 1;
          continue;
        }

        if (isKuraliHatasiMi(error)) {
          console.warn(
            `[offlineKuyruk] Kuyruk işlemi iş kuralı nedeniyle düşürüldü (${islem.rpcAdi}):`,
            error.message
          );
          hatalar.push(error.message || 'İşlem reddedildi.');
          continue;
        }

        if (agBaglantiHatasiMi(error)) {
          kalanListe.push(...liste.slice(i));
          break;
        }

        kalanListe.push(islem);
      } catch (err: any) {
        if (agBaglantiHatasiMi(err)) {
          kalanListe.push(...liste.slice(i));
          break;
        }
        console.warn('[offlineKuyruk] Kuyruk boşaltma istisnası:', err);
        kalanListe.push(islem);
      }
    }

    await kuyrugaYaz(kalanListe);
    return { gonderilen, kalan: kalanListe.length, hatalar };
  } finally {
    bosaltmaKilidi = false;
  }
}
