import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { supabase } from '../supabase';
import { ArketipTipi } from '../types';
import { misafirKartLinkiUret } from '../utils/helpers';
import { yeniIslemIdUret } from './offlineKuyrukServisi';
import {
  portalHashUret,
  yerelYedekCoz,
  yerelYedekSifrele,
} from './yerelYedekServisi';

export interface YerelKisi {
  id: string;
  adSoyad: string;
  telefon: string;
  etiket?: string;
  grupAdi?: string;
  olusturulmaTarihi: string;
}

export interface YerelMisafirEslesme {
  kartId: string;
  topluDagitimId?: string;
  panelId: string;
  baslik: string;
  tutar?: number | null;
  yerelAd: string;
  yerelTelefon: string;
  yerelEtiket?: string;
  misafirErisimKodu: string;
  whatsappGonderildi: boolean;
  gonderimZamani?: string;
  olusturulmaTarihi: string;
}

export interface TopluListeAyristirmaSonucu {
  kisiler: Array<{
    adSoyad: string;
    telefon: string;
    etiket?: string;
  }>;
  atlananSatirSayisi: number;
  mukerrerSayisi: number;
  toplamSatirSayisi: number;
}

export interface TopluMisafirKartOlusturGirdisi {
  panelId: string;
  baslik: string;
  arketip?: ArketipTipi;
  maliKritik?: boolean;
  tutar?: number | null;
  paraBirimi?: string;
  aciklama?: string | null;
  ozelAlanlar?: Record<string, unknown> | null;
  vadeTarihi?: string | null;
  aliciEtiketleri: string[];
  altMaddeler?: string[] | null;
  istemciIslemId?: string | null;
  portalAktif?: boolean;
  portalHashleri?: string[] | null;
}

export interface TopluMisafirKartSonucSatiri {
  sira: number;
  kart_id: string;
  toplu_dagitim_id: string;
  misafir_erisim_kodu: string;
  alici_etiketi: string;
}

const REHBER_ANAHTAR_ONEKI = 'aksiyon_agi_yerel_rehber_v1';
const ESLESME_ANAHTAR_ONEKI = 'aksiyon_agi_yerel_misafir_eslesme_v1';

let aktifKullaniciKapsami: string | null = null;
let eslesmeOnbellegi: YerelMisafirEslesme[] | null = null;
const eslesmeDinleyicileri = new Set<() => void>();

function eslesmeDinleyicileriniTetikle(): void {
  eslesmeDinleyicileri.forEach((fn) => {
    try {
      fn();
    } catch (err) {
      console.warn('[yerelRehber] Dinleyici hatası:', err);
    }
  });
}

export function yerelEslesmeDegisimDinle(dinleyici: () => void): () => void {
  eslesmeDinleyicileri.add(dinleyici);
  return () => {
    eslesmeDinleyicileri.delete(dinleyici);
  };
}

export function yerelRehberKullaniciKapsamiAyarla(
  kullaniciId: string | null
): void {
  const yeniKapsam = kullaniciId?.trim() || null;
  if (aktifKullaniciKapsami !== yeniKapsam) {
    aktifKullaniciKapsami = yeniKapsam;
    eslesmeOnbellegi = null;
    eslesmeDinleyicileriniTetikle();
  }
}

export function yerelRehberOnbelleginiSifirla(): void {
  eslesmeOnbellegi = null;
  eslesmeDinleyicileriniTetikle();
}

function rehberDepoAnahtari(panelId: string): string {
  const kapsam = aktifKullaniciKapsami ? `${aktifKullaniciKapsami}:` : '';
  return `${REHBER_ANAHTAR_ONEKI}:${kapsam}${panelId}`;
}

function eslesmeDepoAnahtari(): string {
  return aktifKullaniciKapsami
    ? `${ESLESME_ANAHTAR_ONEKI}:${aktifKullaniciKapsami}`
    : ESLESME_ANAHTAR_ONEKI;
}

