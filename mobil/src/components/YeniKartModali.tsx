import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, {
  ComponentRef,
  RefObject,
  useEffect,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  izoleKartBildirimiTetikle,
  olayBildirimiTetikle,
} from '../services/bildirimServisi';
import {
  createIsolatedCardV2,
  uploadPrivateCardAttachment,
} from '../services/personalPrivacyService';
import {
  disBaglantilariGetir,
  evrenselKartOlusturRpc,
  kartAltMaddeleriEkleRpc,
  kartEkiYukle,
  kartOdemeDetayiGuncelleRpc,
  panelUyeleriniGetirRpc,
  topluKartDagitRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  ArketipTipi,
  CATI_ARKETIP_SECENEKLERI,
  DisBaglanti,
  EnrichedConnection,
  GorunumModu,
  HazirKartEki,
  KapanisKurali,
  KartKalibi,
  KullaniciKaydi,
  PersonalGroupRow,
  PanelGorunumu,
  PanelUyesi,
} from '../types';
import {
  MOD_ALT_TUR_MATRISI,
  agBaglantisiHatasiMi,
  altMaddeKonfigurasyonuGetir,
  altTurDinamikFormAlanlari,
  birimEtiketiTemizle,
  ibanBicimle,
  ibanTemizle,
  kullaniciDostuHataMesaji,
  panelKisiEtiketiBul,
  panelYoneticiMi,
  trIbanGecerliMi,
  varsayilanAkisKuraliSec,
} from '../utils/helpers';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { KvkkGorselModali } from './KvkkGorselModali';

const TUM_ARKETIP_KODLARI: ArketipTipi[] = [
  'surec_gorev',
  'zaman_kaynak',
  'varlik_dongu',
  'transfer_deger',
];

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

type OncelikSeviyesi = 'Normal' | 'Yüksek' | 'Acil';

const INSAN_DILI_TUR_ETIKETLERI: Record<
  GorunumModu,
  Record<ArketipTipi, string>
> = {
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
};

const INSAN_DILI_ORNEK_BASLIK: Record<
  GorunumModu,
  Record<ArketipTipi, string>
> = {
  bireysel: {
    surec_gorev: 'Örn: Marketten çay ve meyve al',
    zaman_kaynak: 'Örn: Cumartesi 19:00 akşam yemeği',
    varlik_dongu: 'Örn: Araç muayene hatırlatması',
    transfer_deger: 'Örn: Ortak ev alışverişi paylaşımı',
  },
  kurumsal: {
    surec_gorev: 'Örn: Haftalık depo kontrolü',
    zaman_kaynak: 'Örn: Salı 10:30 müşteri toplantısı',
    varlik_dongu: 'Örn: Klima periyodik bakımı',
    transfer_deger: 'Örn: Mart ayı aidat / fatura tahsilatı',
  },
};

