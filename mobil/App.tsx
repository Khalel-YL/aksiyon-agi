import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurTargetView } from 'expo-blur';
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
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AltMenuDock } from './src/components/AltMenuDock';
import { BottomSheetKapsayici } from './src/components/BottomSheetKapsayici';
import { BireyselModallar } from './src/components/BireyselModallar';
import { GecmisSekmesi } from './src/components/GecmisSekmesi';
import { GirisEkrani, OturumDurumGorunumu } from './src/components/GirisEkrani';
import { HataSiniri } from './src/components/HataSiniri';
import { HesapModali } from './src/components/HesapModali';
import { KartDetayModali } from './src/components/KartDetayModali';
import { KartlarSekmesi } from './src/components/KartlarSekmesi';
import { KisiselOzetSekmesi } from './src/components/KisiselOzetSekmesi';
import { KurumsalOzetSekmesi } from './src/components/KurumsalOzetSekmesi';
import {
  KodaGoreKatilModali,
  PaneleKatilGirdisi,
} from './src/components/KodaGoreKatilModali';
import {
  KARSILAMA_TAMAM_ANAHTARI,
  KarsilamaAkisi,
} from './src/components/KarsilamaAkisi';
import { PanellerSekmesi } from './src/components/PanellerSekmesi';
import { PanelIslemleriModallari } from './src/components/PanelIslemleriModallari';
import { PersonalConnectionsPanel } from './src/components/PersonalConnectionsPanel';
import { ToastBildirim } from './src/components/ToastBildirim';
import { UstBaslikCubugu } from './src/components/UstBaslikCubugu';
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
  kullaniciPushTokeniniKaydet,
  kullaniciPushTokeniniSil,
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
  yerelRehberKullaniciKapsamiAyarla,
  yerelRehberOnbelleginiSifirla,
} from './src/services/yerelRehberServisi';
import {
  authHatasiniTurkceyeCevir,
  epostaGecerliMi,
  epostaIleGirisYap,
  epostaIleKayitOl,
} from './src/services/authServisi';
import {
  bekleyenKopruSayilariniGetir,
  gelenPanelDavetlerimiGetirRpc,
  kartDuzeltmeAc,
  kartSonrakiTakipGuncelle,
  kodaGoreKatilRpc,
  kullaniciProfiliGetirVeyaOlustur,
  misafirGecmisKartlarimiEslestirRpc,
  kullaniciVerileriniGetir,
  panelDavetineYanitVerRpc,
  panelKopruleriniGetir,
  panelYasamDongusuIslem,
  sureliDavetIleKatilRpc,
  yeniPanelEkle,
  zamanliTetikleyicileriTetikle,
} from './src/services/veriServisi';
import { createStyles } from './src/styles';
import { supabase } from './src/supabase';
import { MOD_BILGILERI, TemaTercihi, useUygulamaTemasi } from './src/theme';
import {
  panelYetkisiVarMi,
  rolNormalizeEt,
} from './src/config/panelYetkiMatrisi';
import {
  AkisHizliSuzgec,
  ConnectionsWithPrivacyResult,
  EnrichedConnection,
  GelenPanelDaveti,
  GorunumModu,
  HareketKaydi,
  KartKaydi,
  KartYonFiltresi,
  KullaniciKaydi,
  PanelGorunumu,
  PanelUnvanBilgisi,
  PanelYasamDongusuSonuc,
  PersonalGroupRow,
  PrivateCardWithMembers,
  SekmeAdi,
} from './src/types';
import { useCanliRealtime } from './src/hooks/useCanliRealtime';
import {
  agBaglantisiHatasiMi,
  davetUrlSiniflandir,
  gercekAdSoyadDogrula,
  kullaniciDostuHataMesaji,
} from './src/utils/helpers';

const MOD_SIRASI: GorunumModu[] = ['bireysel', 'kurumsal'];

