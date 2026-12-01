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

export const birimEtiketiTemizle = (etiket?: string | null): string => {
  if (!etiket) return '';
  const temiz = etiket.trim();
  if (!temiz || SAPKA_ETIKETLERI[temiz]) return '';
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
