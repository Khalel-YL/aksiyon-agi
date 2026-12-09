import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { KartDetayModali } from '../../src/components/KartDetayModali';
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
    kartKatilimcilariniGetir: jest.fn(async () => []),
    kartAltMaddeleriniGetir: jest.fn(async () => []),
    kartEkleriniGetir: jest.fn(async () => []),
    kartYanitNotlariniGetir: jest.fn(async () => []),
    kartAksiyonIsleRpc: jest.fn(async () => ({ ok: true })),
    kartHatirlatmaErtele: jest.fn(async () => undefined),
    kartSonrakiTakipGuncelle: jest.fn(async () => undefined),
  };
});

jest.mock('../../src/services/bildirimServisi', () => ({
  olayBildirimiTetikle: jest.fn(async () => undefined),
}));

const ALICI_KULLANICI = {
  ...TEST_KULLANICI,
  id: 'kul-2',
  auth_user_id: 'auth-2',
  ad_soyad: 'Ayşe Yıldırım',
};

describe('KartDetayModali — Zorunlu Görsel, Duyuru, Kapanan Kart Kilidi ve Erteleme', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('gorsel_zorunlu=true ve görselsiz kartta Tamamlandı / Onaya Gönder RPC çağrısını engeller ve uyarı gösterir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const kart = testKartiOlustur({
      gorsel_zorunlu: true,
      gonderen_kullanici_id: 'kul-1',
      hedef_kullanici_id: 'kul-2',
      durum: 'islemde',
    });

    const view = await render(
      <KartDetayModali
        kart={kart}
        kullanici={ALICI_KULLANICI}
        paneller={TEST_PANELLER}
        hareketler={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım', 'kul-2': 'Ayşe Yıldırım' }}
        panelEtiketleri={{}}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartEkleriniGetir).toHaveBeenCalled());
    const teslimButon = view.getByText('Onaya Gönder');
    await fireEvent.press(teslimButon);

    await waitFor(() =>
      expect(view.getByText(/görsel kanıt zorunlu/i)).toBeTruthy()
    );
    expect(veriServisi.kartAksiyonIsleRpc).not.toHaveBeenCalled();
  });

  test('tamamlandi durumundaki kapanmış kartta düzenleme ve silme aksiyonları kilitli/gizlidir', async () => {
    (veriServisi.kartEkleriniGetir as jest.Mock).mockResolvedValueOnce([
      {
        id: 'ek-1',
        kart_id: 'kart-1',
        yukleyen_id: 'kul-1',
        depolama_yolu: 'test/foto.jpg',
        ek_tipi: 'foto',
        olusturulma_tarihi: '2026-12-09T10:05:00Z',
        revize_turu: 0,
      },
    ]);

    const { tema, styles } = temaVeStilGetir('kurumsal');
    const kapaliKart = testKartiOlustur({ durum: 'tamamlandi' });

    const view = await render(
      <KartDetayModali
        kart={kapaliKart}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        hareketler={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım', 'kul-2': 'Ayşe Yıldırım' }}
        panelEtiketleri={{}}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartEkleriniGetir).toHaveBeenCalled());
    expect(view.queryByText('Tamamlandı / Onaya Gönder')).toBeNull();
    expect(view.queryByText('Bana Hatırlat / Ertele')).toBeNull();
    expect(view.queryByText('Görsel Ekle')).toBeNull();
    expect(view.queryByText('Sil')).toBeNull();
  });

  test('duyuru_modu=true kartta alıcı için Gördüm / Okudum butonu tek dokunuşla aksiyon tetikler', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const duyuruKart = testKartiOlustur({
      duyuru_modu: true,
      gonderen_kullanici_id: 'kul-1',
      hedef_kullanici_id: 'kul-2',
      durum: 'iletilen',
    });

    const view = await render(
      <KartDetayModali
        kart={duyuruKart}
        kullanici={ALICI_KULLANICI}
        paneller={TEST_PANELLER}
        hareketler={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım', 'kul-2': 'Ayşe Yıldırım' }}
        panelEtiketleri={{}}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartKatilimcilariniGetir).toHaveBeenCalled());
    const gordumButon = view.getByText('Gördüm / Okudum');
    await fireEvent.press(gordumButon);

    await waitFor(() =>
      expect(veriServisi.kartAksiyonIsleRpc).toHaveBeenCalledWith(
        expect.objectContaining({
          kartId: 'kart-1',
          aksiyon: 'gordum',
        })
      )
    );
  });

  test('Açık kartta Bana Hatırlat / Ertele çipleri kartHatirlatmaErtele RPC çağırır', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const kart = testKartiOlustur({ durum: 'islemde' });

    const view = await render(
      <KartDetayModali
        kart={kart}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        hareketler={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım', 'kul-2': 'Ayşe Yıldırım' }}
        panelEtiketleri={{}}
        islemdekiKartId={null}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onDuzeltmeKaydiAc={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartEkleriniGetir).toHaveBeenCalled());
    await fireEvent.press(view.getByText('1 Saat'));

    await waitFor(() =>
      expect(veriServisi.kartHatirlatmaErtele).toHaveBeenCalledWith(
        'kart-1',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/)
      )
    );
  });

  test('Misafir web kartında Müşteri Onayladı rozeti ve WhatsApp paylaşım butonu görünür', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const misafirKart = testKartiOlustur({
      misafir_alici_adi: 'Mehmet Demir',
      misafir_erisim_kodu: 'abcdef1234567890abcdef1234567890',
      misafir_durum: 'onaylandi',
      misafir_onay_tarihi: '2026-12-09T12:00:00Z',
      misafir_onay_notu: 'Sorunsuz teslim alındı',
    });

    const view = await render(
      <KartDetayModali
        kart={misafirKart}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        kopruPanelleri={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım' }}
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
    expect(view.getByTestId('misafir-onay-kutusu')).toBeTruthy();
    expect(view.getByText('Müşteri Onayladı ✓')).toBeTruthy();
    expect(view.getByText(/Müşteri Notu:.*Sorunsuz teslim alındı/)).toBeTruthy();
    expect(view.getByText("Web Kartını WhatsApp'ta Paylaş")).toBeTruthy();
  });

  test('Bireysel misafir web kartında Alıcı Onayladı rozeti ve Alıcı Notu görünür', async () => {
    const { tema, styles } = temaVeStilGetir('bireysel');
    const bireyselPanelId = TEST_PANELLER.find((p) => p.tip === 'kisisel')?.id ?? 'panel-kisisel-1';
    const bireyselMisafirKart = testKartiOlustur({
      panel_id: bireyselPanelId,
      misafir_alici_adi: 'Ali Kaya',
      misafir_erisim_kodu: '1234567890abcdef1234567890abcdef',
      misafir_durum: 'onaylandi',
      misafir_onay_tarihi: '2026-12-09T12:30:00Z',
      misafir_onay_notu: 'Akşam alacağım',
    });

    const view = await render(
      <KartDetayModali
        kart={bireyselMisafirKart}
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        kopruPanelleri={[]}
        kullaniciAdlari={{ 'kul-1': 'Halil Yıldırım' }}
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
    expect(view.getByTestId('misafir-onay-kutusu')).toBeTruthy();
    expect(view.getByText('Alıcı Onayladı ✓')).toBeTruthy();
    expect(view.getByText(/Alıcı Notu:.*Akşam alacağım/)).toBeTruthy();
  });
});
