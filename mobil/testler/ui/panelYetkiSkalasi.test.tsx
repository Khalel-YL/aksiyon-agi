import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { PanelUyeleriModali } from '../../src/components/PanelUyeleriModali';
import { RolYetkiRozeti } from '../../src/components/panelUyeleri/RolYetkiRozeti';
import { UyeYetkiDuzenleyici } from '../../src/components/panelUyeleri/UyeYetkiDuzenleyici';
import { YetkiIcerikModali } from '../../src/components/panelUyeleri/YetkiIcerikModali';
import {
  PANEL_ROL_SABLONLARI,
  PANEL_YETKI_KODLARI,
  etkinYetkileriHesapla,
  ozelYetkiFarkiVarMi,
  panelYetkisiVarMi,
} from '../../src/config/panelYetkiMatrisi';
import * as veriServisi from '../../src/services/veriServisi';
import { PanelGorunumu, PanelRolu, PanelUyesi } from '../../src/types';
import { TEST_PANELLER, temaVeStilGetir } from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => {
  const gercek = jest.requireActual('../../src/services/veriServisi');
  return {
    ...gercek,
    panelUyeleriniGetirRpc: jest.fn(async () => [
      {
        kullanici_id: 'kul-1',
        auth_user_id: 'auth-1',
        ad_soyad: 'Halil Yıldırım',
        rol: 'sahip',
        ozel_yetkiler: {},
        ben_mi: true,
      },
      {
        kullanici_id: 'kul-3',
        auth_user_id: 'auth-3',
        ad_soyad: 'Selim Kaya',
        rol: 'yonetici',
        ozel_yetkiler: {},
        ozel_unvan: 'Operasyon Müdürü',
        unvan_rengi: 'blue',
        ben_mi: false,
      },
    ]),
    panelUyeRolGuncelleRpc: jest.fn(async () => ({ ok: true })),
    panelUyedenCikarRpc: jest.fn(async () => ({ ok: true })),
    cemberdenPaneleDavetEtRpc: jest.fn(async () => ({
      ok: true,
      hedef_kullanici_id: 'kul-2',
      panel_adi: 'Yıldız Holding',
    })),
  };
});

