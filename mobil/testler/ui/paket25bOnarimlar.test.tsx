import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Contacts from 'expo-contacts/legacy';
import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { KartDetayModali } from '../../src/components/KartDetayModali';
import { KartlarSekmesi } from '../../src/components/KartlarSekmesi';
import { KartDetayMisafirKutusu } from '../../src/components/kartDetay/KartDetayMisafirKutusu';
import { TelefonRehberiSecici } from '../../src/components/yerelRehber/TelefonRehberiSecici';
import * as veriServisi from '../../src/services/veriServisi';
import {
  yerelMisafirEslesmeleriKaydet,
  yerelRehberKullaniciKapsamiAyarla,
} from '../../src/services/yerelRehberServisi';
import { genelMisafirEtiketiMi } from '../../src/utils/helpers';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
  testKartiOlustur,
} from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => ({
  finansHareketiEkle: jest.fn(async () => ({ id: 'fh-1', kuyrugaAlindi: false })),
  kartAksiyonIsleRpc: jest.fn(async () => ({ ok: true })),
  kartAltMaddeGuncelleRpc: jest.fn(async () => ({ ok: true })),
  kartAltMaddeleriEkleRpc: jest.fn(async () => []),
  kartAltMaddeleriniGetir: jest.fn(async () => []),
  kartEkiKaliciSil: jest.fn(async () => undefined),
  kartEkleriniGetir: jest.fn(async () => []),
  kartEkiYukle: jest.fn(async () => ({})),
  kartKatilimcilariniGetir: jest.fn(async () => []),
  kartKismiIlerlemeEkleRpc: jest.fn(async () => ({ ok: true })),
  kartYanitNotlariniGetir: jest.fn(async () => []),
  kartYanitNotuKaydet: jest.fn(async () => undefined),
  kopruKartiAktarRpc: jest.fn(async () => ({ ok: true })),
}));

jest.mock('../../src/services/bildirimServisi', () => ({
  olayBildirimiTetikle: jest.fn(async () => undefined),
}));

