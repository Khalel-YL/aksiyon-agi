import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { KartDetayModali } from '../../src/components/KartDetayModali';
import { KartlarSekmesi } from '../../src/components/KartlarSekmesi';
import * as veriServisi from '../../src/services/veriServisi';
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
  kartAltMaddesiSil: jest.fn(async () => undefined),
  kartAltMaddeleriEkleRpc: jest.fn(async () => []),
  kartAltMaddeleriniGetir: jest.fn(async () => [
    {
      id: 'm-1',
      kart_id: 'k-26',
      sira_no: 1,
      baslik: 'Fatura kesildi',
      tamamlandi: true,
    },
    {
      id: 'm-2',
      kart_id: 'k-26',
      sira_no: 2,
      baslik: 'Teslim edildi',
      tamamlandi: false,
    },
  ]),
  kartDuzeltVeTekrarOnayaSun: jest.fn(async () => ({
    ok: true,
    revizyon_no: 2,
    misafir_durum: 'bekliyor',
    ozet: 'Tutar güncellendi',
  })),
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

describe('Paket 26 — İtiraz, Düzeltme ve Madde Kilidi UI Testleri', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('misafir_durum onaylandi iken + Madde ekle ve silme butonları gizlenir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const onayliKart = testKartiOlustur({
      id: 'k-26',
      panel_id: TEST_PANELLER[1].id,
      gonderen_kullanici_id: TEST_KULLANICI.id,
      durum: 'islemde',
      misafir_durum: 'onaylandi',
      misafir_erisim_kodu: 'abcdef1234567890abcdef1234567890',
    });

    const view = await render(
      <KartDetayModali
        kart={onayliKart}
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

    await waitFor(() => {
      expect(view.getByText('Fatura kesildi')).toBeTruthy();
    });
    expect(view.queryByText('+ Madde ekle')).toBeNull();
    expect(view.queryByTestId('madde-sil-m-1')).toBeNull();
    expect(view.queryByTestId('madde-sil-m-2')).toBeNull();
    expect(view.getByText('Müşteri onayladı · Maddeler kilitli')).toBeTruthy();
  });

  test('Onay öncesi (bekliyor) madde silme ve + Madde ekle butonları görünür', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const acikKart = testKartiOlustur({
      id: 'k-26',
      panel_id: TEST_PANELLER[1].id,
      gonderen_kullanici_id: TEST_KULLANICI.id,
      durum: 'iletilen',
      misafir_durum: 'bekliyor',
      misafir_erisim_kodu: 'abcdef1234567890abcdef1234567890',
    });

    const view = await render(
      <KartDetayModali
        kart={acikKart}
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

    await waitFor(() => {
      expect(view.getByText('Fatura kesildi')).toBeTruthy();
    });
    expect(view.getByText('+ Madde ekle')).toBeTruthy();
    expect(view.getByTestId('madde-sil-m-1')).toBeTruthy();
  });

  test('itiraz_edildi durumunda rozet, itiraz metni, Kartı Düzelt ve odenen_tutar>0 tutar kilidi çalışır', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const itirazliKart = testKartiOlustur({
      id: 'k-26',
      panel_id: TEST_PANELLER[1].id,
      gonderen_kullanici_id: TEST_KULLANICI.id,
      durum: 'iletilen',
      tutar: 10000,
      odenen_tutar: 2500,
      para_birimi: 'TRY',
      misafir_durum: 'itiraz_edildi',
      misafir_itiraz_notu: 'Tutar 8.500 TL olmalıydı',
      misafir_itiraz_tarihi: '2026-12-10T18:00:00Z',
      misafir_erisim_kodu: 'abcdef1234567890abcdef1234567890',
    });

    const akis = await render(
      <KartlarSekmesi
        kullanici={TEST_KULLANICI}
        kartlar={[itirazliKart]}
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

    expect(akis.getByText('Düzeltme İstendi')).toBeTruthy();
    expect(akis.queryByText('İletilen')).toBeNull();

    const detay = await render(
      <KartDetayModali
        kart={itirazliKart}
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

    await waitFor(() => {
      expect(detay.getByText('Müşteri Düzeltme İstedi')).toBeTruthy();
    });
    expect(detay.getByText(/Tutar 8\.500 TL olmalıydı/)).toBeTruthy();

    await fireEvent.press(detay.getByTestId('kart-duzelt-ac-btn'));

    await waitFor(() => {
      expect(detay.getByTestId('kart-duzeltme-kutusu')).toBeTruthy();
    });
    const tutarInput = detay.getByTestId('duzeltme-tutar-girdi');
    expect(tutarInput.props.editable).toBe(false);
    expect(
      detay.getByText('Ödeme işlendiği için tutar değiştirilemez.')
    ).toBeTruthy();

    await fireEvent.press(detay.getByTestId('duzeltme-kaydet-btn'));
    await waitFor(() => {
      expect(veriServisi.kartDuzeltVeTekrarOnayaSun).toHaveBeenCalledWith(
        expect.objectContaining({ kartId: 'k-26' })
      );
    });
  });
});
