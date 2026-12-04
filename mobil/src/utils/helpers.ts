import * as Linking from 'expo-linking';
import {
  HareketKaydi,
  KALIP_SECENEKLERI,
  KartKalibi,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
  ROL_ETIKETLERI,
  SAPKA_ETIKETLERI,
  SAPKA_SECENEKLERI,
  SapkaKodu,
} from '../types';

export const telefonToDevEmail = (tel: string) => {
  const rakamlar = tel.replace(/\D/g, '');
  return `aksiyon.${rakamlar || '905000000000'}@gmail.com`;
};

export const rastgelePanelKodu = (sapka: SapkaKodu) => {
  const onEk = SAPKA_SECENEKLERI.find((s) => s.deger === sapka)?.onEk ?? 'PN';
  const sayi = Math.floor(1000 + Math.random() * 9000);
  return `${onEk}-${sayi}`;
};

export const saatBicimle = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
};

export const tarihSaatBicimle = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const tarih = d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
  const saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  return `${tarih} • ${saat}`;
};

export const tutarBicimle = (tutar: number | null, paraBirimi = 'TRY') => {
  if (tutar === null || tutar === undefined) return '';
  const bicimli = Number(tutar).toLocaleString('tr-TR', {
    minimumFractionDigits: Number.isInteger(tutar) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${bicimli} ${paraBirimi}`;
};

export const basHarfleriBul = (adSoyad?: string | null) => {
  if (!adSoyad || !adSoyad.trim()) return 'AK';
  const parcalar = adSoyad.trim().split(/\s+/).filter(Boolean);
  if (parcalar.length === 1) {
    return parcalar[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  }
  return (
    parcalar[0].charAt(0) + parcalar[parcalar.length - 1].charAt(0)
  ).toLocaleUpperCase('tr-TR');
};

export const kalipBilgisi = (kalip: KartKalibi) =>
  KALIP_SECENEKLERI.find((k) => k.deger === kalip) ?? KALIP_SECENEKLERI[0];

export const panelAdiBul = (panelId: string, paneller: PanelGorunumu[]) =>
  paneller.find((p) => p.id === panelId)?.ad ?? 'Panel';

export const kisiAdiBul = (
  kisiId: string | null,
  kullaniciAdlari: Record<string, string>,
  kullanici: KullaniciKaydi | null
) => {
  if (!kisiId) return 'Kullanıcı';
  if (kullaniciAdlari[kisiId]) return kullaniciAdlari[kisiId];
  if (kullanici && kisiId === kullanici.id) {
    return kullanici.ad_soyad || 'Kullanıcı';
  }
  return 'Kullanıcı';
};

export const rolEtiketiBul = (rol?: string | null) => {
  if (!rol) return 'Katılımcı';
  return ROL_ETIKETLERI[rol] ?? rol;
};

const SAPKA_ETIKET_DEGERLERI = new Set(Object.values(SAPKA_ETIKETLERI));

export const birimEtiketiTemizle = (etiket?: string | null): string => {
  if (!etiket) return '';
  const temiz = etiket.trim();
  if (!temiz || SAPKA_ETIKETLERI[temiz] || SAPKA_ETIKET_DEGERLERI.has(temiz)) {
    return '';
  }
  return temiz;
};

export const sapkaVeyaBirimEtiketiGoster = (etiket?: string | null): string => {
  if (!etiket) return '';
  const temiz = etiket.trim();
  if (!temiz) return '';
  return SAPKA_ETIKETLERI[temiz] ?? temiz;
};

export const panelKisiEtiketiBul = (
  panelId: string,
  kisiId: string | null | undefined,
  panelEtiketleri: Record<string, string>
): string => {
  if (!panelId || !kisiId) return '';
  return panelEtiketleri[`${panelId}:${kisiId}`] ?? '';
};

export const kisiAdiVeEtiketiBul = (
  panelId: string,
  kisiId: string | null,
  kullaniciAdlari: Record<string, string>,
  panelEtiketleri: Record<string, string>,
  kullanici: KullaniciKaydi | null
) => {
  const ad = kisiAdiBul(kisiId, kullaniciAdlari, kullanici);
  const etiket = panelKisiEtiketiBul(panelId, kisiId, panelEtiketleri);
  return etiket ? `${ad} (${etiket})` : ad;
};

export const karsiTarafOnayiBekleniyorMu = (
  kart: KartKaydi,
  kullaniciId: string | undefined,
  hareketler: HareketKaydi[]
): boolean => {
  if (!kullaniciId) return false;
  if (kart.durum !== 'teyit_bekliyor') return false;
  if (
    !kart.gonderen_kullanici_id ||
    !kart.hedef_kullanici_id ||
    kart.gonderen_kullanici_id === kart.hedef_kullanici_id
  ) {
    return false;
  }
  const sonTeyitHareketi = hareketler.find(
    (h) => h.kart_id === kart.id && h.aksiyon_etiketi === 'teyit_istendi'
  );
  return sonTeyitHareketi?.yapan_kullanici_id === kullaniciId;
};

export const panelYoneticiMi = (rol?: string | null): boolean =>
  rol === 'sahip' || rol === 'yedek_sahip' || rol === 'yonetici';

export const ibanTemizle = (iban?: string | null): string =>
  (iban ?? '').replace(/\s+/g, '').toUpperCase();

export const ibanBicimle = (iban?: string | null): string => {
  const temiz = ibanTemizle(iban);
  if (!temiz) return '';
  return temiz.replace(/(.{4})/g, '$1 ').trim();
};

export const trIbanGecerliMi = (iban?: string | null): boolean => {
  const temiz = ibanTemizle(iban);
  return /^TR\d{24}$/.test(temiz);
};

export const vadeHizliTarihUret = (
  secenek: '3_gun' | '7_gun' | 'ay_sonu'
): string => {
  const bugun = new Date();
  let hedef: Date;
  if (secenek === '3_gun') {
    hedef = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + 3);
  } else if (secenek === '7_gun') {
    hedef = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + 7);
  } else {
    hedef = new Date(bugun.getFullYear(), bugun.getMonth() + 1, 0);
  }
  const yil = hedef.getFullYear();
  const ay = String(hedef.getMonth() + 1).padStart(2, '0');
  const gun = String(hedef.getDate()).padStart(2, '0');
  return `${yil}-${ay}-${gun}`;
};

export const vadeDurumuHesapla = (
  vadeTarihi?: string | null
): { etiket: string; geciktiMi: boolean; bugunMu: boolean } | null => {
  if (!vadeTarihi || !vadeTarihi.trim()) return null;
  const parca = vadeTarihi.trim().slice(0, 10).split('-');
  if (parca.length !== 3) return null;
  const [yil, ay, gun] = parca.map(Number);
  if (!yil || !ay || !gun) return null;

  const bugun = new Date();
  const bugunBaslangic = new Date(
    bugun.getFullYear(),
    bugun.getMonth(),
    bugun.getDate()
  );
  const vadeBaslangic = new Date(yil, ay - 1, gun);
  const farkGun = Math.round(
    (vadeBaslangic.getTime() - bugunBaslangic.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (farkGun < 0) {
    return {
      etiket: `${Math.abs(farkGun)} gün gecikti`,
      geciktiMi: true,
      bugunMu: false,
    };
  }
  if (farkGun === 0) {
    return {
      etiket: 'Bugün son gün',
      geciktiMi: false,
      bugunMu: true,
    };
  }
  return {
    etiket: `${farkGun} gün kaldı`,
    geciktiMi: false,
    bugunMu: false,
  };
};

export const tarihKisaBicimle = (tarih?: string | null): string => {
  if (!tarih || !tarih.trim()) return '';
  const parca = tarih.trim().slice(0, 10).split('-');
  if (parca.length === 3) {
    const [yil, ay, gun] = parca.map(Number);
    if (yil && ay && gun) {
      const d = new Date(yil, ay - 1, gun);
      return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
    }
  }
  const d = new Date(tarih);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
};

export const davetLinkiUret = (davetKodu: string): string => {
  const temiz = davetKodu.trim().toUpperCase();
  return Linking.createURL(`davet/${temiz}`);
};

export const kisiselDavetLinkiUret = (davetKodu: string): string => {
  const temiz = davetKodu.trim().toUpperCase();
  return Linking.createURL(`kisi-davet/${temiz}`);
};

export const davetKoduAyristir = (hamGirdi?: string | null): string => {
  if (!hamGirdi) return '';
  const temiz = hamGirdi.trim();
  if (!temiz) return '';

  const yolEslesme = temiz.match(/\/(?:kisi-)?davet\/([^/?#\s]+)/i);
  if (yolEslesme?.[1]) {
    try {
      return decodeURIComponent(yolEslesme[1]).trim().toUpperCase();
    } catch (err) {
      if (__DEV__) {
        console.warn('[helpers] Davet kodu URI çözümlenemedi:', err);
      }
      return yolEslesme[1].trim().toUpperCase();
    }
  }

  try {
    const parsed = Linking.parse(temiz);
    const paramKod = parsed.queryParams?.kod ?? parsed.queryParams?.code;
    if (typeof paramKod === 'string' && paramKod.trim()) {
      return paramKod.trim().toUpperCase();
    }
    if (parsed.path) {
      const parcalar = parsed.path.split('/').filter(Boolean);
      const davetIdx = parcalar.findIndex((p) => {
        const alt = p.toLowerCase();
        return alt === 'davet' || alt === 'kisi-davet';
      });
      if (davetIdx >= 0 && parcalar[davetIdx + 1]) {
        return parcalar[davetIdx + 1].trim().toUpperCase();
      }
    }
  } catch (err) {
    if (__DEV__) {
      console.warn('[helpers] Linking.parse başarısız, düz metin kullanılıyor:', err);
    }
  }

  return temiz.toUpperCase();
};

export const sureliDavetKoduMu = (kod?: string | null): boolean =>
  /^DVT-[A-Z0-9]{4,12}$/.test((kod ?? '').trim().toUpperCase());

export const kisiselDavetKoduMu = (kod?: string | null): boolean =>
  /^KIS-[A-Z0-9]{6,12}$/.test((kod ?? '').trim().toUpperCase());

export const davetKalanSureBicimle = (
  bitisTarihi?: string | null
): { etiket: string; dolduMu: boolean } => {
  if (!bitisTarihi) return { etiket: 'Süresi doldu', dolduMu: true };
  const bitisMs = new Date(bitisTarihi).getTime();
  if (Number.isNaN(bitisMs)) return { etiket: 'Süresi doldu', dolduMu: true };

  const farkMs = bitisMs - Date.now();
  if (farkMs <= 0) {
    return { etiket: 'Süresi doldu', dolduMu: true };
  }

  const toplamDk = Math.ceil(farkMs / 60000);
  if (toplamDk < 60) {
    return { etiket: `${Math.max(1, toplamDk)} dk kaldı`, dolduMu: false };
  }

  const toplamSaat = Math.floor(farkMs / 3600000);
  if (toplamSaat < 24) {
    return { etiket: `${toplamSaat} sa kaldı`, dolduMu: false };
  }

  const toplamGun = Math.ceil(farkMs / 86400000);
  return { etiket: `${toplamGun} gün kaldı`, dolduMu: false };
};

export interface SessizSaatSablonu {
  etiket: string;
  baslangic: string;
  bitis: string;
}

export const SESSIZ_SAAT_SABLONLARI: SessizSaatSablonu[] = [
  { etiket: 'Gece', baslangic: '22:00', bitis: '08:00' },
  { etiket: 'Geniş', baslangic: '21:00', bitis: '09:00' },
  { etiket: 'Mesai Dışı', baslangic: '19:00', bitis: '08:30' },
];

export const saatMetniFormatla = (saat?: string | null): string => {
  if (!saat) return '22:00';
  const eslesme = saat.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!eslesme) return saat.trim().slice(0, 5) || '22:00';
  const s = eslesme[1].padStart(2, '0');
  const d = eslesme[2].padStart(2, '0');
  return `${s}:${d}`;
};

export const saatFormatGecerliMi = (saat: string): boolean =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(saat.trim());

const saatDakikayaCevir = (saat?: string | null): number | null => {
  if (!saat) return null;
  const eslesme = saat.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!eslesme) return null;
  const s = Number(eslesme[1]);
  const d = Number(eslesme[2]);
  if (Number.isNaN(s) || Number.isNaN(d) || s < 0 || s > 23 || d < 0 || d > 59) {
    return null;
  }
  return s * 60 + d;
};

export const sessizSaatteMi = (
  aktif?: boolean,
  baslangic?: string | null,
  bitis?: string | null,
  haftaSonuSessiz?: boolean,
  tarih: Date = new Date()
): boolean => {
  if (!aktif) return false;

  if (haftaSonuSessiz) {
    const gun = tarih.getDay();
    if (gun === 0 || gun === 6) return true;
  }

  const baslangicDk = saatDakikayaCevir(baslangic ?? '22:00');
  const bitisDk = saatDakikayaCevir(bitis ?? '08:00');
  if (baslangicDk === null || bitisDk === null || baslangicDk === bitisDk) {
    return false;
  }

  const simdiDk = tarih.getHours() * 60 + tarih.getMinutes();

  if (baslangicDk < bitisDk) {
    return simdiDk >= baslangicDk && simdiDk < bitisDk;
  }
  return simdiDk >= baslangicDk || simdiDk < bitisDk;
};

export const gercekAdSoyadDogrula = (
  deger: string
): { gecerli: boolean; temiz: string; hata?: string } => {
  const temiz = deger.trim().replace(/\s+/g, ' ');
  if (!temiz) {
    return { gecerli: false, temiz, hata: 'Lütfen adınızı ve soyadınızı yazın.' };
  }
  if (/[0-9_]/.test(temiz) || !/^[a-zA-ZçğıöşüÇĞİÖŞÜ\s]+$/.test(temiz)) {
    return {
      gecerli: false,
      temiz,
      hata: 'Ad Soyad alanında rakam, alt tire (_) veya özel karakter kullanılamaz.',
    };
  }
  const kelimeler = temiz.split(' ').filter((k) => k.length >= 2);
  if (kelimeler.length < 2) {
    return {
      gecerli: false,
      temiz,
      hata: 'Lütfen en az iki kelimeden oluşan gerçek Ad Soyad girin.',
    };
  }
  return { gecerli: true, temiz };
};

const AG_HATASI_ANAHTARLARI = [
  'unknownhostexception',
  'unable to resolve host',
  'fetch failed',
  'network request failed',
  'network error',
  'timed out',
  'timeout',
  'offline',
];

export const AG_BAGLANTISI_YOK_MESAJI =
  'İnternet bağlantısı yok. Bağlantı geldiğinde otomatik güncellenecek.';

export const agBaglantisiHatasiMi = (err: unknown): boolean => {
  const ham =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  const kucuk = ham.toLowerCase();
  return AG_HATASI_ANAHTARLARI.some((anahtar) => kucuk.includes(anahtar));
};

export const kullaniciDostuHataMesaji = (
  err: unknown,
  varsayilan: string
): string => {
  if (agBaglantisiHatasiMi(err)) {
    return AG_BAGLANTISI_YOK_MESAJI;
  }
  const ham =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '')
      : String(err ?? '');
  const temiz = ham.trim();
  return temiz || varsayilan;
};
