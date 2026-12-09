import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { KurumsalOzetSekmesi } from '../../src/components/KurumsalOzetSekmesi';
import { PanelDavetModali } from '../../src/components/PanelDavetModali';
import { PanelKopruleriModali } from '../../src/components/PanelKopruleriModali';
import { PersonalInviteModal } from '../../src/components/PersonalInviteModal';
import { IsletmeSeciciSheet } from '../../src/components/kurumsalOzet/IsletmeSecici';
import * as personalPrivacyService from '../../src/services/personalPrivacyService';
import * as veriServisi from '../../src/services/veriServisi';
import * as helpers from '../../src/utils/helpers';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
} from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => {
  const gercek = jest.requireActual('../../src/services/veriServisi');
  return {
    ...gercek,
    hiyerarsikAltPanellerimiGetir: jest.fn(async () => []),
    kurumsalFinansOzetiGetir: jest.fn(async () => ({
      aktif_finans_panel_sayisi: 1,
      donem_gun: 30,
      donem_gelir: 10000,
      donem_gider: 2500,
      net_nakit: 7500,
      bekleyen_tahsilat: 1200,
      bekleyen_odeme: 0,
      vadesi_gecen_tutar: 0,
      vadesi_gecen_adet: 0,
      vadesiz_acik_alacak: 0,
      ongoru: {
        veri_guveni: 'orta',
        gunluk_trend_hizi: 250,
        gun_30: { planli_alacak: 0, planli_odeme: 0, tahmini_net: 7500 },
        gun_60: { planli_alacak: 0, planli_odeme: 0, tahmini_net: 15000 },
        gun_90: { planli_alacak: 0, planli_odeme: 0, tahmini_net: 22500 },
      },
      panel_kirilimi: [],
      son_hareketler: [],
      bekleyen_hareketler: [],
    })),
    panelKopruleriniGetir: jest.fn(async () => [
      {
        id: 'kopru-aktif-1',
        kaynakPanelId: 'panel-kurumsal-1',
        hedefPanelId: 'panel-kurumsal-2',
        kopruTipi: 'operasyonel',
        durum: 'aktif',
        aciklama: 'Mevcut köprü',
        olusturulmaTarihi: '2026-12-01T10:00:00Z',
      },
    ]),
    panelKoprusuTalepEt: jest.fn(async () => ({
      ok: true,
      kopru_id: 'kopru-yeni',
      durum: 'beklemede',
    })),
    panelDavetleriniListeleRpc: jest.fn(async () => [
      {
        id: 'dav-1',
        davet_kodu: 'DVT-EXP111',
        davet_turu: 'uye',
        durum: 'aktif',
        gecerlilik_bitis: '2020-01-01T00:00:00Z',
        olusturulma_tarihi: '2020-01-01T00:00:00Z',
      },
    ]),
    sureliDavetOlusturRpc: jest.fn(async () => ({
      davet_kodu: 'DVT-NEW999',
      gecerlilik_bitis: '2027-01-01T00:00:00Z',
    })),
  };
});

jest.mock('../../src/services/personalPrivacyService', () => {
  const gercek = jest.requireActual('../../src/services/personalPrivacyService');
  const olusturulanDavetler: Array<Record<string, unknown>> = [];
  return {
    ...gercek,
    listMyPersonalInvites: jest.fn(async () => [...olusturulanDavetler]),
    createPersonalInvite: jest.fn(async () => {
      const yeni = {
        id: 'pinv-1',
        invite_code: 'KIS-ACTIVE1',
        relation_type: 'friend',
        is_active: true,
        expires_at: '2027-12-31T00:00:00Z',
        created_at: '2026-12-09T10:00:00Z',
      };
      olusturulanDavetler.splice(0, olusturulanDavetler.length, yeni);
      return yeni;
    }),
  };
});

