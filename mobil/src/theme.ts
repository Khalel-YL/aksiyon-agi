import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { GorunumModu, KartKalibi } from './types';

export interface ModStilBilgisi {
  anaKoyu: string;
  anaAcik: string;
  gradientKoyu: [string, string];
  gradientAcik: [string, string];
  ikonRenkKoyu: string;
  ikonRenkAcik: string;
  hedefRadius: number;
  yumusakAcik: string;
  yumusakKoyu: string;
  kisaEtiket: string;
  baslikEtiket: string;
  ikon: 'aperture-outline' | 'person' | 'shield-checkmark';
}

export const MOD_BILGILERI: Record<GorunumModu, ModStilBilgisi> = {
  tumu: {
    anaKoyu: '#FFFFFF',
    anaAcik: '#171A20',
    gradientKoyu: ['#FFFFFF', '#D4D8E2'],
    gradientAcik: ['#171A20', '#2C313A'],
    ikonRenkKoyu: '#0B0D12',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 20,
    yumusakAcik: 'rgba(23, 26, 32, 0.08)',
    yumusakKoyu: 'rgba(255, 255, 255, 0.14)',
    kisaEtiket: 'Tümü',
    baslikEtiket: 'Tüm Ağ',
    ikon: 'aperture-outline',
  },
  bireysel: {
    anaKoyu: '#FF385C',
    anaAcik: '#FF385C',
    gradientKoyu: ['#FF385C', '#E01948'],
    gradientAcik: ['#FF385C', '#E01948'],
    ikonRenkKoyu: '#FFFFFF',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 28,
    yumusakAcik: 'rgba(255, 56, 92, 0.10)',
    yumusakKoyu: 'rgba(255, 56, 92, 0.18)',
    kisaEtiket: 'Bireysel',
    baslikEtiket: 'Bireysel',
    ikon: 'person',
  },
  kurumsal: {
    anaKoyu: '#3E6AE1',
    anaAcik: '#3E6AE1',
    gradientKoyu: ['#3E6AE1', '#2447B2'],
    gradientAcik: ['#3E6AE1', '#2447B2'],
    ikonRenkKoyu: '#FFFFFF',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 15,
    yumusakAcik: 'rgba(62, 106, 225, 0.10)',
    yumusakKoyu: 'rgba(62, 106, 225, 0.20)',
    kisaEtiket: 'Kurumsal',
    baslikEtiket: 'Kurumsal',
    ikon: 'shield-checkmark',
  },
};

export const KALIP_GORSELLERI: Record<
  KartKalibi,
  {
    renkAcik: string;
    renkKoyu: string;
    ikon:
      | 'megaphone-outline'
      | 'checkbox-outline'
      | 'shield-checkmark-outline'
      | 'wallet-outline'
      | 'people-outline';
  }
> = {
  bilgi_duyuru: {
    renkAcik: '#3E6AE1',
    renkKoyu: '#6B8FF0',
    ikon: 'megaphone-outline',
  },
  gorev_havuz: {
    renkAcik: '#5C5F6A',
    renkKoyu: '#A5A9B5',
    ikon: 'checkbox-outline',
  },
  onay_mutabakat: {
    renkAcik: '#D97706',
    renkKoyu: '#F59E0B',
    ikon: 'shield-checkmark-outline',
  },
  tahsilat_odeme: {
    renkAcik: '#059669',
    renkKoyu: '#34D399',
    ikon: 'wallet-outline',
  },
  karar_katilim: {
    renkAcik: '#FF385C',
    renkKoyu: '#FF5A78',
    ikon: 'people-outline',
  },
};

