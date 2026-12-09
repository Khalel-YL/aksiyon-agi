import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import { TopluMisafirPaylasimModali } from '../../src/components/yerelRehber/TopluMisafirPaylasimModali';
import { YeniKartMisafirSecici } from '../../src/components/yerelRehber/YeniKartMisafirSecici';
import {
  dagitimCsvMetniUret,
  telefonNormalizeEtTr,
  topluListeAyristir,
  topluMisafirDagitimOlusturVeKaydet,
  topluMisafirKartOlusturRpc,
  yerelMisafirEslesmeleriGetir,
  yerelMisafirEslesmeleriKaydet,
  yerelRehberKullaniciKapsamiAyarla,
} from '../../src/services/yerelRehberServisi';
import { supabase } from '../../src/supabase';
import { KartKaydi } from '../../src/types';
import {
  TEST_KULLANICI,
  TEST_PANELLER,
  temaVeStilGetir,
  testKartiOlustur,
} from './testYardimcilari';

describe('Paket 23C — KVKK Yerel Rehber, Toplu Web Kartı & Seri WhatsApp Kuyruğu', () => {
  const bellekDepo = new Map<string, string>();

  beforeEach(() => {
    jest.clearAllMocks();
    bellekDepo.clear();
    yerelRehberKullaniciKapsamiAyarla(null);
    (AsyncStorage.getItem as jest.Mock).mockImplementation(async (k: string) =>
      bellekDepo.has(k) ? bellekDepo.get(k)! : null
    );
    (AsyncStorage.setItem as jest.Mock).mockImplementation(
      async (k: string, v: string) => {
        bellekDepo.set(k, v);
      }
    );
    (AsyncStorage.removeItem as jest.Mock).mockImplementation(async (k: string) => {
      bellekDepo.delete(k);
    });
  });

  test('topluListeAyristir Excel TAB, CSV, düz satır ve 100 satırlık listede mükerrer/hatalı satırları temizler', () => {
    expect(telefonNormalizeEtTr('+90 (532) 111 22 33')).toBe('05321112233');
    expect(telefonNormalizeEtTr('5321112233')).toBe('05321112233');
    expect(telefonNormalizeEtTr('0090 533-222-33-44')).toBe('05332223344');
    expect(telefonNormalizeEtTr('12345')).toBeNull();

    const karisikListe = [
      'Ad Soyad;Telefon;Etiket', // telefonsuz başlık satırı -> atlanmalı
      'Ahmet Yılmaz\t+90 532 111 22 33\tDaire 1', // Excel TAB
      'Ayşe Kaya, 0533 222 33 44, Daire 2', // CSV virgül
      'Mehmet Demir; (0542) 333 44 55; Daire 3', // CSV noktalı virgül
      'Fatma Öz 5054445566 Daire 4', // Düz satır
      'Ahmet Tekrar, 05321112233, Daire 1B', // Mükerrer telefon -> elenmeli
      'Hatalı Satır 123', // Geçersiz telefon -> atlanmalı
    ].join('\n');

    const sonuc = topluListeAyristir(karisikListe);
    expect(sonuc.kisiler).toHaveLength(4);
    expect(sonuc.atlananSatirSayisi).toBe(2);
    expect(sonuc.mukerrerSayisi).toBe(1);
    expect(sonuc.kisiler[0]).toEqual({
      adSoyad: 'Ahmet Yılmaz',
      telefon: '05321112233',
      etiket: 'Daire 1',
    });
    expect(sonuc.kisiler[3]).toEqual({
      adSoyad: 'Fatma Öz',
      telefon: '05054445566',
      etiket: 'Daire 4',
    });

    // 100 satırlık toplu liste + 3 mükerrer + 2 hatalı satır testi
    const yuzSatir: string[] = [];
    for (let i = 0; i < 100; i += 1) {
      const son4 = String(1000 + i).padStart(4, '0');
      yuzSatir.push(`Sakin ${i + 1}, 0532 555 ${son4}, Daire ${i + 1}`);
    }
    yuzSatir.push('Mükerrer 1, 0532 555 1000, Daire 1');
    yuzSatir.push('Mükerrer 2, +905325551001, Daire 2');
    yuzSatir.push('Mükerrer 3, 5325551002, Daire 3');
    yuzSatir.push('Telefonsuz Satır');
    yuzSatir.push('Eksik Numara 0532 12');

    const yuzSonuc = topluListeAyristir(yuzSatir.join('\n'));
    expect(yuzSonuc.kisiler).toHaveLength(100);
    expect(yuzSonuc.mukerrerSayisi).toBe(3);
    expect(yuzSonuc.atlananSatirSayisi).toBe(2);
  });

  test('KVKK Sıfır Sunucu Verisi: topluMisafirKartOlusturRpc payloadında telefon numarası yer almaz', async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          sira: 1,
          kart_id: 'kart-m1',
          toplu_dagitim_id: 'dag-1',
          misafir_erisim_kodu: 'tok1111111111111111',
          alici_etiketi: 'Daire 14',
        },
        {
          sira: 2,
          kart_id: 'kart-m2',
          toplu_dagitim_id: 'dag-1',
          misafir_erisim_kodu: 'tok2222222222222222',
          alici_etiketi: 'Alıcı #2',
        },
      ],
      error: null,
    });

    await topluMisafirDagitimOlusturVeKaydet({
      panelId: 'panel-kurumsal',
      baslik: 'Aralık Aidatı',
      arketip: 'transfer_deger',
      maliKritik: true,
      tutar: 1500,
      seciliKisiler: [
        {
          id: 'yk-1',
          adSoyad: 'Ahmet Yılmaz',
          telefon: '05321112233',
          etiket: 'Daire 14',
        },
        {
          id: 'yk-2',
          adSoyad: 'Ayşe Kaya',
          telefon: '05339998877',
          // Bilerek telefon içeren etiket simülasyonu — KVKK kalkanı temizlemeli
          etiket: '0533 999 88 77',
        },
      ],
      altMaddeler: ['Aidat dekontu'],
    });

    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    const [rpcAdi, payload] = (supabase.rpc as jest.Mock).mock.calls[0];
    expect(rpcAdi).toBe('toplu_misafir_kart_olustur');
    expect(payload.p_alici_etiketleri).toEqual(['Daire 14', 'Alıcı #2']);

    const serilestirilmisPayload = JSON.stringify(payload);
    expect(serilestirilmisPayload).not.toContain('5321112233');
    expect(serilestirilmisPayload).not.toContain('5339998877');
    expect(serilestirilmisPayload).not.toContain('Ahmet Yılmaz');
    expect(serilestirilmisPayload).not.toContain('Ayşe Kaya');
    expect('p_alici_telefonlari' in payload).toBe(false);

    // Doğrudan RPC çağrısında da telefon kalıplarının filtrelendiğini doğrula
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: [], error: null });
    await topluMisafirKartOlusturRpc({
      panelId: 'panel-kurumsal',
      baslik: 'Bakım Duyurusu',
      aliciEtiketleri: ['Veli 0555 444 33 22'],
    });
    const [, dogrudanPayload] = (supabase.rpc as jest.Mock).mock.calls[1];
    expect(dogrudanPayload.p_alici_etiketleri).toEqual(['Veli']);
    expect(JSON.stringify(dogrudanPayload)).not.toContain('555');

    // Eşleşmelerin cihazda AsyncStorage'a yerel ad ve telefonla yazıldığını doğrula
    const yerelKayitlar = await yerelMisafirEslesmeleriGetir();
    expect(yerelKayitlar).toHaveLength(2);
    expect(yerelKayitlar.find((e) => e.kartId === 'kart-m1')?.yerelTelefon).toBe(
      '05321112233'
    );
  });

  test('YeniKartMisafirSecici Çoklu Kişi modunda Excel/Liste Yapıştır ile kişileri state listesine ekler', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', false);
    const setSeciliYerelKisiler = jest.fn();

    const view = await render(
      <YeniKartMisafirSecici
        panelId={TEST_PANELLER[1].id}
        topluYetkiliMi
        misafirAltMod="rehber_coklu"
        setMisafirAltMod={jest.fn()}
        misafirAliciAdi=""
        setMisafirAliciAdi={jest.fn()}
        misafirEtiket=""
        setMisafirEtiket={jest.fn()}
        misafirAliciTelefon=""
        setMisafirAliciTelefon={jest.fn()}
        misafirKvkkGizliMod
        setMisafirKvkkGizliMod={jest.fn()}
        misafirWhatsappGonder
        setMisafirWhatsappGonder={jest.fn()}
        seciliYerelKisiler={[]}
        setSeciliYerelKisiler={setSeciliYerelKisiler}
        paylasimTipi="kisi_basi"
        setPaylasimTipi={jest.fn()}
        tahsilatMi={false}
        tutarMetni=""
        tema={tema}
        styles={styles}
      />
    );

    expect(view.getByText('Telefon Rehberinden Çoklu Seç')).toBeTruthy();
    await fireEvent.press(view.getByText(/Excel \/ Liste Yapıştır/));

    const listeInput = view.getByPlaceholderText(/Ahmet Yılmaz, 0532/i);
    await fireEvent.changeText(
      listeInput,
      'Ali Can, 0532 100 20 30, Daire 5\nVeli Han, 0533 200 30 40, Daire 6'
    );

    await fireEvent.press(view.getByText('Listeye Ekle (2)'));
    expect(setSeciliYerelKisiler).toHaveBeenCalledTimes(1);
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  test('TopluMisafirPaylasimModali seri WhatsApp gönderimini işaretler ve CSV çıktısını üretir', async () => {
    const { tema, styles } = temaVeStilGetir('kurumsal', true);

    await yerelMisafirEslesmeleriKaydet([
      {
        kartId: 'k-101',
        topluDagitimId: 'dag-100',
        panelId: TEST_PANELLER[1].id,
        baslik: 'Ocak Aidatı',
        tutar: 1200,
        yerelAd: 'Zeynep Ak',
        yerelTelefon: '05321112233',
        yerelEtiket: 'Daire 1',
        misafirErisimKodu: 'kod1111111111111111',
        whatsappGonderildi: false,
        olusturulmaTarihi: '2026-12-09T11:00:00Z',
      },
      {
        kartId: 'k-102',
        topluDagitimId: 'dag-100',
        panelId: TEST_PANELLER[1].id,
        baslik: 'Ocak Aidatı',
        tutar: 1200,
        yerelAd: 'Caner Yılmaz',
        yerelTelefon: '05334445566',
        yerelEtiket: 'Daire 2',
        misafirErisimKodu: 'kod2222222222222222',
        whatsappGonderildi: true,
        olusturulmaTarihi: '2026-12-09T11:00:00Z',
      },
    ]);

    const sahteKartlar: KartKaydi[] = [
      testKartiOlustur({
        id: 'k-101',
        panel_id: TEST_PANELLER[1].id,
        gonderen_kullanici_id: TEST_KULLANICI.id,
        hedef_kullanici_id: null,
        kalip: 'tahsilat_odeme',
        durum: 'iletilen',
        baslik: 'Ocak Aidatı',
        aciklama: null,
        tutar: 1200,
        para_birimi: 'TRY',
        olusturulma_tarihi: '2026-12-09T11:00:00Z',
        misafir_durum: 'goruldu',
      }),
      testKartiOlustur({
        id: 'k-102',
        panel_id: TEST_PANELLER[1].id,
        gonderen_kullanici_id: TEST_KULLANICI.id,
        hedef_kullanici_id: null,
        kalip: 'tahsilat_odeme',
        durum: 'iletilen',
        baslik: 'Ocak Aidatı',
        aciklama: null,
        tutar: 1200,
        para_birimi: 'TRY',
        olusturulma_tarihi: '2026-12-09T11:00:00Z',
        misafir_durum: 'onaylandi',
      }),
    ];

    const view = await render(
      <TopluMisafirPaylasimModali
        acikMi
        panelId={TEST_PANELLER[1].id}
        topluDagitimId="dag-100"
        kartlar={sahteKartlar}
        kullanici={TEST_KULLANICI}
        tema={tema}
        styles={styles}
        onKapat={jest.fn()}
      />
    );

    await waitFor(() => {
      expect(
        view.getByText(/Gönderilen: 1\/2 · Görüntülenen: 2 · Onaylanan: 1/i)
      ).toBeTruthy();
      expect(view.getByText("WhatsApp'ta Gönder")).toBeTruthy();
    });

    await fireEvent.press(view.getByText("WhatsApp'ta Gönder"));

    await waitFor(async () => {
      expect(Linking.openURL).toHaveBeenCalledWith(
        expect.stringContaining('phone=905321112233')
      );
      const guncel = await yerelMisafirEslesmeleriGetir();
      expect(guncel.find((x) => x.kartId === 'k-101')?.whatsappGonderildi).toBe(
        true
      );
    });

    await fireEvent.press(view.getByText('Tüm Linkleri Kopyala / CSV Paylaş'));
    await waitFor(() => {
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
        expect.stringContaining(
          'Ad Soyad;Telefon;Etiket;Tutar;Kişiye Özel Web Kartı Linki'
        )
      );
    });

    const csv = dagitimCsvMetniUret(await yerelMisafirEslesmeleriGetir());
    expect(csv).toContain('Zeynep Ak;05321112233;Daire 1;1200;');
    expect(csv).toContain('kod1111111111111111');
  });
});
