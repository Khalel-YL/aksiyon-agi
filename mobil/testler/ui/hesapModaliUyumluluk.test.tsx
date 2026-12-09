import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { HesapModali } from '../../src/components/HesapModali';
import * as authServisi from '../../src/services/authServisi';
import { GIZLILIK_POLITIKASI_URL } from '../../src/utils/helpers';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
} from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => {
  const gercek = jest.requireActual('../../src/services/veriServisi');
  return {
    ...gercek,
    arsivPanellerimiGetir: jest.fn(async () => []),
  };
});

jest.mock('../../src/services/authServisi', () => {
  const gercek = jest.requireActual('../../src/services/authServisi');
  return {
    ...gercek,
    hesabiTamamenSil: jest.fn(async () => true),
  };
});

jest.mock('../../src/services/logServisi', () => ({
  yerelLoglariGetir: jest.fn(async () => []),
  yerelLoglariTemizle: jest.fn(async () => {}),
  logMetniUret: jest.fn(async () => ''),
}));

describe('HesapModali Google Play uyumluluk testleri', () => {
  const { tema, styles } = temaVeStilGetir();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Gizlilik Politikası ve Hesabımı Sil seçenekleri görünür ve çalışır', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const onCikisYap = jest.fn();
    const onKapat = jest.fn();
    const onBilgiNotu = jest.fn();

    const { getByText, getByPlaceholderText, queryByPlaceholderText } = await render(
      <HesapModali
        acikMi={true}
        kullanici={TEST_KULLANICI}
        gorunumModu="bireysel"
        paneller={TEST_PANELLER}
        tema={tema}
        styles={styles}
        temaTercihi="sistem"
        onTemaTercihiSec={jest.fn()}
        bildirimDurumu={{
          aktifMi: true,
          etiket: 'Hazır',
          sebep: 'Push bildirimleri aktif.',
          guncellenmeZamani: Date.now(),
          tokenOzet: 'test...',
        }}
        onBildirimDurumuGuncelle={jest.fn()}
        onPushTokenKaydedildi={jest.fn()}
        onKullaniciGuncellendi={jest.fn()}
        onArsivPanelGeriAcildi={jest.fn()}
        onRehberAc={jest.fn()}
        onCikisYap={onCikisYap}
        onBilgiNotu={onBilgiNotu}
        onKapat={onKapat}
      />
    );

    const gizlilikBtn = getByText('Gizlilik Politikası');
    expect(gizlilikBtn).toBeTruthy();
    await fireEvent.press(gizlilikBtn);
    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith(GIZLILIK_POLITIKASI_URL);
    });

    const hesapSilBtn = getByText('Hesabımı Sil');
    expect(hesapSilBtn).toBeTruthy();
    expect(queryByPlaceholderText('Onay için "SİL" yazın')).toBeNull();

    await fireEvent.press(hesapSilBtn);
    const onayInput = await waitFor(() =>
      getByPlaceholderText('Onay için "SİL" yazın')
    );
    expect(onayInput).toBeTruthy();

    await fireEvent.changeText(onayInput, 'SİL');
    await fireEvent.press(getByText('Kalıcı Olarak Sil'));

    await waitFor(() => {
      expect(authServisi.hesabiTamamenSil).toHaveBeenCalledWith('SİL');
      expect(onKapat).toHaveBeenCalled();
      expect(onCikisYap).toHaveBeenCalled();
    });

    openUrlSpy.mockRestore();
  });
});
