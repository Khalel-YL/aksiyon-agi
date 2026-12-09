import { Ionicons } from '@expo/vector-icons';
import {
  AtanabilirPanelRolu,
  OzelYetkilerHaritasi,
  PanelGorunumu,
  PanelRolu,
  PanelYetkiAnahtari,
} from '../types';

export type {
  AtanabilirPanelRolu,
  OzelYetkilerHaritasi,
  PanelRolu,
  PanelYetkiAnahtari,
};

export interface PanelYetkiTanimi {
  kod: PanelYetkiAnahtari;
  baslik: string;
  aciklama: string;
  ikon: keyof typeof Ionicons.glyphMap;
}

export interface RolRenkStili {
  yazi: string;
  arkaPlan: string;
  kenarlik: string;
}

export interface PanelRolSabloni {
  kod: PanelRolu;
  etiket: string;
  kisaEtiket: string;
  aciklama: string;
  ikon: keyof typeof Ionicons.glyphMap;
  kilitli: boolean;
  sadecePatronAtayabilir?: boolean;
  panelSilmeArsiv?: boolean;
  varsayilanYetkiler: Record<PanelYetkiAnahtari, boolean>;
  renk: {
    acik: RolRenkStili;
    koyu: RolRenkStili;
  };
}

export const PANEL_YETKI_ANAHTARLARI: PanelYetkiTanimi[] = [
  {
    kod: 'kart_olustur',
    baslik: 'Kart oluştur & atama yap',
    aciklama: 'Panel içinde yeni aksiyon kartı açabilir ve ekip üyelerine iş atayabilir.',
    ikon: 'add-circle-outline',
  },
  {
    kod: 'toplu_dagitim',
    baslik: 'Toplu dağıtım & çoklu gönderim',
    aciklama: 'Birden fazla üyeye aynı anda çoklu veya toplu tahsilat/görev kartı gönderebilir.',
    ikon: 'layers-outline',
  },
  {
    kod: 'teslimat_onayla',
    baslik: 'Teslimat onayla & revize iste',
    aciklama: 'Tamamlanan işleri onaylayıp kapatabilir, eksiklerde revize isteyebilir.',
    ikon: 'checkmark-done-outline',
  },
  {
    kod: 'kasa_gor',
    baslik: 'Kasa & finans özetini görüntüle',
    aciklama: 'Kasa sekmesini, gelir/gider özetini, nakit öngörüsünü ve defteri inceleyebilir.',
    ikon: 'eye-outline',
  },
  {
    kod: 'kasa_yaz',
    baslik: 'Kasaya gelir/gider, tahsilat & IBAN işle',
    aciklama: 'Kasaya gelir/gider ekleyebilir, vadeli kayıtları tahsil edebilir ve panel IBAN bilgisini yönetebilir.',
    ikon: 'wallet-outline',
  },
  {
    kod: 'ters_kayit',
    baslik: 'Ters kayıt / iptal oluştur',
    aciklama: 'Hatalı finans hareketleri için gerekçeli ters kayıt açabilir.',
    ikon: 'return-up-back-outline',
  },
  {
    kod: 'uye_yonet',
    baslik: 'Üye davet et, rol ver & çıkar',
    aciklama: 'QR/link ve çember üzerinden davet oluşturabilir, üye yetkilerini ve unvanlarını yönetebilir.',
    ikon: 'people-outline',
  },
  {
    kod: 'panel_ayar',
    baslik: 'Panel ayarları & bağlı köprüleri yönet',
    aciklama: 'Panel adı, modüller, sessiz saatler ve paneller arası köprü bağlantılarını yönetebilir.',
    ikon: 'settings-outline',
  },
];

export const PANEL_YETKI_KODLARI: PanelYetkiAnahtari[] = PANEL_YETKI_ANAHTARLARI.map(
  (y) => y.kod
);

