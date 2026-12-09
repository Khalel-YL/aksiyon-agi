import { createStyles } from '../../src/styles';
import { temaOlustur } from '../../src/theme';
import {
  EnrichedConnection,
  GorunumModu,
  KartKaydi,
  KullaniciKaydi,
  PanelGorunumu,
} from '../../src/types';

export function temaVeStilGetir(mod: GorunumModu = 'bireysel', koyuMu = false) {
  const tema = temaOlustur(koyuMu, mod);
  const styles = createStyles(tema);
  return { tema, styles };
}

export const TEST_KULLANICI: KullaniciKaydi = {
  id: 'kul-1',
  auth_user_id: 'auth-1',
  ad_soyad: 'Halil Yıldırım',
  telefon_e164: '+905551112233',
};

export const TEST_PANELLER: PanelGorunumu[] = [
  {
    id: 'panel-bireysel',
    ad: 'Bireysel Alanım',
    panel_kodu: 'EV-01',
    tip: 'kisisel',
    sapka_etiketi: 'Bireysel',
    bag_tipi: 'ortak_havuz',
    rol: 'sahip',
    finans_katmani_aktif: false,
    aktif_arketipler: ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger'],
  },
  {
    id: 'panel-kurumsal-1',
    ad: 'Yıldız Holding',
    panel_kodu: 'YLD-01',
    tip: 'bagimsiz_birim',
    sapka_etiketi: 'İş / Ekip',
    bag_tipi: 'yildiz_panel',
    rol: 'sahip',
    finans_katmani_aktif: true,
    aktif_arketipler: ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger'],
  },
  {
    id: 'panel-kurumsal-2',
    ad: 'Lojistik Birimi',
    panel_kodu: 'LOJ-02',
    tip: 'bagimsiz_birim',
    sapka_etiketi: 'İş / Ekip',
    bag_tipi: 'yildiz_panel',
    rol: 'sahip',
    finans_katmani_aktif: true,
    aktif_arketipler: ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger'],
  },
];

export const TEST_BAGLANTILAR: EnrichedConnection[] = [
  {
    connection: {
      id: 'conn-1',
      requester_id: 'kul-1',
      addressee_id: 'kul-2',
      relation_type: 'spouse',
      status: 'accepted',
      created_at: '2026-01-01T00:00:00Z',
    } as any,
    otherAuthUserId: 'auth-2',
    otherFullName: 'Ayşe Yıldırım',
    isIncoming: false,
    privacyControl: null,
  },
];

export function testKartiOlustur(ek: Partial<KartKaydi> = {}): KartKaydi {
  return {
    id: 'kart-1',
    panel_id: 'panel-kurumsal-1',
    gonderen_kullanici_id: 'kul-1',
    hedef_kullanici_id: 'kul-2',
    kalip: 'gorev_havuz',
    durum: 'islemde',
    baslik: 'Test Kartı',
    aciklama: 'Açıklama',
    tutar: null,
    para_birimi: 'TRY',
    acil_mi: false,
    olusturulma_tarihi: '2026-12-09T10:00:00Z',
    arketip: 'surec_gorev',
    kapanis: 'tekil',
    mali_kritik: false,
    gorsel_zorunlu: false,
    duyuru_modu: false,
    versiyon: 1,
    ozel_alanlar: {},
    ...ek,
  };
}
