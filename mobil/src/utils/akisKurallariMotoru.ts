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
  'bulusma_etkinlik',
  'etkinlik_gezi',
  'randevu_bireysel',
  'randevu_ziyaret',
  'seyahat_program',
  'ev_aile_plani',
  'duzenli_tekrarli',
  'onemli_gun',
  'evrak_bakim',
  'ortak_hesap',
  'ortak_masraf',
  'borc_alacak',
  'fatura_odeme',
  'fatura_aidat',
  'duzenli_odeme',
  'ev_grup_payi',
  'gorev_atama',
  'talep_istek',
  'onay_karar',
  'onay_karti',
  'teslim_kontrol',
  'alacak_tahsilat',
  'odeme_gider',
  'teklif_hakedis',
  'aidat_toplu_dagitim',
  'aidat_toplu',
  'bakim_dongusu',
  'sayac_olcum',
  'sozlesme',
  'envanter_zimmet',
  'randevu_toplanti',
  'is_plan_program',
]);

const COKLU_MATRIS: Record<string, DesteklenenKural[]> = {
  // Kurumsal
  gorev_atama: ['ikili_mutabakat', 'havuz_secim', 'toplu_dagitim', 'tekil'],
  talep_istek: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  onay_karar: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  onay_karti: ['cogunluk_onayi', 'ikili_mutabakat', 'toplu_dagitim'],
  teslim_kontrol: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  alacak_tahsilat: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  odeme_gider: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  aidat_toplu_dagitim: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  aidat_toplu: ['ikili_mutabakat', 'toplu_dagitim', 'tekil'],
  teklif_hakedis: ['ikili_mutabakat', 'cogunluk_onayi', 'tekil'],
  periyodik_bakim: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  bakim_dongusu: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  sayac_esik: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  sayac_olcum: ['havuz_secim', 'ikili_mutabakat', 'tekil'],
  sozlesme_yenileme: ['ikili_mutabakat', 'tekil'],
  sozlesme: ['ikili_mutabakat', 'tekil'],
  envanter_zimmet: ['ikili_mutabakat', 'tekil'],
  randevu_toplanti: ['toplu_dagitim', 'cogunluk_onayi', 'ikili_mutabakat'],
  vardiya_nobet: ['havuz_secim', 'ikili_mutabakat', 'tekil', 'toplu_dagitim'],
  kaynak_rezervasyon: ['ikili_mutabakat', 'tekil'],
  is_plani_program: ['toplu_dagitim', 'tekil', 'ikili_mutabakat'],
  is_plan_program: ['toplu_dagitim', 'tekil', 'ikili_mutabakat'],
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

  // Bireysel modda create_isolated_card_v2 yalnızca tekil ve ikili_mutabakat destekler
  if (mod === 'bireysel') {
    const ikiliVarsayilan =
      TEK_KISI_VARSAYILAN_IKILI.has(altTur) || arketip === 'transfer_deger';
    const sirali: DesteklenenKural[] = ikiliVarsayilan
      ? ['ikili_mutabakat', 'tekil']
      : ['tekil', 'ikili_mutabakat'];
    return {
      goster: true,
      varsayilan: sirali[0],
      secenekler: kuralListesiUret(sirali),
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