const AKIS_KURAL_SECENEKLERI: {
  kod: KapanisKurali;
  etiket: string;
  bireyselUygun: boolean;
}[] = [
  { kod: 'tekil', etiket: 'Tekil', bireyselUygun: true },
  { kod: 'ikili_mutabakat', etiket: 'Karşı Onaylı', bireyselUygun: true },
  { kod: 'havuz_secim', etiket: 'Havuzdan Seçim', bireyselUygun: false },
  { kod: 'cogunluk_onayi', etiket: 'Çoğunluk Oyu', bireyselUygun: false },
  { kod: 'toplu_dagitim', etiket: 'Toplu Dağıtım', bireyselUygun: false },
];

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
  acceptedConnections?: EnrichedConnection[];
  personalGroups?: PersonalGroupRow[];
  uyeAcikIsSayilari?: Record<string, number>;
  onKapat: () => void;
  onEvrenselKartOlusturuldu?: (bilgi: {
    kuyrugaAlindi: boolean;
    baslik: string;
    uyariNotu?: string;
  }) => Promise<void>;
  onIzoleKartOlusturuldu?: (baslik: string) => Promise<void>;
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
  acceptedConnections = [],
  personalGroups = [],
  uyeAcikIsSayilari = {},
  onKapat,
  onEvrenselKartOlusturuldu,
  onIzoleKartOlusturuldu,
}: YeniKartModaliProps) {
  const bireyselMi = gorunumModu === 'bireysel';
  const [standartArketip, setStandartArketip] =
    useState<ArketipTipi>('surec_gorev');
  const [seciliAltTur, setSeciliAltTur] = useState<string>(
    MOD_ALT_TUR_MATRISI[gorunumModu].surec_gorev[0].kod
  );
  const [seciliKapanis, setSeciliKapanis] = useState<KapanisKurali>('tekil');
  const [akisKuraliElleSecildiMi, setAkisKuraliElleSecildiMi] = useState(false);
  const [oncelik, setOncelik] = useState<OncelikSeviyesi>('Normal');
  const [ozelAlanDegerleri, setOzelAlanDegerleri] = useState<
    Record<string, any>
  >({});
  const [disBaglantilar, setDisBaglantilar] = useState<DisBaglanti[]>([]);
  const [seciliDisBaglantiId, setSeciliDisBaglantiId] = useState<string>('');
  const [panelUyeleri, setPanelUyeleri] = useState<PanelUyesi[]>([]);
  const [hedefKullaniciId, setHedefKullaniciId] = useState<string>('');
  const [seciliTopluUyeler, setSeciliTopluUyeler] = useState<string[]>([]);
  const [uyelerYukleniyor, setUyelerYukleniyor] = useState(false);
  const [uyeCevrimdisiNotu, setUyeCevrimdisiNotu] = useState('');

  const [yeniBaslik, setYeniBaslik] = useState('');
  const [baslikElleDuzenlendi, setBaslikElleDuzenlendi] = useState(false);
  const [yeniOzet, setYeniOzet] = useState('');

  const [yeniTutar, setYeniTutar] = useState('');
  const [vadeTarihi, setVadeTarihi] = useState('');
  const [ozelTarihModlari, setOzelTarihModlari] = useState<
    Record<string, boolean>
  >({});
  const [vadeOzelTarihAcik, setVadeOzelTarihAcik] = useState(false);
  const [iban, setIban] = useState('');
  const [aliciAdi, setAliciAdi] = useState('');
  const [bankaAdi, setBankaAdi] = useState('');
  const [akisDetayAcik, setAkisDetayAcik] = useState(false);
  const [ibanAlaniAcik, setIbanAlaniAcik] = useState(false);
  const [altMaddeler, setAltMaddeler] = useState<string[]>([]);
  const [altMaddeGirdisi, setAltMaddeGirdisi] = useState('');
  const [hazirEkler, setHazirEkler] = useState<HazirKartEki[]>([]);
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [gorselSeciliyor, setGorselSeciliyor] = useState(false);
  const [izoleHedefModu, setIzoleHedefModu] = useState<
    'yok' | 'spouse_only' | 'custom_group'
  >('yok');
  const [bireyselHedefTipi, setBireyselHedefTipi] = useState<
    'kendime' | 'kisi' | 'grup'
  >('kendime');
  const [seciliGrupId, setSeciliGrupId] = useState<string | null>(null);
  const [seciliCemberUyeleri, setSeciliCemberUyeleri] = useState<string[]>([]);
  const [izoleKaydediliyor, setIzoleKaydediliyor] = useState(false);
  const [formHatasi, setFormHatasi] = useState('');

  const siraliBaglantilar = [...acceptedConnections].sort((a, b) => {
    const aEs = a.connection?.relation_type === 'spouse' ? 0 : 1;
    const bEs = b.connection?.relation_type === 'spouse' ? 0 : 1;
    if (aEs !== bEs) return aEs - bEs;
    return (a.otherFullName || '').localeCompare(b.otherFullName || '', 'tr');
  });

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

  const aktifPanelArketipleri = (
    seciliPanel?.aktif_arketipler && seciliPanel.aktif_arketipler.length > 0
      ? seciliPanel.aktif_arketipler
      : ([
          'surec_gorev',
          'zaman_kaynak',
          'varlik_dongu',
          'transfer_deger',
        ] as ArketipTipi[])
  ).filter((a) => finansAktifMi || a !== 'transfer_deger');

  const gorunenStandartArketipler: ArketipTipi[] =
    aktifPanelArketipleri.length > 0 ? aktifPanelArketipleri : ['surec_gorev'];

  const altBolumListesi =
    MOD_ALT_TUR_MATRISI[gorunumModu][standartArketip] ?? [];
  const seciliAltBolumObj =
    altBolumListesi.find((a) => a.kod === seciliAltTur) ?? altBolumListesi[0];
  const altMaddeKonfig = altMaddeKonfigurasyonuGetir(
    standartArketip,
    seciliAltBolumObj?.kod ?? seciliAltTur,
    bireyselMi
  );
  const dinamikAlanlar = altTurDinamikFormAlanlari(
    gorunumModu,
    standartArketip,
    seciliAltBolumObj?.kod ?? seciliAltTur
  );

  const topluMod = !bireyselMi && seciliKapanis === 'toplu_dagitim';
  const tahsilatMi = finansAktifMi && standartArketip === 'transfer_deger';
  const acilMi = oncelik === 'Acil';

  const formuSifirla = () => {
    const ilkAlt = MOD_ALT_TUR_MATRISI[gorunumModu].surec_gorev[0];
    setStandartArketip('surec_gorev');
    setSeciliAltTur(ilkAlt.kod);
    setSeciliKapanis(varsayilanAkisKuraliSec(ilkAlt.kod, yoneticiMi, bireyselMi));
    setAkisKuraliElleSecildiMi(false);
    setOncelik('Normal');
    setOzelAlanDegerleri({});
    setSeciliDisBaglantiId('');
    setYeniBaslik('');
    setBaslikElleDuzenlendi(false);
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
    setOzelTarihModlari({});
    setVadeOzelTarihAcik(false);
    setAkisDetayAcik(false);
    setIbanAlaniAcik(false);
    setAltMaddeler([]);
    setAltMaddeGirdisi('');
    setHazirEkler([]);
    setDuzenlenecekGorsel(null);
    setIzoleHedefModu('yok');
    setBireyselHedefTipi('kendime');
    setSeciliGrupId(null);
    setSeciliCemberUyeleri([]);
    setIzoleKaydediliyor(false);
    setUyeCevrimdisiNotu('');
    setFormHatasi('');
  };

  useEffect(() => {
    formuSifirla();
    setPanelUyeleri([]);
    setDisBaglantilar([]);
    setHedefKullaniciId('');
    setSeciliTopluUyeler([]);
  }, [kullanici?.id, gorunumModu]);

  useEffect(() => {
    if (acikMi) {
      formuSifirla();
      if (
        modPanelleri.length > 0 &&
        !modPanelleri.some((p) => p.id === yeniPanelId)
      ) {
        setYeniPanelId(modPanelleri[0].id);
      }
    } else {
      formuSifirla();
    }
  }, [acikMi, gorunumModu]);

  useEffect(() => {
    if (!gorunenStandartArketipler.includes(standartArketip)) {
      const ilkArk = gorunenStandartArketipler[0] ?? 'surec_gorev';
      const ilkAlt = MOD_ALT_TUR_MATRISI[gorunumModu][ilkArk][0];
      setStandartArketip(ilkArk);
      setSeciliAltTur(ilkAlt.kod);
      if (!akisKuraliElleSecildiMi) {
        setSeciliKapanis(
          varsayilanAkisKuraliSec(ilkAlt.kod, yoneticiMi, bireyselMi)
        );
      }
      if (!baslikElleDuzenlendi) {
        setYeniBaslik('');
      }
    }
  }, [seciliYeniPanelId, finansAktifMi]);

  useEffect(() => {
    if (bireyselMi && seciliKapanis !== 'tekil' && seciliKapanis !== 'ikili_mutabakat') {
      setSeciliKapanis('tekil');
    }
  }, [bireyselMi, seciliKapanis]);

  useEffect(() => {
    if (!seciliPanel || !tahsilatMi) return;
    setIban(ibanBicimle(seciliPanel.varsayilan_iban ?? ''));
    setAliciAdi(seciliPanel.varsayilan_alici_adi ?? '');
    setBankaAdi(seciliPanel.varsayilan_banka_adi ?? '');
  }, [
    seciliPanel?.id,
    seciliPanel?.varsayilan_iban,
    seciliPanel?.varsayilan_alici_adi,
    seciliPanel?.varsayilan_banka_adi,
    tahsilatMi,
  ]);

  useEffect(() => {
    setSeciliDisBaglantiId('');
  }, [seciliYeniPanelId]);

  useEffect(() => {
    if (!acikMi || !seciliYeniPanelId || !kullanici) return;

    let iptalEdildi = false;
    setUyelerYukleniyor(true);
    setUyeCevrimdisiNotu('');
    const onbellekAnahtari = `aksiyon_agi_panel_uyeleri_${seciliYeniPanelId}`;

    const uyeSecimleriniAyarla = (liste: PanelUyesi[]) => {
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
    };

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

        uyeSecimleriniAyarla(liste);
        try {
          await AsyncStorage.setItem(onbellekAnahtari, JSON.stringify(liste));
        } catch (cacheErr) {
          console.warn('[YeniKartModali] Üye önbelleği yazılamadı:', cacheErr);
        }
      } catch (e: unknown) {
        if (iptalEdildi) return;
        const yedekKendim: PanelUyesi[] = [
          {
            kullanici_id: kullanici.id,
            ad_soyad: kullanici.ad_soyad,
            rol: 'uye',
            ben_mi: true,
          },
        ];

        if (agBaglantisiHatasiMi(e)) {
          let onbellekListe: PanelUyesi[] | null = null;
          try {
            const hamOnbellek = await AsyncStorage.getItem(onbellekAnahtari);
            if (hamOnbellek) {
              const cozumlenen = JSON.parse(hamOnbellek) as unknown;
              if (Array.isArray(cozumlenen) && cozumlenen.length > 0) {
                onbellekListe = cozumlenen as PanelUyesi[];
              }
            }
          } catch (cacheErr) {
            console.warn('[YeniKartModali] Üye önbelleği okunamadı:', cacheErr);
          }
          if (iptalEdildi) return;
          uyeSecimleriniAyarla(onbellekListe ?? yedekKendim);
          setUyeCevrimdisiNotu('Çevrimdışı mod: kayıtlı üyeler gösteriliyor.');
        } else {
          uyeSecimleriniAyarla(yedekKendim);
          setFormHatasi(
            kullaniciDostuHataMesaji(e, 'Panel üyeleri yüklenemedi.')
          );
        }
      } finally {
        if (!iptalEdildi) {
          setUyelerYukleniyor(false);
        }
      }
    };

    uyeleriGetir();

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

  const arketipSec = (arkKod: ArketipTipi) => {
    if (!gorunenStandartArketipler.includes(arkKod)) {
      setFormHatasi(
        'Bu tür seçili panelde kapalı — panel ayarından açabilirsiniz.'
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      return;
    }
    setStandartArketip(arkKod);
    const ilkAlt = MOD_ALT_TUR_MATRISI[gorunumModu][arkKod][0];
    setSeciliAltTur(ilkAlt.kod);
    setOzelAlanDegerleri({});
    setOzelTarihModlari({});
    if (!baslikElleDuzenlendi) {
      setYeniBaslik('');
    }
    if (!akisKuraliElleSecildiMi) {
      setSeciliKapanis(
        varsayilanAkisKuraliSec(ilkAlt.kod, yoneticiMi, bireyselMi)
      );
    }
    setFormHatasi('');
  };

  const altBolumSec = (kod: string) => {
    setSeciliAltTur(kod);
    setOzelAlanDegerleri({});
    setOzelTarihModlari({});
    if (!baslikElleDuzenlendi) {
      setYeniBaslik('');
    }
    if (!akisKuraliElleSecildiMi) {
      setSeciliKapanis(varsayilanAkisKuraliSec(kod, yoneticiMi, bireyselMi));
    }
    setFormHatasi('');
  };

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
    if (!kullanici) {
      setFormHatasi('Kullanıcı oturumu bulunamadı. Lütfen tekrar giriş yapın.');
      return;
    }
    if (denetciMi) {
      setFormHatasi('Mali Müşavir / Denetçi rolünde kart oluşturulamaz.');
      return;
    }
    if (!yeniBaslik.trim()) {
      setFormHatasi('Kart başlığı boş bırakılamaz.');
      return;
    }

    const bekleyenAltMadde = altMaddeGirdisi.trim();
    const etkinAltMaddeler =
      bekleyenAltMadde && !altMaddeler.includes(bekleyenAltMadde)
        ? [...altMaddeler, bekleyenAltMadde]
        : altMaddeler;

    if (bireyselMi && bireyselHedefTipi !== 'kendime') {
      if (izoleHedefModu === 'yok') {
        setFormHatasi(
          bireyselHedefTipi === 'kisi'
            ? 'Paylaşmak için çemberden bir kişi seçiniz.'
            : 'Paylaşmak için bir grup veya en az bir kişi seçiniz.'
        );
        return;
      }
      if (
        izoleHedefModu === 'custom_group' &&
        seciliCemberUyeleri.length === 0
      ) {
        setFormHatasi(
          bireyselHedefTipi === 'kisi'
            ? 'Paylaşmak için çemberden bir kişi seçiniz.'
            : 'Paylaşmak için bir grup veya en az bir kişi seçiniz.'
        );
        return;
      }

      const tarihAlani = dinamikAlanlar.find((a) => a.tip === 'tarih');
      const hamTarih = tahsilatMi
        ? vadeTarihi
        : tarihAlani
        ? String(ozelAlanDegerleri[tarihAlani.anahtar] ?? '')
        : '';
      const temizTarih = ggAaYyyyToIso(hamTarih);

      const izoleOzelAlanlar: Record<string, unknown> = {};
      for (const alan of dinamikAlanlar) {
        const ham = ozelAlanDegerleri[alan.anahtar];
        if (ham !== undefined && ham !== null && String(ham).trim() !== '') {
          izoleOzelAlanlar[alan.anahtar] =
            alan.tip === 'sayi'
              ? Number(String(ham).replace(',', '.'))
              : alan.tip === 'tarih'
              ? ggAaYyyyToIso(String(ham))
              : String(ham).trim();
        }
      }

      const content: Record<string, unknown> = {
        tur: standartArketip,
        alt_tur: seciliAltBolumObj?.kod ?? seciliAltTur,
        alt_tur_etiket: seciliAltBolumObj?.etiket ?? seciliAltTur,
      };
      if (yeniOzet.trim()) content.not = yeniOzet.trim();
      if (temizTarih) content.tarih = temizTarih;
      if (Object.keys(izoleOzelAlanlar).length > 0) {
        content.ozel_alanlar = izoleOzelAlanlar;
      }
      if (etkinAltMaddeler.length > 0) {
        content.maddeler = etkinAltMaddeler.map((b) => ({
          baslik: b,
          tamamlandi: false,
          mazeret_notu: null,
        }));
      }

      setIzoleKaydediliyor(true);
      setFormHatasi('');
      try {
        const izoleSayisalTutar =
          tahsilatMi && yeniTutar.trim()
            ? Number(yeniTutar.replace(',', '.'))
            : null;
        const yeniIzoleId = await createIsolatedCardV2({
          template: izoleHedefModu,
          title: yeniBaslik.trim(),
          content,
          targetMemberIds:
            izoleHedefModu === 'spouse_only' ? [] : seciliCemberUyeleri,
          kapanis:
            seciliKapanis === 'ikili_mutabakat' ? 'ikili_mutabakat' : 'tekil',
          tutar:
            izoleSayisalTutar !== null &&
            Number.isFinite(izoleSayisalTutar) &&
            izoleSayisalTutar > 0
              ? izoleSayisalTutar
              : null,
          acilMi,
        });
        if (hazirEkler.length > 0) {
          await Promise.all(
            hazirEkler.map((ek) =>
              uploadPrivateCardAttachment({ cardId: yeniIzoleId, ek })
            )
          );
        }
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const baslikKopya = yeniBaslik.trim();
        const ozetKopya = yeniOzet.trim();
        void izoleKartBildirimiTetikle({
          izoleKartId: yeniIzoleId,
          baslik: acilMi ? `🚨 Acil: ${baslikKopya}` : baslikKopya,
          mesaj:
            ozetKopya ||
            `${kullanici.ad_soyad} sana özel bir kart paylaştı.`,
          acilMi,
          tip: 'izole_kart',
        });
        formuSifirla();
        if (onIzoleKartOlusturuldu) {
          await onIzoleKartOlusturuldu(baslikKopya);
        }
      } catch (e: unknown) {
        setFormHatasi(
          kullaniciDostuHataMesaji(e, 'İzole kart oluşturulamadı.')
        );
      } finally {
        setIzoleKaydediliyor(false);
      }
      return;
    }

    if (!seciliYeniPanelId) {
      setFormHatasi('Önce bir panel bulunmalı.');
      return;
    }

    const sayisalTutar =
      tahsilatMi && yeniTutar.trim()
        ? Number(yeniTutar.replace(',', '.'))
        : null;

    if (tahsilatMi) {
      if (
        sayisalTutar === null ||
        !Number.isFinite(sayisalTutar) ||
        sayisalTutar <= 0
      ) {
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

    const temizOzelAlanlar: Record<string, any> = {
      alt_tur: seciliAltBolumObj?.kod ?? seciliAltTur,
      alt_tur_etiket: seciliAltBolumObj?.etiket ?? seciliAltTur,
      oncelik,
    };

    for (const alan of dinamikAlanlar) {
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

    try {
      if (topluMod && yoneticiMi) {
        if (seciliTopluUyeler.length === 0) {
          setFormHatasi('Toplu dağıtım için en az bir üye seçiniz.');
          return;
        }
        const sonuc = await topluKartDagitRpc({
          panelId: seciliYeniPanelId,
          baslik: yeniBaslik.trim(),
          arketip: standartArketip,
          maliKritik: tahsilatMi,
          toplamTutar: tahsilatMi ? sayisalTutar : null,
          paylasimTipi: 'esit',
          hedefKullaniciIdleri: seciliTopluUyeler,
          aciklama: yeniOzet.trim() || null,
          ozelAlanlar: temizOzelAlanlar,
          vadeTarihi: tahsilatMi ? ggAaYyyyToIso(vadeTarihi) || null : null,
        });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const baslikKopya = yeniBaslik.trim();
        const ozetKopya = yeniOzet.trim();
        if (!sonuc.kuyrugaAlindi) {
          void olayBildirimiTetikle({
            hedefKullaniciIdleri: seciliTopluUyeler,
            panelId: seciliYeniPanelId,
            baslik: acilMi ? `🚨 Acil: ${baslikKopya}` : baslikKopya,
            mesaj:
              ozetKopya ||
              `${kullanici.ad_soyad} toplu bir aksiyon kartı gönderdi.`,
            acilMi,
            tip: 'toplu_tahsilat',
          });
        }
        formuSifirla();
        if (onEvrenselKartOlusturuldu) {
          await onEvrenselKartOlusturuldu({
            kuyrugaAlindi: sonuc.kuyrugaAlindi,
            baslik: baslikKopya,
          });
        }
        return;
      }

      const cogunlukModu = !bireyselMi && seciliKapanis === 'cogunluk_onayi';
      if (cogunlukModu && seciliTopluUyeler.length < 2) {
        setFormHatasi('Çoğunluk oyu için en az 2 katılımcı seçiniz.');
        return;
      }

      const seciliHedefId =
        bireyselMi && bireyselHedefTipi === 'kendime'
          ? kullanici.id
          : seciliDisBaglantiId
          ? null
          : hedefKullaniciId || kullanici.id;
      const sonuc = await evrenselKartOlusturRpc({
        panelId: seciliYeniPanelId,
        baslik: yeniBaslik.trim(),
        arketip: standartArketip,
        kapanis: seciliKapanis,
        maliKritik: tahsilatMi,
        aciklama: yeniOzet.trim() || null,
        ozelAlanlar: temizOzelAlanlar,
        tutar: tahsilatMi ? sayisalTutar : null,
        paraBirimi: 'TRY',
        hedefKullaniciId: seciliHedefId,
        disBaglantiId: seciliDisBaglantiId || null,
        acilMi,
        katilimcilar: cogunlukModu
          ? seciliTopluUyeler.map((uid, idx) => ({
              kullanici_id: uid,
              katilim_tipi: 'onayci',
              sira_no: idx + 1,
            }))
          : undefined,
      });

      const uyariNotlari: string[] = [];
      if (!sonuc.kuyrugaAlindi && sonuc.kartId) {
        const temizIban = ibanTemizle(iban);
        const temizAlici = aliciAdi.trim();
        const temizBanka = bankaAdi.trim();
        const temizVade = ggAaYyyyToIso(vadeTarihi);

        if (
          tahsilatMi &&
          (temizIban || temizAlici || temizBanka || temizVade)
        ) {
          try {
            await kartOdemeDetayiGuncelleRpc(sonuc.kartId, {
              iban: temizIban || null,
              aliciAdi: temizAlici || null,
              bankaAdi: temizBanka || null,
              vadeTarihi: temizVade || null,
            });
          } catch (odemeErr: any) {
            console.warn(
              '[YeniKartModali] Ödeme detayı kaydedilemedi:',
              odemeErr?.message ?? odemeErr
            );
            uyariNotlari.push('Ödeme detayları kaydedilemedi.');
          }
        }

        if (hazirEkler.length > 0) {
          try {
            await Promise.all(
              hazirEkler.map((ek) =>
                kartEkiYukle({
                  panelId: seciliYeniPanelId,
                  kartId: sonuc.kartId!,
                  ek,
                })
              )
            );
          } catch (ekErr: any) {
            console.warn(
              '[YeniKartModali] Kart ekleri yüklenemedi:',
              ekErr?.message ?? ekErr
            );
            uyariNotlari.push('Kart eklendi ancak bazı fotoğraf/ekler yüklenemedi.');
          }
        }

        if (etkinAltMaddeler.length > 0) {
          try {
            await kartAltMaddeleriEkleRpc(sonuc.kartId, etkinAltMaddeler);
          } catch (maddeErr: any) {
            console.warn(
              '[YeniKartModali] Alt maddeler kaydedilemedi:',
              maddeErr?.message ?? maddeErr
            );
            uyariNotlari.push('Kart eklendi ancak alt maddeler kaydedilemedi.');
          }
        }
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const baslikKopya = yeniBaslik.trim();
      const ozetKopya = yeniOzet.trim();
      if (!sonuc.kuyrugaAlindi && !kendimeMi) {
        const bildirimHedefleri =
          seciliKapanis === 'cogunluk_onayi'
            ? seciliTopluUyeler
            : seciliKapanis === 'havuz_secim'
            ? null
            : seciliHedefId
            ? [seciliHedefId]
            : null;
        void olayBildirimiTetikle({
          hedefKullaniciIdleri: bildirimHedefleri,
          panelId: seciliYeniPanelId,
          baslik: acilMi ? `🚨 Acil: ${baslikKopya}` : baslikKopya,
          mesaj:
            ozetKopya ||
            `${kullanici.ad_soyad} yeni bir aksiyon kartı gönderdi.`,
          acilMi,
          kartId: sonuc.kartId,
          tip: 'yeni_kart',
        });
      }
      formuSifirla();
      if (onEvrenselKartOlusturuldu) {
        await onEvrenselKartOlusturuldu({
          kuyrugaAlindi: sonuc.kuyrugaAlindi,
          baslik: baslikKopya,
          uyariNotu:
            uyariNotlari.length > 0 ? uyariNotlari.join(' ') : undefined,
        });
      }
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Kart oluşturulamadı.'));
    }
  };

  const seciliAkisEtiketi =
    AKIS_KURAL_SECENEKLERI.find((x) => x.kod === seciliKapanis)?.etiket ??
    'Tekil';

  const izoleModAktifMi = bireyselMi && izoleHedefModu !== 'yok';
  const islemSuruyorMu = yukleniyor || izoleKaydediliyor;

  const kendimeMi =
    !topluMod &&
    !izoleModAktifMi &&
    !seciliDisBaglantiId &&
    (!hedefKullaniciId || hedefKullaniciId === kullanici?.id);

  const izinliAkisKurallari = AKIS_KURAL_SECENEKLERI.filter((k) => {
    if (kendimeMi) return k.kod === 'tekil';
    if (bireyselMi) return k.bireyselUygun;
    if (k.kod === 'toplu_dagitim') return yoneticiMi;
    return true;
  });

  const aktifTarihVarMi =
    Boolean(vadeTarihi.trim()) ||
    dinamikAlanlar.some(
      (a) =>
        a.tip === 'tarih' &&
        Boolean(String(ozelAlanDegerleri[a.anahtar] ?? '').trim())
    );

  const detayOzetParcalari: string[] = [];
  if (aktifTarihVarMi) detayOzetParcalari.push('Tarih');
  if (oncelik !== 'Normal') detayOzetParcalari.push(oncelik);
  if (altMaddeler.length > 0) {
    detayOzetParcalari.push(`${altMaddeler.length} madde`);
  }
  if (hazirEkler.length > 0) detayOzetParcalari.push(`${hazirEkler.length} ek`);
  if (yeniOzet.trim()) detayOzetParcalari.push('Not');
  if (seciliKapanis !== 'tekil') detayOzetParcalari.push(seciliAkisEtiketi);
  if (seciliDisBaglantiId) detayOzetParcalari.push('Dış Bağlantı');
  const detayOzetMetni = detayOzetParcalari.join(' · ');

  useEffect(() => {
    if (kendimeMi && seciliKapanis !== 'tekil') {
      setSeciliKapanis('tekil');
    }
  }, [kendimeMi, seciliKapanis]);

  const gonderButonMetni = islemSuruyorMu
    ? 'Gönderiliyor...'
    : izoleModAktifMi
    ? 'İzole Gönder'
    : topluMod && yoneticiMi
    ? `${seciliTopluUyeler.length} Kişiye Gönder`
    : kendimeMi
    ? 'Kendime Kaydet'
    : 'Gönder';

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
      onUstKatmanKapat={() => setDuzenlenecekGorsel(null)}
      ustKatman={
        duzenlenecekGorsel ? (
          <KvkkGorselModali
            acikMi={Boolean(duzenlenecekGorsel)}
            gorsel={duzenlenecekGorsel}
            ekTipi={tahsilatMi ? 'dekont' : 'foto'}
            tema={tema}
            modalOlmadan
            onKapat={() => setDuzenlenecekGorsel(null)}
            onHazirlandi={(hazirEk) => {
              setHazirEkler((onceki) => [...onceki, hazirEk]);
              setDuzenlenecekGorsel(null);
            }}
          />
        ) : null
      }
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
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1) Ne için? (2x2 Sabit Izgara) */}
        <Text style={styles.alanEtiketi}>Ne için?</Text>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
          }}
        >
          {(finansAktifMi
            ? TUM_ARKETIP_KODLARI
            : TUM_ARKETIP_KODLARI.filter((a) => a !== 'transfer_deger')
          ).map((arkKod) => {
            const aktifMi = standartArketip === arkKod;
            const paneldeAcikMi = gorunenStandartArketipler.includes(arkKod);
            const arkBilgi = CATI_ARKETIP_SECENEKLERI.find(
              (x) => x.deger === arkKod
            );
            return (
              <TouchableOpacity
                key={arkKod}
                style={[
                  styles.filtreHap,
                  {
                    width: '48.5%',
                    justifyContent: 'center',
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                  },
                  !aktifMi &&
                    tema.koyuMu && {
                      backgroundColor: 'rgba(255, 255, 255, 0.06)',
                      borderColor: 'rgba(255, 255, 255, 0.16)',
                    },
                  !paneldeAcikMi && { opacity: 0.55 },
                  aktifMi && styles.aktifFiltreHap,
                ]}
                onPress={() => arketipSec(arkKod)}
              >
                <Ionicons
                  name={
                    bireyselMi && arkKod === 'varlik_dongu'
                      ? 'notifications-outline'
                      : arkBilgi?.ikon ?? 'layers-outline'
                  }
                  size={15}
                  color={
                    aktifMi
                      ? tema.monokromButonYazi
                      : tema.koyuMu
                      ? '#E2E8F0'
                      : '#1E293B'
                  }
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.filtreYazi,
                    !aktifMi && tema.koyuMu && { color: '#E2E8F0' },
                    aktifMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {INSAN_DILI_TUR_ETIKETLERI[gorunumModu][arkKod]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Alt Tür (4 Ana Çatının Hemen Altında Tek Satır Yatay Kaydırmalı Şerit) */}
        <View style={{ marginBottom: 12 }}>
          <Text style={[styles.alanEtiketi, { flexShrink: 0, lineHeight: 18 }]}>
            Alt Tür
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingRight: 16 }}
          >
            {altBolumListesi.map((alt) => {
              const aktifMi = seciliAltTur === alt.kod;
              return (
                <TouchableOpacity
                  key={alt.kod}
                  style={[
                    styles.filtreHap,
                    {
                      paddingVertical: 8,
                      paddingHorizontal: 13,
                    },
                    !aktifMi &&
                      tema.koyuMu && {
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        borderColor: 'rgba(255, 255, 255, 0.2)',
                      },
                    aktifMi && styles.aktifFiltreHap,
                  ]}
                  onPress={() => altBolumSec(alt.kod)}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.filtreYazi,
                      !aktifMi && {
                        color: tema.koyuMu ? '#F1F5F9' : '#1E293B',
                      },
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {alt.etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* 2) Başlık (+ Tahsilat ise hemen altında Tutar) */}
        <Text style={styles.alanEtiketi}>Başlık</Text>
        <TextInput
          style={styles.girdi}
          value={yeniBaslik}
          onChangeText={(metin) => {
            setYeniBaslik(metin);
            setBaslikElleDuzenlendi(metin.trim().length > 0);
            if (formHatasi) setFormHatasi('');
          }}
          placeholder={
            seciliAltBolumObj?.ornekPlaceholder ??
            INSAN_DILI_ORNEK_BASLIK[gorunumModu][standartArketip]
          }
          placeholderTextColor={tema.placeholder}
        />

        {tahsilatMi ? (
          <>
            <Text style={styles.alanEtiketi}>
              {seciliAltBolumObj?.tutarEtiketi ?? 'Tutar (₺)'}
            </Text>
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
          </>
        ) : null}

        {/* 3) Kime? (2+ panel varsa kompakt panel seçici + yatay üye çipleri) */}
        {modPanelleri.length > 1 ? (
          <View style={{ marginBottom: 8 }}>
            <Text style={styles.alanEtiketi}>
              {bireyselMi ? 'Alan' : 'Panel'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              overScrollMode="never"
              contentContainerStyle={{ gap: 8, paddingBottom: 2 }}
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
          </View>
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
            {topluMod ? 'Kime? (Toplu)' : 'Kime?'}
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
            <Text style={styles.panelEtiket}>Üyeler yükleniyor...</Text>
          </View>
        ) : bireyselMi ? (
          <View style={{ gap: 8, marginBottom: 10 }}>
            <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
              <TouchableOpacity
                style={[
                  styles.filtreHap,
                  bireyselHedefTipi === 'kendime' && styles.aktifFiltreHap,
                ]}
                onPress={() => {
                  setBireyselHedefTipi('kendime');
                  setIzoleHedefModu('yok');
                  setSeciliGrupId(null);
                  setSeciliCemberUyeleri([]);
                  setHedefKullaniciId(kullanici?.id ?? '');
                  setFormHatasi('');
                }}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    bireyselHedefTipi === 'kendime' && styles.aktifFiltreYazi,
                  ]}
                >
                  Kendime
                </Text>
              </TouchableOpacity>

              {siraliBaglantilar.length > 0 ? (
                <TouchableOpacity
                  style={[
                    styles.filtreHap,
                    bireyselHedefTipi === 'kisi' && styles.aktifFiltreHap,
                  ]}
                  onPress={() => {
                    setBireyselHedefTipi('kisi');
                    setSeciliGrupId(null);
                    const ilk = siraliBaglantilar[0];
                    if (ilk.connection?.relation_type === 'spouse') {
                      setIzoleHedefModu('spouse_only');
                      setSeciliCemberUyeleri([]);
                    } else {
                      setIzoleHedefModu('custom_group');
                      setSeciliCemberUyeleri([ilk.otherAuthUserId]);
                    }
                    setFormHatasi('');
                  }}
                >
                  <Ionicons
                    name="person-outline"
                    size={14}
                    color={
                      bireyselHedefTipi === 'kisi'
                        ? tema.monokromButonYazi
                        : tema.ikincilMetin
                    }
                  />
                  <Text
                    style={[
                      styles.filtreYazi,
                      bireyselHedefTipi === 'kisi' && styles.aktifFiltreYazi,
                    ]}
                  >
                    Kişi
                  </Text>
                </TouchableOpacity>
              ) : null}

              {personalGroups.length > 0 || siraliBaglantilar.length > 1 ? (
                <TouchableOpacity
                  style={[
                    styles.filtreHap,
                    bireyselHedefTipi === 'grup' && styles.aktifFiltreHap,
                  ]}
                  onPress={() => {
                    setBireyselHedefTipi('grup');
                    setIzoleHedefModu('custom_group');
                    if (personalGroups.length > 0) {
                      setSeciliGrupId(personalGroups[0].id);
                      setSeciliCemberUyeleri(personalGroups[0].member_auth_ids);
                    } else {
                      setSeciliGrupId(null);
                    }
                    setFormHatasi('');
                  }}
                >
                  <Ionicons
                    name="people-outline"
                    size={14}
                    color={
                      bireyselHedefTipi === 'grup'
                        ? tema.monokromButonYazi
                        : tema.ikincilMetin
                    }
                  />
                  <Text
                    style={[
                      styles.filtreYazi,
                      bireyselHedefTipi === 'grup' && styles.aktifFiltreYazi,
                    ]}
                  >
                    Grup
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {bireyselHedefTipi === 'kisi' && siraliBaglantilar.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                overScrollMode="never"
                contentContainerStyle={{ gap: 8 }}
              >
                {siraliBaglantilar.map((baglanti) => {
                  const esMi = baglanti.connection?.relation_type === 'spouse';
                  const seciliMi = esMi
                    ? izoleHedefModu === 'spouse_only'
                    : izoleHedefModu === 'custom_group' &&
                      seciliCemberUyeleri.includes(baglanti.otherAuthUserId);
                  return (
                    <TouchableOpacity
                      key={baglanti.connection.id}
                      style={[
                        styles.filtreHap,
                        seciliMi && styles.aktifFiltreHap,
                      ]}
                      onPress={() => {
                        if (esMi) {
                          setIzoleHedefModu('spouse_only');
                          setSeciliCemberUyeleri([]);
                        } else {
                          setIzoleHedefModu('custom_group');
                          setSeciliCemberUyeleri([baglanti.otherAuthUserId]);
                        }
                        setFormHatasi('');
                      }}
                    >
                      {esMi ? (
                        <Ionicons
                          name="lock-closed"
                          size={12}
                          color={
                            seciliMi ? tema.monokromButonYazi : '#FF385C'
                          }
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.filtreYazi,
                          seciliMi && styles.aktifFiltreYazi,
                        ]}
                      >
                        {baglanti.otherFullName?.trim() || 'Bağlantı'}
                        {esMi ? ' (Eş)' : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : null}

            {bireyselHedefTipi === 'grup' ? (
              <View style={{ gap: 8 }}>
                {personalGroups.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    overScrollMode="never"
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {personalGroups.map((grup) => {
                      const seciliMi = seciliGrupId === grup.id;
                      return (
                        <TouchableOpacity
                          key={grup.id}
                          style={[
                            styles.filtreHap,
                            seciliMi && styles.aktifFiltreHap,
                          ]}
                          onPress={() => {
                            setSeciliGrupId(grup.id);
                            setSeciliCemberUyeleri(grup.member_auth_ids);
                            setFormHatasi('');
                          }}
                        >
                          <Text
                            style={[
                              styles.filtreYazi,
                              seciliMi && styles.aktifFiltreYazi,
                            ]}
                          >
                            {grup.name} ({grup.member_auth_ids.length})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                ) : null}
                <View style={styles.filtreSatir}>
                  {siraliBaglantilar.map((baglanti) => {
                    const secili = seciliCemberUyeleri.includes(
                      baglanti.otherAuthUserId
                    );
                    return (
                      <TouchableOpacity
                        key={baglanti.connection.id}
                        style={[
                          styles.filtreHap,
                          secili && styles.aktifFiltreHap,
                        ]}
                        onPress={() => {
                          setSeciliGrupId(null);
                          setSeciliCemberUyeleri((onceki) =>
                            onceki.includes(baglanti.otherAuthUserId)
                              ? onceki.filter(
                                  (id) => id !== baglanti.otherAuthUserId
                                )
                              : [...onceki, baglanti.otherAuthUserId]
                          );
                        }}
                      >
                        <Ionicons
                          name={secili ? 'checkbox' : 'square-outline'}
                          size={14}
                          color={
                            secili ? tema.monokromButonYazi : tema.ikincilMetin
                          }
                        />
                        <Text
                          style={[
                            styles.filtreYazi,
                            secili && styles.aktifFiltreYazi,
                          ]}
                        >
                          {baglanti.otherFullName?.trim() || 'Bağlantı'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            overScrollMode="never"
            contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
          >
            {panelUyeleri.map((uye) => {
              const cokluSecim = topluMod || seciliKapanis === 'cogunluk_onayi';
              const seciliMi = cokluSecim
                ? seciliTopluUyeler.includes(uye.kullanici_id)
                : (hedefKullaniciId || kullanici?.id) === uye.kullanici_id;
              const uyeEtiketi =
                birimEtiketiTemizle(uye.sapka_etiketi) ||
                panelKisiEtiketiBul(
                  seciliYeniPanelId,
                  uye.kullanici_id,
                  panelEtiketleri
                );
              const acikIsSayisi =
                uyeAcikIsSayilari[`${seciliYeniPanelId}:${uye.kullanici_id}`] ?? 0;
              return (
                <TouchableOpacity
                  key={uye.kullanici_id}
                  style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                  onPress={() =>
                    cokluSecim
                      ? topluUyeSecimDegistir(uye.kullanici_id)
                      : setHedefKullaniciId(uye.kullanici_id)
                  }
                >
                  {cokluSecim ? (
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
                    {acikIsSayisi > 0 ? ` · ${acikIsSayisi} açık` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {uyeCevrimdisiNotu ? (
          <Text
            style={[
              styles.panelEtiket,
              { marginTop: -4, marginBottom: 8, color: tema.solukMetin },
            ]}
          >
            {uyeCevrimdisiNotu}
          </Text>
        ) : null}

        {/* Tek Açılır Çekmece: Detay Ekle / Detayları Gizle (Varsayılan KAPALI) */}
        <TouchableOpacity
          onPress={() => setAkisDetayAcik((o) => !o)}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: acilMi ? 'rgba(255, 56, 92, 0.45)' : tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            marginTop: 4,
            marginBottom: 12,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons
              name={akisDetayAcik ? 'remove-circle-outline' : 'add-circle-outline'}
              size={18}
              color={tema.metin}
            />
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.metin }}>
              {akisDetayAcik ? 'Detayları Gizle' : 'Detay Ekle'}
            </Text>
            {detayOzetMetni ? (
              <Text
                style={{ fontSize: 11.5, color: tema.solukMetin, flex: 1 }}
                numberOfLines={1}
              >
                {detayOzetMetni}
              </Text>
            ) : null}
          </View>
          <Ionicons
            name={akisDetayAcik ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={tema.ikincilMetin}
          />
        </TouchableOpacity>

        {akisDetayAcik ? (
          <View
            style={{
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              padding: 12,
              marginBottom: 12,
              gap: 12,
            }}
          >

            {altMaddeKonfig.olusturmadaOneCikar ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                  {altMaddeKonfig.baslik} (İsteğe Bağlı)
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    style={[styles.girdi, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
                    value={altMaddeGirdisi}
                    onChangeText={setAltMaddeGirdisi}
                    placeholder={altMaddeKonfig.placeholder}
                    placeholderTextColor={tema.placeholder}
                    maxLength={140}
                    returnKeyType="done"
                    onSubmitEditing={() => {
                      const temiz = altMaddeGirdisi.trim();
                      if (!temiz) return;
                      setAltMaddeler((onceki) => [...onceki, temiz]);
                      setAltMaddeGirdisi('');
                    }}
                  />
                  <TouchableOpacity
                    onPress={() => {
                      const temiz = altMaddeGirdisi.trim();
                      if (!temiz) return;
                      setAltMaddeler((onceki) => [...onceki, temiz]);
                      setAltMaddeGirdisi('');
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    disabled={!altMaddeGirdisi.trim()}
                    style={[
                      styles.monokromHapButon,
                      { paddingHorizontal: 12, paddingVertical: 9 },
                      !altMaddeGirdisi.trim() && { opacity: 0.45 },
                    ]}
                  >
                    <Text style={styles.monokromHapButonYazi}>+ Ekle</Text>
                  </TouchableOpacity>
                </View>
                {altMaddeler.length > 0 ? (
                  <View style={{ gap: 6 }}>
                    {altMaddeler.map((madde, idx) => (
                      <View
                        key={`${madde}-${idx}`}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: tema.kart,
                          borderWidth: 1,
                          borderColor: tema.sinir,
                          gap: 8,
                        }}
                      >
                        <Text
                          style={{ flex: 1, fontSize: 12.5, color: tema.metin }}
                          numberOfLines={2}
                        >
                          {idx + 1}. {madde}
                        </Text>
                        <TouchableOpacity
                          onPress={() =>
                            setAltMaddeler((onceki) =>
                              onceki.filter((_, i) => i !== idx)
                            )
                          }
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name="close-circle"
                            size={18}
                            color={tema.solukMetin}
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Tarih / Dinamik Alanlar */}
            {tahsilatMi ? (
              <View>
                <Text style={styles.alanEtiketi}>
                  {seciliAltBolumObj?.tarihEtiketi ?? 'Son Ödeme Tarihi'}
                </Text>
                <View style={[styles.filtreSatir, { marginBottom: vadeOzelTarihAcik ? 8 : 0 }]}>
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
                        style={[
                          styles.filtreHap,
                          seciliMi && styles.aktifFiltreHap,
                        ]}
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
                    style={[styles.girdi, { marginBottom: 0 }]}
                    value={vadeTarihi}
                    onChangeText={(m) =>
                      setVadeTarihi(ggAaYyyyOtomatikFormatla(m))
                    }
                    placeholder="GG.AA.YYYY"
                    placeholderTextColor={tema.placeholder}
                    keyboardType="numeric"
                  />
                ) : null}
              </View>
            ) : (
              dinamikAlanlar.map((alan) => {
                const deger = String(ozelAlanDegerleri[alan.anahtar] ?? '');
                return (
                  <View key={alan.anahtar}>
                    <Text style={styles.alanEtiketi}>{alan.etiket}</Text>
                    {alan.tip === 'tarih' ? (
                      <>
                        <View
                          style={[
                            styles.filtreSatir,
                            { marginBottom: ozelTarihModlari[alan.anahtar] ? 8 : 0 },
                          ]}
                        >
                          {HIZLI_TARIH_CIPLERI.map((cip) => {
                            const hedefIso =
                              cip.kod === 'yok'
                                ? ''
                                : cip.gun !== null
                                ? gunEkleyerekIsoUret(cip.gun)
                                : '';
                            const ozelAcik = Boolean(
                              ozelTarihModlari[alan.anahtar]
                            );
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
                            style={[styles.girdi, { marginBottom: 0 }]}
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
                    ) : alan.tip === 'cipler' && alan.secenekler ? (
                      <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
                        {alan.secenekler.map((secenek) => {
                          const aktifMi = deger === secenek;
                          return (
                            <TouchableOpacity
                              key={secenek}
                              style={[
                                styles.filtreHap,
                                aktifMi && styles.aktifFiltreHap,
                              ]}
                              onPress={() => {
                                setOzelAlanDegerleri((o) => ({
                                  ...o,
                                  [alan.anahtar]: aktifMi ? '' : secenek,
                                }));
                              }}
                            >
                              <Text
                                style={[
                                  styles.filtreYazi,
                                  aktifMi && styles.aktifFiltreYazi,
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
                        style={[styles.girdi, { marginBottom: 0 }]}
                        value={deger}
                        onChangeText={(m) => {
                          setOzelAlanDegerleri((o) => ({
                            ...o,
                            [alan.anahtar]: m,
                          }));
                          if (formHatasi) setFormHatasi('');
                        }}
                        placeholder={
                          alan.placeholder ??
                          (alan.tip === 'sayi' ? 'Örn: 10' : alan.etiket)
                        }
                        placeholderTextColor={tema.placeholder}
                        keyboardType={alan.tip === 'sayi' ? 'numeric' : 'default'}
                      />
                    )}
                  </View>
                );
              })
            )}

            {/* Kısa Not */}
            <View>
              <Text style={styles.alanEtiketi}>Kısa Not</Text>
              <TextInput
                style={[
                  styles.girdi,
                  { minHeight: 72, textAlignVertical: 'top', marginBottom: 0 },
                ]}
                value={yeniOzet}
                onChangeText={setYeniOzet}
                placeholder="İsteğe bağlı kısa açıklama veya detay..."
                placeholderTextColor={tema.placeholder}
                multiline
              />
            </View>

            {/* Akış Kuralı (Kendime açılanlarda tamamen gizli; tek seçenekte yalnızca bilgi metni) */}
            {!kendimeMi ? (
              izinliAkisKurallari.length > 1 ? (
                <View>
                  <Text style={styles.alanEtiketi}>Akış Kuralı</Text>
                  <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
                    {izinliAkisKurallari.map((k) => {
                      const aktifMi = seciliKapanis === k.kod;
                      return (
                        <TouchableOpacity
                          key={k.kod}
                          style={[
                            styles.filtreHap,
                            aktifMi && styles.aktifFiltreHap,
                          ]}
                          onPress={() => {
                            setSeciliKapanis(k.kod);
                            setAkisKuraliElleSecildiMi(true);
                          }}
                        >
                          <Text
                            style={[
                              styles.filtreYazi,
                              aktifMi && styles.aktifFiltreYazi,
                            ]}
                          >
                            {k.etiket}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    paddingVertical: 4,
                  }}
                >
                  <Ionicons
                    name="git-commit-outline"
                    size={15}
                    color={tema.ikincilMetin}
                  />
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: tema.ikincilMetin,
                    }}
                  >
                    Onay Akışı: {izinliAkisKurallari[0]?.etiket ?? 'Tekil'}
                  </Text>
                </View>
              )
            ) : null}

            {/* Öncelik */}
            <View>
              <Text style={styles.alanEtiketi}>Öncelik</Text>
              <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
                {(['Normal', 'Yüksek', 'Acil'] as OncelikSeviyesi[]).map(
                  (sev) => {
                    const aktifMi = oncelik === sev;
                    return (
                      <TouchableOpacity
                        key={sev}
                        style={[
                          styles.filtreHap,
                          aktifMi && styles.aktifFiltreHap,
                          aktifMi &&
                            sev === 'Acil' && {
                              backgroundColor: '#FF385C',
                              borderColor: '#FF385C',
                            },
                        ]}
                        onPress={() => {
                          setOncelik(sev);
                          Haptics.selectionAsync().catch(() => {});
                        }}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            aktifMi && styles.aktifFiltreYazi,
                          ]}
                        >
                          {sev}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>
            </View>

            {/* IBAN / Alıcı (Yalnızca Tahsilat Modunda) */}
            {tahsilatMi ? (
              <View>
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
                    backgroundColor: tema.kart,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      flex: 1,
                    }}
                  >
                    <Ionicons
                      name="wallet-outline"
                      size={16}
                      color={tema.metin}
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: tema.metin,
                      }}
                      numberOfLines={1}
                    >
                      {iban.trim()
                        ? `IBAN: ${iban.slice(0, 14)}...`
                        : 'IBAN / Alıcı Bilgisi'}
                    </Text>
                  </View>
                  <Ionicons
                    name={ibanAlaniAcik ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={tema.ikincilMetin}
                  />
                </TouchableOpacity>

                {ibanAlaniAcik ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={styles.alanEtiketi}>IBAN</Text>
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

                    <Text style={styles.alanEtiketi}>Alıcı Adı</Text>
                    <TextInput
                      style={styles.girdi}
                      value={aliciAdi}
                      onChangeText={setAliciAdi}
                      placeholder="Örn: Güneş Sitesi Yönetimi"
                      placeholderTextColor={tema.placeholder}
                    />

                    <Text style={styles.alanEtiketi}>Banka Adı</Text>
                    <TextInput
                      style={[styles.girdi, { marginBottom: 0 }]}
                      value={bankaAdi}
                      onChangeText={setBankaAdi}
                      placeholder="Örn: Ziraat Bankası"
                      placeholderTextColor={tema.placeholder}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Dış Bağlantı (Varsa) */}
            {disBaglantilar.length > 0 && !topluMod ? (
              <View>
                <Text style={styles.alanEtiketi}>Dış Bağlantı</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  overScrollMode="never"
                  contentContainerStyle={{ gap: 8 }}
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
                        style={[
                          styles.filtreHap,
                          aktifMi && styles.aktifFiltreHap,
                        ]}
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

            {/* Alt Maddeler / Liste (İsteğe Bağlı) */}
            {!altMaddeKonfig.olusturmadaOneCikar ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                  {altMaddeKonfig.baslik} (İsteğe Bağlı)
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    style={[styles.girdi, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
                    value={altMaddeGirdisi}
                    onChangeText={setAltMaddeGirdisi}
                    placeholder={altMaddeKonfig.placeholder}
                    placeholderTextColor={tema.placeholder}
                    maxLength={140}
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    const temiz = altMaddeGirdisi.trim();
                    if (!temiz) return;
                    setAltMaddeler((onceki) => [...onceki, temiz]);
                    setAltMaddeGirdisi('');
                  }}
                />
                <TouchableOpacity
                  onPress={() => {
                    const temiz = altMaddeGirdisi.trim();
                    if (!temiz) return;
                    setAltMaddeler((onceki) => [...onceki, temiz]);
                    setAltMaddeGirdisi('');
                    Haptics.selectionAsync().catch(() => {});
                  }}
                  disabled={!altMaddeGirdisi.trim()}
                  style={[
                    styles.monokromHapButon,
                    { paddingHorizontal: 12, paddingVertical: 9 },
                    !altMaddeGirdisi.trim() && { opacity: 0.45 },
                  ]}
                >
                  <Text style={styles.monokromHapButonYazi}>+ Ekle</Text>
                </TouchableOpacity>
              </View>
              {altMaddeler.length > 0 ? (
                <View style={{ gap: 6 }}>
                  {altMaddeler.map((madde, idx) => (
                    <View
                      key={`${madde}-${idx}`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: tema.kart,
                        borderWidth: 1,
                        borderColor: tema.sinir,
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 12.5,
                          color: tema.metin,
                        }}
                        numberOfLines={2}
                      >
                        {idx + 1}. {madde}
                      </Text>
                      <TouchableOpacity
                        onPress={() =>
                          setAltMaddeler((onceki) =>
                            onceki.filter((_, i) => i !== idx)
                          )
                        }
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={tema.solukMetin}
                        />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : null}
              </View>
            ) : null}

            {/* Fotoğraf / Dekont Ekle (KVKK) */}
            {!topluMod ? (
              <View style={{ gap: 8 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                    {tahsilatMi ? 'Görsel / Dekont Ekle' : 'Görsel Ekle'}
                  </Text>
                  {hazirEkler.length > 0 ? (
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '600',
                        color: tema.basari,
                      }}
                    >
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
                    <Ionicons
                      name="camera-outline"
                      size={16}
                      color={tema.metin}
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: tema.metin,
                      }}
                    >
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
                    <Ionicons
                      name="images-outline"
                      size={16}
                      color={tema.metin}
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: tema.metin,
                      }}
                    >
                      Galeri
                    </Text>
                  </TouchableOpacity>
                </View>

                {gorselSeciliyor ? (
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <ActivityIndicator size="small" color={tema.metin} />
                    <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                      Görsel hazırlanıyor ve EXIF temizleniyor...
                    </Text>
                  </View>
                ) : null}

                {hazirEkler.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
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
                          source={{
                            uri: `data:image/jpeg;base64,${ek.onizlemeBase64}`,
                          }}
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
                          <Ionicons
                            name="close-circle"
                            size={18}
                            color="#FFFFFF"
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            ) : null}
          </View>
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
          <>
            <TouchableOpacity
              style={[
                styles.anaButon,
                { marginTop: 0 },
                islemSuruyorMu && { opacity: 0.7 },
              ]}
              onPress={formuGonder}
              disabled={islemSuruyorMu}
            >
              <Ionicons
                name="paper-plane-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>{gonderButonMetni}</Text>
            </TouchableOpacity>
            {(() => {
              if (bireyselMi || topluMod || !seciliYeniPanelId) return null;
              const seciliHedef = hedefKullaniciId || kullanici?.id || '';
              if (!seciliHedef) return null;
              const acikSayi =
                uyeAcikIsSayilari[`${seciliYeniPanelId}:${seciliHedef}`] ?? 0;
              if (acikSayi < 5) return null;
              return (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 8,
                    paddingHorizontal: 11,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: tema.uyariYumusak,
                    borderWidth: 1,
                    borderColor: tema.uyari,
                  }}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={16}
                    color={tema.uyari}
                    style={{ marginTop: 1 }}
                  />
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 11.5,
                      fontWeight: '600',
                      color: tema.metin,
                      lineHeight: 16,
                    }}
                  >
                    Bu kişinin bu panelde şu an {acikSayi} açık işi var. İlgili
                    bir işse yeni kart yerine mevcut karta alt madde
                    ekleyebilirsiniz.
                  </Text>
                </View>
              );
            })()}
          </>
        )}
      </View>

      </BottomSheetKapsayici>
  );
}
