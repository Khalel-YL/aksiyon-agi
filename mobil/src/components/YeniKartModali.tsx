import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, {
  ComponentRef,
  RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  YerelKisi,
  numaraliWhatsappMesajiGonder,
  telefonNormalizeEtTr,
  topluMisafirDagitimOlusturVeKaydet,
  yerelKisiEkleVeyaGuncelle,
  yerelMisafirEslesmeleriKaydet,
} from '../services/yerelRehberServisi';
import { MisafirAltMod } from './yerelRehber/YeniKartMisafirSecici';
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
  kartSablonlarimiGetir,
  kartSablonuKaydet,
  kartSablonuSil,
  kartSonrakiTakipGuncelle,
  panelUyeleriniGetirRpc,
  topluKartDagitRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  ArketipTipi,
  DisBaglanti,
  EnrichedConnection,
  GorunumModu,
  HazirKartEki,
  KapanisKurali,
  KapanisModu,
  KartKaydi,
  KartSablonu,
  KullaniciKaydi,
  PersonalGroupRow,
  PanelGorunumu,
  PanelUyesi,
} from '../types';
import {
  AKIS_KURALI_SOZLUGU,
  AliciTipi,
  uygunAkisKurallariniGetir,
} from '../utils/akisKurallariMotoru';
import {
  MOD_ALT_TUR_MATRISI,
  agBaglantisiHatasiMi,
  altMaddeKonfigurasyonuGetir,
  altTurDinamikFormAlanlari,
  ibanBicimle,
  ibanTemizle,
  kullaniciDostuHataMesaji,
  misafirKartMesajiUret,
  trIbanGecerliMi,
  whatsappIleDavetPaylas,
} from '../utils/helpers';
import { panelYetkisiVarMi } from '../config/panelYetkiMatrisi';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import {
  altTipListesiGetir,
  altTipSemasiBul,
  detaySemasiGetir,
} from '../config/kartAltTipSemalari';
import { AkilliTurSecici } from './AkilliTurSecici';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { KvkkGorselModali } from './KvkkGorselModali';
import { AltTipOzelAlanlari, TeklifKalemi } from './yeniKart/AltTipOzelAlanlari';
import { gunSonrasiTarihIso } from './yeniKart/BumerangTakipSecici';
import { DetayEkleBolumu } from './yeniKart/DetayEkleBolumu';
import { ModernTarihSaatSecici } from './yeniKart/ModernTarihSaatSecici';
import { SablonlarimSeridi } from './yeniKart/SablonlarimSeridi';
import { YeniKartHedefSecici } from './yeniKart/YeniKartHedefSecici';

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
  baslangicBumerangKart?: KartKaydi | null;
  onKapat: () => void;
  onBireyselDavetAc?: () => void;
  onEvrenselKartOlusturuldu?: (bilgi: {
    kuyrugaAlindi: boolean;
    baslik: string;
    uyariNotu?: string;
  }) => Promise<void>;
  onTopluMisafirOlusturuldu?: (bilgi: {
    panelId: string;
    topluDagitimId: string;
    baslik: string;
    adet: number;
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
  baslangicBumerangKart = null,
  onKapat,
  onBireyselDavetAc,
  onEvrenselKartOlusturuldu,
  onTopluMisafirOlusturuldu,
  onIzoleKartOlusturuldu,
}: YeniKartModaliProps) {
  const bireyselMi = gorunumModu === 'bireysel';
  const [standartArketip, setStandartArketip] =
    useState<ArketipTipi | null>(null);
  const [seciliAltTur, setSeciliAltTur] = useState<string | null>(null);
  const [teklifKalemleri, setTeklifKalemleri] = useState<TeklifKalemi[]>([]);
  const [seciliKapanis, setSeciliKapanis] = useState<KapanisKurali>('tekil');
  const [kapanisModu, setKapanisModu] = useState<KapanisModu>('herkes_ayri');
  const [gorselZorunlu, setGorselZorunlu] = useState(false);
  const [duyuruModu, setDuyuruModu] = useState(false);
  const [akisKuraliElleSecildiMi, setAkisKuraliElleSecildiMi] = useState(false);
  const [kurumsalCokluMod, setKurumsalCokluMod] = useState(false);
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
  const [acilisSayaci, setAcilisSayaci] = useState(0);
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
  const [evrenselKaydediliyor, setEvrenselKaydediliyor] = useState(false);
  const evrenselKilitRef = useRef(false);
  const [misafirModu, setMisafirModu] = useState(false);
  const [misafirAltMod, setMisafirAltMod] = useState<MisafirAltMod>('tek_kisi');
  const [misafirAliciAdi, setMisafirAliciAdi] = useState('');
  const [misafirEtiket, setMisafirEtiket] = useState('');
  const [misafirAliciTelefon, setMisafirAliciTelefon] = useState('');
  const [misafirKvkkGizliMod, setMisafirKvkkGizliMod] = useState(true);
  const [misafirRehbereKaydet, setMisafirRehbereKaydet] = useState(false);
  const [misafirWhatsappGonder, setMisafirWhatsappGonder] = useState(true);
  const [seciliYerelKisiler, setSeciliYerelKisiler] = useState<YerelKisi[]>([]);
  const [misafirPaylasimTipi, setMisafirPaylasimTipi] = useState<
    'kisi_basi' | 'esit'
  >('kisi_basi');
  const [formHatasi, setFormHatasi] = useState('');
  const [varlikEtiketi, setVarlikEtiketi] = useState('');
  const [bumerangGun, setBumerangGun] = useState<number | null>(null);
  const [bumerangOzelTarih, setBumerangOzelTarih] = useState('');
  const [bumerangNotu, setBumerangNotu] = useState('');
  const [sablonlar, setSablonlar] = useState<KartSablonu[]>([]);
  const [seciliSablonId, setSeciliSablonId] = useState<string | null>(null);
  const [sablonKaydediliyor, setSablonKaydediliyor] = useState(false);

  const siraliBaglantilar = [...acceptedConnections].sort((a, b) => {
    const aEs = a.connection?.relation_type === 'spouse' ? 0 : 1;
    const bEs = b.connection?.relation_type === 'spouse' ? 0 : 1;
    if (aEs !== bEs) return aEs - bEs;
    return (a.otherFullName || '').localeCompare(b.otherFullName || '', 'tr');
  });

  const modPanelleri = paneller.filter((p) =>
    bireyselMi ? p.tip === 'kisisel' : p.tip !== 'kisisel'
  );
  const sahipOlunanKisiselPanel =
    modPanelleri.find(
      (p) => p.tip === 'kisisel' && (p.rol === 'sahip' || p.rol === 'yedek_sahip')
    ) ?? modPanelleri[0];
  const seciliPanelAday =
    modPanelleri.find((p) => p.id === yeniPanelId) ?? modPanelleri[0];
  const seciliPanel =
    bireyselMi && bireyselHedefTipi === 'kendime'
      ? sahipOlunanKisiselPanel ?? seciliPanelAday
      : seciliPanelAday;
  const seciliYeniPanelId = seciliPanel?.id ?? '';
  const finansAktifMi = seciliPanel?.finans_katmani_aktif !== false;
  const kartOlusturYetkiliMi =
    !seciliPanel || bireyselMi || panelYetkisiVarMi(seciliPanel, 'kart_olustur');
  const denetciMi = !kartOlusturYetkiliMi;
  const topluDagitimYetkiliMi =
    bireyselMi || panelYetkisiVarMi(seciliPanel, 'toplu_dagitim');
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
  ).filter((a) => bireyselMi || finansAktifMi || a !== 'transfer_deger');

  const gorunenStandartArketipler: ArketipTipi[] = bireyselMi
    ? ['surec_gorev', 'zaman_kaynak', 'varlik_dongu', 'transfer_deger']
    : aktifPanelArketipleri.length > 0
    ? aktifPanelArketipleri
    : ['surec_gorev'];

  const seciliAltSema = altTipSemasiBul(
    gorunumModu,
    standartArketip,
    seciliAltTur
  );
  const altBolumListesi = altTipListesiGetir(gorunumModu, standartArketip);
  const seciliAltBolumObj = seciliAltSema
    ? {
        kod: seciliAltSema.kod,
        etiket: seciliAltSema.etiket,
        ornekPlaceholder: seciliAltSema.baslikPlaceholder,
        tarihEtiketi: seciliAltSema.tarihEtiketi,
        tutarEtiketi: 'Tutar (₺)',
      }
    : undefined;
  const altMaddeKonfig = altMaddeKonfigurasyonuGetir(
    standartArketip ?? 'surec_gorev',
    seciliAltSema?.kod ?? seciliAltTur ?? '',
    bireyselMi
  );
  const dinamikAlanlar = altTurDinamikFormAlanlari(
    gorunumModu,
    standartArketip ?? 'surec_gorev',
    seciliAltSema?.kod ?? seciliAltTur ?? ''
  );

  const topluMod =
    !bireyselMi &&
    topluDagitimYetkiliMi &&
    (kurumsalCokluMod || seciliKapanis === 'toplu_dagitim');
  const tahsilatMi =
    (bireyselMi || finansAktifMi) && standartArketip === 'transfer_deger';
  const acilMi = oncelik === 'Acil';

  const aliciTipi: AliciTipi = bireyselMi
    ? bireyselHedefTipi === 'kendime'
      ? 'kendime'
      : bireyselHedefTipi === 'kisi'
      ? 'tek_kisi'
      : 'coklu'
    : kurumsalCokluMod
    ? 'coklu'
    : !seciliDisBaglantiId && (!hedefKullaniciId || hedefKullaniciId === kullanici?.id)
    ? 'kendime'
    : 'tek_kisi';

  const aktifAltTurKodu = seciliAltSema?.kod ?? seciliAltTur ?? '';
  const akisMotoruSonucu = uygunAkisKurallariniGetir({
    mod: gorunumModu,
    arketip: standartArketip ?? 'surec_gorev',
    altTur: aktifAltTurKodu,
    aliciTipi,
  });

  const izinliAkisSecenekleri = akisMotoruSonucu.secenekler.filter(
    (s) => topluDagitimYetkiliMi || s.kod !== 'toplu_dagitim'
  );

  useEffect(() => {
    if (!topluDagitimYetkiliMi) {
      if (kurumsalCokluMod) setKurumsalCokluMod(false);
      if (seciliKapanis === 'toplu_dagitim') {
        setSeciliKapanis(akisMotoruSonucu.goster ? 'ikili_mutabakat' : 'tekil');
      }
    }
  }, [
    topluDagitimYetkiliMi,
    kurumsalCokluMod,
    seciliKapanis,
    akisMotoruSonucu.goster,
  ]);

  useEffect(() => {
    if (!akisMotoruSonucu.goster) {
      if (seciliKapanis !== 'tekil') setSeciliKapanis('tekil');
      if (akisKuraliElleSecildiMi) setAkisKuraliElleSecildiMi(false);
      return;
    }
    const gecerliMi = izinliAkisSecenekleri.some(
      (s) => s.kod === seciliKapanis
    );
    if (!gecerliMi) {
      const varsayilan =
        izinliAkisSecenekleri.find((s) => s.kod === akisMotoruSonucu.varsayilan)
          ?.kod ??
        izinliAkisSecenekleri[0]?.kod ??
        'ikili_mutabakat';
      setSeciliKapanis(varsayilan);
      setAkisKuraliElleSecildiMi(false);
    }
  }, [
    akisMotoruSonucu.goster,
    akisMotoruSonucu.varsayilan,
    topluDagitimYetkiliMi,
    gorunumModu,
    standartArketip,
    aktifAltTurKodu,
    aliciTipi,
  ]);

  const formuSifirla = () => {
    setStandartArketip(null);
    setSeciliAltTur(null);
    setTeklifKalemleri([]);
    setSeciliKapanis('tekil');
    setKapanisModu('herkes_ayri');
    setGorselZorunlu(false);
    setDuyuruModu(false);
    setAkisKuraliElleSecildiMi(false);
    setKurumsalCokluMod(false);
    setOncelik('Normal');
    setOzelAlanDegerleri({});
    setSeciliDisBaglantiId('');
    setYeniBaslik('');
    setBaslikElleDuzenlendi(false);
    setYeniOzet('');
    setYeniTutar('');
    setVadeTarihi('');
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
    setVarlikEtiketi('');
    setBumerangGun(null);
    setBumerangOzelTarih('');
    setBumerangNotu('');
    setSeciliSablonId(null);
    setMisafirModu(false);
    setMisafirAltMod('tek_kisi');
    setMisafirAliciAdi('');
    setMisafirEtiket('');
    setMisafirAliciTelefon('');
    setMisafirKvkkGizliMod(true);
    setMisafirRehbereKaydet(false);
    setMisafirWhatsappGonder(true);
    setSeciliYerelKisiler([]);
    setMisafirPaylasimTipi('kisi_basi');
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
      setAcilisSayaci((s) => s + 1);
      const hedefVarsayilan = bireyselMi
        ? sahipOlunanKisiselPanel
        : modPanelleri[0];
      if (
        hedefVarsayilan &&
        (!modPanelleri.some((p) => p.id === yeniPanelId) ||
          (bireyselMi && yeniPanelId !== hedefVarsayilan.id))
      ) {
        setYeniPanelId(hedefVarsayilan.id);
      }
      if (baslangicBumerangKart) {
        if (baslangicBumerangKart.arketip) {
          setStandartArketip(baslangicBumerangKart.arketip);
        }
        const altTur = String(baslangicBumerangKart.ozel_alanlar?.alt_tur ?? '');
        if (altTur) setSeciliAltTur(altTur);
        setYeniBaslik(`${baslangicBumerangKart.baslik} (Takip)`);
        setBaslikElleDuzenlendi(true);
        if (baslangicBumerangKart.varlik_etiketi) {
          setVarlikEtiketi(baslangicBumerangKart.varlik_etiketi);
        }
        if (baslangicBumerangKart.sonraki_takip_notu) {
          setYeniOzet(baslangicBumerangKart.sonraki_takip_notu);
        }
        if (baslangicBumerangKart.hedef_kullanici_id) {
          setHedefKullaniciId(baslangicBumerangKart.hedef_kullanici_id);
        }
      }
    } else {
      formuSifirla();
    }
  }, [acikMi, gorunumModu, baslangicBumerangKart]);

  useEffect(() => {
    if (!acikMi || !kullanici) return;
    let iptal = false;
    kartSablonlarimiGetir(gorunumModu, seciliYeniPanelId || null)
      .then((liste) => {
        if (!iptal) setSablonlar(liste);
      })
      .catch(() => {
        if (!iptal) setSablonlar([]);
      });
    return () => {
      iptal = true;
    };
  }, [acikMi, gorunumModu, seciliYeniPanelId, kullanici?.id]);

  useEffect(() => {
    if (!acikMi) return;
    if (
      bireyselMi &&
      bireyselHedefTipi === 'kendime' &&
      sahipOlunanKisiselPanel &&
      yeniPanelId !== sahipOlunanKisiselPanel.id
    ) {
      setYeniPanelId(sahipOlunanKisiselPanel.id);
    }
  }, [acikMi, bireyselMi, bireyselHedefTipi, sahipOlunanKisiselPanel?.id, yeniPanelId]);

  useEffect(() => {
    if (standartArketip && !gorunenStandartArketipler.includes(standartArketip)) {
      setStandartArketip(null);
      setSeciliAltTur(null);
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
    if (!bireyselMi && !gorunenStandartArketipler.includes(arkKod)) {
      setFormHatasi(
        'Bu tür seçili panelde kapalı — panel ayarından açabilirsiniz.'
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
      return;
    }
    setStandartArketip(arkKod);
    setSeciliAltTur(null);
    setAkisDetayAcik(false);
    setOzelAlanDegerleri({});
    setAltMaddeler([]);
    setTeklifKalemleri([]);
    setVarlikEtiketi('');
    setBumerangGun(null);
    setBumerangOzelTarih('');
    setBumerangNotu('');
    setSeciliSablonId(null);
    setGorselZorunlu(false);
    setMisafirModu(false);
    setMisafirAltMod('tek_kisi');
    setMisafirAliciAdi('');
    setMisafirEtiket('');
    setMisafirAliciTelefon('');
    setSeciliYerelKisiler([]);
    if (!baslikElleDuzenlendi) {
      setYeniBaslik('');
    }
    setFormHatasi('');
  };

  const altBolumSec = (kod: string) => {
    setSeciliAltTur(kod);
    setAkisDetayAcik(false);
    const yeniSema = altTipSemasiBul(gorunumModu, standartArketip, kod);
    setOzelAlanDegerleri({});
    setAltMaddeler([]);
    setTeklifKalemleri([]);
    setVarlikEtiketi('');
    setBumerangGun(null);
    setBumerangOzelTarih('');
    setBumerangNotu('');
    setSeciliSablonId(null);
    setGorselZorunlu(Boolean(yeniSema?.varsayilanGorselZorunlu && !kendimeMi));
    setMisafirModu(false);
    setMisafirAltMod('tek_kisi');
    setMisafirAliciAdi('');
    setMisafirEtiket('');
    setMisafirAliciTelefon('');
    setSeciliYerelKisiler([]);
    if (!baslikElleDuzenlendi) {
      setYeniBaslik('');
    }
    if (!akisKuraliElleSecildiMi) {
      setSeciliKapanis(
        uygunAkisKurallariniGetir({
          mod: gorunumModu,
          arketip: standartArketip ?? 'surec_gorev',
          altTur: kod,
          aliciTipi,
        }).varsayilan
      );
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
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Görsel seçilemedi.'));
    } finally {
      setGorselSeciliyor(false);
    }
  };

  const formuGonder = async () => {
    if (
      evrenselKilitRef.current ||
      yukleniyor ||
      izoleKaydediliyor ||
      evrenselKaydediliyor
    ) {
      return;
    }
    if (!kullanici) {
      setFormHatasi('Kullanıcı oturumu bulunamadı. Lütfen tekrar giriş yapın.');
      return;
    }
    if (denetciMi) {
      setFormHatasi('Bu rol/yetki profilinde yeni kart oluşturulamaz.');
      return;
    }
    if (!standartArketip || !seciliAltTur) {
      setFormHatasi('Lütfen önce kart türünü ve alt başlığını seçin.');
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

    if (misafirModu) {
      if (misafirAltMod === 'rehber_coklu') {
        if (!topluDagitimYetkiliMi) {
          setFormHatasi('Toplu web kartı dağıtımı yetkiniz bulunmuyor.');
          return;
        }
        if (seciliYerelKisiler.length === 0) {
          setFormHatasi('Lütfen cihaz rehberinden en az bir kişi seçiniz.');
          return;
        }
        if (seciliYerelKisiler.length > 250) {
          setFormHatasi('Tek seferde en fazla 250 kişiye toplu web kartı oluşturulabilir.');
          return;
        }
      } else {
        if (!misafirAliciAdi.trim()) {
          setFormHatasi('Uygulamasız kişi için ad / müşteri adı giriniz.');
          return;
        }
        if (misafirAliciTelefon.replace(/\D/g, '').length < 10) {
          setFormHatasi('Lütfen en az 10 haneli geçerli bir telefon numarası giriniz.');
          return;
        }
      }
    }

    if (!misafirModu && bireyselMi && bireyselHedefTipi !== 'kendime') {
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
        : String(
            ozelAlanDegerleri.tarih ??
              (tarihAlani ? ozelAlanDegerleri[tarihAlani.anahtar] ?? '' : '')
          );
      const temizTarih = hamTarih.trim();

      const izoleOzelAlanlar: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(ozelAlanDegerleri)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          izoleOzelAlanlar[k] = v;
        }
      }

      const content: Record<string, unknown> = {
        tur: standartArketip,
        alt_tur: seciliAltSema?.kod ?? seciliAltTur,
        alt_tur_etiket: seciliAltSema?.etiket ?? seciliAltTur,
        akis_kurali: seciliKapanis,
        akis_kurali_etiket:
          (AKIS_KURALI_SOZLUGU as Record<string, { etiket: string }>)[
            seciliKapanis
          ]?.etiket ?? 'Tek Adımda',
        gorsel_zorunlu: duyuruAktifMi ? false : gorselZorunlu,
        kapanis_modu: kapanisModu,
        duyuru_modu: duyuruAktifMi,
      };
      if (yeniOzet.trim()) content.not = yeniOzet.trim();
      if (temizTarih) content.tarih = temizTarih;
      const birlesikIzoleAlanlar = { ...ozelAlanDegerleri, ...izoleOzelAlanlar };
      if (Object.keys(birlesikIzoleAlanlar).length > 0) {
        content.ozel_alanlar = birlesikIzoleAlanlar;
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
          kapanis: seciliKapanis === 'tekil' ? 'tekil' : 'ikili_mutabakat',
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

    const teklifAraToplam = teklifKalemleri.reduce(
      (t, k) => t + k.adet * k.birimFiyat,
      0
    );
    const teklifKdvOran =
      Number(String(ozelAlanDegerleri.kdv_orani ?? '%20').replace('%', '')) || 0;
    const teklifGenelToplam =
      teklifAraToplam + (teklifAraToplam * teklifKdvOran) / 100;

    const sayisalTutar =
      seciliAltTur === 'teklif_hakedis' && teklifKalemleri.length > 0
        ? Number(teklifGenelToplam.toFixed(2))
        : (tahsilatMi || String(ozelAlanDegerleri.tutar ?? yeniTutar).trim()) &&
          (yeniTutar.trim() || String(ozelAlanDegerleri.tutar ?? '').trim())
        ? Number(
            (yeniTutar.trim() || String(ozelAlanDegerleri.tutar ?? '')).replace(
              ',',
              '.'
            )
          )
        : null;

    if (tahsilatMi) {
      if (
        sayisalTutar === null ||
        !Number.isFinite(sayisalTutar) ||
        sayisalTutar <= 0
      ) {
        setFormHatasi(
          seciliAltTur === 'teklif_hakedis'
            ? 'Teklif / Hakediş için en az 1 kalem ekleyiniz.'
            : 'Lütfen geçerli bir tutar giriniz.'
        );
        return;
      }
      const temizIban = ibanTemizle(iban);
      if (temizIban && !trIbanGecerliMi(temizIban)) {
        setFormHatasi('TR IBAN 26 karakter olmalıdır (TR + 24 rakam).');
        return;
      }
      const temizVade = vadeTarihi.trim();
      if (temizVade && !/^\d{4}-\d{2}-\d{2}$/.test(temizVade)) {
        setFormHatasi('Son ödeme tarihi geçerli değil.');
        return;
      }
    }

    const temizOzelAlanlar: Record<string, any> = {
      alt_tur: seciliAltSema?.kod ?? seciliAltTur,
      alt_tur_etiket: seciliAltSema?.etiket ?? seciliAltTur,
    };
    if (seciliAltSema?.oncelikGoster) {
      temizOzelAlanlar.oncelik = oncelik;
    }

    for (const [anahtar, ham] of Object.entries(ozelAlanDegerleri)) {
      if (ham !== undefined && ham !== null && String(ham).trim() !== '') {
        temizOzelAlanlar[anahtar] = ham;
      }
    }
    if (
      sayisalTutar !== null &&
      Number.isFinite(sayisalTutar) &&
      sayisalTutar > 0
    ) {
      temizOzelAlanlar.tutar = sayisalTutar;
    }
    if (seciliAltTur === 'teklif_hakedis' && teklifKalemleri.length > 0) {
      temizOzelAlanlar.teklif_kalemleri = teklifKalemleri;
      temizOzelAlanlar.ara_toplam = Number(teklifAraToplam.toFixed(2));
      temizOzelAlanlar.genel_toplam = Number(teklifGenelToplam.toFixed(2));
    }
    if (seciliAltTur === 'ortak_masraf' && sayisalTutar && sayisalTutar > 0) {
      const kisiSayisi = Math.max(
        1,
        Number(ozelAlanDegerleri.kisi_sayisi ?? 2) || 2
      );
      temizOzelAlanlar.kisi_basi_pay = Number(
        (sayisalTutar / kisiSayisi).toFixed(2)
      );
    }
    if (
      String(ozelAlanDegerleri.saat_baslangic ?? '').trim() &&
      String(ozelAlanDegerleri.saat_bitis ?? '').trim()
    ) {
      temizOzelAlanlar.saat_araligi = `${ozelAlanDegerleri.saat_baslangic} - ${ozelAlanDegerleri.saat_bitis}`;
    }

    evrenselKilitRef.current = true;
    setEvrenselKaydediliyor(true);
    try {
      if (misafirModu && misafirAltMod === 'rehber_coklu') {
        const kisiBasiTutar =
          tahsilatMi && sayisalTutar !== null && sayisalTutar > 0
            ? misafirPaylasimTipi === 'kisi_basi'
              ? Number(sayisalTutar.toFixed(2))
              : Number((sayisalTutar / seciliYerelKisiler.length).toFixed(2))
            : null;
        const { topluDagitimId: dagitimIdKopya, eslesmeler: yeniEslesmeler } =
          await topluMisafirDagitimOlusturVeKaydet({
            panelId: seciliYeniPanelId,
            baslik: yeniBaslik.trim(),
            arketip: standartArketip,
            maliKritik: tahsilatMi,
            tutar: kisiBasiTutar,
            paraBirimi: 'TRY',
            aciklama: yeniOzet.trim() || null,
            ozelAlanlar: temizOzelAlanlar,
            vadeTarihi: tahsilatMi ? vadeTarihi.trim() || null : null,
            seciliKisiler: seciliYerelKisiler,
            altMaddeler: etkinAltMaddeler,
          });
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const baslikKopya = yeniBaslik.trim();
        const panelIdKopya = seciliYeniPanelId;
        if (yeniEslesmeler.length === 1 && misafirWhatsappGonder) {
          const tek = yeniEslesmeler[0];
          void numaraliWhatsappMesajiGonder(
            tek.yerelTelefon,
            misafirKartMesajiUret({
              baslik: baslikKopya,
              erisimKodu: tek.misafirErisimKodu,
              aliciAdi: tek.yerelAd,
              gonderenAdi: kullanici.ad_soyad,
            })
          );
        }
        formuSifirla();
        if (yeniEslesmeler.length >= 2 && onTopluMisafirOlusturuldu && dagitimIdKopya) {
          await onTopluMisafirOlusturuldu({
            panelId: panelIdKopya,
            topluDagitimId: dagitimIdKopya,
            baslik: baslikKopya,
            adet: yeniEslesmeler.length,
          });
        } else if (onEvrenselKartOlusturuldu) {
          await onEvrenselKartOlusturuldu({
            kuyrugaAlindi: false,
            baslik: baslikKopya,
          });
        }
        return;
      }

      if (misafirModu && misafirAltMod === 'tek_kisi' && misafirRehbereKaydet) {
        await yerelKisiEkleVeyaGuncelle(seciliYeniPanelId, [
          {
            adSoyad: misafirAliciAdi.trim(),
            telefon: misafirAliciTelefon.trim(),
            etiket: misafirEtiket.trim() || undefined,
          },
        ]).catch((err) => {
          console.warn('[YeniKartModali] Yerel rehbere kaydedilemedi:', err);
        });
      }
      const maliTopluDagitimMi =
        topluMod &&
        topluDagitimYetkiliMi &&
        tahsilatMi &&
        seciliKapanis === 'toplu_dagitim';

      if (maliTopluDagitimMi) {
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
          paylasimTipi:
            ozelAlanDegerleri.dagitim_modu === 'Kişi Başı Tutar'
              ? 'kisi_basi'
              : 'esit',
          hedefKullaniciIdleri: seciliTopluUyeler,
          aciklama: yeniOzet.trim() || null,
          ozelAlanlar: temizOzelAlanlar,
          vadeTarihi: tahsilatMi ? vadeTarihi.trim() || null : null,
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
      const cokluKisiModu =
        !bireyselMi &&
        (kurumsalCokluMod || seciliKapanis === 'toplu_dagitim') &&
        !maliTopluDagitimMi;

      if (cogunlukModu && seciliTopluUyeler.length < 2) {
        setFormHatasi('Çoğunluk oyu için en az 2 katılımcı seçiniz.');
        return;
      }
      if (cokluKisiModu && seciliTopluUyeler.length === 0) {
        setFormHatasi('Çoklu gönderim için en az bir üye seçiniz.');
        return;
      }

      const katilimciListesi =
        cogunlukModu || cokluKisiModu
          ? seciliTopluUyeler.map((uid, idx) => ({
              kullanici_id: uid,
              katilim_tipi: 'onayci',
              sira_no: idx + 1,
            }))
          : undefined;

      const seciliHedefId =
        katilimciListesi && katilimciListesi.length > 0
          ? null
          : bireyselMi && bireyselHedefTipi === 'kendime'
          ? kullanici.id
          : seciliDisBaglantiId
          ? null
          : hedefKullaniciId || kullanici.id;

      const bumerangTarihIso = bumerangGun
        ? gunSonrasiTarihIso(bumerangGun)
        : /^\d{4}-\d{2}-\d{2}$/.test(bumerangOzelTarih.trim())
        ? `${bumerangOzelTarih.trim()}T09:00:00+03:00`
        : null;

      const sonuc = await evrenselKartOlusturRpc({
        panelId: seciliYeniPanelId,
        baslik: yeniBaslik.trim(),
        sablonId: seciliSablonId,
        arketip: standartArketip,
        kapanis: seciliKapanis,
        maliKritik: tahsilatMi,
        aciklama: yeniOzet.trim() || null,
        ozelAlanlar: temizOzelAlanlar,
        tutar:
          sayisalTutar !== null &&
          Number.isFinite(sayisalTutar) &&
          sayisalTutar > 0
            ? sayisalTutar
            : null,
        paraBirimi: 'TRY',
        hedefKullaniciId: misafirModu ? null : seciliHedefId,
        disBaglantiId: misafirModu ? null : seciliDisBaglantiId || null,
        acilMi,
        gorselZorunlu: duyuruAktifMi || kendimeMi || misafirModu ? false : gorselZorunlu,
        kapanisModu:
          duyuruAktifMi || misafirModu
            ? 'herkes_ayri'
            : katilimciListesi && katilimciListesi.length > 1
            ? kapanisModu
            : 'herkes_ayri',
        duyuruModu: misafirModu ? false : duyuruAktifMi,
        katilimcilar: misafirModu ? undefined : katilimciListesi,
        sonrakiTakipTarihi: bumerangTarihIso,
        sonrakiTakipNotu: bumerangTarihIso ? bumerangNotu.trim() || null : null,
        varlikEtiketi: varlikEtiketi.trim() || null,
        misafirAliciAdi: misafirModu
          ? misafirKvkkGizliMod
            ? misafirEtiket.trim() || misafirAliciAdi.trim()
            : misafirAliciAdi.trim()
          : null,
        misafirAliciTelefon:
          misafirModu && !misafirKvkkGizliMod
            ? misafirAliciTelefon.trim()
            : null,
      });

      if (!sonuc.kuyrugaAlindi && sonuc.kartId && baslangicBumerangKart) {
        kartSonrakiTakipGuncelle(
          baslangicBumerangKart.id,
          baslangicBumerangKart.sonraki_takip_tarihi ?? null,
          baslangicBumerangKart.sonraki_takip_notu ?? null,
          'yeni_kart_acildi'
        ).catch((err) => console.warn('[YeniKartModali] Bumerang güncelleme:', err));
      }

      const uyariNotlari: string[] = [];
      if (!sonuc.kuyrugaAlindi && sonuc.kartId) {
        const temizIban = ibanTemizle(iban);
        const temizAlici = aliciAdi.trim();
        const temizBanka = bankaAdi.trim();
        const temizVade = vadeTarihi.trim();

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
      if (misafirModu && sonuc.kartId && sonuc.misafirErisimKodu) {
        const normTel =
          telefonNormalizeEtTr(misafirAliciTelefon) ??
          misafirAliciTelefon.trim();
        await yerelMisafirEslesmeleriKaydet([
          {
            kartId: sonuc.kartId,
            panelId: seciliYeniPanelId,
            baslik: baslikKopya,
            tutar:
              sayisalTutar !== null &&
              Number.isFinite(sayisalTutar) &&
              sayisalTutar > 0
                ? sayisalTutar
                : null,
            yerelAd: misafirAliciAdi.trim(),
            yerelTelefon: normTel,
            yerelEtiket: misafirEtiket.trim() || undefined,
            misafirErisimKodu: sonuc.misafirErisimKodu,
            whatsappGonderildi: Boolean(misafirWhatsappGonder),
            gonderimZamani: misafirWhatsappGonder
              ? new Date().toISOString()
              : undefined,
            olusturulmaTarihi: new Date().toISOString(),
          },
        ]).catch((err) => {
          console.warn('[YeniKartModali] Yerel eşleşme yazılamadı:', err);
        });
      }
      if (misafirModu && sonuc.misafirErisimKodu && misafirWhatsappGonder) {
        const mesaj = misafirKartMesajiUret({
          baslik: baslikKopya,
          erisimKodu: sonuc.misafirErisimKodu,
          aliciAdi: misafirAliciAdi,
          gonderenAdi: kullanici.ad_soyad,
        });
        if (misafirAliciTelefon.trim()) {
          void numaraliWhatsappMesajiGonder(misafirAliciTelefon, mesaj);
        } else {
          void whatsappIleDavetPaylas(mesaj);
        }
      }
      if (!sonuc.kuyrugaAlindi && !kendimeMi && !misafirModu) {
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
    } finally {
      evrenselKilitRef.current = false;
      setEvrenselKaydediliyor(false);
    }
  };

  const seciliAkisKuralObj =
    akisMotoruSonucu.secenekler.find((x) => x.kod === seciliKapanis) ??
    (AKIS_KURALI_SOZLUGU as Record<string, { kod: KapanisKurali; etiket: string; aciklama: string }>)[
      seciliKapanis
    ] ??
    AKIS_KURALI_SOZLUGU.tekil;
  const seciliAkisEtiketi = seciliAkisKuralObj.etiket;

  const izoleModAktifMi = bireyselMi && izoleHedefModu !== 'yok';
  const islemSuruyorMu =
    yukleniyor || izoleKaydediliyor || evrenselKaydediliyor;

  const kendimeMi = aliciTipi === 'kendime';
  const zamanOdakliAnaFormMu = Boolean(
    seciliAltSema && seciliAltSema.tarihModu !== 'yok'
  );

  const aktifTarihVarMi =
    Boolean(vadeTarihi.trim()) ||
    dinamikAlanlar.some(
      (a) =>
        a.tip === 'tarih' &&
        Boolean(String(ozelAlanDegerleri[a.anahtar] ?? '').trim())
    );

  const aktifDetaySemasi = detaySemasiGetir(seciliAltSema);

  const sablonUygula = (s: KartSablonu) => {
    setSeciliSablonId(s.id);
    setStandartArketip(s.arketip);
    setSeciliAltTur(s.alt_tur ?? null);
    if (s.varsayilan_baslik) {
      setYeniBaslik(s.varsayilan_baslik);
      setBaslikElleDuzenlendi(true);
    }
    if (s.varsayilan_not) setYeniOzet(s.varsayilan_not);
    if (Array.isArray(s.varsayilan_adimlar) && s.varsayilan_adimlar.length > 0) {
      setAltMaddeler(s.varsayilan_adimlar.map(String));
    }
    if (s.varsayilan_ozel_alanlar && typeof s.varsayilan_ozel_alanlar === 'object') {
      setOzelAlanDegerleri(s.varsayilan_ozel_alanlar);
      if (s.varsayilan_ozel_alanlar.varlik_etiketi) {
        setVarlikEtiketi(String(s.varsayilan_ozel_alanlar.varlik_etiketi));
      }
    }
    setGorselZorunlu(Boolean(s.gorsel_zorunlu));
    if (s.varsayilan_takip_gun) {
      setBumerangGun(s.varsayilan_takip_gun);
      setBumerangOzelTarih('');
    }
    setFormHatasi('');
  };

  const sablonSil = async (sablonId: string) => {
    try {
      await kartSablonuSil(sablonId);
      setSablonlar((prev) => prev.filter((x) => x.id !== sablonId));
      if (seciliSablonId === sablonId) setSeciliSablonId(null);
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Şablon silinemedi.'));
    }
  };

  const sablonKaydet = async (ad: string) => {
    if (!standartArketip) {
      setFormHatasi('Şablon kaydetmek için önce bir kategori seçin.');
      return;
    }
    setSablonKaydediliyor(true);
    try {
      const yeni = await kartSablonuKaydet({
        kapsam: gorunumModu,
        panelId: gorunumModu === 'kurumsal' ? seciliYeniPanelId || null : null,
        ad,
        arketip: standartArketip,
        altTur: seciliAltSema?.kod ?? seciliAltTur,
        varsayilanBaslik: yeniBaslik.trim() || null,
        varsayilanNot: yeniOzet.trim() || null,
        varsayilanAdimlar: altMaddeler,
        varsayilanOzelAlanlar: {
          ...ozelAlanDegerleri,
          ...(varlikEtiketi.trim() ? { varlik_etiketi: varlikEtiketi.trim() } : {}),
        },
        gorselZorunlu,
        varsayilanTakipGun: bumerangGun,
      });
      setSablonlar((prev) => [yeni, ...prev]);
      setSeciliSablonId(yeni.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Şablon kaydedilemedi.'));
    } finally {
      setSablonKaydediliyor(false);
    }
  };

  const detayOzetParcalari: string[] = [];
  if (aktifTarihVarMi) detayOzetParcalari.push('Tarih');
  if (oncelik !== 'Normal') detayOzetParcalari.push(oncelik);
  if (altMaddeler.length > 0) {
    detayOzetParcalari.push(`${altMaddeler.length} madde`);
  }
  if (hazirEkler.length > 0) detayOzetParcalari.push(`${hazirEkler.length} ek`);
  if (varlikEtiketi.trim()) detayOzetParcalari.push(varlikEtiketi.trim());
  if (bumerangGun || bumerangOzelTarih) detayOzetParcalari.push('Takip');
  if (yeniOzet.trim()) detayOzetParcalari.push('Not');
  if (seciliKapanis !== 'tekil') detayOzetParcalari.push(seciliAkisEtiketi);
  if (seciliDisBaglantiId) detayOzetParcalari.push('Dış Bağlantı');
  const detayOzetMetni =
    detayOzetParcalari.length > 0
      ? detayOzetParcalari.join(' · ')
      : seciliAltSema
      ? aktifDetaySemasi.detayButonOzeti
      : '';

  useEffect(() => {
    if (kendimeMi) {
      if (seciliKapanis !== 'tekil') setSeciliKapanis('tekil');
      setGorselZorunlu(false);
      setDuyuruModu(false);
    }
  }, [kendimeMi, seciliKapanis]);

  useEffect(() => {
    if (standartArketip === 'transfer_deger' && duyuruModu) {
      setDuyuruModu(false);
    }
  }, [standartArketip, duyuruModu]);

  const duyuruAktifMi =
    !kendimeMi && !misafirModu && standartArketip !== 'transfer_deger' && duyuruModu;

  const gonderButonMetni = islemSuruyorMu
    ? 'Gönderiliyor...'
    : misafirModu
    ? misafirAltMod === 'rehber_coklu'
      ? `${seciliYerelKisiler.length} Kişiye Web Kartı Oluştur`
      : misafirWhatsappGonder
      ? "Oluştur ve WhatsApp'ta Gönder"
      : 'Web Kartını Oluştur'
    : duyuruAktifMi
    ? 'Duyuruyu Gönder'
    : izoleModAktifMi
    ? 'Özel Gönder'
    : topluMod && topluDagitimYetkiliMi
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
      <View
        style={[
          styles.modalUst,
          {
            marginBottom: 0,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: tema.sinir,
          },
        ]}
      >
        <Text style={styles.modalBaslik}>
          {bireyselMi ? 'Yeni Bireysel Kart' : 'Yeni İşlem Kartı'}
        </Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flexShrink: 1, overflow: 'hidden' }}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* 0) Tek Tıkla Şablonlarım Şeridi */}
        <SablonlarimSeridi
          sablonlar={sablonlar}
          seciliSablonId={seciliSablonId}
          onSablonSec={sablonUygula}
          onSablonSil={(id) => void sablonSil(id)}
          tema={tema}
        />

        {/* 1) Model A Akıllı Tür Seçici */}
        <Text style={styles.alanEtiketi}>Ne için?</Text>
        <AkilliTurSecici
          gorunumModu={gorunumModu}
          seciliArketip={standartArketip}
          seciliAltTur={seciliAltTur}
          gorunenArketipler={gorunenStandartArketipler}
          finansAktifMi={finansAktifMi}
          anaTurEtiketleri={INSAN_DILI_TUR_ETIKETLERI[gorunumModu]}
          tema={tema}
          acilisSayaci={acilisSayaci}
          onArketipSec={arketipSec}
          onAltTurSec={altBolumSec}
        />

        {/* 2) Başlık + Alt Başlık Seçildiyse Dinamik Tarih/Saat & Özel Alanlar */}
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
            seciliAltSema?.baslikPlaceholder ??
            (standartArketip
              ? INSAN_DILI_ORNEK_BASLIK[gorunumModu][standartArketip]
              : 'Önce yukarıdan tür seçip başlık yazın...')
          }
          placeholderTextColor={tema.placeholder}
        />

        {seciliAltSema && seciliAltSema.tarihModu !== 'yok' ? (
          <ModernTarihSaatSecici
            etiket={seciliAltSema.tarihEtiketi ?? 'Tarih'}
            tarihModu={seciliAltSema.tarihModu}
            tarih={
              tahsilatMi
                ? vadeTarihi
                : String(ozelAlanDegerleri.tarih ?? '')
            }
            onTarihDegis={(yeniIso) => {
              if (tahsilatMi) {
                setVadeTarihi(yeniIso);
              } else {
                setOzelAlanDegerleri((o) => ({ ...o, tarih: yeniIso }));
              }
              if (formHatasi) setFormHatasi('');
            }}
            bitisTarihi={String(ozelAlanDegerleri.bitis_tarihi ?? '')}
            onBitisTarihiDegis={(yeniIso) => {
              setOzelAlanDegerleri((o) => ({ ...o, bitis_tarihi: yeniIso }));
            }}
            saatBaslangic={String(
              ozelAlanDegerleri.saat_baslangic ??
                ozelAlanDegerleri.saat ??
                (seciliAltSema.tarihModu === 'vardiya' ? '08:00' : '09:00')
            )}
            onSaatBaslangicDegis={(s) => {
              setOzelAlanDegerleri((o) => ({
                ...o,
                saat: s,
                saat_baslangic: s,
              }));
            }}
            saatBitis={String(
              ozelAlanDegerleri.saat_bitis ??
                (seciliAltSema.tarihModu === 'vardiya' ? '16:00' : '10:00')
            )}
            onSaatBitisDegis={(s) => {
              setOzelAlanDegerleri((o) => ({
                ...o,
                saat_bitis: s,
              }));
            }}
            tema={tema}
            styles={styles}
          />
        ) : null}

        {seciliAltSema ? (
          <AltTipOzelAlanlari
            sema={seciliAltSema}
            ozelAlanDegerleri={ozelAlanDegerleri}
            onAlanDegistir={(anahtar, deger) => {
              setOzelAlanDegerleri((o) => ({ ...o, [anahtar]: deger }));
              if (formHatasi) setFormHatasi('');
            }}
            tutarMetni={yeniTutar}
            onTutarDegis={(m) => {
              setYeniTutar(m);
              if (formHatasi) setFormHatasi('');
            }}
            seciliKisiSayisi={
              bireyselMi
                ? Math.max(1, seciliCemberUyeleri.length + 1)
                : Math.max(1, seciliTopluUyeler.length || 1)
            }
            altMaddeler={altMaddeler}
            setAltMaddeler={setAltMaddeler}
            teklifKalemleri={teklifKalemleri}
            setTeklifKalemleri={setTeklifKalemleri}
            tema={tema}
            styles={styles}
          />
        ) : null}

        <YeniKartHedefSecici
          kullanici={kullanici}
          gorunumModu={gorunumModu}
          modPanelleri={modPanelleri}
          seciliYeniPanelId={seciliYeniPanelId}
          setYeniPanelId={setYeniPanelId}
          panelUyeleri={panelUyeleri}
          panelEtiketleri={panelEtiketleri}
          uyeAcikIsSayilari={uyeAcikIsSayilari}
          uyelerYukleniyor={uyelerYukleniyor}
          uyeCevrimdisiNotu={uyeCevrimdisiNotu}
          yildizKatilimciMi={yildizKatilimciMi}
          topluDagitimYetkiliMi={topluDagitimYetkiliMi}
          kurumsalCokluMod={kurumsalCokluMod}
          setKurumsalCokluMod={setKurumsalCokluMod}
          topluMod={topluMod}
          seciliTopluUyeler={seciliTopluUyeler}
          tumunuSecVeyaTemizle={tumunuSecVeyaTemizle}
          topluUyeSecimDegistir={topluUyeSecimDegistir}
          hedefKullaniciId={hedefKullaniciId}
          setHedefKullaniciId={setHedefKullaniciId}
          seciliKapanis={seciliKapanis}
          setSeciliKapanis={setSeciliKapanis}
          setAkisKuraliElleSecildiMi={setAkisKuraliElleSecildiMi}
          akisGoster={akisMotoruSonucu.goster && !duyuruAktifMi}
          akisSecenekleri={izinliAkisSecenekleri}
          seciliAkisAciklama={seciliAkisKuralObj.aciklama}
          kapanisModu={kapanisModu}
          setKapanisModu={setKapanisModu}
          duyuruModu={duyuruAktifMi}
          bireyselHedefTipi={bireyselHedefTipi}
          setBireyselHedefTipi={setBireyselHedefTipi}
          izoleHedefModu={izoleHedefModu}
          setIzoleHedefModu={setIzoleHedefModu}
          siraliBaglantilar={siraliBaglantilar}
          personalGroups={personalGroups}
          seciliGrupId={seciliGrupId}
          setSeciliGrupId={setSeciliGrupId}
          seciliCemberUyeleri={seciliCemberUyeleri}
          setSeciliCemberUyeleri={setSeciliCemberUyeleri}
          onHataTemizle={() => {
            if (formHatasi) setFormHatasi('');
          }}
          onKisiDavetEt={onBireyselDavetAc}
          misafirModu={misafirModu}
          setMisafirModu={setMisafirModu}
          misafirAltMod={misafirAltMod}
          setMisafirAltMod={setMisafirAltMod}
          misafirAliciAdi={misafirAliciAdi}
          setMisafirAliciAdi={setMisafirAliciAdi}
          misafirEtiket={misafirEtiket}
          setMisafirEtiket={setMisafirEtiket}
          misafirAliciTelefon={misafirAliciTelefon}
          setMisafirAliciTelefon={setMisafirAliciTelefon}
          misafirKvkkGizliMod={misafirKvkkGizliMod}
          setMisafirKvkkGizliMod={setMisafirKvkkGizliMod}
          misafirRehbereKaydet={misafirRehbereKaydet}
          setMisafirRehbereKaydet={setMisafirRehbereKaydet}
          misafirWhatsappGonder={misafirWhatsappGonder}
          setMisafirWhatsappGonder={setMisafirWhatsappGonder}
          seciliYerelKisiler={seciliYerelKisiler}
          setSeciliYerelKisiler={setSeciliYerelKisiler}
          misafirPaylasimTipi={misafirPaylasimTipi}
          setMisafirPaylasimTipi={setMisafirPaylasimTipi}
          tahsilatMi={tahsilatMi}
          tutarMetni={yeniTutar}
          tema={tema}
          styles={styles}
        />

        {/* Sadece bilgilendirme (Gördüm yeterli) — Başkasına giderken ve ödeme dışı türlerde */}
        {!kendimeMi && !misafirModu && standartArketip !== 'transfer_deger' ? (
          <TouchableOpacity
            activeOpacity={0.84}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              const yeni = !duyuruModu;
              setDuyuruModu(yeni);
              if (yeni) {
                setGorselZorunlu(false);
                setKapanisModu('herkes_ayri');
              }
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 13,
              borderWidth: 1,
              borderColor: duyuruAktifMi ? tema.vurgu : tema.sinir,
              backgroundColor: duyuruAktifMi ? tema.vurguYumusak : tema.ikincilYuzey,
              marginBottom: 10,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <Ionicons
                name={duyuruAktifMi ? 'megaphone' : 'megaphone-outline'}
                size={18}
                color={duyuruAktifMi ? tema.vurgu : tema.ikincilMetin}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                  Sadece bilgilendirme (Gördüm yeterli)
                </Text>
                <Text style={{ fontSize: 11.5, color: tema.solukMetin }}>
                  Onay beklemez; karşı taraf “Gördüm” deyince kapanır
                </Text>
              </View>
            </View>
            <View
              style={{
                width: 44,
                height: 24,
                borderRadius: 999,
                padding: 2,
                backgroundColor: duyuruAktifMi ? tema.vurgu : tema.sinir,
                justifyContent: 'center',
                alignItems: duyuruAktifMi ? 'flex-end' : 'flex-start',
              }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                }}
              />
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Kapanışta Görsel Zorunlu Anahtarı (Kendime, Misafir ve Duyuru modunda gizli) */}
        {!kendimeMi && !misafirModu && !duyuruAktifMi ? (
          <TouchableOpacity
            activeOpacity={0.84}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setGorselZorunlu((v) => !v);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 13,
              borderWidth: 1,
              borderColor: gorselZorunlu ? tema.vurgu : tema.sinir,
              backgroundColor: gorselZorunlu ? tema.vurguYumusak : tema.ikincilYuzey,
              marginBottom: 10,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <Ionicons
                name={gorselZorunlu ? 'camera' : 'camera-outline'}
                size={18}
                color={gorselZorunlu ? tema.vurgu : tema.ikincilMetin}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Kapanışta görsel zorunlu
                </Text>
                <Text style={{ fontSize: 11.5, color: tema.solukMetin }}>
                  Kanıt fotoğrafı yüklenmeden onaya gönderilemez
                </Text>
              </View>
            </View>
            <View
              style={{
                width: 44,
                height: 24,
                borderRadius: 999,
                padding: 2,
                backgroundColor: gorselZorunlu ? tema.vurgu : tema.sinir,
                justifyContent: 'center',
                alignItems: gorselZorunlu ? 'flex-end' : 'flex-start',
              }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: '#FFFFFF',
                }}
              />
            </View>
          </TouchableOpacity>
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
          <DetayEkleBolumu
            gorunumModu={gorunumModu}
            altTipKodu={seciliAltSema?.kod ?? seciliAltTur ?? ''}
            altTipEtiketi={seciliAltSema?.etiket ?? ''}
            detaySemasi={aktifDetaySemasi}
            ozelAlanDegerleri={ozelAlanDegerleri}
            onAlanDegistir={(k, v) =>
              setOzelAlanDegerleri((prev) => ({ ...prev, [k]: v }))
            }
            varlikEtiketi={varlikEtiketi}
            setVarlikEtiketi={setVarlikEtiketi}
            yeniOzet={yeniOzet}
            setYeniOzet={setYeniOzet}
            oncelik={oncelik}
            setOncelik={setOncelik}
            tahsilatMi={tahsilatMi}
            iban={iban}
            setIban={setIban}
            aliciAdi={aliciAdi}
            setAliciAdi={setAliciAdi}
            bankaAdi={bankaAdi}
            setBankaAdi={setBankaAdi}
            disBaglantilar={disBaglantilar}
            topluMod={topluMod}
            seciliDisBaglantiId={seciliDisBaglantiId}
            setSeciliDisBaglantiId={setSeciliDisBaglantiId}
            altMaddeGirdisi={altMaddeGirdisi}
            setAltMaddeGirdisi={setAltMaddeGirdisi}
            altMaddeler={altMaddeler}
            setAltMaddeler={setAltMaddeler}
            hazirEkler={hazirEkler}
            setHazirEkler={setHazirEkler}
            gorselSeciliyor={gorselSeciliyor}
            onGorselSec={kvkkGorselSec}
            bumerangGun={bumerangGun}
            bumerangOzelTarih={bumerangOzelTarih}
            bumerangNotu={bumerangNotu}
            onBumerangSec={(gun, ozel) => {
              setBumerangGun(gun);
              if (ozel !== undefined) setBumerangOzelTarih(ozel);
            }}
            onBumerangNotDegis={setBumerangNotu}
            sablonKaydediliyor={sablonKaydediliyor}
            onSablonKaydet={sablonKaydet}
            tema={tema}
            styles={styles}
          />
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
              Bu rol veya yetki profilinde yeni kart oluşturulamaz.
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
