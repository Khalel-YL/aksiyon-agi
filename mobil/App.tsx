import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import React, { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StatusBar,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AltMenuDock } from './src/components/AltMenuDock';
import { BottomSheetKapsayici } from './src/components/BottomSheetKapsayici';
import { GecmisSekmesi } from './src/components/GecmisSekmesi';
import { GirisEkrani } from './src/components/GirisEkrani';
import { HataSiniri } from './src/components/HataSiniri';
import { IzoleKartDetayModali } from './src/components/IzoleKartDetayModali';
import { KartDetayModali } from './src/components/KartDetayModali';
import { KartlarSekmesi } from './src/components/KartlarSekmesi';
import { KisiselOzetSekmesi } from './src/components/KisiselOzetSekmesi';
import { KurumsalOzetSekmesi } from './src/components/KurumsalOzetSekmesi';
import {
  KodaGoreKatilModali,
  PaneleKatilGirdisi,
} from './src/components/KodaGoreKatilModali';
import {
  ONBOARDING_TAMAM_ANAHTARI,
  OnboardingModali,
} from './src/components/OnboardingModali';
import { PanelAyarlariModali } from './src/components/PanelAyarlariModali';
import { PanelDavetModali } from './src/components/PanelDavetModali';
import { PanelIbanModali } from './src/components/PanelIbanModali';
import { PanelSessizSaatModali } from './src/components/PanelSessizSaatModali';
import { PanellerSekmesi } from './src/components/PanellerSekmesi';
import { PanelKopruleriModali } from './src/components/PanelKopruleriModali';
import { PanelUyeleriModali } from './src/components/PanelUyeleriModali';
import { PersonalConnectionsPanel } from './src/components/PersonalConnectionsPanel';
import { PersonalInviteModal } from './src/components/PersonalInviteModal';
import { PrivacyControlModal } from './src/components/PrivacyControlModal';
import { QrTarayiciModali } from './src/components/QrTarayiciModali';
import { ToastBildirim } from './src/components/ToastBildirim';
import { YasayanAtmosferArkaPlan } from './src/components/YasayanAtmosferArkaPlan';
import { YeniKartModali } from './src/components/YeniKartModali';
import {
  YeniPanelGirdisi,
  YeniPanelModali,
} from './src/components/YeniPanelModali';
import {
  BildirimTeshisDurumu,
  androidKanallariniHazirla,
  bildirimdenHedefAl,
  bildirimIsleyiciyiKur,
  bildirimTeshisDurumuGetir,
  kendiCihazimaTestPushGonder,
  kullaniciPushTokeniniKaydet,
  kullaniciPushTokeniniSil,
  olayBildirimiTetikle,
} from './src/services/bildirimServisi';
import {
  bagliAdOnbelleginiSifirla,
  getMyConnectionsWithPrivacy,
  getMyPrivateCards,
  listMyPersonalGroups,
} from './src/services/personalPrivacyService';
import {
  bekleyenKuyrukSayisiGetir,
  kuyrukDinleyicisiEkle,
  kuyruguBosalt,
  kuyruguTemizle,
} from './src/services/offlineKuyrukServisi';
import {
  logMetniUret,
  yerelLoglariGetir,
  yerelLoglariTemizle,
} from './src/services/logServisi';
import {
  arsivPanellerimiGetir,
  bekleyenKopruSayilariniGetir,
  gelenPanelDavetlerimiGetirRpc,
  kartDurumuIlerlet,
  kartDuzeltmeAc,
  kodaGoreKatilRpc,
  kullaniciProfiliGetirVeyaOlustur,
  kullaniciAdSoyadGuncelle,
  kullaniciSessizSaatGuncelleRpc,
  kullaniciVerileriniGetir,
  panelDavetineYanitVerRpc,
  panelKopruleriniGetir,
  panelYasamDongusuIslem,
  sureliDavetIleKatilRpc,
  telefonIleGirisVeyaKayit,
  yeniPanelEkle,
  zamanliTetikleyicileriTetikle,
} from './src/services/veriServisi';
import { createStyles } from './src/styles';
import { supabase } from './src/supabase';
import { MOD_BILGILERI, TemaTercihi, useUygulamaTemasi } from './src/theme';
import {
  ArsivPanelKaydi,
  ConnectionsWithPrivacyResult,
  EnrichedConnection,
  GelenPanelDaveti,
  GorunumModu,
  HareketKaydi,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelYasamDongusuSonuc,
  PersonalGroupRow,
  PrivateCardWithMembers,
  SekmeAdi,
} from './src/types';
import {
  SESSIZ_SAAT_SABLONLARI,
  agBaglantisiHatasiMi,
  basHarfleriBul,
  davetKoduAyristir,
  gercekAdSoyadDogrula,
  karsiTarafOnayiBekleniyorMu,
  kisiselDavetKoduMu,
  kullaniciDostuHataMesaji,
  panelYoneticiMi,
  saatFormatGecerliMi,
  saatMetniFormatla,
  sessizSaatteMi,
  telefonToDevEmail,
} from './src/utils/helpers';

const MOD_SIRASI: GorunumModu[] = ['bireysel', 'kurumsal'];