/**
 * Türkiye GSM numarasını `05XXXXXXXXX` formatına normalize eder.
 * Geçerli 10 haneli `5XXXXXXXXX` GSM kalıbı yoksa null döner.
 */
export function telefonNormalizeEtTr(ham?: string | null): string | null {
  if (!ham) return null;
  const rakamlar = ham.replace(/\D/g, '');
  if (!rakamlar) return null;

  let onHane = '';
  if (rakamlar.length === 10 && rakamlar.startsWith('5')) {
    onHane = rakamlar;
  } else if (rakamlar.length === 11 && rakamlar.startsWith('05')) {
    onHane = rakamlar.slice(1);
  } else if (rakamlar.length === 12 && rakamlar.startsWith('905')) {
    onHane = rakamlar.slice(2);
  } else if (rakamlar.length === 13 && rakamlar.startsWith('0905')) {
    onHane = rakamlar.slice(3);
  } else if (rakamlar.length === 14 && rakamlar.startsWith('00905')) {
    onHane = rakamlar.slice(4);
  } else if (rakamlar.length >= 10) {
    const son10 = rakamlar.slice(-10);
    if (son10.startsWith('5')) {
      onHane = son10;
    }
  }

  if (!/^5\d{9}$/.test(onHane)) return null;
  return `0${onHane}`;
}

export function telefonWhatsappBicimi(telefon?: string | null): string | null {
  const norm = telefonNormalizeEtTr(telefon);
  if (!norm) return null;
  return `90${norm.slice(1)}`;
}

export function telefonGosterimBicimi(
  telefon?: string | null,
  maskeli = false
): string {
  const norm = telefonNormalizeEtTr(telefon);
  if (!norm) return (telefon ?? '').trim();
  if (maskeli) {
    return `${norm.slice(0, 4)} *** ** ${norm.slice(9, 11)}`;
  }
  return `${norm.slice(0, 4)} ${norm.slice(4, 7)} ${norm.slice(7, 9)} ${norm.slice(9, 11)}`;
}

const TELEFON_ADAY_DESENI =
  /(?:\+?90|0090|0)?\s*\(?\s*5\d{2}\s*\)?[\s.\-]*\d{3}[\s.\-]*\d{2}[\s.\-]*\d{2}/g;