export interface Tema {
  koyuMu: boolean;
  mod: GorunumModu;
  zemin: string;
  kart: string;
  ikincilYuzey: string;
  girdiZemin: string;
  sinir: string;
  metin: string;
  ikincilMetin: string;
  solukMetin: string;
  placeholder: string;
  overlay: string;
  camZemin: string;
  camKenarlik: string;
  dockPasif: string;
  dockNoktaPasif: string;
  monokromButonZemin: string;
  monokromButonYazi: string;
  golgeRenk: string;
  golgeOpaklik: number;
  vurgu: string;
  vurguGradient: [string, string];
  cekirdekIkonRenk: string;
  vurguYumusak: string;
  basari: string;
  basariYumusak: string;
  uyari: string;
  uyariYumusak: string;
  hata: string;
  hataYumusak: string;
}

export function temaOlustur(koyuMu: boolean, mod: GorunumModu = 'tumu'): Tema {
  const modBilgi = MOD_BILGILERI[mod];
  if (koyuMu) {
    return {
      koyuMu: true,
      mod,
      zemin: '#060709',
      kart: '#111318',
      ikincilYuzey: '#181B22',
      girdiZemin: '#0E1015',
      sinir: 'rgba(255,255,255,0.09)',
      metin: '#FFFFFF',
      ikincilMetin: '#D1D5DB',
      solukMetin: '#8E929B',
      placeholder: '#5B606B',
      overlay: 'rgba(4, 5, 8, 0.58)',
      camZemin: 'rgba(10, 12, 16, 0.78)',
      camKenarlik: 'rgba(255, 255, 255, 0.14)',
      dockPasif: 'rgba(255, 255, 255, 0.68)',
      dockNoktaPasif: 'rgba(255, 255, 255, 0.40)',
      monokromButonZemin: '#FFFFFF',
      monokromButonYazi: '#0B0D12',
      golgeRenk: '#000000',
      golgeOpaklik: 0.45,
      vurgu: modBilgi.anaKoyu,
      vurguGradient: modBilgi.gradientKoyu,
      cekirdekIkonRenk: modBilgi.ikonRenkKoyu,
      vurguYumusak: modBilgi.yumusakKoyu,
      basari: '#34D399',
      basariYumusak: 'rgba(52, 211, 153, 0.15)',
      uyari: '#F59E0B',
      uyariYumusak: 'rgba(245, 158, 11, 0.16)',
      hata: '#FF385C',
      hataYumusak: 'rgba(255, 56, 92, 0.16)',
    };
  }

  return {
    koyuMu: false,
    mod,
    zemin: '#FFFFFF',
    kart: '#FFFFFF',
    ikincilYuzey: '#F7F7F7',
    girdiZemin: '#F7F7F7',
    sinir: '#EBEBEB',
    metin: '#171A20',
    ikincilMetin: '#484C54',
    solukMetin: '#717171',
    placeholder: '#9CA3AF',
    overlay: 'rgba(23, 26, 32, 0.34)',
    camZemin: 'rgba(255, 255, 255, 0.86)',
    camKenarlik: 'rgba(23, 26, 32, 0.10)',
    dockPasif: 'rgba(23, 26, 32, 0.58)',
    dockNoktaPasif: 'rgba(23, 26, 32, 0.32)',
    monokromButonZemin: '#171A20',
    monokromButonYazi: '#FFFFFF',
    golgeRenk: '#000000',
    golgeOpaklik: 0.06,
    vurgu: modBilgi.anaAcik,
    vurguGradient: modBilgi.gradientAcik,
    cekirdekIkonRenk: modBilgi.ikonRenkAcik,
    vurguYumusak: modBilgi.yumusakAcik,
    basari: '#059669',
    basariYumusak: 'rgba(5, 150, 105, 0.10)',
    uyari: '#D97706',
    uyariYumusak: 'rgba(217, 119, 6, 0.11)',
    hata: '#FF385C',
    hataYumusak: 'rgba(255, 56, 92, 0.10)',
  };
}

export function useUygulamaTemasi(mod: GorunumModu = 'tumu'): Tema {
  const sistemSemasi = useColorScheme();
  const koyuMu = sistemSemasi === 'dark';
  return useMemo(() => temaOlustur(koyuMu, mod), [koyuMu, mod]);
}
