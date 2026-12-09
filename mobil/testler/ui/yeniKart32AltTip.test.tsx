import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { YeniKartModali } from '../../src/components/YeniKartModali';
import { KART_ALT_TIP_SEMALARI } from '../../src/config/kartAltTipSemalari';
import * as veriServisi from '../../src/services/veriServisi';
import { ArketipTipi } from '../../src/types';
import {
  TEST_BAGLANTILAR,
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
} from './testYardimcilari';

jest.mock('../../src/services/veriServisi', () => {
  const gercek = jest.requireActual('../../src/services/veriServisi');
  return {
    ...gercek,
    panelUyeleriniGetirRpc: jest.fn(async () => [
      { kullanici_id: 'kul-1', ad_soyad: 'Halil Yıldırım', rol: 'sahip', ben_mi: true },
      { kullanici_id: 'kul-2', ad_soyad: 'Ayşe Yıldırım', rol: 'katilimci', ben_mi: false },
    ]),
    disBaglantilariGetir: jest.fn(async () => []),
    kartSablonlarimiGetir: jest.fn(async () => []),
    kartSablonuKaydet: jest.fn(async (g) => ({
      id: 'sablon-yeni',
      olusturan_id: 'kul-1',
      panel_id: g.panelId ?? null,
      kapsam: g.kapsam,
      ad: g.ad,
      arketip: g.arketip,
      alt_tur: g.altTur ?? null,
      varsayilan_baslik: g.varsayilanBaslik ?? null,
      varsayilan_not: g.varsayilanNot ?? null,
      varsayilan_adimlar: g.varsayilanAdimlar ?? [],
      varsayilan_ozel_alanlar: g.varsayilanOzelAlanlar ?? {},
      gorsel_zorunlu: Boolean(g.gorselZorunlu),
      varsayilan_takip_gun: g.varsayilanTakipGun ?? null,
      olusturulma_tarihi: '2026-12-09T10:00:00Z',
    })),
  };
});

const IZINLI_VARLIK_KODLARI = new Set([
  'bakim_dongusu',
  'sayac_olcum',
  'envanter_zimmet',
  'kaynak_rezervasyon',
  'evrak_bakim',
]);

const IZINLI_KONTROL_KODLARI = new Set([
  'bakim_dongusu',
  'sozlesme',
  'teslim_kontrol',
  'evrak_bakim',
  'randevu_ziyaret',
]);

const ANA_BASLIK_ETIKETLERI = {
  bireysel: {
    surec_gorev: 'Görev',
    zaman_kaynak: 'Buluşma / Plan',
    varlik_dongu: 'Hatırlatma',
    transfer_deger: 'Hesap / Paylaşım',
  },
  kurumsal: {
    surec_gorev: 'İş / Görev',
    zaman_kaynak: 'Randevu / Plan',
    varlik_dongu: 'Bakım / Takip',
    transfer_deger: 'Tahsilat / Ödeme',
  },
} as const;

