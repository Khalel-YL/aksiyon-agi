import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ARKETIP_ETIKETLERI,
  AlanSemasiAlani,
  ArketipTipi,
  CATI_ARKETIP_SECENEKLERI,
  DisBaglanti,
  GorunumModu,
  HazirKartEki,
  KAPANIS_ETIKETLERI,
  KartKalibi,
  KartSablonu,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUyesi,
} from '../types';
import {
  TopluTahsilatGirdisi,
  disBaglantilariGetir,
  evrenselKartOlusturRpc,
  kartSablonlariniGetir,
  panelUyeleriniGetirRpc,
  topluKartDagitRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { KvkkGorselModali } from './KvkkGorselModali';
import {
  birimEtiketiTemizle,
  ibanBicimle,
  ibanTemizle,
  panelKisiEtiketiBul,
  panelYoneticiMi,
  trIbanGecerliMi,
  vadeHizliTarihUret,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

const ARKETIP_VARSAYILAN_ALANLARI: Record<ArketipTipi, AlanSemasiAlani[]> = {
  surec_gorev: [
    {
      anahtar: 'hedef_tarih',
      etiket: 'Hedef Tarih',
      tip: 'tarih',
      zorunlu: false,
    },
  ],
  zaman_kaynak: [
    {
      anahtar: 'plan_tarihi',
      etiket: 'Planlanan Tarih',
      tip: 'tarih',
      zorunlu: false,
    },
    {
      anahtar: 'saat_sure',
      etiket: 'Saat / Süre',
      tip: 'metin',
      zorunlu: false,
    },
  ],
  varlik_dongu: [
    {
      anahtar: 'varlik_adi',
      etiket: 'Varlık / Plaka / Cihaz',
      tip: 'metin',
      zorunlu: false,
    },
    {
      anahtar: 'sayac_degeri',
      etiket: 'Sayaç / KM',
      tip: 'sayi',
      zorunlu: false,
    },
  ],
  transfer_deger: [
    {
      anahtar: 'referans_no',
      etiket: 'Referans / Belge No',
      tip: 'metin',
      zorunlu: false,
    },
    {
      anahtar: 'kategori',
      etiket: 'Kategori',
      tip: 'secim',
      secenekler: ['Aidat', 'Hakediş', 'Masraf'],
      varsayilan: 'Aidat',
      zorunlu: false,
    },
  ],
};

function gunEkleyerekIsoUret(gun: number): string {
  const d = new Date();
  d.setDate(d.getDate() + gun);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const g = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${g}`;
}

function ggAaYyyyOtomatikFormatla(ham: string): string {
  const rakam = ham.replace(/\D/g, '').slice(0, 8);
  if (rakam.length <= 2) return rakam;
  if (rakam.length <= 4) return `${rakam.slice(0, 2)}.${rakam.slice(2)}`;
  return `${rakam.slice(0, 2)}.${rakam.slice(2, 4)}.${rakam.slice(4)}`;
}

function ggAaYyyyToIso(metin: string): string {
  const temiz = metin.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(temiz)) return temiz;
  const parca = temiz.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (parca) return `${parca[3]}-${parca[2]}-${parca[1]}`;
  return temiz;
}

const HIZLI_TARIH_CIPLERI = [
  { kod: 'yok', etiket: 'Tarih Yok', gun: null },
  { kod: 'bugun', etiket: 'Bugün', gun: 0 },
  { kod: 'yarin', etiket: 'Yarın', gun: 1 },
  { kod: '3_gun', etiket: '3 Gün', gun: 3 },
  { kod: '1_hafta', etiket: '1 Hafta', gun: 7 },
  { kod: 'ozel', etiket: 'Özel', gun: null },
] as const;

export interface YeniKartGirdisi {
  panelId: string;
  hedefKullaniciId: string;
  kalip: KartKalibi;
  baslik: string;
  aciklama: string | null;
  tutar: number | null;
  iban?: string | null;
  aliciAdi?: string | null;
  bankaAdi?: string | null;
  vadeTarihi?: string | null;
  odemeAciklamasi?: string | null;
  acilMi?: boolean;
  hazirEkler?: HazirKartEki[];
}

interface YeniKartModaliProps {
  acikMi: boolean;
  kullanici: KullaniciKaydi | null;
  gorunumModu: GorunumModu;
  paneller: PanelGorunumu[];
  panelEtiketleri: Record<string, string>;
  yeniPanelId: string;
  setYeniPanelId: (panelId: string) => void;
  yukleniyor: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onKaydet: (girdi: YeniKartGirdisi) => Promise<void>;
  onTopluTahsilatOlustur?: (
    girdi: TopluTahsilatGirdisi
  ) => Promise<{ olusturulanAdet: number; topluDagitimId: string }>;
  onEvrenselKartOlusturuldu?: (bilgi: {
    kuyrugaAlindi: boolean;
    baslik: string;
  }) => Promise<void>;
}

export function YeniKartModali({
  acikMi,
  kullanici,
  gorunumModu,
  paneller,
  panelEtiketleri,
  yeniPanelId,
  setYeniPanelId,
  yukleniyor,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onKaydet,
  onTopluTahsilatOlustur,
  onEvrenselKartOlusturuldu,
}: YeniKartModaliProps) {
  const bireyselMi = gorunumModu === 'bireysel';
  const [standartArketip, setStandartArketip] =
    useState<ArketipTipi>('surec_gorev');
  const [sablonlar, setSablonlar] = useState<KartSablonu[]>([]);
  const [seciliSablon, setSeciliSablon] = useState<KartSablonu | null>(null);
  const [ozelAlanDegerleri, setOzelAlanDegerleri] = useState<Record<string, any>>({});
  const [disBaglantilar, setDisBaglantilar] = useState<DisBaglanti[]>([]);
  const [seciliDisBaglantiId, setSeciliDisBaglantiId] = useState<string>('');
  const [panelUyeleri, setPanelUyeleri] = useState<PanelUyesi[]>([]);
  const [hedefKullaniciId, setHedefKullaniciId] = useState<string>('');
  const [topluMod, setTopluMod] = useState(false);
  const [seciliTopluUyeler, setSeciliTopluUyeler] = useState<string[]>([]);
  const [uyelerYukleniyor, setUyelerYukleniyor] = useState(false);
  const [yeniBaslik, setYeniBaslik] = useState('');
  const [yeniOzet, setYeniOzet] = useState('');
  const [yeniTutar, setYeniTutar] = useState('');
  const [vadeTarihi, setVadeTarihi] = useState('');
  const [ozelTarihModlari, setOzelTarihModlari] = useState<Record<string, boolean>>({});
  const [vadeOzelTarihAcik, setVadeOzelTarihAcik] = useState(false);
  const [iban, setIban] = useState('');
  const [aliciAdi, setAliciAdi] = useState('');
  const [bankaAdi, setBankaAdi] = useState('');
  const [acilMi, setAcilMi] = useState(false);
  const [ekSeceneklerAcik, setEkSeceneklerAcik] = useState(false);
  const [ibanAlaniAcik, setIbanAlaniAcik] = useState(false);
  const [hazirEkler, setHazirEkler] = useState<HazirKartEki[]>([]);
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [gorselSeciliyor, setGorselSeciliyor] = useState(false);
  const [formHatasi, setFormHatasi] = useState('');

  const modPanelleri = paneller.filter((p) =>
    bireyselMi ? p.tip === 'kisisel' : p.tip !== 'kisisel'
  );
  const seciliPanel =
    modPanelleri.find((p) => p.id === yeniPanelId) ?? modPanelleri[0];
  const seciliYeniPanelId = seciliPanel?.id ?? '';
  const finansAktifMi = seciliPanel?.finans_katmani_aktif !== false;
  const denetciMi = seciliPanel?.rol === 'mali_musavir_denetci';
  const yoneticiMi = panelYoneticiMi(seciliPanel?.rol);
  const yildizKatilimciMi =
    seciliPanel?.bag_tipi === 'yildiz_panel' &&
    (seciliPanel.rol === 'katilimci' || seciliPanel.rol === 'uye');

  const genelSablonlar = sablonlar.filter((s) => !s.ozel_akis);
  const ozelAkisSablonlari = sablonlar.filter((s) => s.ozel_akis === true);

  const aktifPanelArketipleri = (
    seciliPanel?.aktif_arketipler && seciliPanel.aktif_arketipler.length > 0
      ? seciliPanel.aktif_arketipler
      : (['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger'] as ArketipTipi[])
  ).filter((a) => finansAktifMi || a !== 'transfer_deger');

  const gorunenStandartArketipler: ArketipTipi[] =
    aktifPanelArketipleri.length > 0 ? aktifPanelArketipleri : ['surec_gorev'];

  useEffect(() => {
    setPanelUyeleri([]);
    setSablonlar([]);
    setSeciliSablon(null);
    setOzelAlanDegerleri({});
    setDisBaglantilar([]);
    setSeciliDisBaglantiId('');
    setHedefKullaniciId('');
    setTopluMod(false);
    setSeciliTopluUyeler([]);
    setFormHatasi('');
    setYeniBaslik('');
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
    setOzelTarihModlari({});
    setVadeOzelTarihAcik(false);
    setIban('');
    setAliciAdi('');
    setBankaAdi('');
    setAcilMi(false);
    setEkSeceneklerAcik(false);
    setIbanAlaniAcik(false);
    setHazirEkler([]);
    setDuzenlenecekGorsel(null);
    setStandartArketip('surec_gorev');
  }, [kullanici?.id, gorunumModu]);

  useEffect(() => {
    if (acikMi) {
      setFormHatasi('');
      setSeciliSablon(null);
      setOzelAlanDegerleri({});
      if (
        modPanelleri.length > 0 &&
        !modPanelleri.some((p) => p.id === yeniPanelId)
      ) {
        setYeniPanelId(modPanelleri[0].id);
      }
    }
  }, [acikMi, gorunumModu, modPanelleri.length]);

  useEffect(() => {
    if (!gorunenStandartArketipler.includes(standartArketip)) {
      setStandartArketip(gorunenStandartArketipler[0] ?? 'surec_gorev');
    }
  }, [seciliYeniPanelId, finansAktifMi]);

  useEffect(() => {
    if (!finansAktifMi || !yoneticiMi || standartArketip !== 'transfer_deger') {
      setTopluMod(false);
    }
  }, [finansAktifMi, yoneticiMi, standartArketip]);

  useEffect(() => {
    if (!seciliPanel || !finansAktifMi || standartArketip !== 'transfer_deger') return;
    setIban(ibanBicimle(seciliPanel.varsayilan_iban ?? ''));
    setAliciAdi(seciliPanel.varsayilan_alici_adi ?? '');
    setBankaAdi(seciliPanel.varsayilan_banka_adi ?? '');
  }, [
    seciliPanel?.id,
    seciliPanel?.varsayilan_iban,
    seciliPanel?.varsayilan_alici_adi,
    seciliPanel?.varsayilan_banka_adi,
    finansAktifMi,
    standartArketip,
  ]);

  useEffect(() => {
    if (!acikMi || !seciliYeniPanelId || !kullanici) return;

    let iptalEdildi = false;
    setUyelerYukleniyor(true);

    const uyeleriGetir = async () => {
      try {
        const hamListe = await panelUyeleriniGetirRpc(seciliYeniPanelId);
        if (iptalEdildi) return;

        const liste: PanelUyesi[] =
          hamListe.length > 0
            ? hamListe
            : [
                {
                  kullanici_id: kullanici.id,
                  ad_soyad: kullanici.ad_soyad,
                  rol: 'uye',
                  ben_mi: true,
                },
              ];

        setPanelUyeleri(liste);
        const ilkBaskasi = liste.find(
          (u) => !u.ben_mi && u.kullanici_id !== kullanici.id
        );
        const kendim = liste.find(
          (u) => u.ben_mi || u.kullanici_id === kullanici.id
        );
        setHedefKullaniciId(
          ilkBaskasi?.kullanici_id ??
            kendim?.kullanici_id ??
            liste[0]?.kullanici_id ??
            kullanici.id
        );
        const digerUyeler = liste
          .filter((u) => !u.ben_mi && u.kullanici_id !== kullanici.id)
          .map((u) => u.kullanici_id);
        setSeciliTopluUyeler(
          digerUyeler.length > 0
            ? digerUyeler
            : liste.map((u) => u.kullanici_id)
        );
      } catch (e: any) {
        if (iptalEdildi) return;
        const yedekKendim: PanelUyesi[] = [
          {
            kullanici_id: kullanici.id,
            ad_soyad: kullanici.ad_soyad,
            rol: 'uye',
            ben_mi: true,
          },
        ];
        setPanelUyeleri(yedekKendim);
        setHedefKullaniciId(kullanici.id);
        setFormHatasi('Panel üyeleri alınamadı: ' + (e?.message ?? String(e)));
      } finally {
        if (!iptalEdildi) {
          setUyelerYukleniyor(false);
        }
      }
    };

    uyeleriGetir();

    kartSablonlariniGetir(seciliYeniPanelId)
      .then((liste) => {
        if (!iptalEdildi) {
          const panelArketipleri = seciliPanel?.aktif_arketipler;
          const filtreli = liste.filter((s) => {
            if (s.kapsam !== gorunumModu) return false;
            if (
              panelArketipleri &&
              panelArketipleri.length > 0 &&
              !panelArketipleri.includes(s.arketip)
            ) {
              return false;
            }
            if (!finansAktifMi && s.mali_kritik) {
              return false;
            }
            return true;
          });
          setSablonlar(filtreli);
        }
      })
      .catch((err) => {
        console.warn('[YeniKartModali] Şablonlar alınamadı:', err);
      });

    disBaglantilariGetir(seciliYeniPanelId)
      .then((liste) => {
        if (!iptalEdildi) setDisBaglantilar(liste);
      })
      .catch((err) => {
        console.warn('[YeniKartModali] Dış bağlantılar alınamadı:', err);
      });

    return () => {
      iptalEdildi = true;
    };
  }, [acikMi, seciliYeniPanelId, kullanici]);

  const topluUyeSecimDegistir = (uyeId: string) => {
    setSeciliTopluUyeler((onceki) =>
      onceki.includes(uyeId)
        ? onceki.filter((id) => id !== uyeId)
        : [...onceki, uyeId]
    );
  };

  const tumunuSecVeyaTemizle = () => {
    if (seciliTopluUyeler.length === panelUyeleri.length) {
      setSeciliTopluUyeler([]);
    } else {
      setSeciliTopluUyeler(panelUyeleri.map((u) => u.kullanici_id));
    }
  };

  const sablonSec = (sablon: KartSablonu | null) => {
    setSeciliSablon(sablon);
    setFormHatasi('');
    if (!sablon) {
      setOzelAlanDegerleri({});
      return;
    }
    if (!yeniBaslik.trim()) {
      setYeniBaslik(sablon.ad);
    }
    const baslangicDegerler: Record<string, any> = {};
    for (const alan of (sablon.alan_semasi ?? []).slice(0, 3)) {
      if (alan.varsayilan !== undefined && alan.varsayilan !== null) {
        baslangicDegerler[alan.anahtar] = String(alan.varsayilan);
      } else if (alan.tip === 'secim' && alan.secenekler?.length) {
        baslangicDegerler[alan.anahtar] = alan.secenekler[0];
      } else {
        baslangicDegerler[alan.anahtar] = '';
      }
    }
    setOzelAlanDegerleri(baslangicDegerler);
  };

  const formuSifirla = () => {
    setSeciliSablon(null);
    setOzelAlanDegerleri({});
    setSeciliDisBaglantiId('');
    setYeniBaslik('');
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
    setOzelTarihModlari({});
    setVadeOzelTarihAcik(false);
    setAcilMi(false);
    setEkSeceneklerAcik(false);
    setIbanAlaniAcik(false);
    setHazirEkler([]);
    setDuzenlenecekGorsel(null);
    setFormHatasi('');
  };

  const kvkkGorselSec = async (kaynak: 'kamera' | 'galeri') => {
    setFormHatasi('');
    setGorselSeciliyor(true);
    try {
      const secilen = await kameraVeyaGaleridenGorselSec(kaynak);
      if (secilen) {
        setDuzenlenecekGorsel(secilen);
      }
    } catch (e: any) {
      setFormHatasi(e?.message ?? 'Görsel seçilemedi.');
    } finally {
      setGorselSeciliyor(false);
    }
  };

  const formuGonder = async () => {
    if (!kullanici) return;
    if (denetciMi) {
      setFormHatasi('Mali Müşavir / Denetçi rolünde kart oluşturulamaz.');
      return;
    }
    if (!yeniBaslik.trim()) {
      setFormHatasi('Kart başlığı boş bırakılamaz.');
      return;
    }
    if (!seciliYeniPanelId) {
      setFormHatasi('Önce bir panel bulunmalı.');
      return;
    }

    // Seçili şablon varsa yeni Evrensel Arketip / Toplu Dağıtım RPC akışı çalışır
    if (seciliSablon) {
      const gorunenAlanlar = (seciliSablon.alan_semasi ?? []).slice(0, 3);
      for (const alan of gorunenAlanlar) {
        const hamDeger = String(ozelAlanDegerleri[alan.anahtar] ?? '').trim();
        if (alan.zorunlu && !hamDeger) {
          setFormHatasi(`"${alan.etiket}" alanı zorunludur.`);
          return;
        }
      }

      const temizOzelAlanlar: Record<string, any> = {};
      for (const alan of gorunenAlanlar) {
        const ham = ozelAlanDegerleri[alan.anahtar];
        if (ham !== undefined && ham !== null && String(ham).trim() !== '') {
          temizOzelAlanlar[alan.anahtar] =
            alan.tip === 'sayi'
              ? Number(String(ham).replace(',', '.'))
              : alan.tip === 'tarih'
              ? ggAaYyyyToIso(String(ham))
              : String(ham).trim();
        }
      }

      const tutarDegeri =
        finansAktifMi && seciliSablon.mali_kritik && yeniTutar.trim()
          ? Number(yeniTutar.replace(',', '.'))
          : null;

      if (finansAktifMi && seciliSablon.mali_kritik && tutarDegeri !== null) {
        if (!Number.isFinite(tutarDegeri) || tutarDegeri <= 0) {
          setFormHatasi('Geçerli bir tutar giriniz.');
          return;
        }
      }

      try {
        if (seciliSablon.varsayilan_kapanis === 'toplu_dagitim') {
          const sonuc = await topluKartDagitRpc({
            panelId: seciliYeniPanelId,
            baslik: yeniBaslik.trim(),
            arketip: seciliSablon.arketip,
            maliKritik: finansAktifMi ? seciliSablon.mali_kritik : false,
            toplamTutar: finansAktifMi ? tutarDegeri : null,
            paylasimTipi: 'esit',
            hedefKullaniciIdleri:
              seciliTopluUyeler.length > 0 ? seciliTopluUyeler : null,
            aciklama: yeniOzet.trim() || null,
            ozelAlanlar: temizOzelAlanlar,
            vadeTarihi: finansAktifMi ? ggAaYyyyToIso(vadeTarihi) || null : null,
          });
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          const baslikKopya = yeniBaslik.trim();
          formuSifirla();
          if (onEvrenselKartOlusturuldu) {
            await onEvrenselKartOlusturuldu({
              kuyrugaAlindi: sonuc.kuyrugaAlindi,
              baslik: baslikKopya,
            });
          }
          return;
        }

        const seciliHedefId = seciliDisBaglantiId
          ? null
          : hedefKullaniciId || kullanici.id;
        const sonuc = await evrenselKartOlusturRpc({
          panelId: seciliYeniPanelId,
          baslik: yeniBaslik.trim(),
          sablonId: seciliSablon.id,
          arketip: seciliSablon.arketip,
          kapanis: seciliSablon.varsayilan_kapanis,
          maliKritik: finansAktifMi ? seciliSablon.mali_kritik : false,
          aciklama: yeniOzet.trim() || null,
          ozelAlanlar: temizOzelAlanlar,
          tutar: finansAktifMi ? tutarDegeri : null,
          paraBirimi: 'TRY',
          hedefKullaniciId: seciliHedefId,
          disBaglantiId: seciliDisBaglantiId || null,
          acilMi,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const baslikKopya = yeniBaslik.trim();
        formuSifirla();
        if (onEvrenselKartOlusturuldu) {
          await onEvrenselKartOlusturuldu({
            kuyrugaAlindi: sonuc.kuyrugaAlindi,
            baslik: baslikKopya,
          });
        }
        return;
      } catch (e: any) {
        setFormHatasi('İşlem hatası: ' + (e?.message ?? String(e)));
        return;
      }
    }

    const tahsilatMi = finansAktifMi && standartArketip === 'transfer_deger';
    const sayisalTutar =
      tahsilatMi && yeniTutar.trim()
        ? Number(yeniTutar.replace(',', '.'))
        : null;

    if (tahsilatMi) {
      if (sayisalTutar === null || !Number.isFinite(sayisalTutar) || sayisalTutar <= 0) {
        setFormHatasi('Tahsilat kartı için geçerli bir tutar giriniz.');
        return;
      }
      const temizIban = ibanTemizle(iban);
      if (temizIban && !trIbanGecerliMi(temizIban)) {
        setFormHatasi('TR IBAN 26 karakter olmalıdır (TR + 24 rakam).');
        return;
      }
      const temizVade = ggAaYyyyToIso(vadeTarihi);
      if (temizVade && !/^\d{4}-\d{2}-\d{2}$/.test(temizVade)) {
        setFormHatasi('Son ödeme tarihi GG.AA.YYYY formatında olmalıdır.');
        return;
      }
    }

    try {
      if (tahsilatMi && topluMod && yoneticiMi) {
        if (seciliTopluUyeler.length === 0) {
          setFormHatasi('Toplu dağıtım için en az bir üye seçiniz.');
          return;
        }
        const sonuc = await topluKartDagitRpc({
          panelId: seciliYeniPanelId,
          baslik: yeniBaslik.trim(),
          arketip: 'transfer_deger',
          maliKritik: true,
          toplamTutar: sayisalTutar,
          paylasimTipi: 'esit',
          hedefKullaniciIdleri: seciliTopluUyeler,
          aciklama: yeniOzet.trim() || null,
          vadeTarihi: ggAaYyyyToIso(vadeTarihi) || null,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const baslikKopya = yeniBaslik.trim();
        formuSifirla();
        setTopluMod(false);
        if (onEvrenselKartOlusturuldu) {
          await onEvrenselKartOlusturuldu({
            kuyrugaAlindi: sonuc.kuyrugaAlindi,
            baslik: baslikKopya,
          });
        }
        return;
      }

      const standartAlanlar = ARKETIP_VARSAYILAN_ALANLARI[standartArketip] ?? [];
      const temizStandartAlanlar: Record<string, any> = {};
      for (const alan of standartAlanlar) {
        const ham = ozelAlanDegerleri[alan.anahtar];
        if (ham !== undefined && ham !== null && String(ham).trim() !== '') {
          temizStandartAlanlar[alan.anahtar] =
            alan.tip === 'sayi'
              ? Number(String(ham).replace(',', '.'))
              : alan.tip === 'tarih'
              ? ggAaYyyyToIso(String(ham))
              : String(ham).trim();
        }
      }

      const seciliHedefId = seciliDisBaglantiId
        ? null
        : hedefKullaniciId || kullanici.id;
      const sonuc = await evrenselKartOlusturRpc({
        panelId: seciliYeniPanelId,
        baslik: yeniBaslik.trim(),
        arketip: standartArketip,
        kapanis: tahsilatMi ? 'ikili_mutabakat' : 'tekil',
        maliKritik: tahsilatMi,
        aciklama: yeniOzet.trim() || null,
        ozelAlanlar: temizStandartAlanlar,
        tutar: tahsilatMi ? sayisalTutar : null,
        paraBirimi: 'TRY',
        hedefKullaniciId: seciliHedefId,
        disBaglantiId: seciliDisBaglantiId || null,
        acilMi,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const baslikKopya = yeniBaslik.trim();
      formuSifirla();
      if (onEvrenselKartOlusturuldu) {
        await onEvrenselKartOlusturuldu({
          kuyrugaAlindi: sonuc.kuyrugaAlindi,
          baslik: baslikKopya,
        });
      }
    } catch (e: any) {
      setFormHatasi('İşlem hatası: ' + (e?.message ?? String(e)));
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>
          {bireyselMi ? 'Yeni Kişisel Kart' : 'Yeni İşlem Kartı'}
        </Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.alanEtiketi}>
          {bireyselMi ? '1. Kişisel Alan' : '1. Panel'}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
        >
          {modPanelleri.map((panel) => {
            const aktifMi = seciliYeniPanelId === panel.id;
            return (
              <TouchableOpacity
                key={panel.id}
                style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                onPress={() => {
                  setFormHatasi('');
                  setYeniPanelId(panel.id);
                }}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {panel.ad}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {!bireyselMi && genelSablonlar.length > 0 ? (
          <>
            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              Hızlı Şablon (İsteğe Bağlı)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
            >
              <TouchableOpacity
                style={[styles.filtreHap, !seciliSablon && styles.aktifFiltreHap]}
                onPress={() => sablonSec(null)}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    !seciliSablon && styles.aktifFiltreYazi,
                  ]}
                >
                  Standart Kart
                </Text>
              </TouchableOpacity>
              {genelSablonlar.map((sablon) => {
                const aktifMi = seciliSablon?.id === sablon.id;
                return (
                  <TouchableOpacity
                    key={sablon.id}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => sablonSec(sablon)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {sablon.ad}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {seciliSablon ? (
              <Text
                style={{
                  fontSize: 11.5,
                  color: tema.ikincilMetin,
                  marginBottom: 8,
                }}
              >
                {ARKETIP_ETIKETLERI[seciliSablon.arketip]} ·{' '}
                {KAPANIS_ETIKETLERI[seciliSablon.varsayilan_kapanis]}
              </Text>
            ) : null}
          </>
        ) : null}

        {!seciliSablon ? (
          <>
            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              2. Çatı Arketipi
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
            >
              {gorunenStandartArketipler.map((arkKod) => {
                const aktifMi = standartArketip === arkKod;
                const arkBilgi = CATI_ARKETIP_SECENEKLERI.find(
                  (x) => x.deger === arkKod
                );
                return (
                  <TouchableOpacity
                    key={arkKod}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => setStandartArketip(arkKod)}
                  >
                    <Ionicons
                      name={arkBilgi?.ikon ?? 'layers-outline'}
                      size={14}
                      color={aktifMi ? tema.monokromButonYazi : tema.ikincilMetin}
                    />
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {ARKETIP_ETIKETLERI[arkKod]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 10,
            marginBottom: 6,
          }}
        >
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            {topluMod ? 'Hedef Üyeler (Toplu Dağıtım)' : 'Hedef Kişi Seç'}
          </Text>
          {topluMod && panelUyeleri.length > 0 ? (
            <TouchableOpacity onPress={tumunuSecVeyaTemizle}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color: tema.vurgu,
                }}
              >
                {seciliTopluUyeler.length === panelUyeleri.length
                  ? 'Temizle'
                  : 'Tümünü Seç'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {finansAktifMi &&
        !seciliSablon &&
        standartArketip === 'transfer_deger' &&
        yoneticiMi ? (
          <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
            <TouchableOpacity
              style={[styles.filtreHap, !topluMod && styles.aktifFiltreHap]}
              onPress={() => setTopluMod(false)}
            >
              <Ionicons
                name="person-outline"
                size={13}
                color={!topluMod ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={[
                  styles.filtreYazi,
                  !topluMod && styles.aktifFiltreYazi,
                ]}
              >
                Tek Kişi
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filtreHap, topluMod && styles.aktifFiltreHap]}
              onPress={() => setTopluMod(true)}
            >
              <Ionicons
                name="people-outline"
                size={13}
                color={topluMod ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={[
                  styles.filtreYazi,
                  topluMod && styles.aktifFiltreYazi,
                ]}
              >
                Toplu Dağıtım
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {yildizKatilimciMi ? (
          <View style={styles.yildizBilgiSeridi}>
            <Ionicons
              name="shield-checkmark-outline"
              size={16}
              color={tema.uyari}
            />
            <Text style={styles.yildizBilgiYazi}>
              Sadece yöneticilere kart gönderebilirsin
            </Text>
          </View>
        ) : null}
        {uyelerYukleniyor ? (
          <View style={styles.uyeYuklemeSatir}>
            <ActivityIndicator size="small" color={tema.vurgu} />
            <Text style={styles.panelEtiket}>Panel üyeleri yükleniyor...</Text>
          </View>
        ) : (
          <View style={styles.filtreSatir}>
            {panelUyeleri.map((uye) => {
              const seciliMi = topluMod
                ? seciliTopluUyeler.includes(uye.kullanici_id)
                : (hedefKullaniciId || kullanici?.id) === uye.kullanici_id;
              const uyeEtiketi =
                birimEtiketiTemizle(uye.sapka_etiketi) ||
                panelKisiEtiketiBul(
                  seciliYeniPanelId,
                  uye.kullanici_id,
                  panelEtiketleri
                );
              return (
                <TouchableOpacity
                  key={uye.kullanici_id}
                  style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                  onPress={() =>
                    topluMod
                      ? topluUyeSecimDegistir(uye.kullanici_id)
                      : setHedefKullaniciId(uye.kullanici_id)
                  }
                >
                  {topluMod ? (
                    <Ionicons
                      name={seciliMi ? 'checkbox' : 'square-outline'}
                      size={14}
                      color={
                        seciliMi ? tema.monokromButonYazi : tema.ikincilMetin
                      }
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.filtreYazi,
                      seciliMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {uye.ad_soyad || 'Üye'}
                    {uyeEtiketi ? ` • ${uyeEtiketi}` : ''}
                    {uye.ben_mi ? ' (Ben)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {disBaglantilar.length > 0 && !topluMod ? (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.alanEtiketi}>Dış Bağlantı (İsteğe Bağlı)</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={{ gap: 8, paddingBottom: 6 }}
            >
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  !seciliDisBaglantiId && styles.aktifFiltreHap,
                ]}
                onPress={() => setSeciliDisBaglantiId('')}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    !seciliDisBaglantiId && styles.aktifFiltreYazi,
                  ]}
                >
                  Panel Üyesi
                </Text>
              </TouchableOpacity>
              {disBaglantilar.map((db) => {
                const aktifMi = seciliDisBaglantiId === db.id;
                return (
                  <TouchableOpacity
                    key={db.id}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => setSeciliDisBaglantiId(db.id)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {db.ad_soyad}
                      {db.etiket ? ` · ${db.etiket}` : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          3. Kart Başlığı
        </Text>
        <TextInput
          style={styles.girdi}
          value={yeniBaslik}
          onChangeText={(metin) => {
            setYeniBaslik(metin);
            if (formHatasi) setFormHatasi('');
          }}
          placeholder={
            bireyselMi
              ? 'Örn: Araç muayene hatırlatması'
              : 'Örn: Haftalık bakım kontrolü'
          }
          placeholderTextColor={tema.placeholder}
        />

        {(() => {
          const aktifDinamikAlanlar = seciliSablon
            ? (seciliSablon.alan_semasi ?? []).slice(0, 3)
            : (ARKETIP_VARSAYILAN_ALANLARI[standartArketip] ?? []).slice(0, 3);
          if (aktifDinamikAlanlar.length === 0) return null;
          return (
            <View style={{ marginBottom: 6 }}>
              {aktifDinamikAlanlar.map((alan) => {
                const deger = String(
                  ozelAlanDegerleri[alan.anahtar] ?? alan.varsayilan ?? ''
                );
                return (
                  <View key={alan.anahtar}>
                    <Text style={styles.alanEtiketi}>
                      {alan.etiket}
                      {alan.zorunlu ? ' *' : ''}
                    </Text>
                    {alan.tip === 'tarih' ? (
                      <>
                        <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
                          {HIZLI_TARIH_CIPLERI.map((cip) => {
                            const hedefIso =
                              cip.kod === 'yok'
                                ? ''
                                : cip.gun !== null
                                ? gunEkleyerekIsoUret(cip.gun)
                                : '';
                            const ozelAcik = Boolean(ozelTarihModlari[alan.anahtar]);
                            const seciliMi =
                              cip.kod === 'ozel'
                                ? ozelAcik
                                : !ozelAcik && deger === hedefIso;
                            return (
                              <TouchableOpacity
                                key={cip.kod}
                                style={[
                                  styles.filtreHap,
                                  seciliMi && styles.aktifFiltreHap,
                                ]}
                                onPress={() => {
                                  if (cip.kod === 'ozel') {
                                    setOzelTarihModlari((o) => ({
                                      ...o,
                                      [alan.anahtar]: true,
                                    }));
                                  } else {
                                    setOzelTarihModlari((o) => ({
                                      ...o,
                                      [alan.anahtar]: false,
                                    }));
                                    setOzelAlanDegerleri((o) => ({
                                      ...o,
                                      [alan.anahtar]: hedefIso,
                                    }));
                                  }
                                }}
                              >
                                <Text
                                  style={[
                                    styles.filtreYazi,
                                    seciliMi && styles.aktifFiltreYazi,
                                  ]}
                                >
                                  {cip.etiket}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                        {ozelTarihModlari[alan.anahtar] ? (
                          <TextInput
                            style={styles.girdi}
                            value={deger}
                            onChangeText={(m) => {
                              setOzelAlanDegerleri((o) => ({
                                ...o,
                                [alan.anahtar]: ggAaYyyyOtomatikFormatla(m),
                              }));
                              if (formHatasi) setFormHatasi('');
                            }}
                            placeholder="GG.AA.YYYY"
                            placeholderTextColor={tema.placeholder}
                            keyboardType="numeric"
                          />
                        ) : null}
                      </>
                    ) : alan.tip === 'secim' && alan.secenekler?.length ? (
                      <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
                        {alan.secenekler.map((secenek) => {
                          const seciliMi = deger === secenek;
                          return (
                            <TouchableOpacity
                              key={secenek}
                              style={[
                                styles.filtreHap,
                                seciliMi && styles.aktifFiltreHap,
                              ]}
                              onPress={() =>
                                setOzelAlanDegerleri((o) => ({
                                  ...o,
                                  [alan.anahtar]: secenek,
                                }))
                              }
                            >
                              <Text
                                style={[
                                  styles.filtreYazi,
                                  seciliMi && styles.aktifFiltreYazi,
                                ]}
                              >
                                {secenek}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <TextInput
                        style={styles.girdi}
                        value={deger}
                        onChangeText={(m) => {
                          setOzelAlanDegerleri((o) => ({
                            ...o,
                            [alan.anahtar]: m,
                          }));
                          if (formHatasi) setFormHatasi('');
                        }}
                        placeholder={
                          alan.tip === 'tarih_saat'
                            ? 'GG.AA.YYYY SS:DD'
                            : alan.tip === 'sayi'
                            ? 'Örn: 10'
                            : alan.etiket
                        }
                        placeholderTextColor={tema.placeholder}
                        keyboardType={alan.tip === 'sayi' ? 'numeric' : 'default'}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          );
        })()}

        {finansAktifMi &&
          ((seciliSablon && seciliSablon.mali_kritik) ||
            (!seciliSablon && standartArketip === 'transfer_deger')) && (
          <>
            <Text style={styles.alanEtiketi}>Tutar (TRY - Zorunlu)</Text>
            <TextInput
              style={styles.girdi}
              value={yeniTutar}
              onChangeText={(metin) => {
                setYeniTutar(metin);
                if (formHatasi) setFormHatasi('');
              }}
              placeholder="Örn: 1500"
              placeholderTextColor={tema.placeholder}
              keyboardType="numeric"
            />

            <Text style={styles.alanEtiketi}>
              Son Ödeme Tarihi (İsteğe Bağlı)
            </Text>
            <View style={[styles.filtreSatir, { marginBottom: 8 }]}>
              {HIZLI_TARIH_CIPLERI.map((cip) => {
                const hedefDeger =
                  cip.kod === 'yok'
                    ? ''
                    : cip.gun !== null
                    ? gunEkleyerekIsoUret(cip.gun)
                    : '';
                const seciliMi =
                  cip.kod === 'ozel'
                    ? vadeOzelTarihAcik
                    : !vadeOzelTarihAcik && vadeTarihi === hedefDeger;
                return (
                  <TouchableOpacity
                    key={cip.kod}
                    style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                    onPress={() => {
                      if (cip.kod === 'ozel') {
                        setVadeOzelTarihAcik(true);
                      } else {
                        setVadeOzelTarihAcik(false);
                        setVadeTarihi(hedefDeger);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        seciliMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {cip.etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {vadeOzelTarihAcik ? (
              <TextInput
                style={styles.girdi}
                value={vadeTarihi}
                onChangeText={(m) => setVadeTarihi(ggAaYyyyOtomatikFormatla(m))}
                placeholder="GG.AA.YYYY"
                placeholderTextColor={tema.placeholder}
                keyboardType="numeric"
              />
            ) : null}

            <TouchableOpacity
              onPress={() => setIbanAlaniAcik((o) => !o)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                marginBottom: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Ionicons name="wallet-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }} numberOfLines={1}>
                  {iban.trim()
                    ? `IBAN: ${iban.slice(0, 14)}...`
                    : 'IBAN / Alıcı Bilgisi Ekle (İsteğe Bağlı)'}
                </Text>
              </View>
              <Ionicons
                name={ibanAlaniAcik ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={tema.ikincilMetin}
              />
            </TouchableOpacity>

            {ibanAlaniAcik ? (
              <>
                <Text style={styles.alanEtiketi}>IBAN (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={iban}
                  onChangeText={(metin) =>
                    setIban(ibanBicimle(ibanTemizle(metin).slice(0, 26)))
                  }
                  placeholder="TR00 0000 0000 0000 0000 0000 00"
                  placeholderTextColor={tema.placeholder}
                  autoCapitalize="characters"
                />

                <Text style={styles.alanEtiketi}>Alıcı Adı (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={aliciAdi}
                  onChangeText={setAliciAdi}
                  placeholder="Örn: Güneş Sitesi Yönetimi"
                  placeholderTextColor={tema.placeholder}
                />

                <Text style={styles.alanEtiketi}>Banka Adı (İsteğe Bağlı)</Text>
                <TextInput
                  style={styles.girdi}
                  value={bankaAdi}
                  onChangeText={setBankaAdi}
                  placeholder="Örn: Ziraat Bankası"
                  placeholderTextColor={tema.placeholder}
                />
              </>
            ) : null}
          </>
        )}

        <Text style={styles.alanEtiketi}>
          Kısa Not (İsteğe Bağlı)
        </Text>
        <TextInput
          style={[styles.girdi, { minHeight: 74, textAlignVertical: 'top' }]}
          value={yeniOzet}
          onChangeText={setYeniOzet}
          placeholder="Sohbet açmadan net aksiyon detayını yaz..."
          placeholderTextColor={tema.placeholder}
          multiline
        />

        {/* Kompakt Ek Seçenekler (Kademeli Gösterim) */}
        <TouchableOpacity
          onPress={() => setEkSeceneklerAcik((o) => !o)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: acilMi ? 'rgba(255, 56, 92, 0.45)' : tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons name="options-outline" size={17} color={tema.metin} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
              Ek Seçenekler
            </Text>
            <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }} numberOfLines={1}>
              {acilMi || hazirEkler.length > 0
                ? [
                    hazirEkler.length > 0 ? `${hazirEkler.length} ek` : null,
                    acilMi ? 'Acil' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'Fotoğraf ekle · Acil işaretle'}
            </Text>
          </View>
          <Ionicons
            name={ekSeceneklerAcik ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={tema.ikincilMetin}
          />
        </TouchableOpacity>

        {ekSeceneklerAcik ? (
          <>
            {!(
              finansAktifMi &&
              standartArketip === 'transfer_deger' &&
              topluMod &&
              yoneticiMi
            ) ? (
              <View
                style={{
                  borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              padding: 12,
              marginBottom: 12,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="shield-checkmark-outline" size={16} color={tema.basari} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                  Fotoğraf / Belge Ekle (KVKK Korumalı)
                </Text>
              </View>
              {hazirEkler.length > 0 ? (
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.basari }}>
                  {hazirEkler.length} ek hazır
                </Text>
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => kvkkGorselSec('kamera')}
                disabled={gorselSeciliyor}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 9,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.kart,
                }}
              >
                <Ionicons name="camera-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }}>
                  Kamera
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => kvkkGorselSec('galeri')}
                disabled={gorselSeciliyor}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 9,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.kart,
                }}
              >
                <Ionicons name="images-outline" size={16} color={tema.metin} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.metin }}>
                  Galeri
                </Text>
              </TouchableOpacity>
            </View>

            {gorselSeciliyor ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color={tema.metin} />
                <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                  Görsel hazırlanıyor ve EXIF temizleniyor...
                </Text>
              </View>
            ) : null}

            {hazirEkler.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {hazirEkler.map((ek, idx) => (
                  <View
                    key={`hazir-ek-${idx}`}
                    style={{
                      width: 84,
                      borderRadius: 10,
                      overflow: 'hidden',
                      borderWidth: 1,
                      borderColor: tema.sinir,
                      backgroundColor: tema.kart,
                    }}
                  >
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${ek.onizlemeBase64}` }}
                      style={{ width: 84, height: 64 }}
                      resizeMode="cover"
                    />
                    <TouchableOpacity
                      onPress={() =>
                        setHazirEkler((o) => o.filter((_, i) => i !== idx))
                      }
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        backgroundColor: 'rgba(0,0,0,0.65)',
                        borderRadius: 999,
                      }}
                    >
                      <Ionicons name="close-circle" size={18} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 10,
                        fontWeight: '600',
                        color: tema.ikincilMetin,
                        paddingHorizontal: 5,
                        paddingVertical: 4,
                      }}
                    >
                      {ek.sansurUygulandi ? 'Sansürlü' : 'EXIF Temiz'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        <View
          style={{
            borderRadius: 14,
            borderWidth: 1,
            borderColor: acilMi ? 'rgba(255, 56, 92, 0.45)' : tema.sinir,
            backgroundColor: acilMi
              ? 'rgba(255, 56, 92, 0.09)'
              : tema.ikincilYuzey,
            paddingHorizontal: 14,
            paddingVertical: 11,
            marginBottom: 12,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Ionicons
                name={acilMi ? 'alert-circle' : 'alert-circle-outline'}
                size={18}
                color={acilMi ? '#FF385C' : tema.ikincilMetin}
              />
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: acilMi ? '#FF385C' : tema.metin,
                }}
              >
                Acil Durum (Sessiz Saati Del)
              </Text>
            </View>
            <Switch
              value={acilMi}
              onValueChange={(deger) => {
                setAcilMi(deger);
                Haptics.selectionAsync().catch(() => {});
              }}
              trackColor={{ false: tema.sinir, true: '#FF385C' }}
              thumbColor="#FFFFFF"
            />
          </View>
          {acilMi ? (
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: '#FF385C',
                marginTop: 6,
              }}
            >
              Sessiz saatte bile alıcının ekranında öne çıkar
            </Text>
          ) : null}
        </View>

        {!bireyselMi && ozelAkisSablonlari.length > 0 ? (
          <View
            style={{
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              padding: 12,
              marginBottom: 12,
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
              Özel Akışlar (Oylama, Vardiya, Toplu Dağıtım...)
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={{ gap: 8 }}
            >
              {ozelAkisSablonlari.map((sablon) => {
                const aktifMi = seciliSablon?.id === sablon.id;
                return (
                  <TouchableOpacity
                    key={sablon.id}
                    style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                    onPress={() => sablonSec(aktifMi ? null : sablon)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifMi && styles.aktifFiltreYazi,
                      ]}
                    >
                      {sablon.ad}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
          </>
        ) : null}
      </ScrollView>

      {/* Sabit Alt Alan (Sticky Footer) */}
      <View
        style={{
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
          gap: 8,
        }}
      >
        {formHatasi ? (
          <Text style={[styles.hataYazi, { marginTop: 0 }]}>{formHatasi}</Text>
        ) : null}

        {denetciMi ? (
          <View style={styles.yildizBilgiSeridi}>
            <Ionicons name="eye-outline" size={16} color={tema.uyari} />
            <Text style={styles.yildizBilgiYazi}>
              Salt-Okunur Denetim rolünde yeni kart oluşturulamaz.
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.anaButon, { marginTop: 0 }, yukleniyor && { opacity: 0.7 }]}
            onPress={formuGonder}
            disabled={yukleniyor}
          >
            <Ionicons
              name="paper-plane-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>
              {yukleniyor
                ? 'Gönderiliyor...'
                : seciliSablon?.varsayilan_kapanis === 'toplu_dagitim'
                ? 'Toplu Kart Dağıt'
                : finansAktifMi &&
                  standartArketip === 'transfer_deger' &&
                  topluMod &&
                  yoneticiMi
                ? `${seciliTopluUyeler.length} Kişiye Tahsilat Gönder`
                : 'Kartı Yayınla'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <KvkkGorselModali
        acikMi={Boolean(duzenlenecekGorsel)}
        gorsel={duzenlenecekGorsel}
        ekTipi={
          finansAktifMi && standartArketip === 'transfer_deger'
            ? 'dekont'
            : 'foto'
        }
        tema={tema}
        onKapat={() => setDuzenlenecekGorsel(null)}
        onHazirlandi={(hazirEk) => {
          setHazirEkler((onceki) => [...onceki, hazirEk]);
          setDuzenlenecekGorsel(null);
        }}
      />
    </BottomSheetKapsayici>
  );
}
