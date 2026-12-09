import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { KartlarSekmesi } from '../../src/components/KartlarSekmesi';
import { kartKatilimcilariniTopluGetir } from '../../src/services/veriServisi';
import { supabase } from '../../src/supabase';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
  testKartiOlustur,
} from './testYardimcilari';

describe('Paket 24B — FlatList Sanallaştırma, Akıllı Sayfalama ve 50lik Chunk', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('KartlarSekmesi gerçek FlatList ile render edilir ve arama kutusuyla filtreler', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', false);
    const kartlar = [
      testKartiOlustur({
        id: 'kart-a',
        baslik: 'Fatura Tahsilatı',
        durum: 'islemde',
      }),
      testKartiOlustur({
        id: 'kart-b',
        baslik: 'Depo Sayımı',
        durum: 'islemde',
      }),
    ];

    const AramaTestSarmalayici = () => {
      const [aramaMetni, setAramaMetni] = React.useState('');
      const [yon, setYon] = React.useState<'tumu' | 'bana_gelenler' | 'gonderdiklerim' | 'bekleyen'>('tumu');
      const [panelFiltre, setPanelFiltre] = React.useState<string | null>(null);
      return (
        <KartlarSekmesi
          kullanici={TEST_KULLANICI}
          kartlar={kartlar}
          paneller={[TEST_PANELLER[1]]}
          kullaniciAdlari={{ 'kul-1': 'Halil', 'kul-2': 'Ayşe' }}
          panelEtiketleri={{}}
          gorunumModu="kurumsal"
          kartYonFiltresi={yon}
          setKartYonFiltresi={setYon}
          seciliPanelFiltresi={panelFiltre}
          setSeciliPanelFiltresi={setPanelFiltre}
          tema={tema}
          styles={styles}
          onKartDetayAc={jest.fn()}
          onYeniPanelAc={jest.fn()}
          onModSifirla={jest.fn()}
          aramaAcik
          aramaMetni={aramaMetni}
          setAramaMetni={setAramaMetni}
        />
      );
    };

    const { getByTestId, getByPlaceholderText, getByText, queryByText } =
      await render(<AramaTestSarmalayici />);

    expect(getByTestId('akis-flatlist')).toBeTruthy();
    expect(getByText('Fatura Tahsilatı')).toBeTruthy();
    expect(getByText('Depo Sayımı')).toBeTruthy();

    await fireEvent.changeText(
      getByPlaceholderText('Başlık, panel veya not ara...'),
      'Fatura'
    );

    await waitFor(() => {
      expect(getByText('Fatura Tahsilatı')).toBeTruthy();
      expect(queryByText('Depo Sayımı')).toBeNull();
    });
  });

  it('Tamamlananlar sekmesinde dahaFazlaTamamlananVar iken Daha Fazla Yükle butonu görünür ve callback tetikler', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', true);
    const onDahaFazla = jest.fn();
    const kartlar = [
      testKartiOlustur({
        id: 'kart-tamam-1',
        baslik: 'Kapanan İşlem 1',
        durum: 'tamamlandi',
      }),
    ];

    const { getByTestId, getByText } = await render(
      <KartlarSekmesi
        kullanici={TEST_KULLANICI}
        kartlar={kartlar}
        paneller={[TEST_PANELLER[1]]}
        kullaniciAdlari={{ 'kul-1': 'Halil', 'kul-2': 'Ayşe' }}
        panelEtiketleri={{}}
        gorunumModu="kurumsal"
        kartYonFiltresi="tumu"
        setKartYonFiltresi={jest.fn()}
        seciliPanelFiltresi={null}
        setSeciliPanelFiltresi={jest.fn()}
        tema={tema}
        styles={styles}
        onKartDetayAc={jest.fn()}
        onYeniPanelAc={jest.fn()}
        onModSifirla={jest.fn()}
        akisSegmenti="tamamlanan"
        setAkisSegmenti={jest.fn()}
        dahaFazlaTamamlananVar
        dahaFazlaYukleniyor={false}
        onDahaFazlaTamamlananYukle={onDahaFazla}
      />
    );

    expect(getByText('Daha Fazla Yükle')).toBeTruthy();
    await fireEvent.press(getByTestId('daha-fazla-yukle-buton'));
    expect(onDahaFazla).toHaveBeenCalledTimes(1);
  });

  it('kartKatilimcilariniTopluGetir 120 kart IDsinde tam 3 adet 50+50+20 chunk sorgusu atar', async () => {
    const inCagrilari: string[][] = [];
    const orderMock = jest.fn(async () => ({
      data: [
        {
          id: 'kat-1',
          kart_id: 'k-0',
          kullanici_id: 'kul-1',
          dis_baglanti_id: null,
          katilim_tipi: 'alici',
          sira_no: 1,
          karar: null,
          karar_tarihi: null,
          durum: 'bekliyor',
          revize_notu: null,
          revize_turu: null,
          son_teslim_tarihi: null,
        },
      ],
      error: null,
    }));

    const inMock = jest.fn((_col: string, idler: string[]) => {
      inCagrilari.push(idler);
      return { order: orderMock };
    });

    const selectMock = jest.fn(() => ({ in: inMock }));
    const fromSpy = jest
      .spyOn(supabase, 'from')
      .mockReturnValue({ select: selectMock } as any);

    const kartIdleri = Array.from({ length: 120 }, (_, i) => `k-${i}`);
    const sonuc = await kartKatilimcilariniTopluGetir(kartIdleri);

    expect(fromSpy).toHaveBeenCalledTimes(3);
    expect(fromSpy).toHaveBeenCalledWith('kart_katilimcilari');
    expect(inCagrilari.map((c) => c.length)).toEqual([50, 50, 20]);
    expect(sonuc.get('k-0')?.length).toBeGreaterThanOrEqual(1);
  });
});
