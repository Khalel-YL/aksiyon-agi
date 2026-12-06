import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { ArketipTipi, GorunumModu, KartKalibi } from './types';

export interface ArketipMikroRenk {
  ana: string;
  zemin: string;
}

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
  ikon: 'person-outline' | 'briefcase-outline';
}

export const MOD_BILGILERI: Record<GorunumModu, ModStilBilgisi> = {
  bireysel: {
    anaKoyu: '#F46A84',
    anaAcik: '#E11D48',
    gradientKoyu: ['#F46A84', '#C084FC'],
    gradientAcik: ['#F46A84', '#A855F7'],
    ikonRenkKoyu: '#FFFFFF',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: 'rgba(244, 106, 132, 0.12)',
    yumusakKoyu: 'rgba(244, 106, 132, 0.14)',
    kisaEtiket: 'Bireysel',
    baslikEtiket: 'Bireysel',
    ikon: 'person-outline',
  },
  kurumsal: {
    anaKoyu: '#5B7CFA',
    anaAcik: '#3B5BDB',
    gradientKoyu: ['#5B7CFA', '#38BDF8'],
    gradientAcik: ['#5B7CFA', '#06B6D4'],
    ikonRenkKoyu: '#DCE6FF',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: 'rgba(91, 124, 250, 0.12)',
    yumusakKoyu: 'rgba(91, 124, 250, 0.16)',
    kisaEtiket: 'Kurumsal',
    baslikEtiket: 'Kurumsal',
    ikon: 'briefcase-outline',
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
  aktifOdakSinir: string;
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
  arketipRenkleri: Record<ArketipTipi, ArketipMikroRenk>;
}

export function temaOlustur(koyuMu: boolean, mod: GorunumModu = 'bireysel'): Tema {
  const modBilgi = MOD_BILGILERI[mod];
  if (koyuMu) {
    return {
      koyuMu: true,
      mod,
      zemin: '#090A0F',
      kart: '#13151E',
      ikincilYuzey: '#1A1D29',
      girdiZemin: '#10121B',
      sinir: 'rgba(255, 255, 255, 0.08)',
      aktifOdakSinir: 'rgba(255, 255, 255, 0.16)',
      metin: '#FFFFFF',
      ikincilMetin: '#D1D5DB',
      solukMetin: '#8E929B',
      placeholder: '#5B606B',
      overlay: 'rgba(4, 5, 8, 0.62)',
      camZemin: 'rgba(13, 15, 22, 0.84)',
      camKenarlik: 'rgba(255, 255, 255, 0.12)',
      dockPasif: 'rgba(255, 255, 255, 0.68)',
      dockNoktaPasif: 'rgba(255, 255, 255, 0.40)',
      monokromButonZemin: '#FFFFFF',
      monokromButonYazi: '#090A0F',
      golgeRenk: '#000000',
      golgeOpaklik: 0.48,
      vurgu: modBilgi.anaKoyu,
      vurguGradient: modBilgi.gradientKoyu,
      cekirdekIkonRenk: modBilgi.ikonRenkKoyu,
      vurguYumusak: modBilgi.yumusakKoyu,
      basari: '#10B981',
      basariYumusak: 'rgba(16, 185, 129, 0.14)',
      uyari: '#F59E0B',
      uyariYumusak: 'rgba(245, 158, 11, 0.14)',
      hata: '#F46A84',
      hataYumusak: 'rgba(244, 106, 132, 0.16)',
      arketipRenkleri: {
        surec_gorev: { ana: '#10B981', zemin: 'rgba(16, 185, 129, 0.12)' },
        zaman_kaynak: { ana: '#818CF8', zemin: 'rgba(129, 140, 248, 0.12)' },
        varlik_dongu: { ana: '#F59E0B', zemin: 'rgba(245, 158, 11, 0.12)' },
        transfer_deger: { ana: '#F46A84', zemin: 'rgba(244, 106, 132, 0.12)' },
      },
    };
  }

  return {
    koyuMu: false,
    mod,
    zemin: '#FFFFFF',
    kart: '#FFFFFF',
    ikincilYuzey: '#F7F7F9',
    girdiZemin: '#F7F7F9',
    sinir: '#E5E7EB',
    aktifOdakSinir: '#CBD5E1',
    metin: '#171A20',
    ikincilMetin: '#484C54',
    solukMetin: '#6B7280',
    placeholder: '#9CA3AF',
    overlay: 'rgba(23, 26, 32, 0.34)',
    camZemin: 'rgba(255, 255, 255, 0.88)',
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
    hata: '#E11D48',
    hataYumusak: 'rgba(225, 29, 72, 0.10)',
    arketipRenkleri: {
      surec_gorev: { ana: '#059669', zemin: 'rgba(5, 150, 105, 0.10)' },
      zaman_kaynak: { ana: '#4F46E5', zemin: 'rgba(79, 70, 229, 0.10)' },
      varlik_dongu: { ana: '#D97706', zemin: 'rgba(217, 119, 6, 0.11)' },
      transfer_deger: { ana: '#E11D48', zemin: 'rgba(225, 29, 72, 0.10)' },
    },
  };
}

export function useUygulamaTemasi(mod: GorunumModu = 'bireysel'): Tema {
  const sistemSemasi = useColorScheme();
  const koyuMu = sistemSemasi === 'dark';
  return useMemo(() => temaOlustur(koyuMu, mod), [koyuMu, mod]);
}
