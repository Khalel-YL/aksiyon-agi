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
    anaKoyu: '#F472B6',
    anaAcik: '#BE185D',
    gradientKoyu: ['#F472B6', '#FBCFE8'],
    gradientAcik: ['#BE185D', '#EC4899'],
    ikonRenkKoyu: '#FDF2F8',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: '#FCE7F3',
    yumusakKoyu: 'rgba(244, 114, 182, 0.16)',
    kisaEtiket: 'Bireysel',
    baslikEtiket: 'Bireysel',
    ikon: 'person-outline',
  },
  kurumsal: {
    anaKoyu: '#38BDF8',
    anaAcik: '#1D4ED8',
    gradientKoyu: ['#1D4ED8', '#38BDF8'],
    gradientAcik: ['#1D4ED8', '#2563EB'],
    ikonRenkKoyu: '#E0F2FE',
    ikonRenkAcik: '#FFFFFF',
    hedefRadius: 29,
    yumusakAcik: 'rgba(29, 78, 216, 0.11)',
    yumusakKoyu: 'rgba(56, 189, 248, 0.16)',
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
      zemin: bireyselMi ? '#110B10' : '#0A0F1A',
      kart: bireyselMi ? '#1F1620' : '#151E30',
      ikincilYuzey: bireyselMi ? '#281B29' : '#182235',
      girdiZemin: bireyselMi ? '#171018' : '#0F172A',
      sinir: bireyselMi
        ? 'rgba(244, 114, 182, 0.16)'
        : 'rgba(255, 255, 255, 0.08)',
      aktifOdakSinir: bireyselMi
        ? 'rgba(244, 114, 182, 0.38)'
        : 'rgba(56, 189, 248, 0.36)',
      metin: '#F8FAFC',
      ikincilMetin: bireyselMi ? '#EADCE4' : '#CBD5E1',
      solukMetin: bireyselMi ? '#B296A6' : '#94A3B8',
      placeholder: bireyselMi ? '#7D6072' : '#64748B',
      overlay: bireyselMi ? 'rgba(12, 7, 11, 0.72)' : 'rgba(6, 10, 18, 0.72)',
      camZemin: bireyselMi
        ? 'rgba(24, 15, 24, 0.90)'
        : 'rgba(15, 23, 42, 0.90)',
      camKenarlik: bireyselMi
        ? 'rgba(244, 114, 182, 0.24)'
        : 'rgba(56, 189, 248, 0.24)',
      dockPasif: 'rgba(248, 250, 252, 0.65)',
      dockNoktaPasif: 'rgba(248, 250, 252, 0.35)',
      monokromButonZemin: bireyselMi ? '#FBCFE8' : '#E0F2FE',
      monokromButonYazi: bireyselMi ? '#2A121D' : '#0F172A',
      golgeRenk: '#000000',
      golgeOpaklik: 0.42,
      vurgu: modBilgi.anaKoyu,
      ikincilVurgu: bireyselMi ? '#FBCFE8' : '#38BDF8',
      vurguGradient: modBilgi.gradientKoyu,
      cekirdekIkonRenk: modBilgi.ikonRenkKoyu,
      vurguYumusak: modBilgi.yumusakKoyu,
      ortamIsik1: bireyselMi ? '#F472B6' : '#1D4ED8',
      ortamIsik2: bireyselMi ? '#FBCFE8' : '#38BDF8',
      ortamIsik3: bireyselMi ? '#DB2777' : '#0EA5E9',
      basari: '#10B981',
      basariYumusak: 'rgba(16, 185, 129, 0.14)',
      uyari: '#F59E0B',
      uyariYumusak: 'rgba(245, 158, 11, 0.15)',
      hata: '#F43F5E',
      hataYumusak: 'rgba(244, 63, 94, 0.16)',
      arketipRenkleri: {
        surec_gorev: { ana: '#10B981', zemin: 'rgba(16, 185, 129, 0.12)' },
        zaman_kaynak: { ana: '#38BDF8', zemin: 'rgba(56, 189, 248, 0.12)' },
        varlik_dongu: { ana: '#F59E0B', zemin: 'rgba(245, 158, 11, 0.12)' },
        transfer_deger: { ana: '#F43F5E', zemin: 'rgba(244, 63, 94, 0.12)' },
      },
    };
  }

  return {
    koyuMu: false,
    mod,
    zemin: bireyselMi ? '#FDF7FA' : '#F5F7FB',
    kart: '#FFFFFF',
    ikincilYuzey: bireyselMi ? '#FCE7F3' : '#EDF3FC',
    girdiZemin: bireyselMi ? '#FDF2F8' : '#EFF4FC',
    sinir: bireyselMi
      ? 'rgba(190, 24, 93, 0.09)'
      : 'rgba(15, 23, 42, 0.06)',
    aktifOdakSinir: bireyselMi
      ? 'rgba(190, 24, 93, 0.32)'
      : 'rgba(29, 78, 216, 0.30)',
    metin: bireyselMi ? '#2A121D' : '#0F172A',
    ikincilMetin: bireyselMi ? '#57283D' : '#334155',
    solukMetin: bireyselMi ? '#834D65' : '#64748B',
    placeholder: bireyselMi ? '#B18499' : '#94A3B8',
    overlay: bireyselMi ? 'rgba(42, 18, 29, 0.42)' : 'rgba(15, 23, 42, 0.42)',
    camZemin: bireyselMi ? 'rgba(255, 250, 252, 0.92)' : 'rgba(255, 255, 255, 0.90)',
    camKenarlik: bireyselMi
      ? 'rgba(190, 24, 93, 0.14)'
      : 'rgba(29, 78, 216, 0.16)',
    dockPasif: bireyselMi ? 'rgba(42, 18, 29, 0.56)' : 'rgba(15, 23, 42, 0.56)',
    dockNoktaPasif: bireyselMi ? 'rgba(42, 18, 29, 0.28)' : 'rgba(15, 23, 42, 0.28)',
    monokromButonZemin: bireyselMi ? '#BE185D' : '#0F172A',
    monokromButonYazi: '#FFFFFF',
    golgeRenk: bireyselMi ? '#831843' : '#0F172A',
    golgeOpaklik: 0.06,
    vurgu: modBilgi.anaAcik,
    ikincilVurgu: bireyselMi ? '#F472B6' : '#38BDF8',
    vurguGradient: modBilgi.gradientAcik,
    cekirdekIkonRenk: modBilgi.ikonRenkAcik,
    vurguYumusak: modBilgi.yumusakAcik,
    ortamIsik1: bireyselMi ? '#EC4899' : '#1D4ED8',
    ortamIsik2: bireyselMi ? '#FBCFE8' : '#38BDF8',
    ortamIsik3: bireyselMi ? '#BE185D' : '#0EA5E9',
    basari: '#059669',
    basariYumusak: 'rgba(5, 150, 105, 0.10)',
    uyari: '#D97706',
    uyariYumusak: 'rgba(217, 119, 6, 0.11)',
    hata: '#E11D48',
    hataYumusak: 'rgba(225, 29, 72, 0.10)',
    arketipRenkleri: {
      surec_gorev: { ana: '#059669', zemin: 'rgba(5, 150, 105, 0.10)' },
      zaman_kaynak: { ana: '#1D4ED8', zemin: 'rgba(29, 78, 216, 0.10)' },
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