function metindenTelefonVeKalanAyir(metin: string): {
  telefon: string | null;
  kalanMetin: string;
} {
  const eslesmeler = metin.match(TELEFON_ADAY_DESENI) ?? [];
  for (const aday of eslesmeler) {
    const norm = telefonNormalizeEtTr(aday);
    if (norm) {
      const kalan = metin
        .replace(aday, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return { telefon: norm, kalanMetin: kalan };
    }
  }
  return { telefon: null, kalanMetin: metin.trim() };
}

/**
 * Excel (TAB), CSV (`,` / `;`) veya düz satırları ayrıştırır,
 * Türkçe GSM formatlarını normalize eder ve mükerrerleri tekilleştirir.
 */
export function topluListeAyristir(
  hamMetin: string
): TopluListeAyristirmaSonucu {
  const satirlar = (hamMetin ?? '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const kisiler: TopluListeAyristirmaSonucu['kisiler'] = [];
  const gorulenTelefonlar = new Set<string>();
  let atlananSatirSayisi = 0;
  let mukerrerSayisi = 0;

  for (const satir of satirlar) {
    let parcalar: string[] | null = null;
    if (satir.includes('\t')) {
      parcalar = satir.split('\t').map((p) => p.trim()).filter(Boolean);
    } else if (satir.includes(';')) {
      parcalar = satir.split(';').map((p) => p.trim()).filter(Boolean);
    } else if (satir.includes(',')) {
      parcalar = satir.split(',').map((p) => p.trim()).filter(Boolean);
    }

    let telefon: string | null = null;
    let adSoyad = '';
    let etiket = '';

    if (parcalar && parcalar.length >= 2) {
      const telIndeksi = parcalar.findIndex(
        (p) => telefonNormalizeEtTr(p) !== null
      );
      if (telIndeksi >= 0) {
        telefon = telefonNormalizeEtTr(parcalar[telIndeksi]);
        const digerleri = parcalar.filter((_, idx) => idx !== telIndeksi);
        adSoyad = (digerleri[0] ?? '').trim();
        etiket = digerleri.slice(1).join(' ').trim();
      }
    }

    if (!telefon) {
      const duzSonuc = metindenTelefonVeKalanAyir(satir);
      telefon = duzSonuc.telefon;
      if (telefon) {
        const ayrilmis = duzSonuc.kalanMetin
          .split(/\s*[-–|•]\s*/)
          .map((x) => x.trim())
          .filter(Boolean);
        if (ayrilmis.length >= 2) {
          adSoyad = ayrilmis[0];
          etiket = ayrilmis.slice(1).join(' ');
        } else {
          const kelimeler = duzSonuc.kalanMetin.split(/\s+/).filter(Boolean);
          const etiketBaslangicIdx = kelimeler.findIndex((k, idx) =>
            idx >= 1 &&
            /^(daire|no|kat|blok|dükkan|dukkan|müşteri|musteri|veli|birim|#\d+)/i.test(
              k
            )
          );
          if (etiketBaslangicIdx > 0) {
            adSoyad = kelimeler.slice(0, etiketBaslangicIdx).join(' ');
            etiket = kelimeler.slice(etiketBaslangicIdx).join(' ');
          } else {
            adSoyad = duzSonuc.kalanMetin;
          }
        }
      }
    }

    if (!telefon) {
      atlananSatirSayisi += 1;
      continue;
    }

    if (gorulenTelefonlar.has(telefon)) {
      mukerrerSayisi += 1;
      continue;
    }

    gorulenTelefonlar.add(telefon);
    const temizAd = adSoyad.replace(/^["']|["']$/g, '').trim() || `Kişi ${kisiler.length + 1}`;
    const temizEtiket = etiket.replace(/^["']|["']$/g, '').trim();

    kisiler.push({
      adSoyad: temizAd,
      telefon,
      ...(temizEtiket ? { etiket: temizEtiket } : {}),
    });
  }

  return {
    kisiler,
    atlananSatirSayisi,
    mukerrerSayisi,
    toplamSatirSayisi: satirlar.length,
  };
}

export async function numaraliWhatsappMesajiGonder(
  telefon: string,
  mesaj: string
): Promise<boolean> {
  const wpTel = telefonWhatsappBicimi(telefon);
  const encodedMesaj = encodeURIComponent(mesaj);
  const query = wpTel
    ? `phone=${encodeURIComponent(wpTel)}&text=${encodedMesaj}`
    : `text=${encodedMesaj}`;
  const wpUrl = `whatsapp://send?${query}`;
  const webUrl = wpTel
    ? `https://wa.me/${encodeURIComponent(wpTel)}?text=${encodedMesaj}`
    : `https://wa.me/?text=${encodedMesaj}`;

  try {
    const destekli = await Linking.canOpenURL(wpUrl).catch(() => false);
    if (destekli) {
      await Linking.openURL(wpUrl);
      return true;
    }
    await Linking.openURL(webUrl);
    return true;
  } catch (err) {
    console.warn('[yerelRehber] Numaralı WhatsApp açılamadı:', err);
    return false;
  }
}

export function dagitimCsvMetniUret(
  eslesmeler: YerelMisafirEslesme[]
): string {
  const temizHucre = (deger?: string | number | null): string => {
    const metin = String(deger ?? '')
      .replace(/[\r\n;]+/g, ' ')
      .trim();
    return metin;
  };
  const baslikSatiri =
    'Ad Soyad;Telefon;Etiket;Tutar;Kişiye Özel Web Kartı Linki';
  const veriSatirlari = eslesmeler.map((e) => {
    const link = misafirKartLinkiUret(e.misafirErisimKodu);
    const tutarStr =
      e.tutar !== null && e.tutar !== undefined ? String(e.tutar) : '';
    return [
      temizHucre(e.yerelAd),
      temizHucre(e.yerelTelefon),
      temizHucre(e.yerelEtiket),
      temizHucre(tutarStr),
      temizHucre(link),
    ].join(';');
  });
  return [baslikSatiri, ...veriSatirlari].join('\n');
}

export async function yerelKisileriGetir(
  panelId: string
): Promise<YerelKisi[]> {
  if (!panelId) return [];
  try {
    const ham = await AsyncStorage.getItem(rehberDepoAnahtari(panelId));
    if (!ham) return [];
    const parsed = JSON.parse(ham) as unknown;
    return Array.isArray(parsed) ? (parsed as YerelKisi[]) : [];
  } catch (err) {
    console.warn('[yerelRehber] Kişiler okunamadı:', err);
    return [];
  }
}

async function yerelKisileriYaz(
  panelId: string,
  kisiler: YerelKisi[]
): Promise<void> {
  await AsyncStorage.setItem(
    rehberDepoAnahtari(panelId),
    JSON.stringify(kisiler)
  );
}

export async function yerelKisiEkleVeyaGuncelle(
  panelId: string,
  kayitlar: Array<{
    adSoyad: string;
    telefon: string;
    etiket?: string;
    grupAdi?: string;
  }>
): Promise<YerelKisi[]> {
  if (!panelId) return [];
  const mevcut = await yerelKisileriGetir(panelId);
  const harita = new Map<string, YerelKisi>();

  for (const k of mevcut) {
    const norm = telefonNormalizeEtTr(k.telefon) ?? k.telefon;
    harita.set(norm, k);
  }

  const simdi = new Date().toISOString();
  for (const girdi of kayitlar) {
    const normTel = telefonNormalizeEtTr(girdi.telefon);
    if (!normTel) continue;
    const varOlan = harita.get(normTel);
    const temizAd = girdi.adSoyad.trim() || varOlan?.adSoyad || 'Kişi';
    const temizEtiket = girdi.etiket?.trim() || varOlan?.etiket;
    const temizGrup = girdi.grupAdi?.trim() || varOlan?.grupAdi;

    harita.set(normTel, {
      id: varOlan?.id ?? `yk-${yeniIslemIdUret()}`,
      adSoyad: temizAd,
      telefon: normTel,
      ...(temizEtiket ? { etiket: temizEtiket } : {}),
      ...(temizGrup ? { grupAdi: temizGrup } : {}),
      olusturulmaTarihi: varOlan?.olusturulmaTarihi ?? simdi,
    });
  }

  const guncel = Array.from(harita.values()).sort((a, b) =>
    a.adSoyad.localeCompare(b.adSoyad, 'tr')
  );
  await yerelKisileriYaz(panelId, guncel);
  return guncel;
}

export async function yerelKisiSil(
  panelId: string,
  kisiId: string
): Promise<YerelKisi[]> {
  const mevcut = await yerelKisileriGetir(panelId);
  const guncel = mevcut.filter((k) => k.id !== kisiId);
  await yerelKisileriYaz(panelId, guncel);
  return guncel;
}

export async function yerelKisiGrupGuncelle(
  panelId: string,
  kisiId: string,
  grupAdi?: string
): Promise<YerelKisi[]> {
  const mevcut = await yerelKisileriGetir(panelId);
  const temizGrup = grupAdi?.trim();
  const guncel = mevcut.map((k) => {
    if (k.id !== kisiId) return k;
    const kopya: YerelKisi = { ...k };
    if (temizGrup) {
      kopya.grupAdi = temizGrup;
    } else {
      delete kopya.grupAdi;
    }
    return kopya;
  });
  await yerelKisileriYaz(panelId, guncel);
  return guncel;
}

export async function yerelMisafirEslesmeleriGetir(): Promise<
  YerelMisafirEslesme[]
> {
  if (eslesmeOnbellegi) return eslesmeOnbellegi;
  try {
    const ham = await AsyncStorage.getItem(eslesmeDepoAnahtari());
    if (!ham) {
      eslesmeOnbellegi = [];
      return [];
    }
    const parsed = JSON.parse(ham) as unknown;
    eslesmeOnbellegi = Array.isArray(parsed)
      ? (parsed as YerelMisafirEslesme[])
      : [];
    return eslesmeOnbellegi;
  } catch (err) {
    console.warn('[yerelRehber] Eşleşmeler okunamadı:', err);
    eslesmeOnbellegi = [];
    return [];
  }
}

async function yerelMisafirEslesmeleriYaz(
  liste: YerelMisafirEslesme[]
): Promise<void> {
  eslesmeOnbellegi = liste;
  await AsyncStorage.setItem(eslesmeDepoAnahtari(), JSON.stringify(liste));
  eslesmeDinleyicileriniTetikle();
}

export async function yerelMisafirEslesmeleriKaydet(
  yeniKayitlar: YerelMisafirEslesme[]
): Promise<YerelMisafirEslesme[]> {
  if (yeniKayitlar.length === 0) {
    return yerelMisafirEslesmeleriGetir();
  }
  const mevcut = await yerelMisafirEslesmeleriGetir();
  const harita = new Map<string, YerelMisafirEslesme>();
  for (const e of mevcut) {
    harita.set(e.kartId, e);
  }
  for (const yeni of yeniKayitlar) {
    harita.set(yeni.kartId, yeni);
  }
  const guncel = Array.from(harita.values()).sort(
    (a, b) =>
      new Date(b.olusturulmaTarihi).getTime() -
      new Date(a.olusturulmaTarihi).getTime()
  );
  await yerelMisafirEslesmeleriYaz(guncel);
  return guncel;
}

export async function yerelMisafirWhatsappIsaretle(
  kartId: string,
  gonderildi = true
): Promise<YerelMisafirEslesme[]> {
  const mevcut = await yerelMisafirEslesmeleriGetir();
  const simdi = new Date().toISOString();
  const guncel = mevcut.map((e) =>
    e.kartId === kartId
      ? {
          ...e,
          whatsappGonderildi: gonderildi,
          gonderimZamani: gonderildi ? simdi : undefined,
        }
      : e
  );
  await yerelMisafirEslesmeleriYaz(guncel);
  return guncel;
}

export async function yerelMisafirEslesmesiBul(
  kartId: string
): Promise<YerelMisafirEslesme | null> {
  const liste = await yerelMisafirEslesmeleriGetir();
  return liste.find((e) => e.kartId === kartId) ?? null;
}

export async function yerelMisafirEslesmeHaritasiGetir(): Promise<
  Record<string, YerelMisafirEslesme>
> {
  const liste = await yerelMisafirEslesmeleriGetir();
  const harita: Record<string, YerelMisafirEslesme> = {};
  for (const e of liste) {
    harita[e.kartId] = e;
  }
  return harita;
}

function anonimEtikettenTelefonAyikla(ham: string, sira: number): string {
  const temiz = ham.replace(TELEFON_ADAY_DESENI, '').replace(/\s+/g, ' ').trim();
  const rakamsiz = temiz.replace(/\+?90\s*\d{10}|\b0?5\d{9}\b/g, '').trim();
  return rakamsiz || `Alıcı #${sira}`;
}

/**
 * KVKK Sıfır Sunucu Verisi RPC Çağrısı:
 * Sunucuya YALNIZCA anonim alıcı etiketleri gider; hiçbir telefon numarası parametre olarak gönderilmez.
 */
export async function topluMisafirKartOlusturRpc(
  girdi: TopluMisafirKartOlusturGirdisi
): Promise<TopluMisafirKartSonucSatiri[]> {
  const guvenliEtiketler = girdi.aliciEtiketleri.map((etiket, idx) =>
    anonimEtikettenTelefonAyikla(etiket, idx + 1)
  );
  if (guvenliEtiketler.length === 0) {
    throw new Error('En az bir alıcı seçiniz.');
  }

  const temizMaddeler =
    girdi.altMaddeler
      ?.map((m) => m.trim())
      .filter(Boolean) ?? null;

  const { data, error } = await supabase.rpc('toplu_misafir_kart_olustur', {
    p_panel_id: girdi.panelId,
    p_baslik: girdi.baslik.trim(),
    p_arketip: girdi.arketip ?? 'transfer_deger',
    p_mali_kritik: Boolean(girdi.maliKritik),
    p_tutar: girdi.tutar ?? null,
    p_para_birimi: girdi.paraBirimi ?? 'TRY',
    p_aciklama: girdi.aciklama?.trim() || null,
    p_ozel_alanlar: girdi.ozelAlanlar ?? {},
    p_vade_tarihi: girdi.vadeTarihi?.trim() || null,
    p_alici_etiketleri: guvenliEtiketler,
    p_alt_maddeler:
      temizMaddeler && temizMaddeler.length > 0 ? temizMaddeler : null,
    p_istemci_islem_id: girdi.istemciIslemId ?? yeniIslemIdUret(),
    p_portal_aktif: Boolean(girdi.portalAktif),
    p_portal_hashleri: girdi.portalAktif ? girdi.portalHashleri ?? null : null,
  });

  if (error) {
    console.warn('[yerelRehber] toplu_misafir_kart_olustur hatası:', error.message);
    throw new Error(error.message);
  }

  return Array.isArray(data) ? (data as TopluMisafirKartSonucSatiri[]) : [];
}

export async function topluMisafirDagitimOlusturVeKaydet(params: {
  panelId: string;
  baslik: string;
  arketip: ArketipTipi;
  maliKritik: boolean;
  tutar: number | null;
  paraBirimi?: string;
  aciklama?: string | null;
  ozelAlanlar?: Record<string, unknown> | null;
  vadeTarihi?: string | null;
  seciliKisiler: YerelKisi[];
  altMaddeler?: string[] | null;
  portalAktif?: boolean;
  portalKodu?: string | null;
}): Promise<{
  topluDagitimId: string;
  eslesmeler: YerelMisafirEslesme[];
}> {
  const anonimEtiketler = params.seciliKisiler.map(
    (k, idx) => k.etiket?.trim() || `Alıcı #${idx + 1}`
  );
  const portalAcik = Boolean(params.portalAktif && params.portalKodu);
  const portalHashleri = portalAcik
    ? params.seciliKisiler.map((k, idx) =>
        portalHashUret(
          params.portalKodu ?? '',
          k.telefon,
          anonimEtiketler[idx]
        )
      )
    : null;
  const sonuclar = await topluMisafirKartOlusturRpc({
    panelId: params.panelId,
    baslik: params.baslik,
    arketip: params.arketip,
    maliKritik: params.maliKritik,
    tutar: params.tutar,
    paraBirimi: params.paraBirimi ?? 'TRY',
    aciklama: params.aciklama ?? null,
    ozelAlanlar: params.ozelAlanlar ?? {},
    vadeTarihi: params.vadeTarihi ?? null,
    aliciEtiketleri: anonimEtiketler,
    altMaddeler: params.altMaddeler ?? null,
    portalAktif: portalAcik,
    portalHashleri,
  });

  const simdiIso = new Date().toISOString();
  const eslesmeler: YerelMisafirEslesme[] = [];
  for (const satir of sonuclar) {
    const kisi = params.seciliKisiler[satir.sira - 1];
    if (!kisi) continue;
    eslesmeler.push({
      kartId: satir.kart_id,
      topluDagitimId: satir.toplu_dagitim_id,
      panelId: params.panelId,
      baslik: params.baslik.trim(),
      tutar: params.tutar,
      yerelAd: kisi.adSoyad,
      yerelTelefon: kisi.telefon,
      yerelEtiket: kisi.etiket || satir.alici_etiketi,
      misafirErisimKodu: satir.misafir_erisim_kodu,
      whatsappGonderildi: false,
      olusturulmaTarihi: simdiIso,
    });
  }

  await yerelMisafirEslesmeleriKaydet(eslesmeler);
  const topluDagitimId =
    sonuclar[0]?.toplu_dagitim_id ?? eslesmeler[0]?.topluDagitimId ?? '';
  return { topluDagitimId, eslesmeler };
}

interface YerelYedekPaketi {
  v: 1;
  panelId?: string;
  kisiler: YerelKisi[];
  eslesmeler: YerelMisafirEslesme[];
}

export async function yerelRehberYedekOlustur(
  panelId: string,
  parola: string
): Promise<{ sifreliMetin: string; kisiSayisi: number; eslesmeSayisi: number }> {
  const [kisiler, tumEslesmeler] = await Promise.all([
    yerelKisileriGetir(panelId),
    yerelMisafirEslesmeleriGetir(),
  ]);
  const panelEslesmeleri = tumEslesmeler.filter((e: YerelMisafirEslesme) => e.panelId === panelId);
  const paket: YerelYedekPaketi = {
    v: 1,
    panelId,
    kisiler,
    eslesmeler: panelEslesmeleri,
  };
  return {
    sifreliMetin: yerelYedekSifrele(paket, parola),
    kisiSayisi: kisiler.length,
    eslesmeSayisi: panelEslesmeleri.length,
  };
}

export async function yerelRehberYedektenGeriYukle(
  panelId: string,
  yedekMetni: string,
  parola: string
): Promise<{ eklenenKisi: number; eklenenEslesme: number }> {
  const cozulmus = yerelYedekCoz<YerelYedekPaketi>(yedekMetni, parola);
  const gelenKisiler = Array.isArray(cozulmus?.kisiler) ? cozulmus.kisiler : [];
  const gelenEslesmeler = Array.isArray(cozulmus?.eslesmeler)
    ? cozulmus.eslesmeler
    : [];

  let eklenenKisi = 0;
  if (gelenKisiler.length > 0) {
    const mevcutKisiler = await yerelKisileriGetir(panelId);
    const oncekiSayi = mevcutKisiler.length;
    const guncelListe = await yerelKisiEkleVeyaGuncelle(
      panelId,
      gelenKisiler.map((k) => ({
        adSoyad: k.adSoyad,
        telefon: k.telefon,
        etiket: k.etiket,
        grupAdi: k.grupAdi,
      }))
    );
    eklenenKisi = Math.max(0, guncelListe.length - oncekiSayi);
  }

  let eklenenEslesme = 0;
  if (gelenEslesmeler.length > 0) {
    const mevcutEslesmeler = await yerelMisafirEslesmeleriGetir();
    const mevcutKartIdleri = new Set(mevcutEslesmeler.map((e) => e.kartId));
    const yeniEslesmeler = gelenEslesmeler
      .filter((e) => e?.kartId && !mevcutKartIdleri.has(e.kartId))
      .map((e) => ({ ...e, panelId: e.panelId || panelId }));
    if (yeniEslesmeler.length > 0) {
      await yerelMisafirEslesmeleriKaydet(yeniEslesmeler);
      eklenenEslesme = yeniEslesmeler.length;
    }
  }

  return { eklenenKisi, eklenenEslesme };
}