describe('YeniKartModali — 32 Alt Başlık Gerçek Tıklama Matrisi & Kusur Avı', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Açılışta kategori/alt başlık seçimsiz ve Detay Ekle kapalı başlar', async () => {
    const { tema, styles } = temaVeStilGetir('bireysel');
    const view = await render(
      <YeniKartModali
        acikMi
        kullanici={TEST_KULLANICI}
        gorunumModu="bireysel"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-bireysel"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={tema}
        styles={styles}
        acceptedConnections={TEST_BAGLANTILAR}
        personalGroups={[]}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartSablonlarimiGetir).toHaveBeenCalled());
    // Alt başlık gridi başlangıçta kapalı olmalı
    expect(view.queryByText('Yapılacak')).toBeNull();
    expect(view.queryByText('Detayları Gizle')).toBeNull();
    expect(view.queryByText('Detay Ekle')).toBeTruthy();
  });

  test.each(['bireysel', 'kurumsal'] as const)(
    '%s modundaki tüm 16 alt başlıkta katı alan izolasyonu ve sıfır Bumerang jargonu doğrulanır',
    async (mod) => {
      const { tema, styles } = temaVeStilGetir(mod);
      const view = await render(
        <YeniKartModali
          acikMi
          kullanici={TEST_KULLANICI}
          gorunumModu={mod}
          paneller={TEST_PANELLER}
          panelEtiketleri={{}}
          yeniPanelId={mod === 'bireysel' ? 'panel-bireysel' : 'panel-kurumsal-1'}
          setYeniPanelId={jest.fn()}
          yukleniyor={false}
          tema={tema}
          styles={styles}
          acceptedConnections={TEST_BAGLANTILAR}
          personalGroups={[]}
          onKapat={jest.fn()}
        />
      );

      await waitFor(() => expect(veriServisi.kartSablonlarimiGetir).toHaveBeenCalled());

      const arketipler = Object.keys(
        ANA_BASLIK_ETIKETLERI[mod]
      ) as Array<keyof typeof ANA_BASLIK_ETIKETLERI.bireysel>;
      for (const arketip of arketipler) {
        await fireEvent.press(view.getByText(ANA_BASLIK_ETIKETLERI[mod][arketip]));
        const altTipler = KART_ALT_TIP_SEMALARI[mod][arketip];
        expect(altTipler).toHaveLength(4);

        for (let idx = 0; idx < altTipler.length; idx++) {
          const alt = altTipler[idx];
          await fireEvent.press(view.getByText(alt.etiket));
          await fireEvent.press(view.getByText('Detay Ekle'));

          // 1) "Bumerang" jargonu hiçbir yerde olmamalı
          expect(view.queryByText(/bumerang/i)).toBeNull();

          // 2) Varlık / Plaka etiketi yalnızca izinli 5 tipte görünmeli
          const plakaAlani = view.queryByText('Plaka / Cihaz / Daire (İsteğe Bağlı)');
          if (IZINLI_VARLIK_KODLARI.has(alt.kod)) {
            expect(plakaAlani).toBeTruthy();
          } else {
            expect(plakaAlani).toBeNull();
          }

          // 3) Sonraki Kontrol Tarihi yalnızca izinli 5 tipte görünmeli
          const kontrolBaslik =
            alt.kod === 'sozlesme' ? 'Yenileme / Kontrol Tarihi' : 'Sonraki Kontrol Tarihi';
          const kontrolAlani = view.queryByText(kontrolBaslik);
          if (IZINLI_KONTROL_KODLARI.has(alt.kod)) {
            expect(kontrolAlani).toBeTruthy();
            // Tıklama testi: 1 Ay -> Özel -> Temizle
            await fireEvent.press(view.getByText('1 Ay'));
            expect(view.getByText('Temizle')).toBeTruthy();
            await fireEvent.press(view.getByText('Özel'));
            expect(
              view.getByPlaceholderText('YYYY-AA-GG (örn: 2027-03-15)')
            ).toBeTruthy();
            await fireEvent.press(view.getByText('Temizle'));
            expect(view.queryByText('Temizle')).toBeNull();
          } else {
            expect(kontrolAlani).toBeNull();
            expect(view.queryByText('Sonraki Kontrol Tarihi')).toBeNull();
            expect(view.queryByText('Yenileme / Kontrol Tarihi')).toBeNull();
          }

          // 4) Kendi listesi olanlarda Detay Ekle içinde ikinci liste/adım çıkmamalı
          if (
            alt.kod === 'alisveris_liste' ||
            alt.kod === 'karar_fikir' ||
            alt.kod === 'teklif_hakedis'
          ) {
            expect(view.queryByText(/Adımlar \(İsteğe Bağlı\)/)).toBeNull();
            expect(view.queryAllByText(/\+ Ekle/).length).toBeLessThanOrEqual(
              alt.kod === 'teklif_hakedis' ? 1 : 0
            );
          }

          // Sonraki alt tipe geçmek için özet çubuğundan Değiştir'e bas
          await fireEvent.press(view.getByText('Değiştir'));
        }
        // Bir sonraki ana kategoriye geçmek için Geri'ye bas
        await fireEvent.press(view.getByText('Geri'));
      }
    }
  );

  test('State sıfırlama: Bakım Döngüsü verileri Aidat / Toplu Dağıtım seçilince tamamen temizlenir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal');
    const view = await render(
      <YeniKartModali
        acikMi
        kullanici={TEST_KULLANICI}
        gorunumModu="kurumsal"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-kurumsal-1"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={tema}
        styles={styles}
        acceptedConnections={TEST_BAGLANTILAR}
        personalGroups={[]}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.panelUyeleriniGetirRpc).toHaveBeenCalled());
    await fireEvent.press(view.getByText('Bakım / Takip'));
    await fireEvent.press(view.getByText('Bakım Döngüsü'));
    await fireEvent.press(view.getByText('Detay Ekle'));

    const plakaInput = view.getByPlaceholderText(
      'Örn: 27 ABC 123, B Blok Daire 4, Mutfak Kombisi'
    );
    await fireEvent.changeText(plakaInput, '27 TEST 99');
    await fireEvent.press(view.getByText('3 Ay'));
    expect(view.getAllByText('Temizle').length).toBeGreaterThanOrEqual(2);

    // Kategori değiştir -> Aidat / Toplu Dağıtım
    await fireEvent.press(view.getByText('Değiştir'));
    await fireEvent.press(view.getByText('Geri'));
    await fireEvent.press(view.getByText('Tahsilat / Ödeme'));
    expect(view.queryByText('Detayları Gizle')).toBeNull();
    await fireEvent.press(view.getByText('Aidat / Toplu Dağıtım'));
    expect(view.queryByText('Detayları Gizle')).toBeNull();

    // Tekrar Detay Ekle aç -> eski plaka/takip alanları yok ve temiz
    await fireEvent.press(view.getByText('Detay Ekle'));
    expect(view.queryByDisplayValue('27 TEST 99')).toBeNull();
    expect(view.queryByText('Plaka / Cihaz / Daire (İsteğe Bağlı)')).toBeNull();
    expect(view.queryByText('Sonraki Kontrol Tarihi')).toBeNull();
  });

  test('Bireysel modda Kendime seçiliyken Görsel Zorunlu ve Duyuru gizlenir, dinamik şablon placeholder aktif olur', async () => {
    const bireyselTema = temaVeStilGetir('bireysel');
    const bireyselView = await render(
      <YeniKartModali
        acikMi
        kullanici={TEST_KULLANICI}
        gorunumModu="bireysel"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-bireysel"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={bireyselTema.tema}
        styles={bireyselTema.styles}
        acceptedConnections={TEST_BAGLANTILAR}
        personalGroups={[]}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.kartSablonlarimiGetir).toHaveBeenCalled());
    expect(bireyselView.queryByText('Kapanışta görsel zorunlu')).toBeNull();
    expect(bireyselView.queryByText('Sadece bilgilendirme (Gördüm yeterli)')).toBeNull();

    await fireEvent.press(bireyselView.getByText('Görev'));
    await fireEvent.press(bireyselView.getByText('Alışveriş / Liste'));
    await fireEvent.press(bireyselView.getByText('Detay Ekle'));
    await fireEvent.press(bireyselView.getByText('Bu formu şablon olarak sakla'));
    expect(bireyselView.getByPlaceholderText('Örn: Haftalık market')).toBeTruthy();
    expect(bireyselView.queryByPlaceholderText(/Periyodik bakım/i)).toBeNull();
  });

  test('Kurumsal modda başka kişi seçilince Görsel Zorunlu ve Duyuru görünür; Tahsilat/Ödeme seçilince Duyuru gizlenir', async () => {
    const kurumsalTema = temaVeStilGetir('kurumsal');
    const kurumsalView = await render(
      <YeniKartModali
        acikMi
        kullanici={TEST_KULLANICI}
        gorunumModu="kurumsal"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-kurumsal-1"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={kurumsalTema.tema}
        styles={kurumsalTema.styles}
        acceptedConnections={TEST_BAGLANTILAR}
        personalGroups={[]}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.panelUyeleriniGetirRpc).toHaveBeenCalled());
    await fireEvent.press(kurumsalView.getByText('İş / Görev'));
    await waitFor(() => expect(kurumsalView.getByText('Görev Atama')).toBeTruthy());
    await fireEvent.press(kurumsalView.getByText('Görev Atama'));
    await fireEvent.press(kurumsalView.getByText(/Ayşe Yıldırım/));

    expect(kurumsalView.getByText('Kapanışta görsel zorunlu')).toBeTruthy();
    expect(kurumsalView.getByText('Sadece bilgilendirme (Gördüm yeterli)')).toBeTruthy();

    await fireEvent.press(kurumsalView.getByText('Değiştir'));
    await fireEvent.press(kurumsalView.getByText('Geri'));
    await fireEvent.press(kurumsalView.getByText('Tahsilat / Ödeme'));
    expect(kurumsalView.queryByText('Sadece bilgilendirme (Gördüm yeterli)')).toBeNull();
  });

  test('Uygulamasız Kişi seçilince ad ve telefon alanları açılır, kategori değişiminde sıfırlanır', async () => {
    const kurumsalTema = temaVeStilGetir('kurumsal');
    const view = await render(
      <YeniKartModali
        acikMi
        kullanici={TEST_KULLANICI}
        gorunumModu="kurumsal"
        paneller={TEST_PANELLER}
        panelEtiketleri={{}}
        yeniPanelId="panel-kurumsal-1"
        setYeniPanelId={jest.fn()}
        yukleniyor={false}
        tema={kurumsalTema.tema}
        styles={kurumsalTema.styles}
        acceptedConnections={TEST_BAGLANTILAR}
        personalGroups={[]}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => expect(veriServisi.panelUyeleriniGetirRpc).toHaveBeenCalled());
    await fireEvent.press(view.getByText('İş / Görev'));
    await fireEvent.press(view.getByText('Görev Atama'));
    await fireEvent.press(view.getAllByText('Uygulamasız Kişi')[0]);

    expect(view.getByText('Kişi / Müşteri Adı')).toBeTruthy();
    expect(view.getByText('Telefon Numarası (05XX...)')).toBeTruthy();
    expect(view.getByText('Kaydedince WhatsApp ile web kartını gönder')).toBeTruthy();

    await fireEvent.press(view.getByText('Değiştir'));
    await fireEvent.press(view.getByText('Geri'));
    await fireEvent.press(view.getByText('Bakım / Takip'));
    expect(view.queryByText('Kişi / Müşteri Adı')).toBeNull();
  });
});