export const PANEL_ROL_SABLONLARI: Record<PanelRolu, PanelRolSabloni> = {
  sahip: {
    kod: 'sahip',
    etiket: 'Patron / Kurucu',
    kisaEtiket: 'Patron',
    aciklama:
      'Kilitli tam yetki. Tüm 8 yetki aktiftir; paneli silme ve arşivleme yalnızca kurucuya aittir.',
    ikon: 'shield-checkmark',
    kilitli: true,
    panelSilmeArsiv: true,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: true,
      teslimat_onayla: true,
      kasa_gor: true,
      kasa_yaz: true,
      ters_kayit: true,
      uye_yonet: true,
      panel_ayar: true,
    },
    renk: {
      acik: {
        yazi: '#B45309',
        arkaPlan: '#FEF3C7',
        kenarlik: '#F59E0B',
      },
      koyu: {
        yazi: '#FBBF24',
        arkaPlan: 'rgba(245, 158, 11, 0.16)',
        kenarlik: 'rgba(245, 158, 11, 0.42)',
      },
    },
  },
  yedek_sahip: {
    kod: 'yedek_sahip',
    etiket: 'Genel Müdür / Ortak',
    kisaEtiket: 'Genel Müdür',
    aciklama:
      'Panel silme ve arşivleme dışındaki tüm 8 operasyonda tam yetkili üst yönetim rolü.',
    ikon: 'ribbon-outline',
    kilitli: false,
    sadecePatronAtayabilir: true,
    panelSilmeArsiv: false,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: true,
      teslimat_onayla: true,
      kasa_gor: true,
      kasa_yaz: true,
      ters_kayit: true,
      uye_yonet: true,
      panel_ayar: true,
    },
    renk: {
      acik: {
        yazi: '#1D4ED8',
        arkaPlan: '#DBEAFE',
        kenarlik: '#60A5FA',
      },
      koyu: {
        yazi: '#60A5FA',
        arkaPlan: 'rgba(59, 130, 246, 0.16)',
        kenarlik: 'rgba(59, 130, 246, 0.40)',
      },
    },
  },
  yonetici: {
    kod: 'yonetici',
    etiket: 'Müdür / Yönetici',
    kisaEtiket: 'Müdür',
    aciklama:
      'Ekip, görev, onay, ayarlar ve kasa izleme yetkisine sahiptir; kasa yazma ve ters kayıt kapalıdır.',
    ikon: 'briefcase-outline',
    kilitli: false,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: true,
      teslimat_onayla: true,
      kasa_gor: true,
      kasa_yaz: false,
      ters_kayit: false,
      uye_yonet: true,
      panel_ayar: true,
    },
    renk: {
      acik: {
        yazi: '#6D28D9',
        arkaPlan: '#EDE9FE',
        kenarlik: '#A78BFA',
      },
      koyu: {
        yazi: '#A78BFA',
        arkaPlan: 'rgba(139, 92, 246, 0.16)',
        kenarlik: 'rgba(139, 92, 246, 0.40)',
      },
    },
  },
  muhasebeci: {
    kod: 'muhasebeci',
    etiket: 'Muhasebe / Finans',
    kisaEtiket: 'Muhasebe',
    aciklama:
      'Kasa görüntüleme, gelir/gider, tahsilat ve IBAN işlemlerini yürütür; üye/panel yönetimi kapalıdır.',
    ikon: 'calculator-outline',
    kilitli: false,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: true,
      teslimat_onayla: true,
      kasa_gor: true,
      kasa_yaz: true,
      ters_kayit: false,
      uye_yonet: false,
      panel_ayar: false,
    },
    renk: {
      acik: {
        yazi: '#047857',
        arkaPlan: '#D1FAE5',
        kenarlik: '#34D399',
      },
      koyu: {
        yazi: '#34D399',
        arkaPlan: 'rgba(16, 185, 129, 0.16)',
        kenarlik: 'rgba(16, 185, 129, 0.40)',
      },
    },
  },
  saha_gorevlisi: {
    kod: 'saha_gorevlisi',
    etiket: 'Ekip Lideri / Saha',
    kisaEtiket: 'Saha Sorumlusu',
    aciklama:
      'Sahada kart açar, teslimat onaylar ve kart tahsilatı işler; genel kasa defteri ve yönetim kapalıdır.',
    ikon: 'construct-outline',
    kilitli: false,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: false,
      teslimat_onayla: true,
      kasa_gor: false,
      kasa_yaz: true,
      ters_kayit: false,
      uye_yonet: false,
      panel_ayar: false,
    },
    renk: {
      acik: {
        yazi: '#0F766E',
        arkaPlan: '#CCFBF1',
        kenarlik: '#2DD4BF',
      },
      koyu: {
        yazi: '#2DD4BF',
        arkaPlan: 'rgba(20, 184, 166, 0.16)',
        kenarlik: 'rgba(20, 184, 166, 0.40)',
      },
    },
  },
  katilimci: {
    kod: 'katilimci',
    etiket: 'Personel / Üye',
    kisaEtiket: 'Personel',
    aciklama:
      'Kendisine atanan işleri görür, madde tikler, görsel yükler, onaya gönderir ve yeni kart açabilir.',
    ikon: 'person-outline',
    kilitli: false,
    varsayilanYetkiler: {
      kart_olustur: true,
      toplu_dagitim: false,
      teslimat_onayla: false,
      kasa_gor: false,
      kasa_yaz: false,
      ters_kayit: false,
      uye_yonet: false,
      panel_ayar: false,
    },
    renk: {
      acik: {
        yazi: '#334155',
        arkaPlan: '#F1F5F9',
        kenarlik: '#CBD5E1',
      },
      koyu: {
        yazi: '#CBD5E1',
        arkaPlan: 'rgba(148, 163, 184, 0.15)',
        kenarlik: 'rgba(148, 163, 184, 0.34)',
      },
    },
  },
  mali_musavir_denetci: {
    kod: 'mali_musavir_denetci',
    etiket: 'Mali Müşavir / Denetçi',
    kisaEtiket: 'Denetçi',
    aciklama:
      'Kilitli salt-okunur denetim rolü. Yalnızca kasa ve finans özetini görüntüler; yazma izinleri kapalıdır.',
    ikon: 'eye-outline',
    kilitli: true,
    varsayilanYetkiler: {
      kart_olustur: false,
      toplu_dagitim: false,
      teslimat_onayla: false,
      kasa_gor: true,
      kasa_yaz: false,
      ters_kayit: false,
      uye_yonet: false,
      panel_ayar: false,
    },
    renk: {
      acik: {
        yazi: '#BE123C',
        arkaPlan: '#FFE4E6',
        kenarlik: '#FB7185',
      },
      koyu: {
        yazi: '#FB7185',
        arkaPlan: 'rgba(244, 63, 94, 0.16)',
        kenarlik: 'rgba(244, 63, 94, 0.40)',
      },
    },
  },
};