function UygulamaKok() {
  const [eposta, setEposta] = useState('');
  const [telefon, setTelefon] = useState('');
  const [adSoyad, setAdSoyad] = useState('');
  const [sifre, setSifre] = useState('');

  const [yukleniyor, setYukleniyor] = useState(false);
  const [oturumYukleniyor, setOturumYukleniyor] = useState(true);
  const [oturumHatasi, setOturumHatasi] = useState<string | null>(null);
  const [aktifAuthKullanici, setAktifAuthKullanici] = useState<{
    id: string;
    email?: string | null;
  } | null>(null);
  const [girisModu, setGirisModu] = useState<'giris' | 'kayit'>('giris');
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
  const [panelUnvanHaritasi, setPanelUnvanHaritasi] = useState<Record<string, PanelUnvanBilgisi>>({});

  const [aktifSekme, setAktifSekme] = useState<SekmeAdi>('gelenler');
  const [oncekiSekme, setOncekiSekme] = useState<SekmeAdi>('gelenler');
  const [kurumsalOzetUstSekme, setKurumsalOzetUstSekme] = useState<'operasyon' | 'kasa'>('operasyon');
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
  const [bildirimDurumu, setBildirimDurumu] = useState<BildirimTeshisDurumu>(
    bildirimTeshisDurumuGetir()
  );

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
  const [onboardingAcik, setOnboardingAcik] = useState(false);
  const [kisiselDavetModalAcik, setKisiselDavetModalAcik] = useState(false);
  const [seciliKurumsalOzetPaneli, setSeciliKurumsalOzetPaneli] =
    useState<PanelGorunumu | null>(null);
  const [kisiselDavetSekme, setKisiselDavetSekme] = useState<'olustur' | 'kullan'>('olustur');
  const [bekleyenKisiselDavetKodu, setBekleyenKisiselDavetKodu] = useState<string | null>(null);
  const [kisiselQrTarayiciAcik, setKisiselQrTarayiciAcik] = useState(false);
  const [seciliGizlilikBaglanti, setSeciliGizlilikBaglanti] =
    useState<EnrichedConnection | null>(null);
  const [cemberRefreshKey, setCemberRefreshKey] = useState(0);
  const [finansRefreshKey, setFinansRefreshKey] = useState(0);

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
  const [akisHizliSuzgec, setAkisHizliSuzgec] = useState<AkisHizliSuzgec>('yok');
  const [akisAramaAcik, setAkisAramaAcik] = useState(false);
  const [akisAramaMetni, setAkisAramaMetni] = useState('');
  const [panelYasamModalPaneli, setPanelYasamModalPaneli] =
    useState<PanelGorunumu | null>(null);
  const [yerelRehberModaliPaneli, setYerelRehberModaliPaneli] =
    useState<PanelGorunumu | null>(null);
  const [topluPaylasimBaglami, setTopluPaylasimBaglami] = useState<{
    panelId?: string | null;
    topluDagitimId?: string | null;
  } | null>(null);
  const [panelYasamKontrolSonucu, setPanelYasamKontrolSonucu] =
    useState<PanelYasamDongusuSonuc | null>(null);
  const [panelYasamYukleniyor, setPanelYasamYukleniyor] = useState(false);
  const [temaTercihi, setTemaTercihi] = useState<TemaTercihi>('sistem');
  const [varlikFiltresi, setVarlikFiltresi] = useState<string | null>(null);
  const [bumerangKaynakKart, setBumerangKaynakKart] = useState<KartKaydi | null>(null);

  const blurTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const aktifPushTokenRef = useRef<string | null>(null);
  const cikisOnayZamaniRef = useRef<number>(0);
  const panellerRef = useRef<PanelGorunumu[]>([]);
  const kullaniciRef = useRef<KullaniciKaydi | null>(null);
  const manuelGirisSuruyorRef = useRef(false);

  useEffect(() => {
    panellerRef.current = paneller;
  }, [paneller]);

  useEffect(() => {
    kullaniciRef.current = kullanici;
  }, [kullanici]);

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
      panelUnvanHaritasi: unvanHaritasi,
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
    setPanelUnvanHaritasi(unvanHaritasi ?? {});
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
      .filter((p) => p.tip !== 'kisisel' && panelYetkisiVarMi(p, 'panel_ayar'))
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
    async (
      authUserId: string,
      tel: string,
      ad: string,
      devEmail?: string | null
    ) => {
      const aktifKullanici = await kullaniciProfiliGetirVeyaOlustur(
        authUserId,
        tel,
        ad,
        devEmail
      );
      yerelRehberKullaniciKapsamiAyarla(aktifKullanici.id);
      setKullanici(aktifKullanici);
      const eslesme = await misafirGecmisKartlarimiEslestirRpc().catch(() => ({
        eslesen_adet: 0,
        kart_idler: [],
      }));
      await verileriYukle(aktifKullanici);
      if (eslesme.eslesen_adet > 0) {
        setDurumNotu(
          `${eslesme.eslesen_adet} geçmiş web kartı telefon numaranızla hesabınıza bağlandı.`
        );
      }
    },
    [verileriYukle]
  );

  const oturumYuklemeKilidiRef = useRef(false);

  const oturumuYukle = useCallback(
    async (sessionUser: { id: string; email?: string | null }) => {
      if (oturumYuklemeKilidiRef.current) return;
      oturumYuklemeKilidiRef.current = true;
      setAktifAuthKullanici({
        id: sessionUser.id,
        email: sessionUser.email ?? null,
      });
      setOturumHatasi(null);
      try {
        setYukleniyor(true);
        await profiliHazirlaVeYukle(
          sessionUser.id,
          telefon,
          adSoyad,
          sessionUser.email ?? null
        );
      } catch (e: unknown) {
        const mesaj = kullaniciDostuHataMesaji(
          e,
          'Oturum verileri yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'
        );
        console.warn('[App] Oturum yükleme hatası (oturum korunuyor):', e);
        setOturumHatasi(mesaj);
      } finally {
        oturumYuklemeKilidiRef.current = false;
        setYukleniyor(false);
      }
    },
    [profiliHazirlaVeYukle, telefon, adSoyad]
  );

  const gecmisiAc = useCallback(() => {
    if (aktifSekme !== 'gecmis') {
      setOncekiSekme(aktifSekme);
    }
    setAktifSekme('gecmis');
  }, [aktifSekme]);

  const gecmistenGeriDon = useCallback(() => {
    setAktifSekme(oncekiSekme === 'gecmis' ? 'gelenler' : oncekiSekme);
  }, [oncekiSekme]);

  useEffect(() => {
    if (!kullanici?.id) return;
    let iptal = false;
    AsyncStorage.getItem(KARSILAMA_TAMAM_ANAHTARI)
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
        void AsyncStorage.setItem(KARSILAMA_TAMAM_ANAHTARI, '1');
        return true;
      }
      if (hesapModaliAcik) {
        setHesapModaliAcik(false);
        return true;
      }

      if (kullanici && aktifSekme === 'gecmis') {
        gecmistenGeriDon();
        return true;
      }

      if (
        kullanici &&
        aktifSekme === 'ozet' &&
        gorunumModu === 'kurumsal' &&
        kurumsalOzetUstSekme === 'kasa'
      ) {
        setKurumsalOzetUstSekme('operasyon');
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
    oncekiSekme,
    gorunumModu,
    kurumsalOzetUstSekme,
    gecmistenGeriDon,
    seciliGizlilikBaglanti,
    kisiselQrTarayiciAcik,
    kisiselDavetModalAcik,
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

  const cemberYenileCallback = useCallback(
    () => setCemberRefreshKey((k) => k + 1),
    []
  );
  const finansYenileCallback = useCallback(
    () => setFinansRefreshKey((k) => k + 1),
    []
  );

  useCanliRealtime({
    kullanici,
    panellerRef,
    verileriYukle,
    bireyselVerileriYukle,
    onCemberYenile: cemberYenileCallback,
    onFinansYenile: finansYenileCallback,
    setCevrimdisiMi,
    setDurumNotu,
  });

  useEffect(() => {
    if (seciliPanelFiltresi) {
      void zamanliTetikleyicileriTetikle(seciliPanelFiltresi);
    }
  }, [seciliPanelFiltresi]);

  useEffect(() => {
    let aktif = true;

    const baslangicOturumunuKontrolEt = async () => {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!aktif) return;
        if (error) {
          console.warn('[App] getSession hatası:', error.message);
        }
        const sessionUser = data.session?.user;
        if (sessionUser) {
          await oturumuYukle(sessionUser);
        }
      } catch (e: unknown) {
        if (aktif) {
          console.warn('[App] Başlangıç oturumu kontrol hatası:', e);
        }
      } finally {
        if (aktif) {
          setOturumYukleniyor(false);
        }
      }
    };

    void baslangicOturumunuKontrolEt();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!aktif) return;
      if (event === 'SIGNED_OUT' || !session?.user) {
        if (!manuelGirisSuruyorRef.current) {
          setAktifAuthKullanici(null);
          setOturumHatasi(null);
          setKullanici(null);
        }
        return;
      }

      if (
        (event === 'SIGNED_IN' ||
          event === 'TOKEN_REFRESHED' ||
          event === 'INITIAL_SESSION') &&
        session.user
      ) {
        if (
          !manuelGirisSuruyorRef.current &&
          (!kullaniciRef.current ||
            kullaniciRef.current.auth_user_id !== session.user.id)
        ) {
          void oturumuYukle(session.user);
        }
      }
    });

    return () => {
      aktif = false;
      subscription.unsubscribe();
    };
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
    setAkisHizliSuzgec('yok');
    setKurumsalOzetUstSekme('operasyon');
    setGorunumModu((onceki) => {
      const indeks = MOD_SIRASI.indexOf(onceki);
      return MOD_SIRASI[(indeks + 1) % MOD_SIRASI.length];
    });
  };

  const canliGirisYap = async () => {
    let temizAd = '';
    const temizEposta = eposta.trim();
    const temizTel = telefon.trim();
    const temizSifre = sifre.trim();

    if (girisModu === 'kayit') {
      const adKontrol = gercekAdSoyadDogrula(adSoyad);
      if (!adKontrol.gecerli) {
        return setDurumNotu(adKontrol.hata ?? 'Lütfen geçerli Ad Soyad girin.');
      }
      temizAd = adKontrol.temiz;
      if (!epostaGecerliMi(temizEposta)) {
        return setDurumNotu('Lütfen geçerli bir e-posta adresi girin.');
      }
    } else if (!temizEposta) {
      return setDurumNotu('Lütfen e-posta adresinizi girin.');
    }

    if (temizSifre.length < 6) {
      return setDurumNotu('Şifre en az 6 karakter olmalıdır.');
    }

    setYukleniyor(true);
    setDurumNotu(
      girisModu === 'giris' ? 'Oturum açılıyor...' : 'Hesap oluşturuluyor...'
    );
    manuelGirisSuruyorRef.current = true;
    try {
      const sonuc =
        girisModu === 'giris'
          ? await epostaIleGirisYap(temizEposta, sifre)
          : await epostaIleKayitOl(temizEposta, sifre);
      if (sonuc.onayBekliyor || !sonuc.user) {
        setDurumNotu(
          'Hesap oluşturuldu! Giriş yapmak için e-posta adresinize gönderilen doğrulama bağlantısına dokunun.'
        );
        return;
      }
      const gercekEposta = sonuc.user.email ?? temizEposta.toLowerCase();
      setAktifAuthKullanici({
        id: sonuc.user.id,
        email: gercekEposta,
      });
      setOturumHatasi(null);
      await profiliHazirlaVeYukle(
        sonuc.user.id,
        temizTel,
        temizAd,
        gercekEposta
      );
      setDurumNotu('');
    } catch (e: unknown) {
      setDurumNotu(authHatasiniTurkceyeCevir(e, 'Bağlantı hatası oluştu.'));
    } finally {
      manuelGirisSuruyorRef.current = false;
      setYukleniyor(false);
    }
  };

  const cikisYap = async () => {
    await kullaniciPushTokeniniSil(aktifPushTokenRef.current);
    aktifPushTokenRef.current = null;
    setBekleyenBildirimKartId(null);
    setBekleyenBildirimIzoleKartId(null);
    setAkisAramaAcik(false);
    setAkisAramaMetni('');
    setAkisHizliSuzgec('yok');
    setVarlikFiltresi(null);
    setBumerangKaynakKart(null);
    setFinansRefreshKey(0);
    await supabase.auth.signOut();
    setHesapModaliAcik(false);
    setOnboardingAcik(false);
    setAktifAuthKullanici(null);
    setOturumHatasi(null);
    setGirisModu('giris');
    setKullanici(null);
    setPaneller([]);
    setKartlar([]);
    setHareketler([]);
    setKullaniciAdlari({});
    setPanelEtiketleri({});
    setPanelUnvanHaritasi({});
    setYeniPanelId('');
    setSeciliPanelFiltresi(null);
    setAktifSekme('gelenler');
    setOncekiSekme('gelenler');
    setKurumsalOzetUstSekme('operasyon');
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
    setKisiselDavetModalAcik(false);
    setBekleyenKisiselDavetKodu(null);
    setKisiselQrTarayiciAcik(false);
    setSeciliGizlilikBaglanti(null);
    setCemberRefreshKey(0);
    setBekleyenKuyrukSayisi(0);
    setCevrimdisiMi(false);
    setBekleyenKopruSayilari({});
    setGelenPanelDavetleri([]);
    setYanitlananDavetId(null);
    setVeriYuklemeHatasi(null);
    setAkisSegmenti('aktif');
    setPanelYasamModalPaneli(null);
    setPanelYasamKontrolSonucu(null);
    setYerelRehberModaliPaneli(null);
    setTopluPaylasimBaglami(null);
    yerelRehberKullaniciKapsamiAyarla(null);
    yerelRehberOnbelleginiSifirla();
    setBildirimDurumu({
      aktifMi: false,
      etiket: 'Kontrol Edilmedi',
      sebep: 'Push token durumu henüz kontrol edilmedi.',
      guncellenmeZamani: 0,
      tokenOzet: null,
      sonGonderimDurumu: null,
    });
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
    setSifre('');
    setDurumNotu('');
  };

  const yenile = async () => {
    if (!kullanici) return;
    setYenileniyor(true);
    try {
      const kuyrukSonuc = await kuyruguBosalt();
      setBekleyenKuyrukSayisi(kuyrukSonuc.kalan);
      await verileriYukle(kullanici);
      setCemberRefreshKey((k) => k + 1);
      setFinansRefreshKey((k) => k + 1);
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
      const hedef = davetUrlSiniflandir(url);
      if (!hedef) return;
      if (hedef.tip === 'kisi') {
        setBekleyenKisiselDavetKodu(hedef.kod);
        if (kullanici) {
          setGorunumModu('bireysel');
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }
        return;
      }
      setBekleyenDavetKodu(hedef.kod);
      if (kullanici) setKatilModalAcik(true);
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
      ? 'Bireysel Özet'
      : 'Kurumsal Özet'
    : 'Geçmiş';

  const modEtiketi = MOD_BILGILERI[gorunumModu].baslikEtiket;
  const aktifAkisKayitSayisi =
    modKartlari.filter(
      (k) =>
        k.durum !== 'tamamlandi' &&
        k.durum !== 'gecersiz_kilindi' &&
        k.durum !== 'arsivlendi'
    ).length +
    (gorunumModu === 'bireysel'
      ? izoleKartlar.filter((i) => i.status !== 'completed').length
      : 0);
  const altBaslikMetni = !kullanici
    ? 'Sıfır Sohbet • Net Aksiyon'
    : aktifSekme === 'gelenler'
    ? `${modEtiketi} • ${aktifAkisKayitSayisi} aktif kayıt`
    : aktifSekme === 'paneller'
    ? gorunumModu === 'bireysel'
      ? `${modEtiketi} • ${bireyselBaglantilar.accepted.length} kişi, ${personalGroups.length} grup`
      : `${modEtiketi} • ${modPanelleri.length} panel`
    : aktifSekme === 'ozet'
    ? gorunumModu === 'bireysel'
      ? `${modEtiketi} • ${bireyselBaglantilar.accepted.length} bağlantı`
      : seciliKurumsalOzetPaneli
      ? `${seciliKurumsalOzetPaneli.ad} • Aktif`
      : `${modPanelleri.length} aktif panel`
    : `${modEtiketi} • ${modHareketleri.length} hareket`;

  const kartModaliPanelleri = modPanelleri;

  const saltOkunurDenetimMi = useMemo(() => {
    if (!kullanici) return false;
    if (seciliPanelFiltresi) {
      const p = paneller.find((x) => x.id === seciliPanelFiltresi);
      return Boolean(p && rolNormalizeEt(p.rol) === 'mali_musavir_denetci' && !panelYetkisiVarMi(p, 'kart_olustur'));
    }
    return (
      paneller.length > 0 &&
      paneller.every((p) => rolNormalizeEt(p.rol) === 'mali_musavir_denetci' && !panelYetkisiVarMi(p, 'kart_olustur'))
    );
  }, [kullanici, seciliPanelFiltresi, paneller]);

  return (
    <SafeAreaView style={styles.kapsayici}>
      <StatusBar barStyle={tema.koyuMu ? 'light-content' : 'dark-content'} />
      <YasayanAtmosferArkaPlan tema={tema} />

      <BlurTargetView ref={blurTargetRef} style={styles.blurHedefKapsayici}>
        <UstBaslikCubugu
          kullanici={kullanici}
          aktifSekme={aktifSekme}
          sekmeBasligi={sekmeBasligi}
          altBaslikMetni={altBaslikMetni}
          akisAramaAcik={akisAramaAcik}
          akisAramaMetni={akisAramaMetni}
          tema={tema}
          styles={styles}
          onGecmistenGeriDon={gecmistenGeriDon}
          onAramaAcKapa={() => setAkisAramaAcik((o) => !o)}
          onHesapAc={() => setHesapModaliAcik(true)}
        />

        {oturumYukleniyor || (!kullanici && aktifAuthKullanici) ? (
          <OturumDurumGorunumu
            oturumYukleniyor={oturumYukleniyor}
            oturumHatasi={oturumHatasi}
            yukleniyor={yukleniyor}
            tema={tema}
            styles={styles}
            onYenidenDene={() => {
              if (aktifAuthKullanici) void oturumuYukle(aktifAuthKullanici);
            }}
            onCikisYap={() => void cikisYap()}
          />
        ) : !kullanici ? (
          <GirisEkrani
            girisModu={girisModu}
            setGirisModu={setGirisModu}
            adSoyad={adSoyad}
            setAdSoyad={setAdSoyad}
            eposta={eposta}
            setEposta={setEposta}
            telefon={telefon}
            setTelefon={setTelefon}
            sifre={sifre}
            setSifre={setSifre}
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
                panelUnvanHaritasi={panelUnvanHaritasi}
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
                aktifAuthUserId={kullanici.auth_user_id ?? undefined}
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
                hizliSuzgec={akisHizliSuzgec}
                setHizliSuzgec={setAkisHizliSuzgec}
                varlikFiltresi={varlikFiltresi}
                onVarlikFiltresiTemizle={() => setVarlikFiltresi(null)}
                onVarlikSec={(etiket) => setVarlikFiltresi(etiket)}
                onBumerangYeniKartAc={(tk) => {
                  setBumerangKaynakKart(tk);
                  setYeniKartAcikMi(true);
                }}
                onBumerangTamamla={(tk) => {
                  void kartSonrakiTakipGuncelle(tk.id, null, null, 'yeni_kart_acildi').then(() => {
                    if (kullanici) void verileriYukle(kullanici);
                  });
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
                  disBaglantilar={bireyselBaglantilar}
                  disGruplar={personalGroups}
                  refreshKey={cemberRefreshKey}
                  onOpenPrivacy={(baglanti) => {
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
                  onPanelYerelRehberAc={(panel) => setYerelRehberModaliPaneli(panel)}
                  onPanelTopluPaylasimAc={(panel) =>
                    setTopluPaylasimBaglami({ panelId: panel.id })
                  }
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
                  kullanici={kullanici}
                  paneller={modPanelleri}
                  kartlar={modKartlari}
                  hareketler={modHareketleri}
                  kullaniciAdlari={kullaniciAdlari}
                  tema={tema}
                  styles={styles}
                  blurTargetRef={blurTargetRef}
                  finansRefreshKey={finansRefreshKey}
                  ustSekme={kurumsalOzetUstSekme}
                  onUstSekmeDegistir={setKurumsalOzetUstSekme}
                  onBilgiNotu={(mesaj) => setDurumNotu(mesaj)}
                  onKartDetayAc={(kart) => setDetayKartId(kart.id)}
                  onGecmisAc={gecmisiAc}
                  onAktifKartlarAc={(filtre) => {
                    setAkisHizliSuzgec(
                      filtre && filtre !== 'tumu' ? filtre : 'yok'
                    );
                    setAkisSegmenti('aktif');
                    setAktifSekme('gelenler');
                  }}
                  onTamamlananKartlarAc={() => {
                    setAkisHizliSuzgec('yok');
                    setAkisSegmenti('tamamlanan');
                    setAktifSekme('gelenler');
                  }}
                  onSeciliPanelDegisti={setSeciliKurumsalOzetPaneli}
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
                  onGecmisAc={gecmisiAc}
                  onAktifKartlarAc={() => {
                    setAkisHizliSuzgec('yok');
                    setAkisSegmenti('aktif');
                    setAktifSekme('gelenler');
                  }}
                  onTamamlananKartlarAc={() => {
                    setAkisHizliSuzgec('yok');
                    setAkisSegmenti('tamamlanan');
                    setAktifSekme('gelenler');
                  }}
                  onBanaOzelAc={() => {
                    setAkisHizliSuzgec('bana_ozel');
                    setAkisSegmenti('aktif');
                    setKartYonFiltresi('tumu');
                    setAktifSekme('gelenler');
                  }}
                  onHesaplasmalarAc={() => {
                    setAkisHizliSuzgec('hesaplasma');
                    setAkisSegmenti('aktif');
                    setKartYonFiltresi('tumu');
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
          kurumsalPanelSayisi={paneller.filter((p) => p.tip !== 'kisisel').length}
          onSekmeSec={setAktifSekme}
          onGorunumModuDegistir={gorunumModuDegistir}
          onGorunumModuSec={(hedef) => {
            setAkisAramaAcik(false);
            setAkisAramaMetni('');
            setAkisHizliSuzgec('yok');
            setKurumsalOzetUstSekme('operasyon');
            setGorunumModu(hedef);
          }}
          onYeniKartAc={yeniKartModaliniAc}
          onIsletmeDegistir={() => {
            setGorunumModu('kurumsal');
            setKurumsalOzetUstSekme('operasyon');
            setAktifSekme('ozet');
          }}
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
        panelUnvanHaritasi={panelUnvanHaritasi}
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
        onVarlikKarnesiAc={(etiket) => {
          setVarlikFiltresi(etiket);
          setAktifSekme('gelenler');
        }}
        onBumerangYeniKartAc={(tk) => {
          setBumerangKaynakKart(tk);
          setYeniKartAcikMi(true);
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
        baslangicBumerangKart={bumerangKaynakKart}
        onKapat={() => {
          setYeniKartAcikMi(false);
          setBumerangKaynakKart(null);
        }}
        onBireyselDavetAc={() => {
          setYeniKartAcikMi(false);
          setKisiselDavetSekme('olustur');
          setKisiselDavetModalAcik(true);
        }}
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
        onTopluMisafirOlusturuldu={async ({
          panelId,
          topluDagitimId,
          baslik,
          adet,
        }) => {
          setYeniKartAcikMi(false);
          setAktifSekme('gelenler');
          setTopluPaylasimBaglami({ panelId, topluDagitimId });
          if (kullanici) {
            await verileriYukle(kullanici);
          }
          setDurumNotu(
            `"${baslik}" için ${adet} kişiye anonim web kartı üretildi.`
          );
        }}
        onIzoleKartOlusturuldu={async (baslik) => {
          setYeniKartAcikMi(false);
          setAktifSekme('gelenler');
          setAkisSegmenti('aktif');
          await bireyselVerileriYukle();
          setDurumNotu(`"${baslik}" izole olarak gönderildi.`);
        }}
      />

      <BireyselModallar
        kullanici={kullanici}
        seciliDetayIzoleKart={seciliDetayIzoleKart}
        onIzoleKartKapat={() => setDetayIzoleKartId(null)}
        bireyselDavetAcik={kisiselDavetModalAcik}
        bireyselDavetSekme={kisiselDavetSekme}
        bekleyenBireyselDavetKodu={bekleyenKisiselDavetKodu}
        onBireyselDavetKapat={() => {
          setKisiselDavetModalAcik(false);
          setBekleyenKisiselDavetKodu(null);
        }}
        onBireyselQrAc={() => {
          setKisiselDavetModalAcik(false);
          setKisiselQrTarayiciAcik(true);
        }}
        bireyselQrAcik={kisiselQrTarayiciAcik}
        onBireyselQrKapat={() => {
          setKisiselQrTarayiciAcik(false);
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }}
        onBireyselQrOkundu={(kod) => {
          setKisiselQrTarayiciAcik(false);
          setBekleyenKisiselDavetKodu(kod);
          setKisiselDavetSekme('kullan');
          setKisiselDavetModalAcik(true);
        }}
        seciliGizlilikBaglanti={seciliGizlilikBaglanti}
        onGizlilikKapat={() => setSeciliGizlilikBaglanti(null)}
        onBireyselVeriYenile={bireyselVerileriYukle}
        onCemberYenile={() => setCemberRefreshKey((onceki) => onceki + 1)}
        onBilgiNotu={setDurumNotu}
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

      <PanelIslemleriModallari
        kullanici={kullanici}
        paneller={paneller}
        kartlar={kartlar}
        panelEtiketleri={panelEtiketleri}
        acceptedConnections={bireyselBaglantilar.accepted}
        davetModaliPaneli={davetModaliPaneli}
        setDavetModaliPaneli={setDavetModaliPaneli}
        uyelerModaliPaneli={uyelerModaliPaneli}
        setUyelerModaliPaneli={setUyelerModaliPaneli}
        ayarlarModaliPaneli={ayarlarModaliPaneli}
        setAyarlarModaliPaneli={setAyarlarModaliPaneli}
        kopruModaliPaneli={kopruModaliPaneli}
        setKopruModaliPaneli={setKopruModaliPaneli}
        ibanModaliPaneli={ibanModaliPaneli}
        setIbanModaliPaneli={setIbanModaliPaneli}
        sessizModaliPaneli={sessizModaliPaneli}
        setSessizModaliPaneli={setSessizModaliPaneli}
        panelYasamModalPaneli={panelYasamModalPaneli}
        setPanelYasamModalPaneli={setPanelYasamModalPaneli}
        yerelRehberModaliPaneli={yerelRehberModaliPaneli}
        setYerelRehberModaliPaneli={setYerelRehberModaliPaneli}
        topluPaylasimBaglami={topluPaylasimBaglami}
        setTopluPaylasimBaglami={setTopluPaylasimBaglami}
        panelYasamKontrolSonucu={panelYasamKontrolSonucu}
        setPanelYasamKontrolSonucu={setPanelYasamKontrolSonucu}
        panelYasamYukleniyor={panelYasamYukleniyor}
        onPanelYasamOnayla={() => void panelYasamOnayla()}
        onVerileriYukle={verileriYukle}
        onBilgiNotu={setDurumNotu}
        onBekleyenKopruSayilariGuncelle={setBekleyenKopruSayilari}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      />

      <HesapModali
        acikMi={hesapModaliAcik}
        kullanici={kullanici}
        gorunumModu={gorunumModu}
        paneller={paneller}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        temaTercihi={temaTercihi}
        onTemaTercihiSec={temaTercihiSec}
        bildirimDurumu={bildirimDurumu}
        onBildirimDurumuGuncelle={setBildirimDurumu}
        onPushTokenKaydedildi={(token) => {
          if (token) {
            aktifPushTokenRef.current = token;
          }
        }}
        onKullaniciGuncellendi={(guncel) => {
          setKullanici(guncel);
          setKullaniciAdlari((onceki) => ({
            ...onceki,
            [guncel.id]: guncel.ad_soyad,
          }));
        }}
        onArsivPanelGeriAcildi={async () => {
          if (kullanici) {
            await verileriYukle(kullanici);
          }
        }}
        onRehberAc={() => setOnboardingAcik(true)}
        onCikisYap={() => void cikisYap()}
        onBilgiNotu={(mesaj) => setDurumNotu(mesaj)}
        onKapat={() => setHesapModaliAcik(false)}
      />

      <KarsilamaAkisi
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
