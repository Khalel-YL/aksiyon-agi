import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { ArketipTipi, GorunumModu, KartKalibi } from './types';

export type TemaTercihi = 'sistem' | 'acik' | 'koyu';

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
    gradientKoyu: ['#F46A84', '#F3C6A5'],
    gradientAcik: ['#E11D48', '#E9B882'],
    ikonRenkKoyu: '#FFF5F7',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: 'rgba(225, 29, 72, 0.11)',
    yumusakKoyu: 'rgba(244, 106, 132, 0.16)',
    kisaEtiket: 'Bireysel',
    baslikEtiket: 'Bireysel',
    ikon: 'person-outline',
  },
  kurumsal: {
    anaKoyu: '#5B7CFA',
    anaAcik: '#3B5BDB',
    gradientKoyu: ['#5B7CFA', '#38BDF8'],
    gradientAcik: ['#3B5BDB', '#7DA4F8'],
    ikonRenkKoyu: '#DCE6FF',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: 'rgba(59, 91, 219, 0.12)',
    yumusakKoyu: 'rgba(91, 124, 250, 0.18)',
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
  ikincilVurgu: string;
  vurguGradient: [string, string];
  cekirdekIkonRenk: string;
  vurguYumusak: string;
  ortamIsik1: string;
  ortamIsik2: string;
  ortamIsik3: string;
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
  const bireyselMi = mod === 'bireysel';

  if (koyuMu) {
    return {
      koyuMu: true,
      mod,
      zemin: bireyselMi ? '#0C080D' : '#070B14',
      kart: bireyselMi ? 'rgba(24, 18, 28, 0.86)' : 'rgba(15, 22, 38, 0.86)',
      ikincilYuzey: bireyselMi ? '#1D1523' : '#141E33',
      girdiZemin: bireyselMi ? '#16101B' : '#0F172A',
      sinir: bireyselMi
        ? 'rgba(244, 106, 132, 0.14)'
        : 'rgba(91, 124, 250, 0.16)',
      aktifOdakSinir: bireyselMi
        ? 'rgba(244, 106, 132, 0.34)'
        : 'rgba(91, 124, 250, 0.36)',
      metin: '#FFFFFF',
      ikincilMetin: bireyselMi ? '#E5DCE2' : '#D5DDF0',
      solukMetin: bireyselMi ? '#9E8F9B' : '#8A97B2',
      placeholder: bireyselMi ? '#6B5D68' : '#56647F',
      overlay: bireyselMi ? 'rgba(10, 6, 12, 0.68)' : 'rgba(5, 8, 16, 0.68)',
      camZemin: bireyselMi
        ? 'rgba(22, 14, 24, 0.86)'
        : 'rgba(11, 18, 32, 0.86)',
      camKenarlik: bireyselMi
        ? 'rgba(244, 106, 132, 0.22)'
        : 'rgba(91, 124, 250, 0.24)',
      dockPasif: 'rgba(255, 255, 255, 0.68)',
      dockNoktaPasif: 'rgba(255, 255, 255, 0.38)',
      monokromButonZemin: bireyselMi ? '#FFF5F7' : '#DCE6FF',
      monokromButonYazi: bireyselMi ? '#1A0B12' : '#080D1A',
      golgeRenk: '#000000',
      golgeOpaklik: 0.48,
      vurgu: modBilgi.anaKoyu,
      ikincilVurgu: bireyselMi ? '#F3C6A5' : '#DCE6FF',
      vurguGradient: modBilgi.gradientKoyu,
      cekirdekIkonRenk: modBilgi.ikonRenkKoyu,
      vurguYumusak: modBilgi.yumusakKoyu,
      ortamIsik1: bireyselMi ? '#F46A84' : '#5B7CFA',
      ortamIsik2: bireyselMi ? '#F3C6A5' : '#38BDF8',
      ortamIsik3: bireyselMi ? '#A855F7' : '#7DA4F8',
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
    zemin: bireyselMi ? '#FAF5F6' : '#F2F6FC',
    kart: 'rgba(255, 255, 255, 0.92)',
    ikincilYuzey: bireyselMi ? '#F5EBEE' : '#E8EFFA',
    girdiZemin: bireyselMi ? '#F5EBEE' : '#E8EFFA',
    sinir: bireyselMi
      ? 'rgba(225, 29, 72, 0.11)'
      : 'rgba(59, 91, 219, 0.12)',
    aktifOdakSinir: bireyselMi
      ? 'rgba(225, 29, 72, 0.28)'
      : 'rgba(59, 91, 219, 0.30)',
    metin: bireyselMi ? '#241118' : '#10182F',
    ikincilMetin: bireyselMi ? '#573F49' : '#3E4B68',
    solukMetin: bireyselMi ? '#7E6570' : '#64748B',
    placeholder: bireyselMi ? '#A8919B' : '#94A3B8',
    overlay: bireyselMi
      ? 'rgba(42, 18, 28, 0.36)'
      : 'rgba(18, 28, 61, 0.36)',
    camZemin: bireyselMi
      ? 'rgba(253, 247, 248, 0.88)'
      : 'rgba(245, 249, 255, 0.88)',
    camKenarlik: bireyselMi
      ? 'rgba(225, 29, 72, 0.14)'
      : 'rgba(59, 91, 219, 0.15)',
    dockPasif: bireyselMi
      ? 'rgba(42, 18, 28, 0.58)'
      : 'rgba(18, 28, 61, 0.58)',
    dockNoktaPasif: bireyselMi
      ? 'rgba(42, 18, 28, 0.30)'
      : 'rgba(18, 28, 61, 0.30)',
    monokromButonZemin: bireyselMi ? '#2A121C' : '#121C3D',
    monokromButonYazi: '#FFFFFF',
    golgeRenk: bireyselMi ? '#4A182B' : '#0F1F4D',
    golgeOpaklik: 0.08,
    vurgu: modBilgi.anaAcik,
    ikincilVurgu: bireyselMi ? '#E9B882' : '#7DA4F8',
    vurguGradient: modBilgi.gradientAcik,
    cekirdekIkonRenk: modBilgi.ikonRenkAcik,
    vurguYumusak: modBilgi.yumusakAcik,
    ortamIsik1: bireyselMi ? '#F46A84' : '#3B5BDB',
    ortamIsik2: bireyselMi ? '#E9B882' : '#7DA4F8',
    ortamIsik3: bireyselMi ? '#C084FC' : '#06B6D4',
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

export function useUygulamaTemasi(
  mod: GorunumModu = 'bireysel',
  temaTercihi: TemaTercihi = 'sistem'
): Tema {
  const sistemSemasi = useColorScheme();
  const koyuMu =
    temaTercihi === 'koyu'
      ? true
      : temaTercihi === 'acik'
      ? false
      : sistemSemasi === 'dark';
  return useMemo(() => temaOlustur(koyuMu, mod), [koyuMu, mod]);
}