export const TUM_PANEL_ROLLERI: PanelRolu[] = [
  'sahip',
  'yedek_sahip',
  'yonetici',
  'muhasebeci',
  'saha_gorevlisi',
  'katilimci',
  'mali_musavir_denetci',
];

export const ATANABILIR_ROLLER: AtanabilirPanelRolu[] = [
  'yedek_sahip',
  'yonetici',
  'muhasebeci',
  'saha_gorevlisi',
  'katilimci',
  'mali_musavir_denetci',
];

export function rolNormalizeEt(rol?: string | null): PanelRolu {
  const temiz = (rol ?? '').trim();
  if (temiz === 'ortak') return 'yedek_sahip';
  if (temiz === 'personel' || temiz === 'uye') return 'katilimci';
  if (temiz in PANEL_ROL_SABLONLARI) {
    return temiz as PanelRolu;
  }
  return 'katilimci';
}

export function etkinYetkileriHesapla(
  rol?: string | null,
  ozelYetkiler?: OzelYetkilerHaritasi | Record<string, unknown> | null
): Record<PanelYetkiAnahtari, boolean> {
  const kanonik = rolNormalizeEt(rol);
  const sablon = PANEL_ROL_SABLONLARI[kanonik];
  const sonuc: Record<PanelYetkiAnahtari, boolean> = {
    ...sablon.varsayilanYetkiler,
  };

  if (kanonik === 'sahip') {
    for (const anahtar of PANEL_YETKI_KODLARI) {
      sonuc[anahtar] = true;
    }
    return sonuc;
  }

  if (kanonik === 'mali_musavir_denetci') {
    for (const anahtar of PANEL_YETKI_KODLARI) {
      sonuc[anahtar] = anahtar === 'kasa_gor';
    }
    return sonuc;
  }

  if (ozelYetkiler && typeof ozelYetkiler === 'object') {
    for (const anahtar of PANEL_YETKI_KODLARI) {
      const deger = (ozelYetkiler as Record<string, unknown>)[anahtar];
      if (typeof deger === 'boolean') {
        sonuc[anahtar] = deger;
      }
    }
  }

  return sonuc;
}

export function panelYetkisiVarMi(
  panel: Pick<PanelGorunumu, 'rol' | 'ozel_yetkiler'> | null | undefined,
  yetki: PanelYetkiAnahtari
): boolean {
  if (!panel) return false;
  const etkin = etkinYetkileriHesapla(panel.rol, panel.ozel_yetkiler);
  return Boolean(etkin[yetki]);
}

export function ozelYetkiFarkiVarMi(
  rol?: string | null,
  ozelYetkiler?: OzelYetkilerHaritasi | Record<string, unknown> | null
): boolean {
  const kanonik = rolNormalizeEt(rol);
  if (kanonik === 'sahip' || kanonik === 'mali_musavir_denetci') {
    return false;
  }
  const varsayilan = PANEL_ROL_SABLONLARI[kanonik].varsayilanYetkiler;
  const etkin = etkinYetkileriHesapla(kanonik, ozelYetkiler);
  return PANEL_YETKI_KODLARI.some((kod) => etkin[kod] !== varsayilan[kod]);
}

export function ozelYetkiFarkiniTemizle(
  rol: PanelRolu,
  etkinYetkiler: Record<PanelYetkiAnahtari, boolean>
): OzelYetkilerHaritasi {
  const kanonik = rolNormalizeEt(rol);
  if (kanonik === 'sahip' || kanonik === 'mali_musavir_denetci') {
    return {};
  }
  const varsayilan = PANEL_ROL_SABLONLARI[kanonik].varsayilanYetkiler;
  const fark: OzelYetkilerHaritasi = {};
  for (const kod of PANEL_YETKI_KODLARI) {
    if (Boolean(etkinYetkiler[kod]) !== varsayilan[kod]) {
      fark[kod] = Boolean(etkinYetkiler[kod]);
    }
  }
  return fark;
}

export function rolRozetStiliGetir(
  rol?: string | null,
  koyuMu = false
): PanelRolSabloni & { stil: RolRenkStili } {
  const kanonik = rolNormalizeEt(rol);
  const sablon = PANEL_ROL_SABLONLARI[kanonik];
  return {
    ...sablon,
    stil: koyuMu ? sablon.renk.koyu : sablon.renk.acik,
  };
}
