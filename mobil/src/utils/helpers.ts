import * as Linking from 'expo-linking';
import {
  ArketipTipi,
  GorunumModu,
  HareketKaydi,
  KALIP_SECENEKLERI,
  KapanisKurali,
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

export const DAVET_WEB_TABAN_URL =
  'https://fjzymjltrkmzrrhplnci.supabase.co/functions/v1/davet-yonlendir';

export const MISAFIR_KART_WEB_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/kart/';

export const MISAFIR_PORTAL_WEB_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/portal/';

export const misafirPortalWebLinkiUret = (portalKodu: string): string => {
  return `${MISAFIR_PORTAL_WEB_URL}?p=${encodeURIComponent(portalKodu.trim().toUpperCase())}`;
};

export const GIZLILIK_POLITIKASI_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/gizlilik/';

export const HESAP_SILME_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/hesap-silme/';

export const SIFRE_SIFIRLAMA_URL =
  'https://khalel-yl.github.io/aksiyon-agi-web/sifre-sifirla/';

export const misafirKartLinkiUret = (erisimKodu: string): string => {
  return `${MISAFIR_KART_WEB_URL}?t=${encodeURIComponent(erisimKodu.trim())}`;
};

export const misafirKartMesajiUret = (params: {
  baslik: string;
  erisimKodu: string;
  aliciAdi?: string | null;
  gonderenAdi?: string | null;
}): string => {
  const link = misafirKartLinkiUret(params.erisimKodu);
  const selam = params.aliciAdi ? `Merhaba ${params.aliciAdi.trim()},` : 'Merhaba,';
  const gonderen = params.gonderenAdi ? `${params.gonderenAdi.trim()} tarafından` : 'Aksiyon Ağı üzerinden';
  return `${selam}\n${gonderen} sizin için "${params.baslik.trim()}" iş kartı paylaşıldı.\n\nDetayları görüntüleyip tek tıkla onaylamak için:\n${link}`;
};

export const davetLinkiUret = (davetKodu: string): string => {
  const temiz = davetKodu.trim().toUpperCase();
  return `${DAVET_WEB_TABAN_URL}?tip=panel&kod=${encodeURIComponent(temiz)}`;
};

export const kisiselDavetLinkiUret = (davetKodu: string): string => {
  const temiz = davetKodu.trim().toUpperCase();
  return `${DAVET_WEB_TABAN_URL}?tip=kisi&kod=${encodeURIComponent(temiz)}`;
};

export async function whatsappIleDavetPaylas(mesaj: string): Promise<void> {
  const encoded = encodeURIComponent(mesaj);
  const wpUrl = `whatsapp://send?text=${encoded}`;
  try {
    const destekli = await Linking.canOpenURL(wpUrl).catch(() => false);
    if (destekli) {
      await Linking.openURL(wpUrl);
      return;
    }
    await Linking.openURL(`https://wa.me/?text=${encoded}`);
  } catch (err) {
    console.warn('[helpers] WhatsApp açılamadı:', err);
  }
}

export const davetKoduAyristir = (hamGirdi?: string | null): string => {
  if (!hamGirdi) return '';
  const temiz = hamGirdi.trim();
  if (!temiz) return '';

  const yolEslesme = temiz.match(/\/(?:kisi-|panel-)?davet\/([^/?#\s]+)/i);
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

  const sorguEslesme = temiz.match(/[?&](?:kod|code)=([^&#\s]+)/i);
  if (sorguEslesme?.[1]) {
    try {
      return decodeURIComponent(sorguEslesme[1]).trim().toUpperCase();
    } catch {
      return sorguEslesme[1].trim().toUpperCase();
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

export const davetUrlSiniflandir = (
  url?: string | null
): { tip: 'kisi' | 'panel'; kod: string } | null => {
  if (!url) return null;
  const altUrl = url.toLowerCase();
  const kod = davetKoduAyristir(url);
  if (!kod) return null;
  if (altUrl.includes('kisi-davet') || altUrl.includes('tip=kisi') || kisiselDavetKoduMu(kod)) {
    return { tip: 'kisi', kod };
  }
  if (altUrl.includes('panel-davet') || altUrl.includes('davet') || altUrl.includes('tip=panel')) {
    return { tip: 'panel', kod };
  }
  return null;
};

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
  if (!temiz) return varsayilan;

  const kucuk = temiz.toLowerCase();
  if (
    kucuk.includes('violates not-null constraint') ||
    kucuk.includes('null value in column')
  ) {
    return 'Zorunlu bir bilgi alanı eksik kaldı. Lütfen bilgileri kontrol edip tekrar deneyin.';
  }
  if (
    kucuk.includes('could not find the function') ||
    kucuk.includes('schema cache') ||
    kucuk.includes('does not exist')
  ) {
    return 'Sistem şeması henüz güncellenmemiş. Lütfen güncel SQL paketinin uygulandığından emin olun.';
  }
  if (
    kucuk.includes('is of type') ||
    kucuk.includes('but expression is of type') ||
    kucuk.includes('invalid input value for enum')
  ) {
    return 'Seçilen tür veya durum bilgisi sunucuyla uyuşmuyor. Lütfen tekrar deneyin.';
  }
  if (kucuk.includes('row-level security') || kucuk.includes('permission denied')) {
    return 'Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor.';
  }
  if (kucuk.includes('duplicate key') || kucuk.includes('unique constraint')) {
    return 'Bu kayıt zaten mevcut.';
  }
  if (kucuk.includes('violates foreign key constraint')) {
    return 'İlişkili kayıt bulunamadı veya silinmiş.';
  }
  if (kucuk.includes('violates check constraint')) {
    return 'Girilen değer izin verilen kurallara uymuyor.';
  }

  return temiz;
};

export interface DinamikAltTurTanimi {
  kod: string;
  etiket: string;
  ornekPlaceholder: string;
  tarihEtiketi?: string;
  tutarEtiketi?: string;
  ibanOpsiyonel?: boolean;
  listeUstte?: boolean;
}

export interface DinamikFormAlani {
  anahtar: string;
  etiket: string;
  tip: 'metin' | 'sayi' | 'tarih' | 'cipler';
  placeholder?: string;
  secenekler?: string[];
}

export const MOD_ALT_TUR_MATRISI: Record<
  GorunumModu,
  Record<ArketipTipi, DinamikAltTurTanimi[]>
> = {
  kurumsal: {
    surec_gorev: [
      {
        kod: 'gorev_atama',
        etiket: 'Görev Atama',
        ornekPlaceholder: 'Örn: Haftalık depo kontrolünü tamamla',
        tarihEtiketi: 'Hedef Tarih',
      },
      {
        kod: 'talep_istek',
        etiket: 'Talep / İstek',
        ornekPlaceholder: 'Örn: Malzeme veya izin talebi',
        tarihEtiketi: 'Hedef Tarih',
      },
      {
        kod: 'onay_karar',
        etiket: 'Onay / Karar',
        ornekPlaceholder: 'Örn: Teklif veya bütçe onayı',
        tarihEtiketi: 'Son Karar Tarihi',
      },
      {
        kod: 'teslim_kontrol',
        etiket: 'Teslim / Kontrol',
        ornekPlaceholder: 'Örn: Sevkiyat teslim ve kalite kontrolü',
        tarihEtiketi: 'Teslim Tarihi',
        listeUstte: true,
      },
    ],
    transfer_deger: [
      {
        kod: 'alacak_tahsilat',
        etiket: 'Alacak / Tahsilat',
        ornekPlaceholder: 'Örn: Mart ayı fatura tahsilatı',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
      {
        kod: 'odeme_gider',
        etiket: 'Ödeme / Gider',
        ornekPlaceholder: 'Örn: Tedarikçi veya hizmet ödemesi',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
      {
        kod: 'teklif_hakedis',
        etiket: 'Teklif / Hakediş',
        ornekPlaceholder: 'Örn: Aylık taşeron hakedişi',
        tarihEtiketi: 'Geçerlilik Tarihi',
        tutarEtiketi: 'Teklif / Hakediş Tutarı (₺)',
        ibanOpsiyonel: true,
      },
      {
        kod: 'aidat_toplu_dagitim',
        etiket: 'Aidat / Toplu Dağıtım',
        ornekPlaceholder: 'Örn: Nisan ayı site aidatı',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
    ],
    varlik_dongu: [
      {
        kod: 'periyodik_bakim',
        etiket: 'Periyodik Bakım',
        ornekPlaceholder: 'Örn: Klima veya jeneratör bakımı',
        tarihEtiketi: 'Sonraki Bakım Tarihi',
      },
      {
        kod: 'sayac_esik',
        etiket: 'Sayaç / Eşik',
        ornekPlaceholder: 'Örn: Şirket aracı veya makine sayaç takibi',
      },
      {
        kod: 'sozlesme_yenileme',
        etiket: 'Sözleşme / Yenileme',
        ornekPlaceholder: 'Örn: Ofis kira sözleşmesi yenileme',
        tarihEtiketi: 'Yenileme / Bitiş Tarihi',
      },
      {
        kod: 'envanter_zimmet',
        etiket: 'Envanter / Zimmet',
        ornekPlaceholder: 'Örn: Dizüstü bilgisayar zimmet teslimi',
        tarihEtiketi: 'Teslim Tarihi',
      },
    ],
    zaman_kaynak: [
      {
        kod: 'randevu_toplanti',
        etiket: 'Randevu / Toplantı',
        ornekPlaceholder: 'Örn: Müşteri durum değerlendirme toplantısı',
        tarihEtiketi: 'Randevu Tarihi',
      },
      {
        kod: 'vardiya_nobet',
        etiket: 'Vardiya / Nöbet',
        ornekPlaceholder: 'Örn: Hafta sonu saha nöbet çizelgesi',
        tarihEtiketi: 'Vardiya Tarihi',
      },
      {
        kod: 'kaynak_rezervasyon',
        etiket: 'Kaynak / Rezervasyon',
        ornekPlaceholder: 'Örn: Toplantı salonu veya araç rezervasyonu',
        tarihEtiketi: 'Tarih',
      },
      {
        kod: 'is_plani_program',
        etiket: 'İş Planı / Program',
        ornekPlaceholder: 'Örn: Haftalık operasyon iş programı',
        tarihEtiketi: 'Plan Tarihi',
        listeUstte: true,
      },
    ],
  },
  bireysel: {
    surec_gorev: [
      {
        kod: 'yapilacak',
        etiket: 'Yapılacak',
        ornekPlaceholder: 'Örn: Kargoyu teslim al',
        tarihEtiketi: 'Hedef Tarih',
      },
      {
        kod: 'alisveris_liste',
        etiket: 'Alışveriş / Liste',
        ornekPlaceholder: 'Örn: Haftalık market alışverişi',
        tarihEtiketi: 'Hedef Tarih',
        listeUstte: true,
      },
      {
        kod: 'rica_istek',
        etiket: 'Rica / İstek',
        ornekPlaceholder: 'Örn: Akşam gelirken ekmek alır mısın?',
        tarihEtiketi: 'Hedef Tarih',
      },
      {
        kod: 'karar_fikir',
        etiket: 'Karar / Fikir',
        ornekPlaceholder: 'Örn: Yaz tatili rotası seçimi',
        tarihEtiketi: 'Son Karar Tarihi',
      },
    ],
    zaman_kaynak: [
      {
        kod: 'bulusma',
        etiket: 'Buluşma',
        ornekPlaceholder: 'Örn: Cumartesi akşam kahvesi',
        tarihEtiketi: 'Buluşma Tarihi',
      },
      {
        kod: 'etkinlik_gezi',
        etiket: 'Etkinlik / Gezi',
        ornekPlaceholder: 'Örn: Pazar doğa yürüyüşü',
        tarihEtiketi: 'Etkinlik Tarihi',
      },
      {
        kod: 'randevu_bireysel',
        etiket: 'Randevu',
        ornekPlaceholder: 'Örn: Diş hekimi kontrol randevusu',
        tarihEtiketi: 'Randevu Tarihi',
      },
      {
        kod: 'gunluk_plan',
        etiket: 'Günlük Plan',
        ornekPlaceholder: 'Örn: Bugünkü ev işleri akışı',
        tarihEtiketi: 'Plan Tarihi',
      },
    ],
    varlik_dongu: [
      {
        kod: 'tek_seferlik',
        etiket: 'Tek Seferlik',
        ornekPlaceholder: 'Örn: Fatura son gününü unutma',
        tarihEtiketi: 'Hatırlatma Tarihi',
      },
      {
        kod: 'duzenli_takip',
        etiket: 'Düzenli Takip',
        ornekPlaceholder: 'Örn: Bitki sulama veya vitamin takibi',
        tarihEtiketi: 'Sonraki Tarih',
      },
      {
        kod: 'ev_esya_bakimi',
        etiket: 'Ev / Eşya Bakımı',
        ornekPlaceholder: 'Örn: Kombi bakımı veya filtre değişimi',
        tarihEtiketi: 'Hedef Tarih',
      },
      {
        kod: 'belge_onemli_tarih',
        etiket: 'Belge / Önemli Tarih',
        ornekPlaceholder: 'Örn: Pasaport veya kira sözleşmesi yenileme',
        tarihEtiketi: 'Son Tarih',
      },
    ],
    transfer_deger: [
      {
        kod: 'ortak_hesap',
        etiket: 'Ortak Hesap',
        ornekPlaceholder: 'Örn: Akşam yemeği hesap paylaşımı',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
      {
        kod: 'borc_alacak',
        etiket: 'Borç / Alacak',
        ornekPlaceholder: 'Örn: Emanet ödeme iadesi',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
      {
        kod: 'fatura_odeme',
        etiket: 'Fatura / Ödeme',
        ornekPlaceholder: 'Örn: Elektrik ve internet faturası',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
      {
        kod: 'ev_grup_payi',
        etiket: 'Ev / Grup Payı',
        ornekPlaceholder: 'Örn: Ortak hediye veya ev masrafı',
        tarihEtiketi: 'Son Ödeme Tarihi',
      },
    ],
  },
};

export function altTurDinamikFormAlanlari(
  mod: GorunumModu,
  arketip: ArketipTipi,
  altTurKod: string
): DinamikFormAlani[] {
  if (mod === 'kurumsal') {
    switch (altTurKod) {
      case 'periyodik_bakim':
        return [
          {
            anahtar: 'ekipman_alan',
            etiket: 'Ekipman / Alan',
            tip: 'metin',
            placeholder: 'Örn: Kombi, jeneratör, klima, üretim hattı',
          },
          {
            anahtar: 'bakim_dongusu',
            etiket: 'Bakım Döngüsü',
            tip: 'cipler',
            secenekler: ['Aylık', '3 Aylık', '6 Aylık', 'Yıllık'],
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Sonraki Bakım Tarihi',
            tip: 'tarih',
          },
        ];
      case 'sayac_esik':
        return [
          {
            anahtar: 'takip_edilen_oge',
            etiket: 'Takip Edilen Öğe',
            tip: 'metin',
            placeholder: 'Örn: Şirket aracı, baskı makinesi, su deposu',
          },
          {
            anahtar: 'mevcut_deger',
            etiket: 'Mevcut Değer & Birim',
            tip: 'metin',
            placeholder: 'Örn: 145.000 km, 500 saat, 10.000 adet',
          },
          {
            anahtar: 'uyari_esigi',
            etiket: 'Uyarı Eşiği',
            tip: 'metin',
            placeholder: 'Örn: 150.000 km',
          },
        ];
      case 'sozlesme_yenileme':
        return [
          {
            anahtar: 'sozlesme_taraf',
            etiket: 'Sözleşme / Taraf',
            tip: 'metin',
            placeholder:
              'Örn: Ofis kira sözleşmesi, sigorta poliçesi, yazılım lisansı',
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Yenileme / Bitiş Tarihi',
            tip: 'tarih',
          },
        ];
      case 'envanter_zimmet':
        return [
          {
            anahtar: 'urun_demirbas',
            etiket: 'Ürün / Demirbaş',
            tip: 'metin',
            placeholder: 'Örn: Dizüstü bilgisayar, el terminali, kasa anahtarı',
          },
          {
            anahtar: 'seri_no_kod',
            etiket: 'Seri No / Kod (İsteğe Bağlı)',
            tip: 'metin',
            placeholder: 'Örn: SN-2026-041',
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Teslim Tarihi',
            tip: 'tarih',
          },
        ];
      case 'randevu_toplanti':
        return [
          {
            anahtar: 'hedef_tarih',
            etiket: 'Randevu Tarihi ve Saati',
            tip: 'tarih',
          },
          {
            anahtar: 'konum_baglanti',
            etiket: 'Konum / Bağlantı',
            tip: 'metin',
            placeholder: 'Örn: Toplantı odası veya adres',
          },
        ];
      case 'vardiya_nobet':
        return [
          {
            anahtar: 'hedef_tarih',
            etiket: 'Vardiya Tarihi',
            tip: 'tarih',
          },
          {
            anahtar: 'gorev_yeri',
            etiket: 'Görev Yeri (İsteğe Bağlı)',
            tip: 'metin',
            placeholder: 'Örn: Merkez depo, B blok',
          },
        ];
      case 'kaynak_rezervasyon':
        return [
          {
            anahtar: 'ayrilan_kaynak',
            etiket: 'Ayırılan Kaynak',
            tip: 'metin',
            placeholder: 'Örn: Toplantı salonu, şirket aracı, teknik ekipman',
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Tarih',
            tip: 'tarih',
          },
        ];
      default:
        break;
    }
  } else {
    switch (altTurKod) {
      case 'bulusma':
      case 'randevu_bireysel':
      case 'etkinlik_gezi':
        return [
          {
            anahtar: 'hedef_tarih',
            etiket:
              altTurKod === 'bulusma'
                ? 'Buluşma Tarihi ve Saati'
                : altTurKod === 'randevu_bireysel'
                ? 'Randevu Tarihi ve Saati'
                : 'Etkinlik Tarihi ve Saati',
            tip: 'tarih',
          },
          {
            anahtar: 'yer_mekan',
            etiket: 'Yer / Mekan',
            tip: 'metin',
            placeholder: 'Örn: Sahil kafe, diş kliniği...',
          },
        ];
      case 'duzenli_takip':
        return [
          {
            anahtar: 'takip_dongusu',
            etiket: 'Döngü',
            tip: 'cipler',
            secenekler: ['Haftalık', 'Aylık', 'Yıllık'],
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Sonraki Tarih',
            tip: 'tarih',
          },
        ];
      case 'ev_esya_bakimi':
        return [
          {
            anahtar: 'bakim_konusu',
            etiket: 'Konu',
            tip: 'metin',
            placeholder: 'Örn: Kombi bakımı, filtre değişimi, araç muayenesi',
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Hedef Tarih',
            tip: 'tarih',
          },
        ];
      case 'belge_onemli_tarih':
        return [
          {
            anahtar: 'belge_konu',
            etiket: 'Belge / Konu',
            tip: 'metin',
            placeholder: 'Örn: Kira yenileme, pasaport, garanti bitişi',
          },
          {
            anahtar: 'hedef_tarih',
            etiket: 'Son Tarih',
            tip: 'tarih',
          },
        ];
      default:
        break;
    }
  }

  const altTurBilgi = MOD_ALT_TUR_MATRISI[mod][arketip]?.find(
    (x) => x.kod === altTurKod
  );
  const varsayilanTarihEtiketi = altTurBilgi?.tarihEtiketi ?? 'Hedef Tarih';

  if (arketip === 'zaman_kaynak') {
    return [
      { anahtar: 'hedef_tarih', etiket: varsayilanTarihEtiketi, tip: 'tarih' },
    ];
  }
  if (arketip === 'transfer_deger') {
    return [
      {
        anahtar: 'referans_no',
        etiket: 'Referans / Belge No',
        tip: 'metin',
        placeholder: 'Örn: Fatura veya dekont no (isteğe bağlı)',
      },
    ];
  }
  return [{ anahtar: 'hedef_tarih', etiket: varsayilanTarihEtiketi, tip: 'tarih' }];
}

export function varsayilanAkisKuraliSec(
  altTurKod: string,
  yoneticiMi: boolean,
  bireyselMi: boolean
): KapanisKurali {
  if (altTurKod === 'aidat_toplu_dagitim' && yoneticiMi && !bireyselMi) {
    return 'toplu_dagitim';
  }
  const karsiOnayliAltTurler = new Set([
    'onay_karar',
    'teslim_kontrol',
    'alacak_tahsilat',
    'odeme_gider',
    'envanter_zimmet',
    'karar_fikir',
    'borc_alacak',
  ]);
  if (karsiOnayliAltTurler.has(altTurKod)) {
    return 'ikili_mutabakat';
  }
  return 'tekil';
}

export const DINAMIK_OZEL_ALAN_ETIKETLERI: Record<string, string> = {
  ekipman_alan: 'Ekipman / Alan',
  bakim_dongusu: 'Bakım Döngüsü',
  takip_edilen_oge: 'Takip Edilen Öğe',
  mevcut_deger: 'Mevcut Değer & Birim',
  uyari_esigi: 'Uyarı Eşiği',
  sozlesme_taraf: 'Sözleşme / Taraf',
  urun_demirbas: 'Ürün / Demirbaş',
  seri_no_kod: 'Seri No / Kod',
  saat_sure: 'Saat & Süre',
  konum_baglanti: 'Konum / Bağlantı',
  saat_araligi: 'Saat Aralığı',
  gorev_yeri: 'Görev Yeri',
  ayrilan_kaynak: 'Ayırılan Kaynak',
  yer_mekan: 'Yer / Mekan',
  takip_dongusu: 'Döngü',
  bakim_konusu: 'Konu',
  belge_konu: 'Belge / Konu',
  referans_no: 'Referans / Belge No',
};

export function izoleTarihBicimle(tarih?: string | null): string {
  try {
    if (typeof tarih !== 'string') return '';
    const temiz = tarih.trim();
    if (!temiz) return '';
    const eslesme = temiz.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
    if (!eslesme) return temiz;

    const yil = Number(eslesme[1]);
    const ay = Number(eslesme[2]);
    const gun = Number(eslesme[3]);
    if (!yil || !ay || !gun) return temiz;

    const hedef = new Date(yil, ay - 1, gun);
    if (Number.isNaN(hedef.getTime())) return temiz;

    const simdi = new Date();
    const bugun = new Date(
      simdi.getFullYear(),
      simdi.getMonth(),
      simdi.getDate()
    );
    const farkGun = Math.round(
      (hedef.getTime() - bugun.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (farkGun === 0) return 'Bugün';
    if (farkGun === 1) return 'Yarın';

    return hedef.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return typeof tarih === 'string' ? tarih.trim() : '';
  }
}

export interface AltMaddeKonfigurasyonu {
  baslik: string;
  placeholder: string;
  olusturmadaOneCikar: boolean;
}

export function altMaddeKonfigurasyonuGetir(
  catiArketipi?: ArketipTipi | string | null,
  altBolum?: string | null,
  bireyselMi = false
): AltMaddeKonfigurasyonu {
  const alt = (altBolum ?? '').trim().toLowerCase();

  if (bireyselMi) {
    if (alt === 'alisveris_liste') {
      return {
        baslik: 'Alışveriş Listesi',
        placeholder: 'Örn: Süt, ekmek, meyve...',
        olusturmadaOneCikar: true,
      };
    }
    if (
      alt === 'yapilacak' ||
      alt === 'rica_istek' ||
      alt === 'gunluk_plan' ||
      alt === 'ev_aile_plani'
    ) {
      return {
        baslik: 'Yapılacak Adımlar',
        placeholder: 'Örn: Kargoyu al, faturayı öde...',
        olusturmadaOneCikar: false,
      };
    }
    if (
      alt === 'etkinlik_gezi' ||
      alt === 'bulusma_etkinlik' ||
      alt === 'seyahat_program'
    ) {
      return {
        baslik: 'Hazırlık / Yanına Alınacaklar',
        placeholder: 'Örn: Kimlik, şarj, bilet...',
        olusturmadaOneCikar: false,
      };
    }
    if (alt === 'ev_esya_bakimi' || alt === 'evrak_bakim') {
      return {
        baslik: 'Bakım / Malzeme Listesi',
        placeholder: 'Örn: Filtre değişimi, servis formu...',
        olusturmadaOneCikar: false,
      };
    }
    if (
      alt === 'ortak_hesap' ||
      alt === 'ev_grup_payi' ||
      alt === 'ortak_masraf' ||
      alt === 'fatura_aidat' ||
      alt === 'duzenli_odeme'
    ) {
      return {
        baslik: 'Harcama Kalemleri',
        placeholder: 'Örn: Akşam yemeği, market...',
        olusturmadaOneCikar: false,
      };
    }
  } else {
    if (alt === 'talep_istek') {
      return {
        baslik: 'Talep / Ekipman Listesi',
        placeholder: 'Örn: 2 adet baret, 5 m kablo...',
        olusturmadaOneCikar: true,
      };
    }
    if (alt === 'teslim_kontrol') {
      return {
        baslik: 'Teslim & Kontrol Maddeleri',
        placeholder: 'Örn: İrsaliye imzası, paket kontrolü...',
        olusturmadaOneCikar: true,
      };
    }
    if (
      alt === 'gorev_atama' ||
      alt === 'is_plani_program' ||
      alt === 'is_plan_program'
    ) {
      return {
        baslik: 'İş Adımları',
        placeholder: 'Örn: Evrak hazırlığı, sevkiyat...',
        olusturmadaOneCikar: false,
      };
    }
    if (alt === 'periyodik_bakim' || alt === 'bakim_dongusu') {
      return {
        baslik: 'Bakım Adımları',
        placeholder: 'Örn: Yağ seviyesi, filtre temizliği...',
        olusturmadaOneCikar: false,
      };
    }
    if (alt === 'envanter_zimmet') {
      return {
        baslik: 'Zimmet Parçaları',
        placeholder: 'Örn: Laptop, adaptör, taşıma çantası...',
        olusturmadaOneCikar: false,
      };
    }
    if (
      alt === 'teklif_hakedis' ||
      alt === 'aidat_toplu' ||
      alt === 'sozlesme'
    ) {
      return {
        baslik: 'Teklif / Hakediş Kalemleri',
        placeholder: 'Örn: İşçilik, malzeme tedariki...',
        olusturmadaOneCikar: false,
      };
    }
    if (alt === 'randevu_toplanti' || alt === 'onay_karti') {
      return {
        baslik: 'Gündem Maddeleri',
        placeholder: 'Örn: Haftalık satış özeti, bütçe...',
        olusturmadaOneCikar: false,
      };
    }
  }

  if (!bireyselMi && catiArketipi === 'zaman_kaynak' && alt === '') {
    return {
      baslik: 'Gündem Maddeleri',
      placeholder: 'Örn: Haftalık satış özeti, bütçe...',
      olusturmadaOneCikar: false,
    };
  }

  return {
    baslik: 'Ek Maddeler',
    placeholder: 'Örn: Ek kalem veya adım...',
    olusturmadaOneCikar: false,
  };
}

export type CemberKatmanKodu = 'cekirdek_aile' | 'genis_aile' | 'arkadaslar';

export const CEMBER_KATMAN_ETIKETLERI: Record<CemberKatmanKodu, string> = {
  cekirdek_aile: 'Çekirdek Aile',
  genis_aile: 'Geniş Aile',
  arkadaslar: 'Arkadaşlar',
};

/** Eski veya yeni yakınlık kodlarını 3 kişi katmanından birine güvenli eşler */
export function cemberKatmaniBul(relationType?: string | null): CemberKatmanKodu {
  const kod = String(relationType ?? '').trim().toLowerCase();
  if (
    kod === 'spouse' ||
    kod === 'parent' ||
    kod === 'child' ||
    kod === 'sibling' ||
    kod === 'es' ||
    kod === 'aile' ||
    kod === 'core_family'
  ) {
    return 'cekirdek_aile';
  }
  if (
    kod === 'relative' ||
    kod === 'in_law' ||
    kod === 'akraba' ||
    kod === 'genis_aile' ||
    kod === 'extended_family'
  ) {
    return 'genis_aile';
  }
  return 'arkadaslar';
}

/** KVKK gizli/anonim modda sunucuya giden genel yer tutucu misafir etiketlerini ayıklar */
export function genelMisafirEtiketiMi(deger?: string | null): boolean {
  const temiz = String(deger ?? '').trim();
  if (!temiz) return false;
  return (
    /^(gizli|kişi|alıcı)$/i.test(temiz) ||
    /^alıcı\s*#\d+$/i.test(temiz)
  );
}