describe('Kurumsal İzolasyon, Köprü Onayı ve HTTPS Davet Linkleri', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('IsletmeSeciciSheet bağımsız işletmelerde Tüm İşletmeler / Konsolide seçeneği göstermez', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const kurumsalPaneller = TEST_PANELLER.filter((p) => p.tip !== 'kisisel');

    const view = await render(
      <IsletmeSeciciSheet
        acikMi
        onKapat={jest.fn()}
        kurumsalPaneller={kurumsalPaneller}
        seciliPanelId="panel-kurumsal-1"
        onPanelSec={jest.fn()}
        tema={tema}
        styles={styles}
      />
    );

    expect(view.getByText('Yıldız Holding')).toBeTruthy();
    expect(view.getByText('Lojistik Birimi')).toBeTruthy();
    expect(view.queryByText(/Tüm İşletmeler/i)).toBeNull();
    expect(view.queryByText(/Konsolide/i)).toBeNull();
  });

  test('KurumsalOzetSekmesi hiyerarşik alt birim varsa yöneticiye Bağlı Birimler Dahil geçişini gösterir', async () => {
    (veriServisi.hiyerarsikAltPanellerimiGetir as jest.Mock).mockResolvedValueOnce([
      { id: 'panel-kurumsal-2', ad: 'Lojistik Birimi', finans_katmani_aktif: true },
    ]);

    const { tema, styles } = temaVeStilGetir('kurumsal');
    const view = await render(
      <KurumsalOzetSekmesi
        kullanici={TEST_KULLANICI}
        paneller={TEST_PANELLER}
        kartlar={[]}
        hareketler={[]}
        kullaniciAdlari={{}}
        tema={tema}
        styles={styles}
        onKartDetayAc={jest.fn()}
        onGecmisAc={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(view.getByText('Bağlı Birimler Dahil (1)')).toBeTruthy()
    );
    expect(view.getByText('Sadece Bu Panel')).toBeTruthy();
  });

  test('PanelKopruleriModali aktif bağlı ve bireysel panelleri hedef listeden çıkarır, tip açıklamasını günceller ve talep gönderir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const ucuncuKurumsal = {
      ...TEST_PANELLER[1],
      id: 'panel-kurumsal-3',
      ad: 'Satış Ekibi',
      kod: 'STS-03',
    };

    const view = await render(
      <PanelKopruleriModali
        panel={TEST_PANELLER[1]}
        tumPaneller={[...TEST_PANELLER, ucuncuKurumsal]}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
        onBilgiNotu={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(veriServisi.panelKopruleriniGetir).toHaveBeenCalledWith('panel-kurumsal-1')
    );

    // Bireysel Alanım hedef listede hiç görünmemeli
    expect(view.queryByText('Bireysel Alanım')).toBeNull();
    // Satış Ekibi hedef listede görünmeli
    expect(view.getByText('Satış Ekibi')).toBeTruthy();

    // Köprü tipi değiştir -> açıklama güncellenmeli
    await fireEvent.press(view.getByText('Hiyerarşik'));
    expect(
      view.getByText('Üst panel, bağlı alt birimin özet ve kasasını birleşik izleyebilir.')
    ).toBeTruthy();

    // Köprü talebi gönder -> panelKoprusuTalepEt çağrılmalı
    await fireEvent.press(view.getByText('Köprü Talebi Gönder'));
    await waitFor(() =>
      expect(veriServisi.panelKoprusuTalepEt).toHaveBeenCalledWith(
        'panel-kurumsal-1',
        'panel-kurumsal-3',
        'hiyerarsik',
        ''
      )
    );
  });

  test('PersonalInviteModal WhatsApp paylaşımı https:// linki üretir ve ham aksiyonagi:// içermez', async () => {
    const wpSpy = jest
      .spyOn(helpers, 'whatsappIleDavetPaylas')
      .mockResolvedValue(undefined);
    const { tema, styles } = temaVeStilGetir('bireysel');

    const view = await render(
      <PersonalInviteModal
        visible
        initialTab="olustur"
        davetEdenAd="Halil Yıldırım"
        tema={tema}
        styles={styles}
        onClose={jest.fn()}
        onOpenQrScanner={jest.fn()}
        onChanged={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(personalPrivacyService.listMyPersonalInvites).toHaveBeenCalled()
    );
    await fireEvent.press(view.getByText('Tek Kullanımlık QR & Kod Üret'));
    await waitFor(() =>
      expect(view.getByText('WhatsApp ile Davet Et')).toBeTruthy()
    );
    await fireEvent.press(view.getByText('WhatsApp ile Davet Et'));

    await waitFor(() => expect(wpSpy).toHaveBeenCalled());
    const mesaj = wpSpy.mock.calls[0][0];
    expect(mesaj).toContain('https://');
    expect(mesaj).toContain('/functions/v1/davet-yonlendir?tip=kisi&kod=KIS-ACTIVE1');
    expect(mesaj).not.toContain('aksiyonagi://');
    wpSpy.mockRestore();
  });

  test('PanelDavetModali süresi dolan davette tek Süresi Doldu rozeti gösterir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const view = await render(
      <PanelDavetModali
        panel={TEST_PANELLER[1]}
        davetEdenAd="Halil Yıldırım"
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() =>
      expect(veriServisi.panelDavetleriniListeleRpc).toHaveBeenCalled()
    );

    const suresiDolduEtiketleri = view.getAllByText(/Süresi Doldu/i);
    expect(suresiDolduEtiketleri).toHaveLength(1);
  });
});
