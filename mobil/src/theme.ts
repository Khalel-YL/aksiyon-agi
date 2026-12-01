import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { GorunumModu, KartKalibi } from './types';

export interface ModStilBilgisi {
  anaKoyu: string;
  anaAcik: string;
  gradient: [string, string];
  yumusakAcik: string;
  yumusakKoyu: string;
  kisaEtiket: string;
  baslikEtiket: string;
  ikon: 'sparkles' | 'person' | 'shield-checkmark';
}

export const MOD_BILGILERI: Record<GorunumModu, ModStilBilgisi> = {
  tumu: {
    anaKoyu: '#D97757',
    anaAcik: '#C45D3B',
    gradient: ['#D97757', '#B95738'],
    yumusakAcik: 'rgba(196, 93, 59, 0.11)',
    yumusakKoyu: 'rgba(217, 119, 87, 0.18)',
    kisaEtiket: 'Tümü',
    baslikEtiket: 'Tüm Ağ',
    ikon: 'sparkles',
  },
  bireysel: {
    anaKoyu: '#38A38C',
    anaAcik: '#1F7A65',
    gradient: ['#38A38C', '#227968'],
    yumusakAcik: 'rgba(31, 122, 101, 0.11)',
    yumusakKoyu: 'rgba(56, 163, 140, 0.18)',
    kisaEtiket: 'Bireysel',
    baslikEtiket: 'Bireysel',
    ikon: 'person',
  },
  kurumsal: {
    anaKoyu: '#4688B5',
    anaAcik: '#255E8A',
    gradient: ['#4688B5', '#275D85'],
    yumusakAcik: 'rgba(37, 94, 138, 0.11)',
    yumusakKoyu: 'rgba(70, 136, 181, 0.18)',
    kisaEtiket: 'Kurumsal',
    baslikEtiket: 'Kurumsal',
    ikon: 'shield-checkmark',
  },
};

export const KALIP_GORSELLERI: Record<
  KartKalibi,
  {
    renk: string;
    yumusakKoyu: string;
    yumusakAcik: string;
    ikon:
      | 'megaphone-outline'
      | 'checkbox-outline'
      | 'shield-checkmark-outline'
      | 'wallet-outline'
      | 'people-outline';
  }
> = {
  bilgi_duyuru: {
    renk: '#4688B5',
    yumusakKoyu: 'rgba(70, 136, 181, 0.16)',
    yumusakAcik: 'rgba(70, 136, 181, 0.10)',
    ikon: 'megaphone-outline',
  },
  gorev_havuz: {
    renk: '#9B7BB8',
    yumusakKoyu: 'rgba(155, 123, 184, 0.16)',
    yumusakAcik: 'rgba(155, 123, 184, 0.11)',
    ikon: 'checkbox-outline',
  },
  onay_mutabakat: {
    renk: '#D97757',
    yumusakKoyu: 'rgba(217, 119, 87, 0.16)',
    yumusakAcik: 'rgba(217, 119, 87, 0.11)',
    ikon: 'shield-checkmark-outline',
  },
  tahsilat_odeme: {
    renk: '#38A38C',
    yumusakKoyu: 'rgba(56, 163, 140, 0.16)',
    yumusakAcik: 'rgba(56, 163, 140, 0.11)',
    ikon: 'wallet-outline',
  },
  karar_katilim: {
    renk: '#C77892',
    yumusakKoyu: 'rgba(199, 120, 146, 0.16)',
    yumusakAcik: 'rgba(199, 120, 146, 0.11)',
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
  monokromButonZemin: string;
  monokromButonYazi: string;
  golgeRenk: string;
  golgeOpaklik: number;
  vurgu: string;
  vurguGradient: [string, string];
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
      zemin: '#09090B',
      kart: '#131418',
      ikincilYuzey: '#1B1D23',
      girdiZemin: '#101115',
      sinir: 'rgba(255,255,255,0.08)',
      metin: '#F5F5F7',
      ikincilMetin: '#C9CCD4',
      solukMetin: '#8E929E',
      placeholder: '#606470',
      overlay: 'rgba(5, 5, 8, 0.56)',
      camZemin: 'rgba(20, 21, 27, 0.72)',
      camKenarlik: 'rgba(255, 255, 255, 0.13)',
      monokromButonZemin: '#F4F4F6',
      monokromButonYazi: '#111216',
      golgeRenk: '#000000',
      golgeOpaklik: 0.4,
      vurgu: modBilgi.anaKoyu,
      vurguGradient: modBilgi.gradient,
      vurguYumusak: modBilgi.yumusakKoyu,
      basari: '#38A38C',
      basariYumusak: 'rgba(56, 163, 140, 0.16)',
      uyari: '#D97757',
      uyariYumusak: 'rgba(217, 119, 87, 0.16)',
      hata: '#E05D5D',
      hataYumusak: 'rgba(224, 93, 93, 0.16)',
    };
  }

  return {
    koyuMu: false,
    mod,
    zemin: '#F4F3EF',
    kart: '#FFFFFF',
    ikincilYuzey: '#ECEAE4',
    girdiZemin: '#F9F8F5',
    sinir: 'rgba(15,23,42,0.07)',
    metin: '#141519',
    ikincilMetin: '#3E424D',
    solukMetin: '#666B76',
    placeholder: '#9498A3',
    overlay: 'rgba(20, 21, 25, 0.34)',
    camZemin: 'rgba(255, 255, 255, 0.76)',
    camKenarlik: 'rgba(15, 23, 42, 0.08)',
    monokromButonZemin: '#181A20',
    monokromButonYazi: '#FFFFFF',
    golgeRenk: '#141519',
    golgeOpaklik: 0.06,
    vurgu: modBilgi.anaAcik,
    vurguGradient: modBilgi.gradient,
    vurguYumusak: modBilgi.yumusakAcik,
    basari: '#1F7A65',
    basariYumusak: 'rgba(31, 122, 101, 0.11)',
    uyari: '#C45D3B',
    uyariYumusak: 'rgba(196, 93, 59, 0.12)',
    hata: '#C84343',
    hataYumusak: 'rgba(200, 67, 67, 0.11)',
  };
}

export function useUygulamaTemasi(mod: GorunumModu = 'tumu'): Tema {
  const sistemSemasi = useColorScheme();
  const koyuMu = sistemSemasi === 'dark';
  return useMemo(() => temaOlustur(koyuMu, mod), [koyuMu, mod]);
}