function UygulamaKok() {
  const [telefon, setTelefon] = useState(__DEV__ ? '+905000000000' : '');
  const [adSoyad, setAdSoyad] = useState(__DEV__ ? 'İbrahim Halil' : '');
  const [girisKodu, setGirisKodu] = useState(__DEV__ ? '123456' : '');

  const [yukleniyor, setYukleniyor] = useState(false);
  const [yenileniyor, setYenileniyor] = useState(false);
  const [islemdekiKartId, setIslemdekiKartId] = useState<string | null>(null);
  const [durumNotu, setDurumNotu] = useState('');
  const [veriYuklemeHatasi, setVeriYuklemeHatasi] = useState<string | null>(null);

  const [kullanici, setKullanici] = useState<KullaniciKaydi | null>(null);
  const [paneller, setPaneller] = useState<PanelGorunumu[]>([]);
  const [kartlar, setKartlar] = useState<KartKaydi[]>([]);
  const [hareketler, setHareketler] = useState<HareketKaydi[]>([]);
  const [kullaniciAdlari, setKullaniciAdlari] = useState<Record<string, string>>({});
  const [panelEtiketleri, setPanelEtiketleri] = useState<Record<string, string>>({});

  const [aktifSekme, setAktifSekme] = useState<SekmeAdi>('gelenler');
  const [gorunumModu, setGorunumModu] = useState<GorunumModu>('bireysel');
  const [kartYonFiltresi, setKartYonFiltresi] = useState<KartYonFiltresi>('tumu');
  const [seciliPanelFiltresi, setSeciliPanelFiltresi] = useState<string | null>(null);

  const [yeniPanelId, setYeniPanelId] = useState<string>('');
  const [yeniKartAcikMi, setYeniKartAcikMi] = useState(false);
  const [yeniPanelModalAcik, setYeniPanelModalAcik] = useState(false);
  const [katilModalAcik, setKatilModalAcik] = useState(false);
  const [uyelerModaliPaneli, setUyelerModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [ayarlarModaliPaneli, setAyarlarModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [kopruModaliPaneli, setKopruModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [ibanModaliPaneli, setIbanModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [sessizModaliPaneli, setSessizModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [davetModaliPaneli, setDavetModaliPaneli] = useState<PanelGorunumu | null>(null);
  const [bekleyenDavetKodu, setBekleyenDavetKodu] = useState<string | null>(null);
  const [detayKartId, setDetayKartId] = useState<string | null>(null);
  const [detayIzoleKartId, setDetayIzoleKartId] = useState<string | null>(null);
  const [bekleyenBildirimKartId, setBekleyenBildirimKartId] = useState<string | null>(null);
  const [bekleyenBildirimIzoleKartId, setBekleyenBildirimIzoleKartId] = useState<string | null>(null);
  const [hesapModaliAcik, setHesapModaliAcik] = useState(false);
  const [taniLogSayisi, setTaniLogSayisi] = useState(0);
  const [bildirimDurumu, setBildirimDurumu] = useState<BildirimTeshisDurumu>(
    bildirimTeshisDurumuGetir()
  );
  const [bildirimYenileniyor, setBildirimYenileniyor] = useState(false);
  const [testPushGonderiliyor, setTestPushGonderiliyor] = useState(false);
  const [testPushSonucu, setTestPushSonucu] = useState<{
    basarili: boolean;
    mesaj: string;
  } | null>(null);

  const [bireyselBaglantilar, setBireyselBaglantilar] =
    useState<ConnectionsWithPrivacyResult>({
      accepted: [],
      incomingPending: [],
      outgoingPending: [],
    });
  const [izoleKartlar, setIzoleKartlar] = useState<PrivateCardWithMembers[]>(
    []
  );
  const [personalGroups, setPersonalGroups] = useState<PersonalGroupRow[]>([]);
  const [seciliKartKopruPanelleri, setSeciliKartKopruPanelleri] = useState<
    PanelGorunumu[]
  >([]);
  const [cemberModalAcik, setCemberModalAcik] = useState(false);
  const [onboardingAcik, setOnboardingAcik] = useState(false);
  const [kisiselDavetModalAcik, setKisiselDavetModalAcik] = useState(false);
  const [kisiselDavetSekme, setKisiselDavetSekme] = useState<'olustur' | 'kullan'>('olustur');
  const [bekleyenKisiselDavetKodu, setBekleyenKisiselDavetKodu] = useState<string | null>(null);
  const [kisiselQrTarayiciAcik, setKisiselQrTarayiciAcik] = useState(false);
  const [seciliGizlilikBaglanti, setSeciliGizlilikBaglanti] =
    useState<EnrichedConnection | null>(null);
  const gizlilikCemberModaldanAcildiMiRef = useRef(false);
  const [cemberRefreshKey, setCemberRefreshKey] = useState(0);

  const [kisiselSessizAktif, setKisiselSessizAktif] = useState(false);
  const [kisiselSessizBaslangic, setKisiselSessizBaslangic] = useState('22:00');
  const [kisiselSessizBitis, setKisiselSessizBitis] = useState('08:00');
  const [kisiselHaftaSonuSessiz, setKisiselHaftaSonuSessiz] = useState(false);
  const [kisiselSessizKaydediliyor, setKisiselSessizKaydediliyor] = useState(false);
  const [kisiselSessizHata, setKisiselSessizHata] = useState('');
  const [bekleyenKuyrukSayisi, setBekleyenKuyrukSayisi] = useState(0);
  const [cevrimdisiMi, setCevrimdisiMi] = useState(false);
  const [bekleyenKopruSayilari, setBekleyenKopruSayilari] = useState<
    Record<string, number>
  >({});
  const [gelenPanelDavetleri, setGelenPanelDavetleri] = useState<
    GelenPanelDaveti[]
  >([]);
  const [yanitlananDavetId, setYanitlananDavetId] = useState<string | null>(
    null
  );
  const [akisSegmenti, setAkisSegmenti] = useState<'aktif' | 'tamamlanan'>('aktif');
  const [akisAramaAcik, setAkisAramaAcik] = useState(false);
  const [akisAramaMetni, setAkisAramaMetni] = useState('');
  const [panelYasamModalPaneli, setPanelYasamModalPaneli] =
    useState<PanelGorunumu | null>(null);
  const [panelYasamKontrolSonucu, setPanelYasamKontrolSonucu] =
    useState<PanelYasamDongusuSonuc | null>(null);
  const [panelYasamYukleniyor, setPanelYasamYukleniyor] = useState(false);
  const [arsivPaneller, setArsivPaneller] = useState<ArsivPanelKaydi[]>([]);
  const [arsivYukleniyor, setArsivYukleniyor] = useState(false);
  const [profilAdDuzenleniyor, setProfilAdDuzenleniyor] = useState(false);
  const [profilAdGirdisi, setProfilAdGirdisi] = useState('');
  const [profilAdHatasi, setProfilAdHatasi] = useState('');
  const [profilAdKaydediliyor, setProfilAdKaydediliyor] = useState(false);
  const [temaTercihi, setTemaTercihi] = useState<TemaTercihi>('sistem');

  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const aktifPushTokenRef = useRef<string | null>(null);
  const cikisOnayZamaniRef = useRef<number>(0);
  const panellerRef = useRef<PanelGorunumu[]>([]);

  useEffect(() => {
    panellerRef.current = paneller;
  }, [paneller]);

  useEffect(() => {
    AsyncStorage.getItem('aksiyon_tema_tercihi')
      .then((kayitli) => {
        if (kayitli === 'sistem' || kayitli === 'acik' || kayitli === 'koyu') {
          setTemaTercihi(kayitli);
        }
      })
      .catch((err) => {
        console.warn('[App] Tema tercihi okunamadı:', err?.message ?? err);
      });
  }, []);

  const temaTercihiSec = useCallback((secim: TemaTercihi) => {
    setTemaTercihi(secim);
    AsyncStorage.setItem('aksiyon_tema_tercihi', secim).catch((err) => {
      console.warn('[App] Tema tercihi kaydedilemedi:', err?.message ?? err);
    });
  }, []);

  const tema = useUygulamaTemasi(gorunumModu, temaTercihi);
  const styles = useMemo(() => createStyles(tema), [tema]);

  const bireyselVerileriYukle = useCallback(async () => {
    const [baglantiSonuc, kartSonuc, grupSonuc] = await Promise.allSettled([
      getMyConnectionsWithPrivacy(),
      getMyPrivateCards(),
      listMyPersonalGroups(),
    ]);

    if (baglantiSonuc.status === 'fulfilled') {
      setBireyselBaglantilar(baglantiSonuc.value);
    } else {
      console.warn('Bireysel bağlantılar yüklenemedi:', baglantiSonuc.reason);
    }
    if (kartSonuc.status === 'fulfilled') {
      setIzoleKartlar(kartSonuc.value);
    } else {
      console.warn('İzole kartlar yüklenemedi:', kartSonuc.reason);
    }
    if (grupSonuc.status === 'fulfilled') {
      setPersonalGroups(grupSonuc.value);
    } else {
      console.warn('Özel gruplar yüklenemedi:', grupSonuc.reason);
    }
  }, []);

  const verileriYukle = useCallback(async (aktifKullanici: KullaniciKaydi) => {
    setVeriYuklemeHatasi(null);
    const [anaVeri] = await Promise.all([
      kullaniciVerileriniGetir(aktifKullanici),
      bireyselVerileriYukle(),
    ]);
    const {
      panelListesi,
      adHaritasi,
      panelEtiketHaritasi,
      kartListesi,
      hareketListesi,
      kartHatasi,
    } = anaVeri;

    setPaneller(panelListesi);
    setYeniPanelId((onceki) =>
      panelListesi.some((p) => p.id === onceki) ? onceki : panelListesi[0]?.id ?? ''
    );
    setSeciliPanelFiltresi((onceki) =>
      onceki && panelListesi.some((p) => p.id === onceki) ? onceki : null
    );
    setKullaniciAdlari(adHaritasi);
    setPanelEtiketleri(panelEtiketHaritasi);
    if (kartHatasi) {
      setVeriYuklemeHatasi(
        kullaniciDostuHataMesaji(kartHatasi, 'Veriler yüklenemedi.')
      );
      setCevrimdisiMi(true);
    } else {
      setKartlar(kartListesi);
      setHareketler(hareketListesi);
      setVeriYuklemeHatasi(null);
      setCevrimdisiMi(false);
    }

    const yoneticiPanelIdleri = panelListesi
      .filter((p) => p.tip !== 'kisisel' && panelYoneticiMi(p.rol))
      .map((p) => p.id);
    if (yoneticiPanelIdleri.length > 0) {
      void bekleyenKopruSayilariniGetir(yoneticiPanelIdleri).then(
        setBekleyenKopruSayilari
      );
    } else {
      setBekleyenKopruSayilari({});
    }

    if (panelListesi[0]?.id) {
      void zamanliTetikleyicileriTetikle(panelListesi[0].id);
    }

    gelenPanelDavetlerimiGetirRpc()
      .then(setGelenPanelDavetleri)
      .catch((err) => {
        console.warn('[App] Gelen panel davetleri alınamadı:', err);
      });
  }, [bireyselVerileriYukle]);

  const panelDavetYanitla = async (talepId: string, karar: 'kabul' | 'red') => {
    if (!kullanici || yanitlananDavetId) return;
    setYanitlananDavetId(talepId);
    try {
      const sonuc = await panelDavetineYanitVerRpc({ talepId, karar });
      await Haptics.notificationAsync(
        karar === 'kabul'
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning
      );
      await verileriYukle(kullanici);
      setDurumNotu(
        karar === 'kabul'
          ? `"${sonuc.panel_adi}" paneline katıldınız.`
          : `"${sonuc.panel_adi}" panel daveti reddedildi.`
      );
    } catch (e: unknown) {
      setDurumNotu(kullaniciDostuHataMesaji(e, 'Davet yanıtlanamadı.'));
    } finally {
      setYanitlananDavetId(null);
    }
  };

  const profiliHazirlaVeYukle = useCallback(
    async (authUserId: string, tel: string, ad: string) => {
      const aktifKullanici = await kullaniciProfiliGetirVeyaOlustur(
        authUserId,
        tel,
        ad
      );
      setKullanici(aktifKullanici);
      await verileriYukle(aktifKullanici);
    },
    [verileriYukle]
  );

  useEffect(() => {
    if (!kullanici) return;
    setKisiselSessizAktif(Boolean(kullanici.sessiz_saat_aktif));
    setKisiselSessizBaslangic(saatMetniFormatla(kullanici.sessiz_baslangic ?? '22:00'));
    setKisiselSessizBitis(saatMetniFormatla(kullanici.sessiz_bitis ?? '08:00'));
    setKisiselHaftaSonuSessiz(Boolean(kullanici.hafta_sonu_sessiz));
    setKisiselSessizHata('');
    setProfilAdDuzenleniyor(false);
    setProfilAdGirdisi(kullanici.ad_soyad);
    setProfilAdHatasi('');
  }, [kullanici, hesapModaliAcik]);

  useEffect(() => {
    if (!kullanici || !hesapModaliAcik) return;
    setArsivYukleniyor(true);
    arsivPanellerimiGetir()
      .then(setArsivPaneller)
      .catch((err) => {
        console.warn('[App] Arşiv panelleri alınamadı:', err);
      })
      .finally(() => setArsivYukleniyor(false));
    yerelLoglariGetir()
      .then((kayitlar) => setTaniLogSayisi(kayitlar.length))
      .catch(() => {});
  }, [kullanici, hesapModaliAcik]);

  useEffect(() => {
    if (!kullanici?.id) return;
    let iptal = false;
    AsyncStorage.getItem(ONBOARDING_TAMAM_ANAHTARI)
      .then((deger) => {
        if (iptal) return;
        if (deger !== '1') {
          setOnboardingAcik(true);
        }
      })
      .catch((err) => {
        console.warn('[App] Onboarding tercihi okunamadı:', err);
      });
    return () => {
      iptal = true;
    };
  }, [kullanici?.id]);

  useEffect(() => {
    const abonelik = BackHandler.addEventListener('hardwareBackPress', () => {
      if (seciliGizlilikBaglanti) {
        setSeciliGizlilikBaglanti(null);
        return true;
      }
      if (kisiselQrTarayiciAcik) {
        setKisiselQrTarayiciAcik(false);
        return true;
      }
      if (kisiselDavetModalAcik) {
        setKisiselDavetModalAcik(false);
        return true;
      }
      if (cemberModalAcik) {
        setCemberModalAcik(false);
        return true;
      }
      if (yeniKartAcikMi) {
        setYeniKartAcikMi(false);
        return true;
      }
      if (yeniPanelModalAcik) {
        setYeniPanelModalAcik(false);
        return true;
      }
      if (katilModalAcik) {
        setKatilModalAcik(false);
        return true;
      }
      if (uyelerModaliPaneli) {
        setUyelerModaliPaneli(null);
        return true;
      }
      if (ayarlarModaliPaneli) {
        setAyarlarModaliPaneli(null);
        return true;
      }
      if (kopruModaliPaneli) {
        setKopruModaliPaneli(null);
        return true;
      }
      if (ibanModaliPaneli) {
        setIbanModaliPaneli(null);
        return true;
      }
      if (sessizModaliPaneli) {
        setSessizModaliPaneli(null);
        return true;
      }
      if (davetModaliPaneli) {
        setDavetModaliPaneli(null);
        return true;
      }
      if (detayKartId) {
        setDetayKartId(null);
        return true;
      }
      if (detayIzoleKartId) {
        setDetayIzoleKartId(null);
        return true;
      }
      if (panelYasamModalPaneli) {
        setPanelYasamModalPaneli(null);
        setPanelYasamKontrolSonucu(null);
        return true;
      }
      if (onboardingAcik) {
        setOnboardingAcik(false);
        void AsyncStorage.setItem(ONBOARDING_TAMAM_ANAHTARI, '1');
        return true;
      }
      if (hesapModaliAcik) {
        setHesapModaliAcik(false);
        return true;
      }

      if (kullanici && aktifSekme !== 'gelenler') {
        setAktifSekme('gelenler');
        return true;
      }

      if (kullanici) {
        const simdi = Date.now();
        if (simdi - cikisOnayZamaniRef.current < 2000) {
          return false;
        }
        cikisOnayZamaniRef.current = simdi;
        setDurumNotu('Çıkmak için tekrar kaydırın');
        return true;
      }

      return false;
    });

    return () => abonelik.remove();
  }, [
    kullanici,
    aktifSekme,
    seciliGizlilikBaglanti,
    kisiselQrTarayiciAcik,
    kisiselDavetModalAcik,
    cemberModalAcik,
    yeniKartAcikMi,
    yeniPanelModalAcik,
    katilModalAcik,
    uyelerModaliPaneli,
    ayarlarModaliPaneli,
    kopruModaliPaneli,
    ibanModaliPaneli,
    sessizModaliPaneli,
    davetModaliPaneli,
    detayKartId,
    detayIzoleKartId,
    panelYasamModalPaneli,
    onboardingAcik,
    hesapModaliAcik,
  ]);

  const kisiselSessizSaatKaydet = async () => {
    if (!kullanici) return;
    if (!saatFormatGecerliMi(kisiselSessizBaslangic) || !saatFormatGecerliMi(kisiselSessizBitis)) {
      setKisiselSessizHata('Saat formatı HH:MM olmalıdır (ör. 22:00 ve 08:00).');
      return;
    }

    setKisiselSessizKaydediliyor(true);
    setKisiselSessizHata('');
    try {
      await kullaniciSessizSaatGuncelleRpc(
        kisiselSessizAktif,
        kisiselSessizBaslangic,
        kisiselSessizBitis,
        kisiselHaftaSonuSessiz
      );
      setKullanici((onceki) =>
        onceki
          ? {
              ...onceki,
              sessiz_saat_aktif: kisiselSessizAktif,
              sessiz_baslangic: kisiselSessizBaslangic.trim(),
              sessiz_bitis: kisiselSessizBitis.trim(),
              hafta_sonu_sessiz: kisiselHaftaSonuSessiz,
            }
          : null
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDurumNotu(
        kisiselSessizAktif
          ? `Kişisel sessiz saat (${kisiselSessizBaslangic}–${kisiselSessizBitis}) kaydedildi.`
          : 'Kişisel sessiz saat kapatıldı.'
      );
    } catch (e: any) {
      setKisiselSessizHata(e?.message ?? 'Sessiz saat ayarı kaydedilemedi.');
    } finally {
      setKisiselSessizKaydediliyor(false);
    }
  };

  useEffect(() => {
    void bekleyenKuyrukSayisiGetir().then(setBekleyenKuyrukSayisi);
    const abonelikTemizle = kuyrukDinleyicisiEkle(setBekleyenKuyrukSayisi);

    const senkronizeEt = async () => {
      try {
        const sonuc = await kuyruguBosalt();
        setBekleyenKuyrukSayisi(sonuc.kalan);
        if (sonuc.kalan > 0) {
          setCevrimdisiMi(true);
        }
        if (sonuc.gonderilen > 0 && kullanici) {
          await verileriYukle(kullanici);
          setCevrimdisiMi(false);
          setDurumNotu('Senkronize edildi');
        } else if (sonuc.kalan === 0 && kullanici && cevrimdisiMi) {
          await verileriYukle(kullanici);
          setCevrimdisiMi(false);
          setDurumNotu('Senkronize edildi');
        }
      } catch (err) {
        console.warn('[App] Senkronizasyon denemesi hatası:', err);
        setCevrimdisiMi(true);
      }
    };

    void senkronizeEt();

    const appStateAbonelik = AppState.addEventListener('change', (durum) => {
      if (durum === 'active') {
        void senkronizeEt();
      }
    });

    const tekrarTimer =
      cevrimdisiMi || bekleyenKuyrukSayisi > 0
        ? setInterval(() => {
            void senkronizeEt();
          }, 8000)
        : null;

    return () => {
      abonelikTemizle();
      appStateAbonelik.remove();
      if (tekrarTimer) clearInterval(tekrarTimer);
    };
  }, [kullanici, verileriYukle, cevrimdisiMi, bekleyenKuyrukSayisi]);

  useEffect(() => {
    if (!kullanici) return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let yeniKopruTalebiGeldi = false;

    const tetikleYenile = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        const toastGoster = yeniKopruTalebiGeldi;
        yeniKopruTalebiGeldi = false;
        void verileriYukle(kullanici)
          .then(() => {
            if (toastGoster) {
              setDurumNotu('Yeni panel köprü talebi geldi');
            }
          })
          .catch((err) => {
            console.warn('[Realtime] Veri yenileme hatası:', err);
          });
      }, 600);
    };

    const kanal = supabase
      .channel('aksiyon-agi-canli')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_kopruleri' },
        (payload: any) => {
          if (
            payload?.eventType === 'INSERT' &&
            payload?.new?.durum === 'beklemede'
          ) {
            const hedefId = String(payload.new.hedef_panel_id ?? '');
            const yoneticiHedefMi = panellerRef.current.some(
              (p) => p.id === hedefId && panelYoneticiMi(p.rol)
            );
            if (yoneticiHedefMi) {
              yeniKopruTalebiGeldi = true;
            }
          }
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_uyelikleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kartlar' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_katilim_notlari' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_ekleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_katilimcilari' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kart_alt_maddeleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_connections' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'panel_davet_talepleri' },
        () => {
          tetikleYenile();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_cards' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_notes' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'personal_groups' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'private_card_attachments' },
        () => {
          void bireyselVerileriYukle();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setCevrimdisiMi((onceki) => {
            if (onceki) {
              setDurumNotu('Senkronize edildi');
            }
            return false;
          });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setCevrimdisiMi(true);
        }
      });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      void supabase.removeChannel(kanal);
    };
  }, [kullanici, verileriYukle]);

  useEffect(() => {
    if (seciliPanelFiltresi) {
      void zamanliTetikleyicileriTetikle(seciliPanelFiltresi);
    }
  }, [seciliPanelFiltresi]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const sessionUser = data.session?.user;
      if (!sessionUser) return;
      try {
        setYukleniyor(true);
        await profiliHazirlaVeYukle(sessionUser.id, telefon, adSoyad);
      } catch (e: any) {
        setDurumNotu('Oturum yüklenemedi: ' + (e?.message ?? String(e)));
      } finally {
        setYukleniyor(false);
      }
    });
  }, []);

  useEffect(() => {
    bildirimIsleyiciyiKur();
    void androidKanallariniHazirla();

    Notifications.getLastNotificationResponseAsync()
      .then((yanit) => {
        const { kartId, izoleKartId } = bildirimdenHedefAl(yanit);
        if (kartId) {
          setBekleyenBildirimKartId(kartId);
        } else if (izoleKartId) {
          setBekleyenBildirimIzoleKartId(izoleKartId);
        }
      })
      .catch(() => {});

    const yanitAboneligi = Notifications.addNotificationResponseReceivedListener((yanit) => {
      const { kartId, izoleKartId } = bildirimdenHedefAl(yanit);
      if (kartId) {
        setAktifSekme('gelenler');
        setBekleyenBildirimKartId(kartId);
      } else if (izoleKartId) {
        setGorunumModu('bireysel');
        setAktifSekme('gelenler');
        setBekleyenBildirimIzoleKartId(izoleKartId);
      }
    });

    return () => {
      yanitAboneligi.remove();
    };
  }, []);

  useEffect(() => {
    if (!kullanici) return;
    let iptal = false;

    kullaniciPushTokeniniKaydet().then((token) => {
      if (!iptal) {
        if (token) {
          aktifPushTokenRef.current = token;
        }
        setBildirimDurumu(bildirimTeshisDurumuGetir());
      }
    });

    return () => {
      iptal = true;
    };
  }, [kullanici?.id]);

  useEffect(() => {
    if (!kullanici || !bekleyenBildirimKartId) return;
    if (kartlar.some((k) => k.id === bekleyenBildirimKartId)) {
      setAktifSekme('gelenler');
      setDetayKartId(bekleyenBildirimKartId);
      setBekleyenBildirimKartId(null);
    }
  }, [kullanici, kartlar, bekleyenBildirimKartId]);

  useEffect(() => {
    if (!kullanici || !bekleyenBildirimIzoleKartId) return;
    if (izoleKartlar.some((k) => k.id === bekleyenBildirimIzoleKartId)) {
      setGorunumModu('bireysel');
      setAktifSekme('gelenler');
      setDetayIzoleKartId(bekleyenBildirimIzoleKartId);
      setBekleyenBildirimIzoleKartId(null);
    }
  }, [kullanici, izoleKartlar, bekleyenBildirimIzoleKartId]);

  const modPanelleri = useMemo(() => {
    if (gorunumModu === 'bireysel') {
      return paneller.filter((p) => p.tip === 'kisisel');
    }
    return paneller.filter((p) => p.tip !== 'kisisel');
  }, [paneller, gorunumModu]);

  const modKartlari = useMemo(() => {
    const panelIdKumesi = new Set(modPanelleri.map((p) => p.id));
    return kartlar.filter((k) => panelIdKumesi.has(k.panel_id));
  }, [kartlar, modPanelleri]);

  useEffect(() => {
    if (!kullanici || aktifSekme !== 'gecmis') return;
    void verileriYukle(kullanici);
  }, [aktifSekme, kullanici, verileriYukle]);

  const uyeAcikIsSayilari = useMemo(() => {
    const harita: Record<string, number> = {};
    for (const k of kartlar) {
      if (
        k.durum === 'tamamlandi' ||
        k.durum === 'gecersiz_kilindi' ||
        k.durum === 'arsivlendi'
      ) {
        continue;
      }
      if (!k.panel_id || !k.hedef_kullanici_id) continue;
      const anahtar = `${k.panel_id}:${k.hedef_kullanici_id}`;
      harita[anahtar] = (harita[anahtar] ?? 0) + 1;
    }
    return harita;
  }, [kartlar]);

  const modHareketleri = useMemo(() => {
    const kartIdKumesi = new Set(modKartlari.map((k) => k.id));
    const mevcutHareketler = hareketler.filter((h) =>
      kartIdKumesi.has(h.kart_id)
    );

    const olusturmaHareketiVar = new Set(
      mevcutHareketler
        .filter((h) => h.aksiyon_etiketi === 'kart_olusturuldu')
        .map((h) => h.kart_id)
    );
    const tamamlanmaHareketiVar = new Set(
      mevcutHareketler
        .filter((h) => h.aksiyon_etiketi === 'tamamlandi')
        .map((h) => h.kart_id)
    );

    const birlesik: HareketKaydi[] = [...mevcutHareketler];

    for (const k of modKartlari) {
      if (!olusturmaHareketiVar.has(k.id)) {
        birlesik.push({
          id: `kart-olusturma-${k.id}`,
          kart_id: k.id,
          yapan_kullanici_id: k.gonderen_kullanici_id,
          aksiyon_etiketi: 'kart_olusturuldu',
          aciklama_notu: `Kart oluşturuldu: ${k.baslik}`,
          karsi_onay_durumu: 'gerekmiyor',
          olusturulma_tarihi: k.olusturulma_tarihi,
        });
      }
      if (k.durum === 'tamamlandi' && !tamamlanmaHareketiVar.has(k.id)) {
        birlesik.push({
          id: `kart-tamamlanma-${k.id}`,
          kart_id: k.id,
          yapan_kullanici_id: k.hedef_kullanici_id ?? k.gonderen_kullanici_id,
          aksiyon_etiketi: 'tamamlandi',
          aciklama_notu: `Kart tamamlandı: ${k.baslik}`,
          karsi_onay_durumu: 'gerekmiyor',
          olusturulma_tarihi: k.kapanis_tarihi ?? k.olusturulma_tarihi,
        });
      }
    }

    if (gorunumModu === 'bireysel') {
      for (const izole of izoleKartlar) {
        birlesik.push({
          id: `izole-olusturma-${izole.id}`,
          kart_id: izole.id,
          yapan_kullanici_id: null,
          aksiyon_etiketi: 'kart_olusturuldu',
          aciklama_notu: `İzole kart oluşturuldu: ${izole.title}`,
          karsi_onay_durumu: 'gerekmiyor',
          olusturulma_tarihi: izole.created_at,
        });
        if (izole.status === 'completed' && izole.completed_at) {
          birlesik.push({
            id: `izole-tamamlanma-${izole.id}`,
            kart_id: izole.id,
            yapan_kullanici_id: null,
            aksiyon_etiketi: 'tamamlandi',
            aciklama_notu: `İzole kart tamamlandı: ${izole.title}`,
            karsi_onay_durumu: 'gerekmiyor',
            olusturulma_tarihi: izole.completed_at,
          });
        }
      }
    }

    return birlesik.sort(
      (a, b) =>
        new Date(b.olusturulma_tarihi).getTime() -
        new Date(a.olusturulma_tarihi).getTime()
    );
  }, [hareketler, modKartlari, gorunumModu, izoleKartlar]);

  const {
    bireyselBekleyenSayisi,
    kurumsalBekleyenSayisi,
    bireyselAcilVarMi,
    kurumsalAcilVarMi,
  } = useMemo(() => {
    const bireyselPanelIdleri = new Set(
      paneller.filter((p) => p.tip === 'kisisel').map((p) => p.id)
    );
    const kurumsalPanelIdleri = new Set(
      paneller.filter((p) => p.tip !== 'kisisel').map((p) => p.id)
    );

    const acikKartlar = kartlar.filter(
      (k) =>
        k.durum !== 'tamamlandi' &&
        k.durum !== 'gecersiz_kilindi' &&
        k.durum !== 'arsivlendi'
    );

    const bireyselAcikKartlar = acikKartlar.filter((k) =>
      bireyselPanelIdleri.has(k.panel_id)
    );
    const kurumsalAcikKartlar = acikKartlar.filter((k) =>
      kurumsalPanelIdleri.has(k.panel_id)
    );

    const bekleyenKopruToplam = Object.values(bekleyenKopruSayilari).reduce(
      (t, s) => t + s,
      0
    );

    const bireyselAcikIzoleSayisi = izoleKartlar.filter(
      (i) => i.status !== 'completed'
    ).length;

    return {
      bireyselBekleyenSayisi:
        bireyselAcikKartlar.length +
        bireyselAcikIzoleSayisi +
        bireyselBaglantilar.incomingPending.length,
      kurumsalBekleyenSayisi:
        kurumsalAcikKartlar.length +
        bekleyenKopruToplam +
        gelenPanelDavetleri.length,
      bireyselAcilVarMi:
        bireyselAcikKartlar.some((k) => k.acil_mi === true) ||
        izoleKartlar.some(
          (i) => i.status !== 'completed' && i.acil_mi === true
        ),
      kurumsalAcilVarMi: kurumsalAcikKartlar.some((k) => k.acil_mi === true),
    };
  }, [
    paneller,
    kartlar,
    izoleKartlar,
    bireyselBaglantilar.incomingPending.length,
    bekleyenKopruSayilari,
    gelenPanelDavetleri.length,
  ]);

  useEffect(() => {
    if (
      seciliPanelFiltresi &&
      !modPanelleri.some((p) => p.id === seciliPanelFiltresi)
    ) {
      setSeciliPanelFiltresi(null);
    }
  }, [modPanelleri, seciliPanelFiltresi]);

  const seciliDetayKart = useMemo(
    () => (detayKartId ? kartlar.find((k) => k.id === detayKartId) ?? null : null),
    [detayKartId, kartlar]
  );

  useEffect(() => {
    let iptal = false;
    if (!seciliDetayKart) {
      setSeciliKartKopruPanelleri([]);
      return;
    }
    const kaynakPanel = paneller.find((p) => p.id === seciliDetayKart.panel_id);
    if (!kaynakPanel || kaynakPanel.tip === 'kisisel') {
      setSeciliKartKopruPanelleri([]);
      return;
    }
    void panelKopruleriniGetir(kaynakPanel.id)
      .then((kopruler) => {
        if (iptal) return;
        const onaylilar = kopruler.filter((kp) => kp.durum === 'aktif');
        const hedefler: PanelGorunumu[] = onaylilar.map((kp) => {
          const hedefId =
            kp.kaynakPanelId === kaynakPanel.id
              ? kp.hedefPanelId
              : kp.kaynakPanelId;
          const mevcut = paneller.find((p) => p.id === hedefId);
          if (mevcut) return mevcut;
          return {
            ...kaynakPanel,
            id: hedefId,
            ad: kp.aciklama?.trim() || 'Bağlı Panel',
          };
        });
        setSeciliKartKopruPanelleri(hedefler);
      })
      .catch((err) => {
        if (!iptal) {
          console.warn('[App] Köprü panelleri yüklenemedi:', err);
          setSeciliKartKopruPanelleri([]);
        }
      });
    return () => {
      iptal = true;
    };
  }, [seciliDetayKart?.id, seciliDetayKart?.panel_id, paneller]);

  const seciliDetayIzoleKart = useMemo(
    () =>
      detayIzoleKartId
        ? izoleKartlar.find((k) => k.id === detayIzoleKartId) ?? null
        : null,
    [detayIzoleKartId, izoleKartlar]
  );

  const gorunumModuDegistir = () => {
    setAkisAramaAcik(false);
    setAkisAramaMetni('');
    setGorunumModu((onceki) => {
      const indeks = MOD_SIRASI.indexOf(onceki);
      return MOD_SIRASI[(indeks + 1) % MOD_SIRASI.length];
    });
  };

  const canliGirisYap = async () => {
    const adKontrol = gercekAdSoyadDogrula(adSoyad);
    if (!adKontrol.gecerli) {
      return setDurumNotu(adKontrol.hata ?? 'Lütfen geçerli Ad Soyad girin.');
    }
    const temizTel = telefon.trim();
    const temizKod = girisKodu.trim();
    if (!temizTel) return setDurumNotu('Lütfen telefon numaranı gir.');
    if (temizKod.length < 6) {
      return setDurumNotu('Giriş kodu en az 6 karakter olmalı (örnek: 123456).');
    }

    setYukleniyor(true);
    setDurumNotu('Kimlik doğrulanıyor...');
    try {
      const sonuc = await telefonIleGirisVeyaKayit(
        telefonToDevEmail(temizTel),
        temizKod
      );
      if (sonuc.onayBekliyor || !sonuc.user) {
        setDurumNotu(
          'Hesap oluşturuldu ancak doğrulama tamamlanmadı. Lütfen tekrar dene veya destekle iletişime geç.'
        );
        return;
      }
      await profiliHazirlaVeYukle(sonuc.user.id, temizTel, adKontrol.temiz);
      setDurumNotu('');
    } catch (e: any) {
      setDurumNotu('Bağlantı hatası: ' + (e?.message ?? String(e)));
    } finally {
      setYukleniyor(false);
    }
  };

  const profilAdiniKaydet = async () => {
    if (!kullanici) return;
    const kontrol = gercekAdSoyadDogrula(profilAdGirdisi);
    if (!kontrol.gecerli) {
      setProfilAdHatasi(kontrol.hata ?? 'Lütfen geçerli Ad Soyad girin.');
      return;
    }

    setProfilAdKaydediliyor(true);
    setProfilAdHatasi('');
    try {
      const guncel = await kullaniciAdSoyadGuncelle(
        kullanici.id,
        kontrol.temiz
      );
      setKullanici(guncel);
      setKullaniciAdlari((onceki) => ({
        ...onceki,
        [guncel.id]: guncel.ad_soyad,
      }));
      setProfilAdDuzenleniyor(false);
      setDurumNotu('Ad Soyad güncellendi.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setProfilAdHatasi(e?.message ?? 'Ad Soyad güncellenemedi.');
    } finally {
      setProfilAdKaydediliyor(false);
    }
  };

  const cikisYap = async () => {
    await kullaniciPushTokeniniSil(aktifPushTokenRef.current);
    aktifPushTokenRef.current = null;
    setBekleyenBildirimKartId(null);
    setBekleyenBildirimIzoleKartId(null);
    setAkisAramaAcik(false);
    setAkisAramaMetni('');
    await supabase.auth.signOut();
    setHesapModaliAcik(false);
    setTaniLogSayisi(0);
    setOnboardingAcik(false);
    setKullanici(null);
    setPaneller([]);
    setKartlar([]);
    setHareketler([]);
    setKullaniciAdlari({});
    setPanelEtiketleri({});
    setYeniPanelId('');
    setSeciliPanelFiltresi(null);
    setAktifSekme('gelenler');
    setGorunumModu('bireysel');
    setKartYonFiltresi('tumu');
    setYeniKartAcikMi(false);
    setYeniPanelModalAcik(false);
    setKatilModalAcik(false);
    setUyelerModaliPaneli(null);
    setAyarlarModaliPaneli(null);
    setKopruModaliPaneli(null);
    setIbanModaliPaneli(null);
    setDavetModaliPaneli(null);
    setSessizModaliPaneli(null);
    setBekleyenDavetKodu(null);
    setDetayKartId(null);
    setDetayIzoleKartId(null);
    setBireyselBaglantilar({
      accepted: [],
      incomingPending: [],
      outgoingPending: [],
    });
    setIzoleKartlar([]);
    setPersonalGroups([]);
    setSeciliKartKopruPanelleri([]);
    setCemberModalAcik(false);
    setKisiselDavetModalAcik(false);
    setBekleyenKisiselDavetKodu(null);
    setKisiselQrTarayiciAcik(false);
    setSeciliGizlilikBaglanti(null);
    gizlilikCemberModaldanAcildiMiRef.current = false;
    setProfilAdDuzenleniyor(false);
    setProfilAdGirdisi('');
    setProfilAdHatasi('');
    setKisiselSessizAktif(false);
    setKisiselSessizHata('');
    setBekleyenKuyrukSayisi(0);
    setCevrimdisiMi(false);
    setBekleyenKopruSayilari({});
    setGelenPanelDavetleri([]);
    setYanitlananDavetId(null);
    setVeriYuklemeHatasi(null);
    setAkisSegmenti('aktif');
    setPanelYasamModalPaneli(null);
    setPanelYasamKontrolSonucu(null);
    setArsivPaneller([]);
    setBildirimDurumu({
      aktifMi: false,
      etiket: 'Kontrol Edilmedi',
      sebep: 'Push token durumu henüz kontrol edilmedi.',
      guncellenmeZamani: 0,
      tokenOzet: null,
      sonGonderimDurumu: null,
    });
    setBildirimYenileniyor(false);
    setTestPushGonderiliyor(false);
    setTestPushSonucu(null);
    bagliAdOnbelleginiSifirla();
    void AsyncStorage.removeItem('aksiyon_agi_bagli_adlar_v1');
    void AsyncStorage.getAllKeys()
      .then((anahtarlar) => {
        const uyeAnahtarlari = anahtarlar.filter((k) =>
          k.startsWith('aksiyon_agi_panel_uyeleri_')
        );
        if (uyeAnahtarlari.length > 0) {
          return AsyncStorage.multiRemove(uyeAnahtarlari);
        }
      })
      .catch((err) => {
        console.warn('[App] Panel üye önbelleği temizlenemedi:', err);
      });
    void kuyruguTemizle();
    setDurumNotu('');
  };

  const yenile = async () => {
    if (!kullanici) return;
    setYenileniyor(true);
    try {
      const kuyrukSonuc = await kuyruguBosalt();
      setBekleyenKuyrukSayisi(kuyrukSonuc.kalan);
      await verileriYukle(kullanici);
      if (kuyrukSonuc.gonderilen > 0) {
        setDurumNotu('Senkronize edildi');
      }
    } catch (e: unknown) {
      const mesaj = kullaniciDostuHataMesaji(e, 'Veriler yüklenemedi.');
      if (agBaglantisiHatasiMi(e)) {
        setCevrimdisiMi(true);
      }
      setVeriYuklemeHatasi(mesaj);
      setDurumNotu(mesaj);
    } finally {
      setYenileniyor(false);
    }
  };

  const kartIslemYap = async (kart: KartKaydi) => {
    if (!kullanici || kart.durum === 'tamamlandi') return;
    if (karsiTarafOnayiBekleniyorMu(kart, kullanici.id, hareketler)) {
      return setDurumNotu('Bu kartta karşı tarafın onayı bekleniyor.');
    }
    setIslemdekiKartId(kart.id);
    try {
      const adimSonucu = await kartDurumuIlerlet(kart, kullanici.id);
      const kartPaneli = paneller.find((p) => p.id === kart.panel_id);
      const bireyselKartPaneliMi = kartPaneli?.tip === 'kisisel';
      const karsiTarafId =
        kart.gonderen_kullanici_id && kart.gonderen_kullanici_id !== kullanici.id
          ? kart.gonderen_kullanici_id
          : kart.hedef_kullanici_id && kart.hedef_kullanici_id !== kullanici.id
          ? kart.hedef_kullanici_id
          : null;

      void olayBildirimiTetikle({
        hedefKullaniciIdleri: karsiTarafId ? [karsiTarafId] : null,
        panelId: kart.panel_id,
        baslik:
          adimSonucu === 'teyit_istendi'
            ? `${bireyselKartPaneliMi ? 'Yanıt Bekleniyor' : 'Teyit Bekleniyor'}: ${kart.baslik}`
            : `Onaylandı: ${kart.baslik}`,
        mesaj:
          adimSonucu === 'teyit_istendi'
            ? bireyselKartPaneliMi
              ? `${kullanici.ad_soyad} için onay bekleniyor.`
              : `${kullanici.ad_soyad} ödeme veya işlem teyidi bekliyor.`
            : `${kullanici.ad_soyad} kartı onaylayıp tamamladı.`,
        acilMi: Boolean(kart.acil_mi),
        kartId: kart.id,
        tip: adimSonucu === 'teyit_istendi' ? 'teyit_istendi' : 'kart_onaylandi',
      });

      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('İşlem hatası: ' + (e?.message ?? String(e)));
    } finally {
      setIslemdekiKartId(null);
    }
  };

  const duzeltmeKaydiAc = async (kart: KartKaydi) => {
    if (!kullanici) return;
    setIslemdekiKartId(kart.id);
    try {
      await kartDuzeltmeAc(kart, kullanici.id);
      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('Düzeltme hatası: ' + (e?.message ?? String(e)));
    } finally {
      setIslemdekiKartId(null);
    }
  };

  const yeniPanelKaydet = async (girdi: YeniPanelGirdisi) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      const olusanPanel = await yeniPanelEkle(girdi, kullanici.id);
      setPaneller((onceki) => [
        olusanPanel,
        ...onceki.filter((p) => p.id !== olusanPanel.id),
      ]);
      setYeniPanelModalAcik(false);
      setYeniPanelId(olusanPanel.id);
      setDurumNotu(
        `"${olusanPanel.ad}" açıldı • Kod: ${olusanPanel.panel_kodu}`
      );
      await verileriYukle(kullanici);
    } finally {
      setYukleniyor(false);
    }
  };

  const kodaGorePaneleKatil = async (girdi: PaneleKatilGirdisi) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      const panelAdi = await kodaGoreKatilRpc(girdi);
      setKatilModalAcik(false);
      setBekleyenDavetKodu(null);
      setDurumNotu(`"${panelAdi}" paneline katıldın.`);
      await verileriYukle(kullanici);
    } finally {
      setYukleniyor(false);
    }
  };

  const sureliDavetIlePaneleKatil = async (
    davetKodu: string,
    sapkaEtiketi: string
  ) => {
    if (!kullanici) return;
    setYukleniyor(true);
    try {
      const sonuc = await sureliDavetIleKatilRpc(davetKodu, sapkaEtiketi);
      setKatilModalAcik(false);
      setBekleyenDavetKodu(null);
      setDurumNotu(
        sonuc.zatenUyeydi
          ? `"${sonuc.panelAdi}" panelinin zaten üyesisin.`
          : `"${sonuc.panelAdi}" paneline süreli davet ile katıldın.`
      );
      await verileriYukle(kullanici);
    } finally {
      setYukleniyor(false);
    }
  };

  useEffect(() => {
    const urlIsle = (url: string | null) => {
      if (!url) return;
      const kod = davetKoduAyristir(url);
      if (url.toLowerCase().includes('kisi-davet') || kisiselDavetKoduMu(kod)) {
        if (!kod) return;
        setBekleyenKisiselDavetKodu(kod);
        if (kullanici) {
          setGorunumModu('bireysel');
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }
        return;
      }

      if (!url.toLowerCase().includes('davet')) return;
      if (!kod) return;
      setBekleyenDavetKodu(kod);
      if (kullanici) {
        setKatilModalAcik(true);
      }
    };

    Linking.getInitialURL().then(urlIsle).catch(() => {});
    const abonelik = Linking.addEventListener('url', ({ url }) => {
      urlIsle(url);
    });
    return () => {
      abonelik.remove();
    };
  }, [kullanici]);

  useEffect(() => {
    if (kullanici && bekleyenDavetKodu && !katilModalAcik) {
      setKatilModalAcik(true);
    }
  }, [kullanici, bekleyenDavetKodu, katilModalAcik]);

  useEffect(() => {
    if (
      kullanici &&
      bekleyenKisiselDavetKodu &&
      !kisiselDavetModalAcik &&
      !kisiselQrTarayiciAcik
    ) {
      setGorunumModu('bireysel');
      setKisiselDavetSekme('kullan');
      setKisiselDavetModalAcik(true);
    }
  }, [
    kullanici,
    bekleyenKisiselDavetKodu,
    kisiselDavetModalAcik,
    kisiselQrTarayiciAcik,
  ]);

  const panelKoduPaylas = async (panel: PanelGorunumu) => {
    try {
      await Share.share({
        message: `Aksiyon Ağı "${panel.ad}" paneline katıl!\nPanel Kodu: ${panel.panel_kodu}`,
      });
    } catch (err) {
      if (__DEV__) {
        console.warn('[App] Panel kodu paylaşımı iptal edildi veya başarısız:', err);
      }
      setDurumNotu(`Panel Kodu: ${panel.panel_kodu}`);
    }
  };

  const panelKaldirVeyaArsivleBaslat = async (panel: PanelGorunumu) => {
    setPanelYasamModalPaneli(panel);
    setPanelYasamKontrolSonucu(null);
    setPanelYasamYukleniyor(true);
    try {
      const sonuc = await panelYasamDongusuIslem(panel.id, 'durum_kontrol');
      setPanelYasamKontrolSonucu(sonuc);
    } catch (e: any) {
      setPanelYasamModalPaneli(null);
      setDurumNotu('Panel durumu kontrol edilemedi: ' + (e?.message ?? String(e)));
    } finally {
      setPanelYasamYukleniyor(false);
    }
  };

  const panelYasamOnayla = async () => {
    if (!panelYasamModalPaneli || !panelYasamKontrolSonucu || !kullanici) return;
    const islem = panelYasamKontrolSonucu.kalici_silinebilir_mi
      ? 'sil'
      : 'arsivle';
    setPanelYasamYukleniyor(true);
    try {
      await panelYasamDongusuIslem(panelYasamModalPaneli.id, islem);
      const kaldirilanId = panelYasamModalPaneli.id;
      const kaldirilanAd = panelYasamModalPaneli.ad;
      setPaneller((onceki) => onceki.filter((p) => p.id !== kaldirilanId));
      setPanelYasamModalPaneli(null);
      setPanelYasamKontrolSonucu(null);
      setDurumNotu(
        islem === 'sil'
          ? `"${kaldirilanAd}" kalıcı olarak silindi.`
          : `"${kaldirilanAd}" arşive kaldırıldı.`
      );
      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('İşlem hatası: ' + (e?.message ?? String(e)));
    } finally {
      setPanelYasamYukleniyor(false);
    }
  };

  const arsivPanelGeriAc = async (panel: ArsivPanelKaydi) => {
    if (!kullanici) return;
    setArsivYukleniyor(true);
    try {
      await panelYasamDongusuIslem(panel.id, 'geri_ac');
      setArsivPaneller((onceki) => onceki.filter((p) => p.id !== panel.id));
      setDurumNotu(`"${panel.ad}" arşivden geri açıldı.`);
      await verileriYukle(kullanici);
    } catch (e: any) {
      setDurumNotu('Arşivden açılamadı: ' + (e?.message ?? String(e)));
    } finally {
      setArsivYukleniyor(false);
    }
  };

  const yeniKartModaliniAc = () => {
    if (gorunumModu === 'kurumsal' && modPanelleri.length === 0) {
      setDurumNotu('Kurumsal kart oluşturmak için önce bir kurumsal panel kurun.');
      setYeniPanelModalAcik(true);
      return;
    }
    const hedefListe = modPanelleri;
    if (hedefListe.length === 0) {
      setYeniPanelModalAcik(true);
      return;
    }
    if (
      seciliPanelFiltresi &&
      hedefListe.some((p) => p.id === seciliPanelFiltresi)
    ) {
      setYeniPanelId(seciliPanelFiltresi);
    } else {
      setYeniPanelId((onceki) =>
        hedefListe.some((p) => p.id === onceki)
          ? onceki
          : hedefListe[0]?.id ?? ''
      );
    }
    setYeniKartAcikMi(true);
  };

  const sekmeBasligi = !kullanici
    ? 'Aksiyon Ağı'
    : aktifSekme === 'gelenler'
    ? 'Akış'
    : aktifSekme === 'paneller'
    ? gorunumModu === 'bireysel'
      ? 'Çemberim'
      : 'Panellerim'
    : aktifSekme === 'ozet'
    ? gorunumModu === 'bireysel'
      ? 'Kişisel Özet'
      : 'Kurumsal Özet'
    : 'Geçmiş';

  const modEtiketi = MOD_BILGILERI[gorunumModu].baslikEtiket;
  const altBaslikMetni = !kullanici
    ? 'Sıfır Sohbet • Net Aksiyon'
    : `${modEtiketi} ${
        aktifSekme === 'gelenler'
          ? 'Akış'
          : aktifSekme === 'paneller'
          ? 'Görünüm'
          : aktifSekme === 'ozet'
          ? 'Özet'
          : 'Kayıtları'
      }`;

  const kartModaliPanelleri = modPanelleri;

  const saltOkunurDenetimMi = useMemo(() => {
    if (!kullanici) return false;
    if (seciliPanelFiltresi) {
      const p = paneller.find((x) => x.id === seciliPanelFiltresi);
      return p?.rol === 'mali_musavir_denetci';
    }
    return (
      paneller.length > 0 &&
      paneller.every((p) => p.rol === 'mali_musavir_denetci')
    );
  }, [kullanici, seciliPanelFiltresi, paneller]);

  return (
    <SafeAreaView style={styles.kapsayici}>
      <StatusBar barStyle={tema.koyuMu ? 'light-content' : 'dark-content'} />
      <YasayanAtmosferArkaPlan tema={tema} />

      <BlurTargetView ref={blurTargetRef} style={styles.blurHedefKapsayici}>
        <View style={styles.ustBar}>
          <View
            style={[
              styles.ustSol,
              { flexDirection: 'row', alignItems: 'center', gap: 10 },
            ]}
          >
            {kullanici && aktifSekme === 'gecmis' ? (
              <TouchableOpacity
                style={styles.avatarButon}
                activeOpacity={0.8}
                onPress={() => setAktifSekme('gelenler')}
              >
                <Ionicons name="chevron-back" size={18} color={tema.metin} />
              </TouchableOpacity>
            ) : null}
            <View style={{ flex: 1 }}>
              <Text style={styles.ekranBaslik} numberOfLines={1}>
                {sekmeBasligi}
              </Text>
              <View style={styles.modAltSatir}>
                <View style={styles.modNokta} />
                <Text style={styles.modAltYazi} numberOfLines={1}>
                  {altBaslikMetni}
                </Text>
              </View>
            </View>
          </View>

          {kullanici ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              {aktifSekme === 'gelenler' ? (
                <TouchableOpacity
                  style={[
                    styles.avatarButon,
                    (akisAramaAcik || akisAramaMetni.trim().length > 0) && {
                      borderColor: tema.vurgu,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={() => setAkisAramaAcik((o) => !o)}
                >
                  <Ionicons
                    name="search-outline"
                    size={17}
                    color={
                      akisAramaAcik || akisAramaMetni.trim().length > 0
                        ? tema.vurgu
                        : tema.metin
                    }
                  />
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.avatarButon,
                  {
                    backgroundColor: tema.vurguYumusak,
                    borderColor: tema.vurgu,
                  },
                ]}
                activeOpacity={0.8}
                onPress={() => setHesapModaliAcik(true)}
              >
                <Text style={[styles.avatarYazi, { color: tema.metin }]}>
                  {basHarfleriBul(kullanici.ad_soyad)}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {!kullanici ? (
          <GirisEkrani
            adSoyad={adSoyad}
            setAdSoyad={setAdSoyad}
            telefon={telefon}
            setTelefon={setTelefon}
            girisKodu={girisKodu}
            setGirisKodu={setGirisKodu}
            yukleniyor={yukleniyor}
            durumNotu={durumNotu}
            tema={tema}
            styles={styles}
            onGirisYap={canliGirisYap}
          />
        ) : (
          <ScrollView
            style={{ flex: 1, backgroundColor: tema.zemin }}
            contentContainerStyle={styles.icerikKutu}
            showsVerticalScrollIndicator={false}
            overScrollMode="never"
            refreshControl={
              <RefreshControl
                refreshing={yenileniyor}
                onRefresh={yenile}
                tintColor={tema.vurgu}
              />
            }
          >
            {saltOkunurDenetimMi ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  alignSelf: 'flex-start',
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: tema.uyariYumusak,
                  marginBottom: 10,
                }}
              >
                <Ionicons name="eye-outline" size={14} color={tema.uyari} />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.uyari,
                  }}
                >
                  Salt-Okunur Denetim
                </Text>
              </View>
            ) : null}

            {cevrimdisiMi || bekleyenKuyrukSayisi > 0 ? (
              <View
                style={{
                  alignSelf: 'center',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: tema.uyari,
                  backgroundColor: tema.uyariYumusak,
                  marginBottom: 10,
                }}
              >
                <Ionicons
                  name={
                    cevrimdisiMi
                      ? 'cloud-offline-outline'
                      : 'cloud-upload-outline'
                  }
                  size={14}
                  color={tema.uyari}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.uyari,
                  }}
                >
                  {cevrimdisiMi && bekleyenKuyrukSayisi > 0
                    ? `Çevrimdışı · ${bekleyenKuyrukSayisi} işlem kuyrukta`
                    : cevrimdisiMi
                    ? 'Çevrimdışı · Bağlantı bekleniyor'
                    : `Senkronize ediliyor · ${bekleyenKuyrukSayisi} işlem kuyrukta`}
                </Text>
              </View>
            ) : null}

            {aktifSekme === 'gelenler' && (
              <KartlarSekmesi
                kullanici={kullanici}
                kartlar={modKartlari}
                paneller={modPanelleri}
                kullaniciAdlari={kullaniciAdlari}
                panelEtiketleri={panelEtiketleri}
                gorunumModu={gorunumModu}
                kartYonFiltresi={kartYonFiltresi}
                setKartYonFiltresi={setKartYonFiltresi}
                seciliPanelFiltresi={seciliPanelFiltresi}
                setSeciliPanelFiltresi={setSeciliPanelFiltresi}
                tema={tema}
                styles={styles}
                onKartDetayAc={(kart) => setDetayKartId(kart.id)}
                onYeniPanelAc={() => setYeniPanelModalAcik(true)}
                onModSifirla={() =>
                  setGorunumModu(
                    gorunumModu === 'kurumsal' ? 'bireysel' : 'kurumsal'
                  )
                }
                izoleKartlar={izoleKartlar}
                hata={veriYuklemeHatasi}
                akisSegmenti={akisSegmenti}
                setAkisSegmenti={setAkisSegmenti}
                onTekrarDene={() => void yenile()}
                onIzoleKartDetayAc={(izole) => setDetayIzoleKartId(izole.id)}
                aktifAuthUserId={kullanici.auth_user_id}
                onayliEsAdi={
                  bireyselBaglantilar?.accepted?.find(
                    (c) => c?.connection?.relation_type === 'spouse'
                  )?.otherFullName ?? null
                }
                aramaAcik={akisAramaAcik}
                aramaMetni={akisAramaMetni}
                setAramaMetni={setAkisAramaMetni}
                onAramaKapat={() => {
                  setAkisAramaAcik(false);
                  setAkisAramaMetni('');
                }}
                yukleniyor={yukleniyor}
                gelenPanelDavetleri={gelenPanelDavetleri}
                yanitlananDavetId={yanitlananDavetId}
                onPanelDavetYanitla={(talepId, karar) => {
                  void panelDavetYanitla(talepId, karar);
                }}
              />
            )}

            {aktifSekme === 'paneller' &&
              (gorunumModu === 'bireysel' ? (
                <PersonalConnectionsPanel
                  tema={tema}
                  styles={styles}
                  refreshKey={cemberRefreshKey}
                  onOpenPrivacy={(baglanti) => {
                    gizlilikCemberModaldanAcildiMiRef.current = false;
                    setSeciliGizlilikBaglanti(baglanti);
                  }}
                  onOpenInviteCreate={() => {
                    setKisiselDavetSekme('olustur');
                    setKisiselDavetModalAcik(true);
                  }}
                  onOpenInviteRedeem={() => {
                    setKisiselDavetSekme('kullan');
                    setKisiselDavetModalAcik(true);
                  }}
                  onChanged={() => {
                    void bireyselVerileriYukle();
                  }}
                />
              ) : (
                <PanellerSekmesi
                  paneller={modPanelleri}
                  kartlar={modKartlari}
                  gorunumModu={gorunumModu}
                  tema={tema}
                  styles={styles}
                  blurTargetRef={blurTargetRef}
                  hata={veriYuklemeHatasi}
                  onTekrarDene={() => void yenile()}
                  onYeniPanelAc={() => setYeniPanelModalAcik(true)}
                  onKodIleKatilAc={() => setKatilModalAcik(true)}
                  onPanelSec={(panelId) => {
                    setSeciliPanelFiltresi(panelId);
                    setAktifSekme('gelenler');
                  }}
                  onPanelUyeleriAc={(panel) => setUyelerModaliPaneli(panel)}
                  onPanelAyarlariAc={(panel) => setAyarlarModaliPaneli(panel)}
                  onPanelKopruleriAc={(panel) => setKopruModaliPaneli(panel)}
                  bekleyenKopruSayilari={bekleyenKopruSayilari}
                  gelenPanelDavetleri={gelenPanelDavetleri}
                  yanitlananDavetId={yanitlananDavetId}
                  onPanelDavetYanitla={(talepId, karar) => {
                    void panelDavetYanitla(talepId, karar);
                  }}
                  onPanelIbanAc={(panel) => setIbanModaliPaneli(panel)}
                  onPanelDavetAc={(panel) => setDavetModaliPaneli(panel)}
                  onPanelKoduPaylas={panelKoduPaylas}
                  onPanelKaldirVeyaArsivle={(panel) => {
                    void panelKaldirVeyaArsivleBaslat(panel);
                  }}
                  onModSifirla={() =>
                    setGorunumModu(
                      gorunumModu === 'kurumsal' ? 'bireysel' : 'kurumsal'
                    )
                  }
                />
              ))}

            {aktifSekme === 'ozet' &&
              (gorunumModu === 'kurumsal' ? (
                <KurumsalOzetSekmesi
                  paneller={modPanelleri}
                  kartlar={modKartlari}
                  tema={tema}
                  styles={styles}
                  blurTargetRef={blurTargetRef}
                  onGecmisAc={() => setAktifSekme('gecmis')}
                  onVeriYenile={async () => {
                    if (kullanici) {
                      await verileriYukle(kullanici);
                    }
                  }}
                />
              ) : (
                <KisiselOzetSekmesi
                  paneller={modPanelleri}
                  kartlar={modKartlari}
                  izoleKartlar={izoleKartlar}
                  kabulEdilenBaglantiSayisi={bireyselBaglantilar.accepted.length}
                  bekleyenDavetSayisi={bireyselBaglantilar.incomingPending.length}
                  tema={tema}
                  styles={styles}
                  onKartDetayAc={(kart) => setDetayKartId(kart.id)}
                  onIzoleKartDetayAc={(izole) => setDetayIzoleKartId(izole.id)}
                  onCemberAc={() => setAktifSekme('paneller')}
                  onGecmisAc={() => setAktifSekme('gecmis')}
                  onAktifKartlarAc={() => {
                    setAkisSegmenti('aktif');
                    setAktifSekme('gelenler');
                  }}
                  onTamamlananKartlarAc={() => {
                    setAkisSegmenti('tamamlanan');
                    setAktifSekme('gelenler');
                  }}
                />
              ))}

            {aktifSekme === 'gecmis' && (
              <GecmisSekmesi
                hareketler={modHareketleri}
                tema={tema}
                styles={styles}
                onHareketSec={(h) => {
                  if (kartlar.some((k) => k.id === h.kart_id)) {
                    setDetayKartId(h.kart_id);
                  } else if (izoleKartlar.some((iz) => iz.id === h.kart_id)) {
                    setDetayIzoleKartId(h.kart_id);
                  }
                }}
              />
            )}
          </ScrollView>
        )}
      </BlurTargetView>

      {kullanici ? (
        <AltMenuDock
          aktifSekme={aktifSekme}
          gorunumModu={gorunumModu}
          tema={tema}
          styles={styles}
          blurTargetRef={blurTargetRef}
          yazmaKapaliMi={saltOkunurDenetimMi}
          bireyselBekleyenSayisi={bireyselBekleyenSayisi}
          kurumsalBekleyenSayisi={kurumsalBekleyenSayisi}
          bireyselAcilVarMi={bireyselAcilVarMi}
          kurumsalAcilVarMi={kurumsalAcilVarMi}
          bekleyenDavetSayisi={bireyselBaglantilar.incomingPending.length}
          onSekmeSec={setAktifSekme}
          onGorunumModuDegistir={gorunumModuDegistir}
          onGorunumModuSec={(hedef) => {
            setAkisAramaAcik(false);
            setAkisAramaMetni('');
            setGorunumModu(hedef);
          }}
          onYeniKartAc={yeniKartModaliniAc}
        />
      ) : null}

      <KartDetayModali
        kart={seciliDetayKart}
        kullanici={kullanici}
        paneller={paneller}
        kopruPanelleri={seciliKartKopruPanelleri}
        hareketler={hareketler}
        kullaniciAdlari={kullaniciAdlari}
        panelEtiketleri={panelEtiketleri}
        islemdekiKartId={islemdekiKartId}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setDetayKartId(null)}
        onDuzeltmeKaydiAc={duzeltmeKaydiAc}
        onKartYenile={async (bilgiMesaji) => {
          if (bilgiMesaji) setDurumNotu(bilgiMesaji);
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
      />

      <YeniKartModali
        acikMi={yeniKartAcikMi}
        kullanici={kullanici}
        gorunumModu={gorunumModu}
        paneller={kartModaliPanelleri}
        panelEtiketleri={panelEtiketleri}
        yeniPanelId={yeniPanelId}
        setYeniPanelId={setYeniPanelId}
        yukleniyor={yukleniyor}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        acceptedConnections={bireyselBaglantilar.accepted}
        personalGroups={personalGroups}
        uyeAcikIsSayilari={uyeAcikIsSayilari}
        onKapat={() => setYeniKartAcikMi(false)}
        onEvrenselKartOlusturuldu={async ({
          kuyrugaAlindi,
          baslik,
          uyariNotu,
        }) => {
          setYeniKartAcikMi(false);
          setAktifSekme('gelenler');
          if (kuyrugaAlindi) {
            setCevrimdisiMi(true);
            setDurumNotu(
              `"${baslik}" çevrimdışı kuyruğa alındı; bağlantı gelince gönderilecek.`
            );
            return;
          }
          if (kullanici) {
            await verileriYukle(kullanici);
          }
          if (uyariNotu) {
            setDurumNotu(`"${baslik}" yayınlandı. Uyarı: ${uyariNotu}`);
          } else {
            setDurumNotu(`"${baslik}" yayınlandı.`);
          }
        }}
        onIzoleKartOlusturuldu={async (baslik) => {
          setYeniKartAcikMi(false);
          setAktifSekme('gelenler');
          setAkisSegmenti('aktif');
          await bireyselVerileriYukle();
          setDurumNotu(`"${baslik}" izole olarak gönderildi.`);
        }}
      />

      <IzoleKartDetayModali
        kart={seciliDetayIzoleKart}
        aktifAuthUserId={kullanici?.auth_user_id}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setDetayIzoleKartId(null)}
        onGuncellendi={async (bilgiMesaji) => {
          if (bilgiMesaji) setDurumNotu(bilgiMesaji);
          await bireyselVerileriYukle();
        }}
      />

      <BottomSheetKapsayici
        acikMi={cemberModalAcik}
        onKapat={() => setCemberModalAcik(false)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <View style={{ flex: 1 }}>
            <Text style={styles.modalBaslik}>Çember & Gizlilik</Text>
            <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
              Bireysel bağlantılar ve tek taraflı görünürlük
            </Text>
          </View>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setCemberModalAcik(false)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          <PersonalConnectionsPanel
            tema={tema}
            styles={styles}
            refreshKey={cemberRefreshKey}
            onOpenPrivacy={(baglanti) => {
              gizlilikCemberModaldanAcildiMiRef.current = true;
              setCemberModalAcik(false);
              setSeciliGizlilikBaglanti(baglanti);
            }}
            onOpenInviteCreate={() => {
              setCemberModalAcik(false);
              setKisiselDavetSekme('olustur');
              setKisiselDavetModalAcik(true);
            }}
            onOpenInviteRedeem={() => {
              setCemberModalAcik(false);
              setKisiselDavetSekme('kullan');
              setKisiselDavetModalAcik(true);
            }}
            onChanged={() => {
              void bireyselVerileriYukle();
            }}
          />
        </ScrollView>
      </BottomSheetKapsayici>

      <PersonalInviteModal
        visible={kisiselDavetModalAcik}
        initialTab={kisiselDavetSekme}
        initialCode={bekleyenKisiselDavetKodu}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onClose={() => {
          setKisiselDavetModalAcik(false);
          setBekleyenKisiselDavetKodu(null);
        }}
        onOpenQrScanner={() => {
          setKisiselDavetModalAcik(false);
          setKisiselQrTarayiciAcik(true);
        }}
        onChanged={(bilgiMesaji) => {
          if (bilgiMesaji) setDurumNotu(bilgiMesaji);
          setCemberRefreshKey((onceki) => onceki + 1);
          void bireyselVerileriYukle();
        }}
      />

      <QrTarayiciModali
        acikMi={kisiselQrTarayiciAcik}
        tema={tema}
        onKapat={() => {
          setKisiselQrTarayiciAcik(false);
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }}
        onKodOkundu={(kod) => {
          setKisiselQrTarayiciAcik(false);
          setBekleyenKisiselDavetKodu(kod);
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }}
      />

      <PrivacyControlModal
        visible={Boolean(seciliGizlilikBaglanti)}
        connection={seciliGizlilikBaglanti}
        onClose={() => {
          setSeciliGizlilikBaglanti(null);
          if (gizlilikCemberModaldanAcildiMiRef.current) {
            gizlilikCemberModaldanAcildiMiRef.current = false;
            setCemberModalAcik(true);
          }
        }}
        onSaved={() => {
          setCemberRefreshKey((onceki) => onceki + 1);
          void bireyselVerileriYukle();
        }}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      />

      <YeniPanelModali
        acikMi={yeniPanelModalAcik}
        kullaniciId={kullanici?.id}
        gorunumModu={gorunumModu}
        yukleniyor={yukleniyor}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setYeniPanelModalAcik(false)}
        onOlustur={yeniPanelKaydet}
      />

      <KodaGoreKatilModali
        acikMi={katilModalAcik}
        kullaniciId={kullanici?.id}
        baslangicKodu={bekleyenDavetKodu}
        yukleniyor={yukleniyor}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => {
          setKatilModalAcik(false);
          setBekleyenDavetKodu(null);
        }}
        onKatil={kodaGorePaneleKatil}
        onSureliDavetKatil={sureliDavetIlePaneleKatil}
      />

      <PanelDavetModali
        panel={davetModaliPaneli}
        acceptedConnections={bireyselBaglantilar.accepted}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setDavetModaliPaneli(null)}
        onBilgiNotu={(mesaj) => setDurumNotu(mesaj)}
      />

      <PanelUyeleriModali
        panel={uyelerModaliPaneli}
        panelEtiketleri={panelEtiketleri}
        acceptedConnections={bireyselBaglantilar.accepted}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setUyelerModaliPaneli(null)}
        onBilgiNotu={(mesaj) => setDurumNotu(mesaj)}
        onDegisti={async () => {
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
      />

      <PanelAyarlariModali
        panel={ayarlarModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setAyarlarModaliPaneli(null)}
        onSessizSaatAc={(panel) => {
          setAyarlarModaliPaneli(null);
          setSessizModaliPaneli(panel);
        }}
        onKaydedildi={async (bilgiMesaji) => {
          if (bilgiMesaji) setDurumNotu(bilgiMesaji);
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
      />

      <PanelKopruleriModali
        panel={kopruModaliPaneli}
        tumPaneller={paneller}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setKopruModaliPaneli(null)}
        onBilgiNotu={(mesaj) => {
          setDurumNotu(mesaj);
          const yoneticiIdleri = paneller
            .filter((p) => p.tip !== 'kisisel' && panelYoneticiMi(p.rol))
            .map((p) => p.id);
          if (yoneticiIdleri.length > 0) {
            void bekleyenKopruSayilariniGetir(yoneticiIdleri).then(
              setBekleyenKopruSayilari
            );
          }
        }}
      />

      <PanelIbanModali
        panel={ibanModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setIbanModaliPaneli(null)}
        onGuncellendi={async (mesaj) => {
          setDurumNotu(mesaj);
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
      />

      <PanelSessizSaatModali
        panel={sessizModaliPaneli}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setSessizModaliPaneli(null)}
        onGuncellendi={async (mesaj) => {
          setDurumNotu(mesaj);
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
      />

      <BottomSheetKapsayici
        acikMi={hesapModaliAcik}
        onKapat={() => setHesapModaliAcik(false)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Tek Kimlik Hesabım</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setHesapModaliAcik(false)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        {kullanici ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 540 }}
            contentContainerStyle={{ paddingBottom: 40 }}
          >
            <View style={styles.detayBilgiKutu}>
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>Ad Soyad</Text>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexShrink: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 6,
                  }}
                  onPress={() => {
                    setProfilAdDuzenleniyor((o) => !o);
                    setProfilAdGirdisi(kullanici.ad_soyad);
                    setProfilAdHatasi('');
                  }}
                >
                  <Text
                    style={[
                      styles.detayDeger,
                      { flex: 1, flexShrink: 1, textAlign: 'right' },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {kullanici.ad_soyad}
                  </Text>
                  <Ionicons
                    name="create-outline"
                    size={15}
                    color={tema.vurgu}
                    style={{ flexShrink: 0 }}
                  />
                </TouchableOpacity>
              </View>
              {profilAdDuzenleniyor ? (
                <View style={{ gap: 6, marginTop: 4, marginBottom: 4 }}>
                  <TextInput
                    style={[styles.girdi, { marginBottom: 0 }]}
                    value={profilAdGirdisi}
                    onChangeText={(m) => {
                      setProfilAdGirdisi(m);
                      if (profilAdHatasi) setProfilAdHatasi('');
                    }}
                    placeholder="Gerçek Ad Soyad (örn. Ahmet Yılmaz)"
                    placeholderTextColor={tema.placeholder}
                  />
                  {profilAdHatasi ? (
                    <Text style={styles.hataYazi}>{profilAdHatasi}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.ikincilButon,
                        { flex: 1, paddingVertical: 8 },
                      ]}
                      disabled={profilAdKaydediliyor}
                      onPress={() => {
                        setProfilAdDuzenleniyor(false);
                        setProfilAdHatasi('');
                      }}
                    >
                      <Text style={styles.ikincilButonYazi}>İptal</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.monokromHapButon,
                        { flex: 1, paddingVertical: 8 },
                        profilAdKaydediliyor && { opacity: 0.6 },
                      ]}
                      disabled={profilAdKaydediliyor}
                      onPress={() => void profilAdiniKaydet()}
                    >
                      <Text style={styles.monokromHapButonYazi}>
                        {profilAdKaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>Telefon</Text>
                <Text style={styles.detayDeger}>
                  {kullanici.telefon_e164}
                </Text>
              </View>
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>Aktif Görünüm</Text>
                <Text style={[styles.detayDeger, { color: tema.vurgu }]}>
                  {modEtiketi}
                </Text>
              </View>
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>Üye Olunan Panel</Text>
                <Text style={styles.detayDeger}>{paneller.length}</Text>
              </View>
            </View>

            {/* Görünüm Teması Seçici (Sistem · Açık · Koyu) */}
            <View
              style={[
                styles.detayBilgiKutu,
                { marginTop: 12, gap: 8 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={styles.kartBaslik}>Görünüm Teması</Text>
                <Text style={[styles.detayEtiket, { color: tema.vurgu }]}>
                  {temaTercihi === 'sistem'
                    ? 'Sistem'
                    : temaTercihi === 'acik'
                    ? 'Açık'
                    : 'Koyu'}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  padding: 4,
                  borderRadius: 12,
                  backgroundColor: tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                }}
              >
                {(
                  [
                    { kod: 'sistem', etiket: 'Sistem', ikon: 'phone-portrait-outline' },
                    { kod: 'acik', etiket: 'Açık', ikon: 'sunny-outline' },
                    { kod: 'koyu', etiket: 'Koyu', ikon: 'moon-outline' },
                  ] as const
                ).map((secenek) => {
                  const seciliMi = temaTercihi === secenek.kod;
                  return (
                    <TouchableOpacity
                      key={secenek.kod}
                      activeOpacity={0.8}
                      onPress={() => temaTercihiSec(secenek.kod)}
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        paddingVertical: 8,
                        borderRadius: 9,
                        backgroundColor: seciliMi
                          ? tema.monokromButonZemin
                          : 'transparent',
                      }}
                    >
                      <Ionicons
                        name={secenek.ikon}
                        size={14}
                        color={
                          seciliMi
                            ? tema.monokromButonYazi
                            : tema.ikincilMetin
                        }
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: seciliMi ? '700' : '600',
                          color: seciliMi
                            ? tema.monokromButonYazi
                            : tema.ikincilMetin,
                        }}
                      >
                        {secenek.etiket}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View
              style={[
                styles.detayBilgiKutu,
                { marginTop: 12, gap: 6 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.kartBaslik}>Bildirim Durumu</Text>
                  <Text
                    style={[
                      styles.kisiSatiri,
                      {
                        color: bildirimDurumu.aktifMi
                          ? tema.basari
                          : tema.uyari,
                        fontWeight: '600',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {bildirimDurumu.etiket}
                  </Text>
                  {testPushSonucu ? (
                    <Text
                      style={[
                        styles.panelEtiket,
                        {
                          fontSize: 11,
                          marginTop: 3,
                          fontWeight: '600',
                          color: testPushSonucu.basarili
                            ? tema.basari
                            : tema.uyari,
                        },
                      ]}
                      numberOfLines={2}
                    >
                      {testPushSonucu.basarili
                        ? testPushSonucu.mesaj
                        : 'Anlık bildirim şu an gönderilemedi (detaylar Tanı Kayıtları’nda).'}
                    </Text>
                  ) : null}
                </View>
                <View style={{ gap: 6, alignItems: 'flex-end' }}>
                  <TouchableOpacity
                    onPress={() => {
                      if (bildirimYenileniyor) return;
                      setBildirimYenileniyor(true);
                      setTestPushSonucu(null);
                      void kullaniciPushTokeniniKaydet()
                        .then((token) => {
                          if (token) {
                            aktifPushTokenRef.current = token;
                          }
                          setBildirimDurumu(bildirimTeshisDurumuGetir());
                        })
                        .finally(() => {
                          setBildirimYenileniyor(false);
                        });
                    }}
                    disabled={bildirimYenileniyor || testPushGonderiliyor}
                    style={[
                      styles.uyelerButon,
                      { paddingHorizontal: 10, paddingVertical: 6 },
                      (bildirimYenileniyor || testPushGonderiliyor) && {
                        opacity: 0.6,
                      },
                    ]}
                  >
                    <Ionicons
                      name="refresh-outline"
                      size={14}
                      color={tema.vurgu}
                    />
                    <Text style={styles.uyelerButonYazi}>
                      {bildirimYenileniyor ? 'Kontrol...' : 'Yenile'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      if (testPushGonderiliyor) return;
                      setTestPushGonderiliyor(true);
                      setTestPushSonucu(null);
                      void kendiCihazimaTestPushGonder()
                        .then((sonuc) => {
                          setTestPushSonucu(sonuc);
                          setBildirimDurumu(bildirimTeshisDurumuGetir());
                        })
                        .finally(() => {
                          setTestPushGonderiliyor(false);
                        });
                    }}
                    disabled={testPushGonderiliyor || bildirimYenileniyor}
                    style={[
                      styles.uyelerButon,
                      { paddingHorizontal: 10, paddingVertical: 6 },
                      (testPushGonderiliyor || bildirimYenileniyor) && {
                        opacity: 0.6,
                      },
                    ]}
                  >
                    <Ionicons
                      name="paper-plane-outline"
                      size={13}
                      color={tema.vurgu}
                    />
                    <Text style={styles.uyelerButonYazi}>
                      {testPushGonderiliyor ? 'Gönderiliyor...' : 'Test Gönder'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.detayBilgiKutu,
                { marginTop: 12, gap: 10 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.kartBaslik}>Sessiz Saatler</Text>
                  <Text style={styles.kisiSatiri}>
                    Acil olmayan standart kartları dinlenme saatlerinde beklet.
                  </Text>
                </View>
                <Switch
                  value={kisiselSessizAktif}
                  onValueChange={(deger) => {
                    setKisiselSessizAktif(deger);
                    Haptics.selectionAsync().catch(() => {});
                  }}
                  trackColor={{ false: tema.sinir, true: tema.vurgu }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {(() => {
                const suAnSessiz = sessizSaatteMi(
                  kisiselSessizAktif,
                  kisiselSessizBaslangic,
                  kisiselSessizBitis,
                  kisiselHaftaSonuSessiz
                );
                return (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: suAnSessiz
                        ? tema.uyariYumusak
                        : tema.ikincilYuzey,
                    }}
                  >
                    <Ionicons
                      name={suAnSessiz ? 'moon' : 'sunny-outline'}
                      size={14}
                      color={suAnSessiz ? tema.uyari : tema.solukMetin}
                    />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: suAnSessiz ? tema.uyari : tema.ikincilMetin,
                      }}
                    >
                      {suAnSessiz ? 'Şu an sessiz saat aktif' : 'Normal akış'}
                    </Text>
                  </View>
                );
              })()}

              <View style={{ flexDirection: 'row', gap: 6 }}>
                {SESSIZ_SAAT_SABLONLARI.map((sablon) => {
                  const seciliMi =
                    kisiselSessizBaslangic === sablon.baslangic &&
                    kisiselSessizBitis === sablon.bitis;
                  return (
                    <TouchableOpacity
                      key={sablon.etiket}
                      style={[
                        styles.filtreHap,
                        {
                          flex: 1,
                          paddingHorizontal: 6,
                          paddingVertical: 7,
                          justifyContent: 'center',
                        },
                        seciliMi && styles.aktifFiltreHap,
                      ]}
                      onPress={() => {
                        setKisiselSessizBaslangic(sablon.baslangic);
                        setKisiselSessizBitis(sablon.bitis);
                        if (kisiselSessizHata) setKisiselSessizHata('');
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.filtreYazi,
                          { fontSize: 11.5, textAlign: 'center' },
                          seciliMi && styles.aktifFiltreYazi,
                        ]}
                      >
                        {sablon.baslangic}–{sablon.bitis}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alanEtiketi}>Başlangıç</Text>
                  <TextInput
                    style={styles.girdi}
                    value={kisiselSessizBaslangic}
                    onChangeText={(metin) => {
                      setKisiselSessizBaslangic(metin);
                      if (kisiselSessizHata) setKisiselSessizHata('');
                    }}
                    placeholder="22:00"
                    placeholderTextColor={tema.placeholder}
                    maxLength={5}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alanEtiketi}>Bitiş</Text>
                  <TextInput
                    style={styles.girdi}
                    value={kisiselSessizBitis}
                    onChangeText={(metin) => {
                      setKisiselSessizBitis(metin);
                      if (kisiselSessizHata) setKisiselSessizHata('');
                    }}
                    placeholder="08:00"
                    placeholderTextColor={tema.placeholder}
                    maxLength={5}
                  />
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <Text style={[styles.detayEtiket, { flex: 1 }]}>
                  Hafta sonu tüm gün sessiz
                </Text>
                <Switch
                  value={kisiselHaftaSonuSessiz}
                  onValueChange={(deger) => {
                    setKisiselHaftaSonuSessiz(deger);
                    Haptics.selectionAsync().catch(() => {});
                  }}
                  trackColor={{ false: tema.sinir, true: tema.vurgu }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {kisiselSessizHata ? (
                <Text style={styles.hataYazi}>{kisiselSessizHata}</Text>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.anaButon,
                  kisiselSessizKaydediliyor && { opacity: 0.7 },
                ]}
                onPress={kisiselSessizSaatKaydet}
                disabled={kisiselSessizKaydediliyor}
              >
                <Ionicons
                  name="moon-outline"
                  size={17}
                  color={tema.monokromButonYazi}
                />
                <Text style={styles.anaButonYazi}>
                  {kisiselSessizKaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.detayBilgiKutu,
                { marginTop: 12, gap: 8 },
              ]}
            >
              <Text style={styles.kartBaslik}>Arşivlenen Paneller</Text>
              {arsivYukleniyor ? (
                <ActivityIndicator size="small" color={tema.vurgu} />
              ) : arsivPaneller.length === 0 ? (
                <Text style={styles.kisiSatiri}>
                  Arşivde bekleyen panel bulunmuyor.
                </Text>
              ) : (
                arsivPaneller.map((ap) => (
                  <View
                    key={ap.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      paddingTop: 8,
                      borderTopWidth: 1,
                      borderTopColor: tema.sinir,
                    }}
                  >
                    <View style={{ flex: 1, flexShrink: 1, gap: 2 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {ap.ad?.trim() || 'Arşivli Panel'}
                      </Text>
                      {ap.panel_kodu || ap.arsivlenme_tarihi || ap.guncellenme_tarihi ? (
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: tema.solukMetin,
                          }}
                          numberOfLines={1}
                        >
                          {[
                            ap.panel_kodu || null,
                            ap.arsivlenme_tarihi || ap.guncellenme_tarihi
                              ? `Arşiv: ${new Date(
                                  ap.arsivlenme_tarihi ?? ap.guncellenme_tarihi ?? ''
                                ).toLocaleDateString('tr-TR', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      ) : null}
                    </View>
                    <TouchableOpacity
                      onPress={() => void arsivPanelGeriAc(ap)}
                      style={[
                        styles.monokromHapButon,
                        { paddingHorizontal: 12, paddingVertical: 7 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.monokromHapButonYazi,
                          { fontSize: 11.5 },
                        ]}
                      >
                        Geri Aç
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>

            <TouchableOpacity
              style={[
                styles.ikincilButon,
                { marginTop: 12 },
              ]}
              onPress={() => {
                setHesapModaliAcik(false);
                setTimeout(() => {
                  setOnboardingAcik(true);
                }, 150);
              }}
            >
              <Ionicons name="help-circle-outline" size={18} color={tema.metin} />
              <Text style={styles.ikincilButonYazi}>
                Kullanım Rehberini Gör
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.ikincilButon,
                {
                  backgroundColor: tema.hataYumusak,
                  borderColor: 'transparent',
                  marginTop: 10,
                },
              ]}
              onPress={cikisYap}
            >
              <Ionicons name="log-out-outline" size={18} color={tema.hata} />
              <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>
                Çıkış Yap
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.detayBilgiKutu,
                { marginTop: 14, gap: 8 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={styles.kartBaslik}>Tanı Kayıtları</Text>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: tema.solukMetin,
                  }}
                >
                  {taniLogSayisi} kayıt
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[
                    styles.ikincilButon,
                    { flex: 1, paddingVertical: 8, marginTop: 0 },
                  ]}
                  onPress={() => {
                    void (async () => {
                      const metin = await logMetniUret();
                      await Clipboard.setStringAsync(metin);
                      await Haptics.selectionAsync();
                      setDurumNotu('Tanı kayıtları panoya kopyalandı.');
                      try {
                        await Share.share({
                          title: 'Aksiyon Ağı Tanı Kayıtları',
                          message: metin,
                        });
                      } catch {
                        // Paylaşım iptal edilirse kopyalanmış metin hazır kalır.
                      }
                    })();
                  }}
                >
                  <Ionicons name="share-outline" size={16} color={tema.metin} />
                  <Text style={styles.ikincilButonYazi}>Kopyala / Paylaş</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.ikincilButon,
                    { paddingHorizontal: 14, paddingVertical: 8, marginTop: 0 },
                  ]}
                  onPress={() => {
                    void (async () => {
                      await yerelLoglariTemizle();
                      setTaniLogSayisi(0);
                      await Haptics.selectionAsync();
                      setDurumNotu('Tanı kayıtları temizlendi.');
                    })();
                  }}
                >
                  <Ionicons name="trash-outline" size={16} color={tema.solukMetin} />
                  <Text
                    style={[
                      styles.ikincilButonYazi,
                      { color: tema.solukMetin },
                    ]}
                  >
                    Temizle
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        ) : null}
      </BottomSheetKapsayici>

      {/* Panel Silme / Arşivleme Onay Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(panelYasamModalPaneli)}
        onKapat={() => {
          setPanelYasamModalPaneli(null);
          setPanelYasamKontrolSonucu(null);
        }}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik} numberOfLines={1}>
            {panelYasamModalPaneli?.ad ?? 'Panel İşlemi'}
          </Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => {
              setPanelYasamModalPaneli(null);
              setPanelYasamKontrolSonucu(null);
            }}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        {panelYasamYukleniyor && !panelYasamKontrolSonucu ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator color={tema.vurgu} />
          </View>
        ) : panelYasamKontrolSonucu ? (
          <View style={{ gap: 14 }}>
            <Text style={[styles.kartOzet, { lineHeight: 20 }]}>
              {panelYasamKontrolSonucu.kalici_silinebilir_mi
                ? 'Bu panelde hiç kayıt ve başka üye bulunmuyor. Kalıcı olarak silinecek.'
                : `Bu panelde ${panelYasamKontrolSonucu.toplam_kayit} kayıt (${panelYasamKontrolSonucu.acik_kayit} açık) bulunduğu için hukuki/mali iz bütünlüğü adına silinmez, Arşiv'e kaldırılır. Dilediğiniz zaman Ayarlar > Arşivlenen Paneller'den geri açabilirsiniz.`}
            </Text>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[
                  styles.ikincilButon,
                  { flex: 1, alignItems: 'center', paddingVertical: 12 },
                ]}
                onPress={() => {
                  setPanelYasamModalPaneli(null);
                  setPanelYasamKontrolSonucu(null);
                }}
              >
                <Text style={styles.ikincilButonYazi}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  {
                    flex: 1,
                    paddingVertical: 12,
                    backgroundColor: panelYasamKontrolSonucu.kalici_silinebilir_mi
                      ? tema.hata
                      : tema.uyari,
                  },
                  panelYasamYukleniyor && { opacity: 0.6 },
                ]}
                disabled={panelYasamYukleniyor}
                onPress={() => void panelYasamOnayla()}
              >
                <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                  {panelYasamYukleniyor
                    ? 'İşleniyor...'
                    : panelYasamKontrolSonucu.kalici_silinebilir_mi
                    ? 'Kalıcı Sil'
                    : 'Arşive Kaldır'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </BottomSheetKapsayici>

      <OnboardingModali
        acikMi={onboardingAcik}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        onKapat={() => setOnboardingAcik(false)}
      />

      {kullanici ? (
        <ToastBildirim
          mesaj={durumNotu}
          tema={tema}
          onKapat={() => setDurumNotu('')}
        />
      ) : null}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <HataSiniri>
      <UygulamaKok />
    </HataSiniri>
  );
}
