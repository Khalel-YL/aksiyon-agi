import { ArketipTipi, GorunumModu, KapanisKurali } from '../types';

export type AliciTipi = 'kendime' | 'tek_kisi' | 'coklu';

export interface AkisKuraliTanimi {
  kod: KapanisKurali;
  etiket: string;
  aciklama: string;
}

export interface AkisKuraliSonucu {
  goster: boolean;
  varsayilan: KapanisKurali;
  secenekler: AkisKuraliTanimi[];
}

export const AKIS_KURALI_SOZLUGU: Record<
  'tekil' | 'ikili_mutabakat' | 'havuz_secim' | 'cogunluk_onayi' | 'toplu_dagitim',
  AkisKuraliTanimi
> = {
  tekil: {
    kod: 'tekil',
    etiket: 'Tek Adımda',
    aciklama: 'Tamamlandığında doğrudan kapanır',
  },
  ikili_mutabakat: {
    kod: 'ikili_mutabakat',
    etiket: 'Karşılıklı Onay',
    aciklama: 'Karşı tarafın teyidiyle kesinleşir',
  },
  havuz_secim: {
    kod: 'havuz_secim',
    etiket: 'Üstlenmeli',
    aciklama: 'Gruptan ilk alan sorumluluğu üstlenir',
  },
  cogunluk_onayi: {
    kod: 'cogunluk_onayi',
    etiket: 'Oylama',
    aciklama: 'Çoğunluğun kararıyla sonuçlanır',
  },
  toplu_dagitim: {
    kod: 'toplu_dagitim',
    etiket: 'Herkese Ayrı',
    aciklama: 'Her kişi kendi adımını ayrı onaylar',
  },
};

type DesteklenenKural = keyof typeof AKIS_KURALI_SOZLUGU;

function kuralListesiUret(kodlar: DesteklenenKural[]): AkisKuraliTanimi[] {
  return kodlar.map((kod) => AKIS_KURALI_SOZLUGU[kod]);
}

const TEK_KISI_VARSAYILAN_IKILI = new Set<string>([
  'rica_istek',
  'karar_fikir',
  'bulusma',
  'etkinlik_gezi',
  'randevu_bireysel',
  'ortak_hesap',
  'borc_alacak',
  'fatura_odeme',
  'ev_grup_payi',
  'gorev_atama',
  'talep_istek',
  'onay_karar',
  'teslim_kontrol',
  'alacak_tahsilat',
  'odeme_gider',
  'teklif_hakedis',
  'aidat_toplu_dagitim',
  'envanter_zimmet',
  'randevu_toplanti',
]);

const COKLU_MATRIS: Record<string, DesteklenenKural[]> = {
  // Bireysel
  karar_fikir: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  yapilacak: ['havuz_secim', 'tekil', 'ikili_mutabakat', 'toplu_dagitim'],
  alisveris_liste: ['havuz_secim', 'tekil', 'ikili_mutabakat'],
  rica_istek: ['havuz_secim', 'tekil', 'ikili_mutabakat'],
  ev_esya_bakimi: ['havuz_secim', 'tekil', 'ikili_mutabakat'],
  bulusma: ['toplu_dagitim', 'cogunluk_onayi', 'ikili_mutabakat'],
  etkinlik_gezi: ['toplu_dagitim', 'cogunluk_onayi', 'ikili_mutabakat'],
  randevu_bireysel: ['toplu_dagitim', 'ikili_mutabakat', 'tekil'],
  gunluk_plan: ['toplu_dagitim', 'ikili_mutabakat', 'tekil'],
  tek_seferlik: ['havuz_secim', 'toplu_dagitim', 'tekil'],
  duzenli_takip: ['havuz_secim', 'toplu_dagitim', 'tekil'],
  belge_onemli_tarih: ['havuz_secim', 'toplu_dagitim', 'tekil'],
  ortak_hesap: ['toplu_dagitim', 'ikili_mutabakat'],
  ev_grup_payi: ['toplu_dagitim', 'ikili_mutabakat'],
  borc_alacak: ['ikili_mutabakat', 'tekil'],
  fatura_odeme: ['havuz_secim', 'toplu_dagitim', 'ikili_mutabakat'],

  // Kurumsal
  gorev_atama: ['ikili_mutabakat', 'havuz_secim', 'toplu_dagitim', 'tekil'],
  talep_istek: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  onay_karar: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  teslim_kontrol: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  alacak_tahsilat: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  odeme_gider: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  aidat_toplu_dagitim: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  teklif_hakedis: ['ikili_mutabakat', 'cogunluk_onayi', 'tekil'],
  periyodik_bakim: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  sayac_esik: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  sozlesme_yenileme: ['ikili_mutabakat', 'tekil'],
  envanter_zimmet: ['ikili_mutabakat', 'tekil'],
  randevu_toplanti: ['toplu_dagitim', 'cogunluk_onayi', 'ikili_mutabakat'],
  vardiya_nobet: ['havuz_secim', 'ikili_mutabakat', 'tekil', 'toplu_dagitim'],
  kaynak_rezervasyon: ['ikili_mutabakat', 'tekil'],
  is_plani_program: ['toplu_dagitim', 'tekil', 'ikili_mutabakat'],
};

export function uygunAkisKurallariniGetir({
  mod,
  arketip,
  altTur,
  aliciTipi,
}: {
  mod: GorunumModu;
  arketip: ArketipTipi;
  altTur: string;
  aliciTipi: AliciTipi;
}): AkisKuraliSonucu {
  if (aliciTipi === 'kendime') {
    return {
      goster: false,
      varsayilan: 'tekil',
      secenekler: [],
    };
  }

  if (aliciTipi === 'tek_kisi') {
    const ikiliVarsayilan =
      TEK_KISI_VARSAYILAN_IKILI.has(altTur) ||
      arketip === 'transfer_deger' ||
      (mod === 'kurumsal' && arketip === 'surec_gorev');
    const sirali: DesteklenenKural[] = ikiliVarsayilan
      ? ['ikili_mutabakat', 'tekil']
      : ['tekil', 'ikili_mutabakat'];
    return {
      goster: true,
      varsayilan: sirali[0],
      secenekler: kuralListesiUret(sirali),
    };
  }

  const cokluKodlar = COKLU_MATRIS[altTur];
  if (cokluKodlar && cokluKodlar.length > 0) {
    return {
      goster: true,
      varsayilan: cokluKodlar[0],
      secenekler: kuralListesiUret(cokluKodlar),
    };
  }

  const fallback: DesteklenenKural[] =
    arketip === 'transfer_deger'
      ? ['ikili_mutabakat', 'toplu_dagitim', 'tekil']
      : arketip === 'zaman_kaynak'
      ? ['toplu_dagitim', 'cogunluk_onayi', 'ikili_mutabakat']
      : ['havuz_secim', 'ikili_mutabakat', 'tekil'];

  return {
    goster: true,
    varsayilan: fallback[0],
    secenekler: kuralListesiUret(fallback),
  };
}
