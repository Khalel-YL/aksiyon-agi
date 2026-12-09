import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { GirisEkrani } from '../../src/components/GirisEkrani';
import { KisiselOzetSekmesi } from '../../src/components/KisiselOzetSekmesi';
import { YeniKartModali } from '../../src/components/YeniKartModali';
import * as veriServisi from '../../src/services/veriServisi';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
  testKartiOlustur,
} from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => {
  const gercek = jest.requireActual('../../src/services/veriServisi');
  return {
    ...gercek,
    panelUyeleriniGetirRpc: jest.fn(async () => [
      {
        kullanici_id: 'kul-1',
        ad_soyad: 'Halil Yıldırım',
        rol: 'sahip',
        sapka_etiketi: null,
        ben_mi: true,
      },
      {
        kullanici_id: 'kul-2',
        ad_soyad: 'Ayşe Yıldırım',
        rol: 'katilimci',
        sapka_etiketi: null,
        ben_mi: false,
      },
    ]),
    disBaglantilariGetir: jest.fn(async () => []),
    kartSablonlarimiGetir: jest.fn(async () => []),
    evrenselKartOlusturRpc: jest.fn(),
  };
});

jest.mock('../../src/services/bildirimServisi', () => ({
  olayBildirimiTetikle: jest.fn(async () => undefined),
  izoleKartBildirimiTetikle: jest.fn(async () => undefined),
}));

describe('Paket 23A — KisiselOzet, Double-Submit ve GirisEkrani UI testleri', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('KisiselOzetSekmesi Aktif Kartlar kutusu onAktifKartlarAc cagirir, onBanaOzelAc cagirmaz', async () => {
    const { tema, styles } = temaVeStilGetir('bireysel');
    const onAktifKartlarAc = jest.fn();
    const onBanaOzelAc = jest.fn();

    const view = await render(
      <KisiselOzetSekmesi
        paneller={TEST_PANELLER}
        kartlar={[testKartiOlustur({ durum: 'iletilen' })]}
        izoleKartlar={[]}
        kabulEdilenBaglantiSayisi={1}
        bekleyenDavetSayisi={0}
        tema={tema}
        styles={styles}
        onKartDetayAc={jest.fn()}
        onCemberAc={jest.fn()}
        onAktifKartlarAc={onAktifKartlarAc}
        onTamamlananKartlarAc={jest.fn()}
        onBanaOzelAc={onBanaOzelAc}
      />
    );

    await fireEvent.press(view.getByText('Aktif Kartlar'));
    expect(onAktifKartlarAc).toHaveBeenCalledTimes(1);
    expect(onBanaOzelAc).not.toHaveBeenCalled();

    await fireEvent.press(view.getByText('Bana Özel'));
    expect(onBanaOzelAc).toHaveBeenCalledTimes(1);
  });

  test('YeniKartModali gonder butonuna hizli 2 kez basildiginda double-submit engellenir', async () => {
    let cozumle!: (deger: {
      kartId: string;
      kuyrugaAlindi: boolean;
      misafirErisimKodu: string | null;
    }) => void;
    (veriServisi.evrenselKartOlusturRpc as jest.Mock).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          cozumle = resolve;
        })
    );

    const { tema, styles } = temaVeStilGetir('bireysel');
    const view = await render(
      <YeniKartModali
        acikMi={true}
        kullanici={TEST_KULLANICI}
        gorunumModu="bireysel"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-bireysel"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onEvrenselKartOlusturuldu={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(veriServisi.panelUyeleriniGetirRpc).toHaveBeenCalled()
    );

    await fireEvent.press(view.getByText('Görev'));
    await fireEvent.press(view.getByText('Yapılacak'));

    const baslikInput = view.getByPlaceholderText(/Örn: Kargoyu şubeden teslim al/i);
    await fireEvent.changeText(baslikInput, 'Çift Tıklama Testi');

    const gonderBtn = view.getByText(/Kendime Kaydet|Aksiyon Kartı Gönder/);
    await act(async () => {
      fireEvent.press(gonderBtn);
      fireEvent.press(gonderBtn);
    });

    await waitFor(() =>
      expect(veriServisi.evrenselKartOlusturRpc).toHaveBeenCalledTimes(1)
    );

    await act(async () => {
      cozumle({
        kartId: 'yeni-kart-1',
        kuyrugaAlindi: false,
        misafirErisimKodu: null,
      });
    });

    await waitFor(() =>
      expect(veriServisi.evrenselKartOlusturRpc).toHaveBeenCalledTimes(1)
    );
  });

  test('GirisEkrani Sifre etiketi, gizli girdi ve goster/gizle butonuyla calisir', async () => {
    const { tema, styles } = temaVeStilGetir('bireysel');
    const view = await render(
      <GirisEkrani
        girisModu="giris"
        setGirisModu={jest.fn()}
        adSoyad=""
        setAdSoyad={jest.fn()}
        eposta="ornek@eposta.com"
        setEposta={jest.fn()}
        telefon=""
        setTelefon={jest.fn()}
        sifre="123456"
        setSifre={jest.fn()}
        yukleniyor={false}
        durumNotu=""
        tema={tema}
        styles={styles}
        onGirisYap={jest.fn()}
      />
    );

    expect(view.getByText('E-posta Adresi')).toBeTruthy();
    expect(view.getByText('Şifre')).toBeTruthy();
    expect(view.queryByText(/Geliştirme Giriş Kodu/i)).toBeNull();

    const sifreInput = view.getByPlaceholderText('En az 6 karakter şifreniz');
    expect(sifreInput.props.secureTextEntry).toBe(true);

    await fireEvent.press(view.getByTestId('sifre-gorunurluk-buton'));
    expect(
      view.getByPlaceholderText('En az 6 karakter şifreniz').props.secureTextEntry
    ).toBe(false);
  });
});