describe('Paket 25B — 1.0.1 Kusur Onarımları UI Testleri', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    yerelRehberKullaniciKapsamiAyarla(TEST_KULLANICI.id);
  });

  test('genelMisafirEtiketiMi Gizli/Kişi/Alıcı yer tutucularını ayıklar', () => {
    expect(genelMisafirEtiketiMi('Gizli')).toBe(true);
    expect(genelMisafirEtiketiMi('gizli')).toBe(true);
    expect(genelMisafirEtiketiMi('Kişi')).toBe(true);
    expect(genelMisafirEtiketiMi('Alıcı')).toBe(true);
    expect(genelMisafirEtiketiMi('Alıcı #12')).toBe(true);
    expect(genelMisafirEtiketiMi('Daire 14')).toBe(false);
    expect(genelMisafirEtiketiMi('Ahmet Yılmaz')).toBe(false);
  });

  test('Gizli etiketi akış satırında ve misafir kutusunda gizlenir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    await yerelMisafirEslesmeleriKaydet([
      {
        kartId: 'k-gizli-1',
        topluDagitimId: 'dag-gizli',
        panelId: TEST_PANELLER[1].id,
        baslik: 'Deneme Fişi',
        tutar: 500,
        yerelAd: 'Ben',
        yerelTelefon: '05361112227',
        yerelEtiket: 'Gizli',
        misafirErisimKodu: 'gizli1234567890abcdef',
        whatsappGonderildi: false,
        olusturulmaTarihi: '2026-12-10T10:00:00Z',
      },
    ]);

    const gizliKart = testKartiOlustur({
      id: 'k-gizli-1',
      panel_id: TEST_PANELLER[1].id,
      gonderen_kullanici_id: TEST_KULLANICI.id,
      hedef_kullanici_id: null,
      baslik: 'Deneme Fişi',
      misafir_alici_adi: 'Gizli',
      misafir_erisim_kodu: 'gizli1234567890abcdef',
      misafir_durum: 'onaylandi',
      durum: 'iletilen',
    });

    const misafirKutusu = await render(
      <KartDetayMisafirKutusu
        kart={gizliKart}
        paneller={TEST_PANELLER}
        kullanici={TEST_KULLANICI}
        tema={tema}
      />
    );
    await waitFor(() => {
      expect(misafirKutusu.getByText(/0536 \*\*\* \*\* 27/)).toBeTruthy();
    });
    expect(misafirKutusu.queryByText(/Gizli/)).toBeNull();

    const akis = await render(
      <KartlarSekmesi
        kullanici={TEST_KULLANICI}
        kartlar={[gizliKart]}
        paneller={TEST_PANELLER}
        kullaniciAdlari={{ [TEST_KULLANICI.id]: 'Halil Yıldırım' }}
        panelEtiketleri={{}}
        gorunumModu="kurumsal"
        kartYonFiltresi="tumu"
        setKartYonFiltresi={jest.fn()}
        seciliPanelFiltresi={null}
        setSeciliPanelFiltresi={jest.fn()}
        hizliSuzgec="yok"
        setHizliSuzgec={jest.fn()}
        tema={tema}
        styles={styles}
        onKartDetayAc={jest.fn()}
        onYeniPanelAc={jest.fn()}
        onModSifirla={jest.fn()}
      />
    );
    await waitFor(() => {
      expect(akis.getByText('Deneme Fişi')).toBeTruthy();
    });
    expect(akis.queryByText(/\(Gizli\)/)).toBeNull();
    expect(akis.getByText('Müşteri Onayladı ✓')).toBeTruthy();
    // Onaylı misafir kartında çelişkili "Bekliyor" / "İletilen" rozeti gizlenir
    expect(akis.queryByText('İletilen')).toBeNull();
    expect(akis.queryByText('Bekliyor')).toBeNull();
  });

  test('Tamamlanmış tutarlı kartta Tahsilat / Ödeme İşle butonu gizlenir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const tamamlananTutarliKart = testKartiOlustur({
      id: 'k-tamam-1',
      panel_id: TEST_PANELLER[1].id,
      durum: 'tamamlandi',
      arketip: 'transfer_deger',
      kalip: 'tahsilat_odeme',
      tutar: 10000,
      odenen_tutar: 4000,
      para_birimi: 'TRY',
    });

    const view = await render(
      <KartDetayModali
        kart={tamamlananTutarliKart}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        kopruPanelleri={[]}
        kullaniciAdlari={{ [TEST_KULLANICI.id]: 'Halil Yıldırım' }}
        panelEtiketleri={{}}
        hareketler={[]}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartEkleriniGetir).toHaveBeenCalled());
    expect(view.queryByText('Tahsilat / Ödeme İşle')).toBeNull();
  });

  test('Tutarlı onay kartı detayda Tahsilat / Ödeme değil kendi türüyle görünür', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const tutarliOnayKarti = testKartiOlustur({
      id: 'k-onay-tutarli',
      panel_id: TEST_PANELLER[1].id,
      durum: 'iletilen',
      arketip: 'surec_gorev',
      kalip: 'onay_mutabakat',
      tutar: 10000,
      odenen_tutar: 0,
      para_birimi: 'TRY',
      ozel_alanlar: {
        alt_tur: 'onay_karti',
        alt_tur_etiket: 'Onay Kartı',
      },
    });

    const view = await render(
      <KartDetayModali
        kart={tutarliOnayKarti}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        kopruPanelleri={[]}
        kullaniciAdlari={{ [TEST_KULLANICI.id]: 'Halil Yıldırım' }}
        panelEtiketleri={{}}
        hareketler={[]}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartEkleriniGetir).toHaveBeenCalled());
    expect(view.getByText('Onay Kartı')).toBeTruthy();
    expect(view.queryByText('Tahsilat / Ödeme')).toBeNull();
  });

  test('TelefonRehberiSecici izin reddi ve okuma hatası akışlarını doğru gösterir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    (Contacts.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
    });
    (Contacts.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
    });

    const izinRedView = await render(
      <TelefonRehberiSecici
        acikMi
        tekliMod
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onSecimUygula={jest.fn()}
      />
    );

    await waitFor(() => {
      expect(izinRedView.getByText('Rehber İzni Gerekli')).toBeTruthy();
      expect(izinRedView.getByText('Ayarları Aç')).toBeTruthy();
    });

    (Contacts.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'granted',
    });
    (Contacts.getContactsAsync as jest.Mock).mockRejectedValueOnce(
      new Error('Android READ_CONTACTS izin hatası')
    );

    const hataView = await render(
      <TelefonRehberiSecici
        acikMi
        tekliMod
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onSecimUygula={jest.fn()}
      />
    );

    await waitFor(() => {
      expect(
        hataView.getByText('Telefon rehberi okunurken bir sorun oluştu.')
      ).toBeTruthy();
      expect(
        hataView.getByText('Android READ_CONTACTS izin hatası')
      ).toBeTruthy();
    });
  });
});