describe('Paket 23B — 7 Kademeli Hibrit Panel Yetki Skalası', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('7 rolün varsayılan 8 izni ve sahip/denetçi kilitleri doğru hesaplanır', () => {
    const beklenen: Record<PanelRolu, Record<string, boolean>> = {
      sahip: {
        kart_olustur: true,
        toplu_dagitim: true,
        teslimat_onayla: true,
        kasa_gor: true,
        kasa_yaz: true,
        ters_kayit: true,
        uye_yonet: true,
        panel_ayar: true,
      },
      yedek_sahip: {
        kart_olustur: true,
        toplu_dagitim: true,
        teslimat_onayla: true,
        kasa_gor: true,
        kasa_yaz: true,
        ters_kayit: true,
        uye_yonet: true,
        panel_ayar: true,
      },
      yonetici: {
        kart_olustur: true,
        toplu_dagitim: true,
        teslimat_onayla: true,
        kasa_gor: true,
        kasa_yaz: false,
        ters_kayit: false,
        uye_yonet: true,
        panel_ayar: true,
      },
      muhasebeci: {
        kart_olustur: true,
        toplu_dagitim: true,
        teslimat_onayla: true,
        kasa_gor: true,
        kasa_yaz: true,
        ters_kayit: false,
        uye_yonet: false,
        panel_ayar: false,
      },
      saha_gorevlisi: {
        kart_olustur: true,
        toplu_dagitim: false,
        teslimat_onayla: true,
        kasa_gor: false,
        kasa_yaz: true,
        ters_kayit: false,
        uye_yonet: false,
        panel_ayar: false,
      },
      katilimci: {
        kart_olustur: true,
        toplu_dagitim: false,
        teslimat_onayla: false,
        kasa_gor: false,
        kasa_yaz: false,
        ters_kayit: false,
        uye_yonet: false,
        panel_ayar: false,
      },
      mali_musavir_denetci: {
        kart_olustur: false,
        toplu_dagitim: false,
        teslimat_onayla: false,
        kasa_gor: true,
        kasa_yaz: false,
        ters_kayit: false,
        uye_yonet: false,
        panel_ayar: false,
      },
    };

    for (const rol of Object.keys(beklenen) as PanelRolu[]) {
      const sonuc = etkinYetkileriHesapla(rol, null);
      for (const kod of PANEL_YETKI_KODLARI) {
        expect(sonuc[kod]).toBe(beklenen[rol][kod]);
      }
      expect(PANEL_ROL_SABLONLARI[rol]).toBeDefined();
    }

    // Sahip kilitli: özel yetki ile kapatılamaz
    const sahipOverride = etkinYetkileriHesapla('sahip', {
      kasa_yaz: false,
      uye_yonet: false,
    });
    expect(sahipOverride.kasa_yaz).toBe(true);
    expect(sahipOverride.uye_yonet).toBe(true);
    expect(ozelYetkiFarkiVarMi('sahip', { kasa_yaz: false })).toBe(false);

    // Denetçi salt-okunur kilitli: yazma izni açılamaz
    const denetciOverride = etkinYetkileriHesapla('mali_musavir_denetci', {
      kasa_yaz: true,
      kart_olustur: true,
    });
    expect(denetciOverride.kasa_gor).toBe(true);
    expect(denetciOverride.kasa_yaz).toBe(false);
    expect(denetciOverride.kart_olustur).toBe(false);
    expect(
      ozelYetkiFarkiVarMi('mali_musavir_denetci', { kasa_yaz: true })
    ).toBe(false);

    // Yönetici + kasa_yaz: true özel izni
    const yoneticiPanel: PanelGorunumu = {
      ...TEST_PANELLER[1],
      rol: 'yonetici',
      ozel_yetkiler: { kasa_yaz: true },
    };
    expect(panelYetkisiVarMi(yoneticiPanel, 'kasa_yaz')).toBe(true);
    expect(panelYetkisiVarMi(yoneticiPanel, 'ters_kayit')).toBe(false);
    expect(ozelYetkiFarkiVarMi('yonetici', { kasa_yaz: true })).toBe(true);
  });

  test('RolYetkiRozeti dokunulunca YetkiIcerikModali 8 izni gösterir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', true);

    function RozetTestEkrani() {
      const [acik, setAcik] = React.useState(false);
      return (
        <>
          <RolYetkiRozeti
            rol="muhasebeci"
            ozelYetkiler={null}
            tema={tema}
            testID="rozet-muhasebe"
            onPress={() => setAcik(true)}
          />
          <YetkiIcerikModali
            acikMi={acik}
            rol="muhasebeci"
            kisiAdi="Zeynep Ak"
            tema={tema}
            styles={styles}
            onKapat={() => setAcik(false)}
          />
        </>
      );
    }

    const view = await render(<RozetTestEkrani />);
    await fireEvent.press(view.getByTestId('rozet-muhasebe'));

    await waitFor(() => {
      expect(view.getByText('Bu Yetki Neler Yapabilir?')).toBeTruthy();
      expect(view.getByText('Kasaya gelir/gider, tahsilat & IBAN işle')).toBeTruthy();
      expect(view.getByText('Ters kayıt / iptal oluştur')).toBeTruthy();
    });
  });

  test('PanelUyeleriModali içinde görev rozeti tıklandığında içerik kartı açılır', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', false);
    const panel: PanelGorunumu = {
      ...TEST_PANELLER[1],
      rol: 'sahip',
    };

    const view = await render(
      <PanelUyeleriModali
        panel={panel}
        panelEtiketleri={{}}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => {
      expect(view.getByText('Selim Kaya')).toBeTruthy();
      expect(view.getByText('Operasyon Müdürü')).toBeTruthy();
    });

    await fireEvent.press(
      view.getByLabelText('Müdür / Yönetici yetki içeriğini gör')
    );

    await waitFor(() => {
      expect(view.getByText('Bu Yetki Neler Yapabilir?')).toBeTruthy();
      expect(view.getByText('7 Kademe Yetki Rehberi')).toBeTruthy();
    });
  });

  test('UyeYetkiDuzenleyici yöneticiye kasa_yaz açıp kaydedebilir ve Patron dışında Genel Müdür kilitlidir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', false);
    const patronPanel: PanelGorunumu = { ...TEST_PANELLER[1], rol: 'sahip' };
    const mudurPanel: PanelGorunumu = { ...TEST_PANELLER[1], rol: 'yonetici' };
    const hedefUye: PanelUyesi = {
      kullanici_id: 'kul-3',
      ad_soyad: 'Selim Kaya',
      rol: 'yonetici',
      ozel_yetkiler: {},
      ben_mi: false,
    };
    const onKaydet = jest.fn(async () => {});

    const patronView = await render(
      <UyeYetkiDuzenleyici
        panel={patronPanel}
        uye={hedefUye}
        kaydediliyor={false}
        tema={tema}
        styles={styles}
        onKaydet={onKaydet}
        onUyeCikar={jest.fn()}
      />
    );

    await fireEvent.press(patronView.getByText('Yetkileri Özelleştir (8 İzin)'));
    const kasaYazSwitch = patronView.getByTestId('yetki-switch-kul-3-kasa_yaz');
    await fireEvent(kasaYazSwitch, 'valueChange', true);

    await waitFor(() => {
      expect(patronView.getByText('Yetkiyi Kaydet')).toBeTruthy();
    });
    await fireEvent.press(patronView.getByText('Yetkiyi Kaydet'));
    await waitFor(() => {
      expect(onKaydet).toHaveBeenCalledWith('yonetici', { kasa_yaz: true });
    });

    // Yönetici oturumunda Genel Müdür rolü kilitli görünmeli
    const mudurView = await render(
      <UyeYetkiDuzenleyici
        panel={mudurPanel}
        uye={hedefUye}
        kaydediliyor={false}
        tema={tema}
        styles={styles}
        onKaydet={jest.fn()}
        onUyeCikar={jest.fn()}
      />
    );
    expect(mudurView.getByText('lock-closed-outline')).toBeTruthy();
    await fireEvent.press(mudurView.getByText('Genel Müdür'));
    expect(mudurView.queryByText('Yetkiyi Kaydet')).toBeNull();
  });
});
