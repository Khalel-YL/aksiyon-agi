import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, {
  ComponentRef,
  RefObject,
  useCallback,
  useEffect,
  useMemo,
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
  finansBelgesiImzaliUrlGetir,
  finansBelgesiYukle,
  finansHareketiEkle,
  finansHareketiTahsilEt,
  finansHareketiTersKayit,
  kurumsalFinansOzetiGetir,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  FINANS_KATEGORI_SECENEKLERI,
  FinansDurumu,
  FinansHareketi,
  FinansVeriGuveni,
  FinansYonu,
  HareketKaydi,
  HazirKartEki,
  KartKaydi,
  KullaniciKaydi,
  KurumsalFinansOzeti,
  ODEME_KANALI_ETIKETLERI,
  OdemeKanali,
  PanelGorunumu,
} from '../types';
import {
  kullaniciDostuHataMesaji,
  panelAdiBul,
  tarihKisaBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
} from '../utils/helpers';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { KvkkGorselModali } from './KvkkGorselModali';
import { PremiumTarihSaatSecici } from './PremiumTarihSaatSecici';
import { TepkiliKart } from './TepkiliKart';

interface KurumsalOzetSekmesiProps {
  kullanici: KullaniciKaydi | null;
  paneller: PanelGorunumu[];
  kartlar: KartKaydi[];
  hareketler: HareketKaydi[];
  kullaniciAdlari: Record<string, string>;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  finansRefreshKey?: number;
  ustSekme?: 'operasyon' | 'kasa';
  onUstSekmeDegistir?: (sekme: 'operasyon' | 'kasa') => void;
  onVeriYenile?: () => Promise<void>;
  onGecmisAc?: () => void;
  onBilgiNotu?: (mesaj: string) => void;
  onKartDetayAc?: (kart: KartKaydi) => void;
  onAktifKartlarAc?: (filtre?: 'tumu' | 'teyit' | 'acil') => void;
  onTamamlananKartlarAc?: () => void;
}

function kapananKartMi(durum: string): boolean {
  return (
    durum === 'tamamlandi' ||
    durum === 'gecersiz_kilindi' ||
    durum === 'arsivlendi'
  );
}

function kisaSaatBicimle(iso: string): string {
  const tarih = new Date(iso);
  if (Number.isNaN(tarih.getTime())) return '';
  return tarih.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function aksiyonIkonuBul(
  etiket: string,
  tema: Tema
): { ad: keyof typeof Ionicons.glyphMap; renk: string } {
  if (etiket === 'tamamlandi') {
    return { ad: 'checkmark-circle-outline', renk: tema.basari };
  }
  if (etiket.includes('ihtilaf') || etiket.includes('itiraz') || etiket === 'gecersiz_kilindi') {
    return { ad: 'alert-circle-outline', renk: tema.hata };
  }
  if (etiket.includes('teyit') || etiket.includes('onay')) {
    return { ad: 'hourglass-outline', renk: tema.uyari };
  }
  if (etiket === 'kart_olusturuldu') {
    return { ad: 'add-circle-outline', renk: tema.vurgu };
  }
  return { ad: 'flash-outline', renk: tema.ikincilMetin };
}

function tlBicimle(deger: number): string {
  const sayi = Number(deger) || 0;
  return `${sayi.toLocaleString('tr-TR', {
    minimumFractionDigits: Number.isInteger(sayi) ? 0 : 2,
    maximumFractionDigits: 2,
  })} ₺`;
}

const GUVEN_ETIKETI: Record<FinansVeriGuveni, string> = {
  dusuk: 'Düşük Veri',
  orta: 'Orta Güven',
  yuksek: 'Yüksek Güven',
};

const YETKILI_HAREKET_ROLLERI = new Set([
  'sahip',
  'yedek_sahip',
  'yonetici',
  'saha_gorevlisi',
]);

const YETKILI_TERS_KAYIT_ROLLERI = new Set(['sahip', 'yedek_sahip']);

const HERO_KANALLAR: Array<{ kod: OdemeKanali; etiket: string }> = [
  { kod: 'nakit', etiket: 'Nakit' },
  { kod: 'havale_eft', etiket: 'Banka' },
  { kod: 'kart', etiket: 'Kart' },
  { kod: 'cek_senet', etiket: 'Çek' },
];

export function KurumsalOzetSekmesi({
  kullanici,
  paneller,
  kartlar,
  hareketler,
  kullaniciAdlari,
  tema,
  styles,
  blurTargetRef,
  finansRefreshKey = 0,
  ustSekme: disUstSekme,
  onUstSekmeDegistir,
  onVeriYenile,
  onGecmisAc,
  onBilgiNotu,
  onKartDetayAc,
  onAktifKartlarAc,
  onTamamlananKartlarAc,
}: KurumsalOzetSekmesiProps) {
  const kurumsalPaneller = useMemo(
    () => paneller.filter((p) => p.tip !== 'kisisel'),
    [paneller]
  );

  const finansPanelleri = useMemo(
    () =>
      kurumsalPaneller.filter((p) => p.finans_katmani_aktif === true),
    [kurumsalPaneller]
  );

  const [icUstSekme, setIcUstSekme] = useState<'operasyon' | 'kasa'>('operasyon');
  const ustSekme = disUstSekme ?? icUstSekme;
  const ustSekmeSec = useCallback(
    (yeniSekme: 'operasyon' | 'kasa') => {
      if (onUstSekmeDegistir) {
        onUstSekmeDegistir(yeniSekme);
      } else {
        setIcUstSekme(yeniSekme);
      }
    },
    [onUstSekmeDegistir]
  );

  const [seciliKisiUid, setSeciliKisiUid] = useState<string | null>(null);
  const [seciliPanelId, setSeciliPanelId] = useState<string | null>(null);
  const [konsolideSecildi, setKonsolideSecildi] = useState(false);
  const [isletmeSeciciAcik, setIsletmeSeciciAcik] = useState(false);
  const [donemGun, setDonemGun] = useState<30 | 60 | 90>(30);
  const [ongoruSekmesi, setOngoruSekmesi] = useState<30 | 60 | 90>(30);
  const [yonFiltresi, setYonFiltresi] = useState<FinansYonu | null>(null);
  const [kanalFiltresi, setKanalFiltresi] = useState<OdemeKanali | null>(null);
  const [tahsilatSheetTipi, setTahsilatSheetTipi] = useState<
    'bekleyen' | 'vadesi_gecen' | null
  >(null);
  const [altSekme, setAltSekme] = useState<'hareketler' | 'ongoru'>('hareketler');
  const [tahsilEdilenId, setTahsilEdilenId] = useState<string | null>(null);

  const [ozet, setOzet] = useState<KurumsalFinansOzeti | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  // Hızlı Hareket Ekle sheet state
  const [hareketModalAcik, setHareketModalAcik] = useState(false);
  const [formPanelId, setFormPanelId] = useState('');
  const [formYon, setFormYon] = useState<FinansYonu>('gelir');
  const [formDurum, setFormDurum] = useState<FinansDurumu>('gerceklesti');
  const [formVadeTarihi, setFormVadeTarihi] = useState('');
  const [formKategori, setFormKategori] = useState<string>(
    FINANS_KATEGORI_SECENEKLERI[0]
  );
  const [formMuhatap, setFormMuhatap] = useState('');
  const [formTutar, setFormTutar] = useState('');
  const [formKanal, setFormKanal] = useState<OdemeKanali>('havale_eft');
  const [formAciklama, setFormAciklama] = useState('');
  const [hazirBelge, setHazirBelge] = useState<HazirKartEki | null>(null);
  const [duzenlenecekBelge, setDuzenlenecekBelge] =
    useState<HazirlananGorsel | null>(null);
  const [belgeSeciliyor, setBelgeSeciliyor] = useState(false);
  const [formHatasi, setFormHatasi] = useState('');
  const [formKaydediliyor, setFormKaydediliyor] = useState(false);

  // Belge önizleme state
  const [onizlenenBelgeUrl, setOnizlenenBelgeUrl] = useState<string | null>(
    null
  );
  const [onizlemeYukleniyor, setOnizlemeYukleniyor] = useState(false);

  // Ters Kayıt sheet state
  const [tersHedefHareket, setTersHedefHareket] =
    useState<FinansHareketi | null>(null);
  const [tersGerekce, setTersGerekce] = useState('');
  const [tersHatasi, setTersHatasi] = useState('');
  const [tersKaydediliyor, setTersKaydediliyor] = useState(false);

  const modPanelKartlari = useMemo(
    () =>
      seciliPanelId
        ? kartlar.filter((k) => k.panel_id === seciliPanelId)
        : kartlar,
    [kartlar, seciliPanelId]
  );

  const operasyonOzeti = useMemo(() => {
    let acik = 0;
    let onayIhtilaf = 0;
    let ihtilafVar = false;
    let acilGeciken = 0;
    let tamamlanan = 0;

    for (const k of modPanelKartlari) {
      if (k.durum === 'tamamlandi') {
        tamamlanan += 1;
      }
      if (kapananKartMi(k.durum)) continue;

      acik += 1;
      if (k.durum === 'teyit_bekliyor' || k.durum === 'ihtilafli') {
        onayIhtilaf += 1;
        if (k.durum === 'ihtilafli') ihtilafVar = true;
      }
      const geciktiMi = Boolean(
        k.vade_tarihi && vadeDurumuHesapla(k.vade_tarihi)?.geciktiMi
      );
      if (k.acil_mi || geciktiMi) {
        acilGeciken += 1;
      }
    }

    return { acik, onayIhtilaf, ihtilafVar, acilGeciken, tamamlanan };
  }, [modPanelKartlari]);

  const kisiGruplari = useMemo(() => {
    const harita = new Map<
      string,
      {
        uid: string;
        ad: string;
        kartlar: KartKaydi[];
        acilSayisi: number;
        onaySayisi: number;
        panelAdlari: string[];
      }
    >();

    for (const k of modPanelKartlari) {
      if (kapananKartMi(k.durum)) continue;
      const uid = k.hedef_kullanici_id || k.gonderen_kullanici_id;
      if (!uid) continue;

      let grup = harita.get(uid);
      if (!grup) {
        const ad =
          kullaniciAdlari[uid] ||
          (kullanici && kullanici.id === uid ? kullanici.ad_soyad : '') ||
          'Ekip Üyesi';
        grup = {
          uid,
          ad,
          kartlar: [],
          acilSayisi: 0,
          onaySayisi: 0,
          panelAdlari: [],
        };
        harita.set(uid, grup);
      }
      grup.kartlar.push(k);
      const pAd = panelAdiBul(k.panel_id, paneller);
      if (pAd && !grup.panelAdlari.includes(pAd)) {
        grup.panelAdlari.push(pAd);
      }
      if (k.acil_mi) grup.acilSayisi += 1;
      if (k.durum === 'teyit_bekliyor' || k.durum === 'ihtilafli') {
        grup.onaySayisi += 1;
      }
    }

    return Array.from(harita.values()).sort(
      (a, b) => b.kartlar.length - a.kartlar.length
    );
  }, [modPanelKartlari, kullaniciAdlari, kullanici, paneller]);

  const seciliKisiGrubu = useMemo(
    () => kisiGruplari.find((g) => g.uid === seciliKisiUid) ?? null,
    [kisiGruplari, seciliKisiUid]
  );

  const sonAksiyonlar = useMemo(() => {
    const kartIdKumesi = new Set(modPanelKartlari.map((k) => k.id));
    return hareketler
      .filter((h) => !seciliPanelId || kartIdKumesi.has(h.kart_id))
      .slice(0, 5);
  }, [hareketler, modPanelKartlari, seciliPanelId]);

  useEffect(() => {
    if (finansPanelleri.length === 0 && ustSekme !== 'operasyon') {
      ustSekmeSec('operasyon');
    }
  }, [finansPanelleri.length, ustSekme, ustSekmeSec]);

  useEffect(() => {
    if (ustSekme !== 'kasa' || finansPanelleri.length === 0) return;
    const seciliFinansPaneliMi = Boolean(
      seciliPanelId && finansPanelleri.some((p) => p.id === seciliPanelId)
    );
    if (finansPanelleri.length > 1) {
      if ((seciliPanelId === null && !konsolideSecildi) || (seciliPanelId !== null && !seciliFinansPaneliMi)) {
        setSeciliPanelId(finansPanelleri[0].id);
      }
    } else if (seciliPanelId !== null && !seciliFinansPaneliMi) {
      setSeciliPanelId(finansPanelleri[0].id);
    }
  }, [ustSekme, finansPanelleri, seciliPanelId, konsolideSecildi]);

  const finansSorguPanelId = useMemo(() => {
    if (seciliPanelId && finansPanelleri.some((p) => p.id === seciliPanelId)) {
      return seciliPanelId;
    }
    return null;
  }, [seciliPanelId, finansPanelleri]);

  const saltOkunurDenetimMi = useMemo(() => {
    if (finansSorguPanelId) {
      const p = finansPanelleri.find((x) => x.id === finansSorguPanelId);
      return p?.rol === 'mali_musavir_denetci';
    }
    return (
      finansPanelleri.length > 0 &&
      finansPanelleri.every((p) => p.rol === 'mali_musavir_denetci')
    );
  }, [finansSorguPanelId, finansPanelleri]);

  const yazmaYetkiliPaneller = useMemo(
    () =>
      finansPanelleri.filter(
        (p) =>
          p.rol !== 'mali_musavir_denetci' && YETKILI_HAREKET_ROLLERI.has(p.rol)
      ),
    [finansPanelleri]
  );

  const ozetYukle = useCallback(async () => {
    if (finansPanelleri.length === 0) {
      setOzet(null);
      setHata(null);
      return;
    }
    setYukleniyor(true);
    setHata(null);
    try {
      const veri = await kurumsalFinansOzetiGetir(finansSorguPanelId, donemGun);
      setOzet(veri);
    } catch (e: unknown) {
      console.warn('[KurumsalOzetSekmesi] Özet yüklenemedi:', e);
      setHata(
        kullaniciDostuHataMesaji(e, 'Kurumsal finans özeti yüklenemedi.')
      );
    } finally {
      setYukleniyor(false);
    }
  }, [finansPanelleri.length, finansSorguPanelId, donemGun]);

  useEffect(() => {
    if (
      seciliPanelId &&
      !kurumsalPaneller.some((p) => p.id === seciliPanelId)
    ) {
      setSeciliPanelId(null);
    }
  }, [kurumsalPaneller, seciliPanelId]);

  useEffect(() => {
    void ozetYukle();
  }, [ozetYukle, finansRefreshKey]);

  const tahsilatSheetKartlari = useMemo(() => {
    if (!tahsilatSheetTipi) return [];
    const finansPanelIdleri = new Set(finansPanelleri.map((p) => p.id));
    return kartlar.filter((k) => {
      if (finansSorguPanelId && k.panel_id !== finansSorguPanelId) return false;
      if (!finansSorguPanelId && !finansPanelIdleri.has(k.panel_id)) return false;
      if (
        k.durum === 'tamamlandi' ||
        k.durum === 'gecersiz_kilindi' ||
        k.durum === 'arsivlendi'
      ) {
        return false;
      }
      const maliMi =
        k.arketip === 'transfer_deger' ||
        k.kalip === 'tahsilat_odeme' ||
        (typeof k.tutar === 'number' && k.tutar > 0);
      if (!maliMi) return false;
      if (k.finans_yonu === 'gider') return false;
      if (tahsilatSheetTipi === 'vadesi_gecen') {
        return Boolean(
          k.vade_tarihi && vadeDurumuHesapla(k.vade_tarihi)?.geciktiMi
        );
      }
      return true;
    });
  }, [tahsilatSheetTipi, kartlar, finansPanelleri, finansSorguPanelId]);

  const tahsilatSheetHareketleri = useMemo(() => {
    if (!tahsilatSheetTipi || !ozet?.bekleyen_hareketler) return [];
    const liste = ozet.bekleyen_hareketler.filter((h) => !h.iptal_edildi);
    if (tahsilatSheetTipi === 'vadesi_gecen') {
      return liste.filter((h) =>
        Boolean(h.vade_tarihi && vadeDurumuHesapla(h.vade_tarihi)?.geciktiMi)
      );
    }
    return liste;
  }, [tahsilatSheetTipi, ozet?.bekleyen_hareketler]);

  const filtrelenmisHareketler = useMemo(() => {
    if (!ozet) return [];
    return ozet.son_hareketler.filter((h) => {
      if (yonFiltresi && h.yon !== yonFiltresi) return false;
      if (kanalFiltresi && h.odeme_kanali !== kanalFiltresi) return false;
      return true;
    });
  }, [ozet, yonFiltresi, kanalFiltresi]);

  const kanalKirilimDegerleri = useMemo(() => {
    const sonuc: Record<OdemeKanali, number> = {
      nakit: 0,
      havale_eft: 0,
      kart: 0,
      cek_senet: 0,
      diger: 0,
    };
    if (!ozet) return sonuc;
    if (ozet.kanal_kirilimi && Object.keys(ozet.kanal_kirilimi).length > 0) {
      for (const k of HERO_KANALLAR) {
        sonuc[k.kod] = Number(ozet.kanal_kirilimi[k.kod]?.net ?? 0);
      }
      return sonuc;
    }
    for (const h of ozet.son_hareketler) {
      if (h.iptal_edildi || h.durum === 'bekliyor') continue;
      const netEtki = h.yon === 'gelir' ? Number(h.tutar) : -Number(h.tutar);
      if (h.odeme_kanali in sonuc) {
        sonuc[h.odeme_kanali] += netEtki;
      }
    }
    return sonuc;
  }, [ozet]);

  const panelYazmaYetkiliMi = useCallback(
    (panelId: string) => {
      if (saltOkunurDenetimMi) return false;
      return yazmaYetkiliPaneller.some((p) => p.id === panelId);
    },
    [saltOkunurDenetimMi, yazmaYetkiliPaneller]
  );

  const hareketFormuTemizle = (varsayilanDurum: FinansDurumu = 'gerceklesti') => {
    setFormYon('gelir');
    setFormDurum(varsayilanDurum);
    setFormVadeTarihi('');
    setFormKategori(FINANS_KATEGORI_SECENEKLERI[0]);
    setFormMuhatap('');
    setFormTutar('');
    setFormKanal('havale_eft');
    setFormAciklama('');
    setHazirBelge(null);
    setDuzenlenecekBelge(null);
    setFormHatasi('');
  };

  const hareketModaliniAc = (varsayilanDurum: FinansDurumu = 'gerceklesti') => {
    const varsayilanPanel =
      (seciliPanelId &&
        yazmaYetkiliPaneller.find((p) => p.id === seciliPanelId)?.id) ||
      yazmaYetkiliPaneller[0]?.id ||
      '';
    setFormPanelId(varsayilanPanel);
    hareketFormuTemizle(varsayilanDurum);
    setHareketModalAcik(true);
  };

  const hareketiTahsilEt = async (hareket: FinansHareketi) => {
    if (tahsilEdilenId) return;
    setTahsilEdilenId(hareket.id);
    try {
      await finansHareketiTahsilEt({ hareketId: hareket.id });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onBilgiNotu?.(
        hareket.yon === 'gelir'
          ? 'Tahsilat kasaya işlendi.'
          : 'Ödeme kasadan düşüldü.'
      );
      await ozetYukle();
      if (onVeriYenile) await onVeriYenile();
    } catch (e: unknown) {
      onBilgiNotu?.(
        kullaniciDostuHataMesaji(e, 'Vadeli kayıt kasaya işlenemedi.')
      );
    } finally {
      setTahsilEdilenId(null);
    }
  };

  const belgeSec = async (kaynak: 'kamera' | 'galeri') => {
    setFormHatasi('');
    setBelgeSeciliyor(true);
    try {
      const secilen = await kameraVeyaGaleridenGorselSec(kaynak);
      if (secilen) {
        setDuzenlenecekBelge(secilen);
      }
    } catch (e: unknown) {
      setFormHatasi(kullaniciDostuHataMesaji(e, 'Fiş veya dekont seçilemedi.'));
    } finally {
      setBelgeSeciliyor(false);
    }
  };

  const belgeOnizle = async (belgeYolu: string) => {
    setOnizlemeYukleniyor(true);
    try {
      const url = await finansBelgesiImzaliUrlGetir(belgeYolu);
      if (!url) {
        onBilgiNotu?.('Fiş/dekont önizlemesi açılamadı.');
        return;
      }
      setOnizlenenBelgeUrl(url);
    } catch (e: unknown) {
      onBilgiNotu?.(kullaniciDostuHataMesaji(e, 'Belge görüntülenemedi.'));
    } finally {
      setOnizlemeYukleniyor(false);
    }
  };

  const hareketKaydet = async () => {
    const sayisal = Number(formTutar.replace(',', '.'));
    if (!formPanelId) {
      setFormHatasi('Lütfen bir panel seçiniz.');
      return;
    }
    if (!Number.isFinite(sayisal) || sayisal <= 0) {
      setFormHatasi('Geçerli bir tutar giriniz.');
      return;
    }
    setFormKaydediliyor(true);
    setFormHatasi('');
    try {
      let yuklenenBelgeYolu: string | null = null;
      if (hazirBelge) {
        yuklenenBelgeYolu = await finansBelgesiYukle({
          panelId: formPanelId,
          ek: hazirBelge,
        });
      }

      const sonuc = await finansHareketiEkle({
        panelId: formPanelId,
        yon: formYon,
        tutar: sayisal,
        durum: formDurum,
        vadeTarihi: formDurum === 'bekliyor' ? formVadeTarihi || null : null,
        kategori: formKategori,
        muhatap: formMuhatap.trim() || null,
        belgeYolu: yuklenenBelgeYolu,
        odemeKanali: formKanal,
        aciklama: formAciklama.trim() || null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const vadeliMi = formDurum === 'bekliyor';
      setHareketModalAcik(false);
      hareketFormuTemizle();
      onBilgiNotu?.(
        sonuc.kuyrugaAlindi
          ? 'Çevrimdışı kuyruk: Finans hareketi bağlantı gelince işlenecek.'
          : vadeliMi
          ? 'Vadeli kayıt eklendi.'
          : 'Finans hareketi kaydedildi.'
      );
      await ozetYukle();
      if (onVeriYenile) await onVeriYenile();
    } catch (e: unknown) {
      setFormHatasi(
        kullaniciDostuHataMesaji(e, 'Finans hareketi kaydedilemedi.')
      );
    } finally {
      setFormKaydediliyor(false);
    }
  };

  const tersKayitOnayla = async () => {
    if (!tersHedefHareket) return;
    if (!tersGerekce.trim()) {
      setTersHatasi('Ters kayıt için gerekçe zorunludur.');
      return;
    }
    setTersKaydediliyor(true);
    setTersHatasi('');
    try {
      const sonuc = await finansHareketiTersKayit({
        hareketId: tersHedefHareket.id,
        gerekce: tersGerekce.trim(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTersHedefHareket(null);
      setTersGerekce('');
      onBilgiNotu?.(
        sonuc.kuyrugaAlindi
          ? 'Çevrimdışı kuyruk: Ters kayıt bağlantı gelince işlenecek.'
          : 'Ters kayıt oluşturuldu.'
      );
      await ozetYukle();
      if (onVeriYenile) await onVeriYenile();
    } catch (e: unknown) {
      setTersHatasi(
        kullaniciDostuHataMesaji(e, 'Ters kayıt oluşturulamadı.')
      );
    } finally {
      setTersKaydediliyor(false);
    }
  };

  const finansAcikMi =
    finansPanelleri.length > 0 &&
    !(ozet && ozet.aktif_finans_panel_sayisi === 0);

  const cokluIsletmeVar = kurumsalPaneller.length > 1;
  const konsolideMod =
    seciliPanelId === null &&
    (ustSekme === 'kasa' ? finansPanelleri.length > 1 : cokluIsletmeVar);
  const seciliPanelObj = seciliPanelId
    ? kurumsalPaneller.find((p) => p.id === seciliPanelId) ?? null
    : null;
  const seciliIsletmeEtiketi = seciliPanelObj
    ? seciliPanelObj.ad
    : `Tüm İşletmeler (${kurumsalPaneller.length})`;

  const isletmeSeciciKapsulu = cokluIsletmeVar ? (
    <TepkiliKart
      onPress={() => {
        void Haptics.selectionAsync();
        setIsletmeSeciciAcik(true);
      }}
      style={[
        styles.kart,
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 11,
          paddingHorizontal: 14,
          marginBottom: 0,
          gap: 10,
        },
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 9,
          flex: 1,
        }}
      >
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 9,
            backgroundColor: tema.vurguYumusak,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="business-outline" size={15} color={tema.vurgu} />
        </View>
        <Text
          style={{
            flex: 1,
            fontSize: 13.5,
            fontWeight: '700',
            color: tema.metin,
          }}
          numberOfLines={1}
        >
          {seciliIsletmeEtiketi}
        </Text>
      </View>
      <Ionicons name="chevron-down" size={16} color={tema.ikincilMetin} />
    </TepkiliKart>
  ) : null;

  const kisiKartlariSheet = (
    <BottomSheetKapsayici
      acikMi={Boolean(seciliKisiGrubu)}
      onKapat={() => setSeciliKisiUid(null)}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>
          {seciliKisiGrubu?.ad ?? 'Açık Kartlar'}
        </Text>
        <TouchableOpacity
          style={styles.modalKapatButon}
          onPress={() => setSeciliKisiUid(null)}
        >
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 400 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
      >
        {(seciliKisiGrubu?.kartlar ?? []).map((k) => (
          <TepkiliKart
            key={k.id}
            onPress={() => {
              setSeciliKisiUid(null);
              onKartDetayAc?.(k);
            }}
            style={[
              styles.kart,
              {
                marginBottom: 0,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: tema.metin,
                }}
                numberOfLines={1}
              >
                {k.baslik}
              </Text>
              <Text style={styles.panelEtiket} numberOfLines={1}>
                {panelAdiBul(k.panel_id, paneller)}
                {k.vade_tarihi ? ` · Vade: ${tarihKisaBicimle(k.vade_tarihi)}` : ''}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={15}
              color={tema.solukMetin}
            />
          </TepkiliKart>
        ))}
      </ScrollView>
    </BottomSheetKapsayici>
  );

  const isletmeSeciciSheet = (
    <BottomSheetKapsayici
      acikMi={isletmeSeciciAcik}
      onKapat={() => setIsletmeSeciciAcik(false)}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>İşletme Seç</Text>
        <TouchableOpacity
          style={styles.modalKapatButon}
          onPress={() => setIsletmeSeciciAcik(false)}
        >
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 420 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
      >
        <TepkiliKart
          onPress={() => {
            void Haptics.selectionAsync();
            setKonsolideSecildi(true);
            setSeciliPanelId(null);
            setIsletmeSeciciAcik(false);
          }}
          style={[
            styles.kart,
            {
              marginBottom: 0,
              padding: 13,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              borderColor: seciliPanelId === null ? tema.vurgu : tema.sinir,
            },
          ]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: '700',
                color: tema.metin,
              }}
            >
              Tüm İşletmeler (Konsolide)
            </Text>
            <Text style={styles.panelEtiket}>
              {kurumsalPaneller.length} işletme · Birleşik görünüm
            </Text>
          </View>
          {seciliPanelId === null ? (
            <Ionicons name="checkmark-circle" size={20} color={tema.vurgu} />
          ) : null}
        </TepkiliKart>

        {kurumsalPaneller.map((p) => {
          const aktifMi = seciliPanelId === p.id;
          return (
            <TepkiliKart
              key={p.id}
              onPress={() => {
                void Haptics.selectionAsync();
                setKonsolideSecildi(false);
                setSeciliPanelId(p.id);
                setIsletmeSeciciAcik(false);
                if (ustSekme === 'kasa' && !p.finans_katmani_aktif) {
                  ustSekmeSec('operasyon');
                }
              }}
              style={[
                styles.kart,
                {
                  marginBottom: 0,
                  padding: 13,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  borderColor: aktifMi ? tema.vurgu : tema.sinir,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                  numberOfLines={1}
                >
                  {p.ad}
                </Text>
                <Text style={styles.panelEtiket}>
                  {p.finans_katmani_aktif
                    ? 'Finans & Operasyon'
                    : 'Yalnızca Operasyon'}
                </Text>
              </View>
              {aktifMi ? (
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={tema.vurgu}
                />
              ) : null}
            </TepkiliKart>
          );
        })}
      </ScrollView>
    </BottomSheetKapsayici>
  );

  const operasyonIcerigi = (
    <>
      {/* 2x2 Tıklanabilir Operasyon Kartları */}
      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TepkiliKart
            kapsayiciStyle={{ flex: 1 }}
            onPress={() => onAktifKartlarAc?.('tumu')}
            style={[styles.kart, { flex: 1, padding: 14, gap: 6, marginBottom: 0 }]}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor: tema.arketipRenkleri.surec_gorev.zemin,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="layers-outline"
                size={15}
                color={tema.arketipRenkleri.surec_gorev.ana}
              />
            </View>
            <Text style={styles.panelEtiket}>Açık İşler</Text>
            <Text style={{ fontSize: 22, fontWeight: '800', color: tema.metin }}>
              {operasyonOzeti.acik}
            </Text>
          </TepkiliKart>

          <TepkiliKart
            kapsayiciStyle={{ flex: 1 }}
            onPress={() => onAktifKartlarAc?.('teyit')}
            style={[styles.kart, { flex: 1, padding: 14, gap: 6, marginBottom: 0 }]}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor:
                  operasyonOzeti.onayIhtilaf > 0
                    ? operasyonOzeti.ihtilafVar
                      ? tema.hataYumusak
                      : tema.uyariYumusak
                    : tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={15}
                color={
                  operasyonOzeti.onayIhtilaf > 0
                    ? operasyonOzeti.ihtilafVar
                      ? tema.hata
                      : tema.uyari
                    : tema.ikincilMetin
                }
              />
            </View>
            <Text style={styles.panelEtiket}>Onay / İhtilaf</Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color:
                  operasyonOzeti.onayIhtilaf > 0
                    ? operasyonOzeti.ihtilafVar
                      ? tema.hata
                      : tema.uyari
                    : tema.metin,
              }}
            >
              {operasyonOzeti.onayIhtilaf}
            </Text>
          </TepkiliKart>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TepkiliKart
            kapsayiciStyle={{ flex: 1 }}
            onPress={() => onAktifKartlarAc?.('acil')}
            style={[styles.kart, { flex: 1, padding: 14, gap: 6, marginBottom: 0 }]}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor:
                  operasyonOzeti.acilGeciken > 0
                    ? tema.hataYumusak
                    : tema.ikincilYuzey,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="flame-outline"
                size={15}
                color={
                  operasyonOzeti.acilGeciken > 0
                    ? tema.hata
                    : tema.ikincilMetin
                }
              />
            </View>
            <Text style={styles.panelEtiket}>Acil / Geciken</Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color:
                  operasyonOzeti.acilGeciken > 0 ? tema.hata : tema.metin,
              }}
            >
              {operasyonOzeti.acilGeciken}
            </Text>
          </TepkiliKart>

          <TepkiliKart
            kapsayiciStyle={{ flex: 1 }}
            onPress={() => onTamamlananKartlarAc?.()}
            style={[styles.kart, { flex: 1, padding: 14, gap: 6, marginBottom: 0 }]}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                backgroundColor: tema.basariYumusak,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name="checkmark-done-outline"
                size={15}
                color={tema.basari}
              />
            </View>
            <Text style={styles.panelEtiket}>Tamamlanan</Text>
            <Text
              style={{ fontSize: 22, fontWeight: '800', color: tema.basari }}
            >
              {operasyonOzeti.tamamlanan}
            </Text>
          </TepkiliKart>
        </View>
      </View>

      {/* Kimde Ne Bekliyor? */}
      <View style={[styles.kart, { gap: 10 }]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={styles.kartBaslik}>Kimde Ne Bekliyor?</Text>
          {kisiGruplari.length > 0 ? (
            <Text style={styles.panelEtiket}>{kisiGruplari.length} kişi</Text>
          ) : null}
        </View>

        {kisiGruplari.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Tüm kurumsal işler güncel — bekleyen görev yok
          </Text>
        ) : (
          kisiGruplari.map((grup, indeks) => (
            <TepkiliKart
              key={grup.uid}
              onPress={() => setSeciliKisiUid(grup.uid)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                paddingTop: indeks > 0 ? 10 : 2,
                borderTopWidth: indeks > 0 ? 1 : 0,
                borderTopColor: tema.sinir,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  flex: 1,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: tema.ikincilYuzey,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name="person-outline"
                    size={16}
                    color={tema.vurgu}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                    numberOfLines={1}
                  >
                    {grup.ad}
                  </Text>
                  <Text style={styles.panelEtiket}>
                    {grup.kartlar.length} açık kart
                    {konsolideMod && grup.panelAdlari.length > 0
                      ? ` · ${
                          grup.panelAdlari.length === 1
                            ? grup.panelAdlari[0]
                            : `${grup.panelAdlari[0]} +${
                                grup.panelAdlari.length - 1
                              }`
                        }`
                      : ''}
                  </Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {grup.acilSayisi > 0 ? (
                  <View
                    style={[
                      styles.durumRozet,
                      { backgroundColor: tema.hataYumusak },
                    ]}
                  >
                    <Text
                      style={[styles.durumRozetYazi, { color: tema.hata }]}
                    >
                      {grup.acilSayisi} Acil
                    </Text>
                  </View>
                ) : null}
                {grup.onaySayisi > 0 ? (
                  <View
                    style={[
                      styles.durumRozet,
                      { backgroundColor: tema.uyariYumusak },
                    ]}
                  >
                    <Text
                      style={[styles.durumRozetYazi, { color: tema.uyari }]}
                    >
                      {grup.onaySayisi} Onay
                    </Text>
                  </View>
                ) : null}
                <Ionicons
                  name="chevron-forward"
                  size={15}
                  color={tema.solukMetin}
                />
              </View>
            </TepkiliKart>
          ))
        )}
      </View>

      {/* Son Aksiyonlar */}
      <View style={[styles.kart, { gap: 10 }]}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={styles.kartBaslik}>Son Aksiyonlar</Text>
          {onGecmisAc ? (
            <TouchableOpacity onPress={onGecmisAc} activeOpacity={0.75}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: tema.vurgu,
                }}
              >
                Tüm Geçmiş
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {sonAksiyonlar.length === 0 ? (
          <Text style={styles.panelEtiket}>Henüz kurumsal aksiyon kaydı yok.</Text>
        ) : (
          sonAksiyonlar.map((aks, indeks) => {
            const ikon = aksiyonIkonuBul(aks.aksiyon_etiketi, tema);
            const ilgiliKart = kartlar.find((k) => k.id === aks.kart_id);
            const yapanAd = aks.yapan_kullanici_id
              ? kullaniciAdlari[aks.yapan_kullanici_id] ||
                (kullanici && kullanici.id === aks.yapan_kullanici_id
                  ? kullanici.ad_soyad
                  : '') ||
                'Sistem'
              : 'Sistem';
            const saat = kisaSaatBicimle(aks.olusturulma_tarihi);

            return (
              <TepkiliKart
                key={aks.id}
                disabled={!ilgiliKart}
                onPress={() => {
                  if (ilgiliKart) onKartDetayAc?.(ilgiliKart);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingTop: indeks > 0 ? 10 : 2,
                  borderTopWidth: indeks > 0 ? 1 : 0,
                  borderTopColor: tema.sinir,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor: tema.ikincilYuzey,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={ikon.ad} size={15} color={ikon.renk} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: tema.metin,
                    }}
                    numberOfLines={1}
                  >
                    {aks.aciklama_notu || ilgiliKart?.baslik || aks.aksiyon_etiketi}
                  </Text>
                  <Text style={styles.panelEtiket} numberOfLines={1}>
                    {yapanAd}
                    {konsolideMod && ilgiliKart
                      ? ` • ${panelAdiBul(ilgiliKart.panel_id, paneller)}`
                      : ''}
                    {saat ? ` • ${saat}` : ''}
                  </Text>
                </View>
                {ilgiliKart ? (
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={tema.solukMetin}
                  />
                ) : null}
              </TepkiliKart>
            );
          })
        )}
      </View>

      {/* Tek Satırlık Kasa Özet Köprüsü (Yalnızca finans aktifse) */}
      {finansAcikMi ? (
        <TepkiliKart
          onPress={() => {
            void Haptics.selectionAsync();
            ustSekmeSec('kasa');
          }}
          style={[
            styles.kart,
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 14,
              paddingHorizontal: 16,
              marginBottom: 0,
              gap: 10,
            },
          ]}
        >
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: tema.vurguYumusak,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="wallet-outline" size={17} color={tema.vurgu} />
          </View>
          <Text
            style={{
              flex: 1,
              fontSize: 13,
              fontWeight: '700',
              color: tema.metin,
            }}
            numberOfLines={1}
          >
            {ozet
              ? `Kasa Özeti · Net: ${tlBicimle(ozet.net_nakit)} · Bekleyen: ${tlBicimle(
                  ozet.bekleyen_tahsilat
                )}`
              : 'Kasa Özeti · Veriler yükleniyor...'}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
        </TepkiliKart>
      ) : null}
    </>
  );

  // Finans Kapalı Durumu: 2'li segment gösterilmez, doğrudan temiz Operasyon görünümü
  if (!finansAcikMi) {
    return (
      <View style={{ gap: 14, paddingBottom: 24 }}>
        {isletmeSeciciKapsulu}
        {operasyonIcerigi}
        {kisiKartlariSheet}
        {isletmeSeciciSheet}
      </View>
    );
  }

  const seciliOngoru = ozet
    ? ongoruSekmesi === 30
      ? ozet.ongoru.gun_30
      : ongoruSekmesi === 60
      ? ozet.ongoru.gun_60
      : ozet.ongoru.gun_90
    : null;

  const heroGradientRenkleri: [string, string] = tema.koyuMu
    ? ['#162447', '#0F172A']
    : ['#1E3A8A', '#3B5BDB'];

  return (
    <View style={{ gap: 14, paddingBottom: 24 }}>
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
          }}
        >
          <Ionicons name="eye-outline" size={14} color={tema.uyari} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: tema.uyari }}>
            Salt-Okunur Mali Denetim
          </Text>
        </View>
      ) : null}

      {/* Çoklu İşletmede Tek Satırlık Sade İşletme Seçici */}
      {isletmeSeciciKapsulu}

      {/* Üst 2'li Sekme Geçişi: Operasyon | Kasa */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: tema.ikincilYuzey,
          borderRadius: 14,
          padding: 3,
          borderWidth: 1,
          borderColor: tema.sinir,
          gap: 4,
        }}
      >
        {(
          [
            ['operasyon', 'Operasyon'],
            ['kasa', 'Kasa'],
          ] as const
        ).map(([kod, etiket]) => {
          const aktifMi = ustSekme === kod;
          return (
            <TouchableOpacity
              key={kod}
              activeOpacity={0.82}
              onPress={() => {
                void Haptics.selectionAsync();
                ustSekmeSec(kod);
              }}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: aktifMi
                  ? tema.monokromButonZemin
                  : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: aktifMi
                    ? tema.monokromButonYazi
                    : tema.ikincilMetin,
                }}
              >
                {etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {ustSekme === 'operasyon' ? (
        operasyonIcerigi
      ) : (
        <>
          {hata ? (
        ozet ? (
          <View style={styles.bilgiSeridi}>
            <Ionicons
              name="cloud-offline-outline"
              size={16}
              color={tema.ikincilMetin}
            />
            <Text style={styles.bilgiSeridiYazi}>{hata}</Text>
          </View>
        ) : (
          <View
            style={{
              padding: 16,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: tema.hata,
              backgroundColor: tema.kart,
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: tema.metin,
                textAlign: 'center',
              }}
            >
              {hata}
            </Text>
            <TouchableOpacity
              onPress={() => void ozetYukle()}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 16, paddingVertical: 8 },
              ]}
            >
              <Text style={styles.monokromHapButonYazi}>Tekrar Dene</Text>
            </TouchableOpacity>
          </View>
        )
      ) : null}

      {yukleniyor && !ozet ? (
        <View style={{ padding: 28, alignItems: 'center' }}>
          <ActivityIndicator color={tema.vurgu} />
        </View>
      ) : null}

      {ozet ? (
        <>
          {/* Net Kasa Hero Kartı (LinearGradient) */}
          <LinearGradient
            colors={heroGradientRenkleri}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 22,
              padding: 18,
              gap: 14,
              borderWidth: 1,
              borderColor: tema.koyuMu
                ? 'rgba(148, 197, 255, 0.24)'
                : 'rgba(255, 255, 255, 0.25)',
              shadowColor: tema.golgeRenk,
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: tema.koyuMu ? 0.38 : 0.16,
              shadowRadius: 18,
              elevation: 4,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor: 'rgba(255, 255, 255, 0.14)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="wallet-outline" size={15} color="#FFFFFF" />
                </View>
                <View style={{ flexShrink: 1 }}>
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: 'rgba(255, 255, 255, 0.88)',
                    }}
                    numberOfLines={1}
                  >
                    {finansSorguPanelId === null && finansPanelleri.length > 1
                      ? `Konsolide Kasa (${ozet.aktif_finans_panel_sayisi} İşletme)`
                      : 'Net Kasa'}
                  </Text>
                  {finansSorguPanelId ? (
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '600',
                        color: 'rgba(255, 255, 255, 0.65)',
                      }}
                      numberOfLines={1}
                    >
                      {panelAdiBul(finansSorguPanelId, paneller)}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  borderRadius: 999,
                  padding: 2,
                  gap: 2,
                }}
              >
                {([30, 60, 90] as const).map((gun) => {
                  const aktifMi = donemGun === gun;
                  return (
                    <TouchableOpacity
                      key={gun}
                      activeOpacity={0.8}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setDonemGun(gun);
                      }}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 999,
                        backgroundColor: aktifMi ? '#FFFFFF' : 'transparent',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: aktifMi
                            ? '#0F172A'
                            : 'rgba(255, 255, 255, 0.82)',
                        }}
                      >
                        {gun}G
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <Text
              style={{
                fontSize: 30,
                fontWeight: '800',
                letterSpacing: -0.8,
                color: ozet.net_nakit < 0 ? '#FDA4AF' : '#FFFFFF',
              }}
            >
              {tlBicimle(ozet.net_nakit)}
            </Text>

            {!saltOkunurDenetimMi && yazmaYetkiliPaneller.length > 0 ? (
              <TepkiliKart
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  hareketModaliniAc('gerceklesti');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 14,
                  backgroundColor: '#FFFFFF',
                }}
              >
                <Ionicons name="add-circle" size={19} color="#0F172A" />
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: '800',
                    color: '#0F172A',
                  }}
                >
                  Gelir / Gider Kaydet
                </Text>
              </TepkiliKart>
            ) : null}

            {/* Gelir / Gider Yan Yana (Dokununca Filtreler) */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TepkiliKart
                kapsayiciStyle={{ flex: 1 }}
                onPress={() => {
                  setAltSekme('hareketler');
                  setYonFiltresi((onceki) =>
                    onceki === 'gelir' ? null : 'gelir'
                  );
                }}
                style={{
                  backgroundColor:
                    yonFiltresi === 'gelir'
                      ? 'rgba(16, 185, 129, 0.28)'
                      : 'rgba(16, 185, 129, 0.16)',
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderWidth: yonFiltresi === 'gelir' ? 2 : 1,
                  borderColor:
                    yonFiltresi === 'gelir'
                      ? '#6EE7B7'
                      : 'rgba(52, 211, 153, 0.28)',
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: 'rgba(255, 255, 255, 0.78)',
                  }}
                >
                  Gelir
                </Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#6EE7B7' }}>
                  +{tlBicimle(ozet.donem_gelir)}
                </Text>
              </TepkiliKart>

              <TepkiliKart
                kapsayiciStyle={{ flex: 1 }}
                onPress={() => {
                  setAltSekme('hareketler');
                  setYonFiltresi((onceki) =>
                    onceki === 'gider' ? null : 'gider'
                  );
                }}
                style={{
                  backgroundColor:
                    yonFiltresi === 'gider'
                      ? 'rgba(244, 63, 94, 0.28)'
                      : 'rgba(244, 63, 94, 0.16)',
                  borderRadius: 14,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderWidth: yonFiltresi === 'gider' ? 2 : 1,
                  borderColor:
                    yonFiltresi === 'gider'
                      ? '#FDA4AF'
                      : 'rgba(251, 113, 133, 0.28)',
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: 'rgba(255, 255, 255, 0.78)',
                  }}
                >
                  Gider
                </Text>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#FDA4AF' }}>
                  -{tlBicimle(ozet.donem_gider)}
                </Text>
              </TepkiliKart>
            </View>

            {/* 4'lü Kanal Kırılımı: Nakit / Banka / Kart / Çek (Tıklanabilir Filtre) */}
            <View
              style={{
                flexDirection: 'row',
                borderTopWidth: 1,
                borderTopColor: 'rgba(255, 255, 255, 0.14)',
                paddingTop: 11,
                gap: 6,
              }}
            >
              {HERO_KANALLAR.map((kanal) => {
                const aktifKanal = kanalFiltresi === kanal.kod;
                return (
                  <TouchableOpacity
                    key={kanal.kod}
                    activeOpacity={0.8}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setAltSekme('hareketler');
                      setKanalFiltresi((onceki) =>
                        onceki === kanal.kod ? null : kanal.kod
                      );
                    }}
                    style={{
                      flex: 1,
                      gap: 2,
                      paddingHorizontal: 6,
                      paddingVertical: 5,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: aktifKanal
                        ? 'rgba(255, 255, 255, 0.65)'
                        : 'transparent',
                      backgroundColor: aktifKanal
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 10.5,
                        fontWeight: '600',
                        color: 'rgba(255, 255, 255, 0.68)',
                      }}
                    >
                      {kanal.etiket}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: '#FFFFFF',
                      }}
                    >
                      {tlBicimle(kanalKirilimDegerleri[kanal.kod] ?? 0)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </LinearGradient>

          {/* 2'li Yardımcı Metrik Kartları: Bekleyen Tahsilat & Vadesi Geçen */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TepkiliKart
              kapsayiciStyle={{ flex: 1 }}
              onPress={() => setTahsilatSheetTipi('bekleyen')}
              style={[
                styles.kart,
                { flex: 1, padding: 14, gap: 6, marginBottom: 0 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor: tema.arketipRenkleri.zaman_kaynak.zemin,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name="hourglass-outline"
                    size={15}
                    color={tema.arketipRenkleri.zaman_kaynak.ana}
                  />
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={tema.solukMetin}
                />
              </View>
              <Text style={styles.panelEtiket}>Bekleyen Tahsilat</Text>
              <Text style={{ fontSize: 18, fontWeight: '800', color: tema.metin }}>
                {tlBicimle(ozet.bekleyen_tahsilat)}
              </Text>
            </TepkiliKart>

            <TepkiliKart
              kapsayiciStyle={{ flex: 1 }}
              onPress={() => setTahsilatSheetTipi('vadesi_gecen')}
              style={[
                styles.kart,
                { flex: 1, padding: 14, gap: 6, marginBottom: 0 },
              ]}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor:
                      ozet.vadesi_gecen_tutar > 0
                        ? tema.hataYumusak
                        : tema.arketipRenkleri.varlik_dongu.zemin,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={15}
                    color={
                      ozet.vadesi_gecen_tutar > 0
                        ? tema.hata
                        : tema.arketipRenkleri.varlik_dongu.ana
                    }
                  />
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={tema.solukMetin}
                />
              </View>
              <Text style={styles.panelEtiket}>
                Vadesi Geçen ({ozet.vadesi_gecen_adet})
              </Text>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '800',
                  color:
                    ozet.vadesi_gecen_tutar > 0 ? tema.hata : tema.metin,
                }}
              >
                {tlBicimle(ozet.vadesi_gecen_tutar)}
              </Text>
            </TepkiliKart>
          </View>

          {/* Katman 3: 2'li Segment (Hareketler | Öngörü & Dağılım) */}
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: tema.ikincilYuzey,
              borderRadius: 14,
              padding: 3,
              borderWidth: 1,
              borderColor: tema.sinir,
              gap: 4,
            }}
          >
            {(
              [
                ['hareketler', 'Hareketler'],
                ['ongoru', 'Öngörü & Dağılım'],
              ] as const
            ).map(([kod, etiket]) => {
              const aktifMi = altSekme === kod;
              return (
                <TouchableOpacity
                  key={kod}
                  activeOpacity={0.82}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setAltSekme(kod);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 11,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: aktifMi
                      ? tema.monokromButonZemin
                      : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: aktifMi
                        ? tema.monokromButonYazi
                        : tema.ikincilMetin,
                    }}
                  >
                    {etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {altSekme === 'ongoru' ? (
            <>
              {/* Nakit Akışı Öngörüsü (30 / 60 / 90 Gün) */}
              <View style={[styles.kart, { gap: 10 }]}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <Text style={styles.kartBaslik}>Nakit Akışı Öngörüsü</Text>
                  <View
                    style={[
                      styles.durumRozet,
                      {
                        backgroundColor:
                          ozet.ongoru.veri_guveni === 'yuksek'
                            ? tema.basariYumusak
                            : ozet.ongoru.veri_guveni === 'orta'
                            ? tema.uyariYumusak
                            : tema.ikincilYuzey,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.durumRozetYazi,
                        {
                          color:
                            ozet.ongoru.veri_guveni === 'yuksek'
                              ? tema.basari
                              : ozet.ongoru.veri_guveni === 'orta'
                              ? tema.uyari
                              : tema.solukMetin,
                        },
                      ]}
                    >
                      {GUVEN_ETIKETI[ozet.ongoru.veri_guveni] ?? 'Düşük Veri'}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {([30, 60, 90] as const).map((g) => {
                    const aktifMi = ongoruSekmesi === g;
                    return (
                      <TouchableOpacity
                        key={g}
                        style={[
                          styles.filtreHap,
                          { flex: 1, justifyContent: 'center' },
                          !aktifMi &&
                            tema.koyuMu && {
                              backgroundColor: 'rgba(255, 255, 255, 0.06)',
                              borderColor: 'rgba(255, 255, 255, 0.16)',
                            },
                          aktifMi && {
                            backgroundColor: tema.koyuMu
                              ? '#FFFFFF'
                              : tema.monokromButonZemin,
                            borderColor: tema.koyuMu
                              ? '#FFFFFF'
                              : tema.monokromButonZemin,
                          },
                        ]}
                        onPress={() => setOngoruSekmesi(g)}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            !aktifMi && tema.koyuMu && { color: '#E2E8F0' },
                            aktifMi && {
                              color: tema.koyuMu
                                ? '#0F172A'
                                : tema.monokromButonYazi,
                              fontWeight: '700',
                            },
                          ]}
                        >
                          {g} Gün
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {seciliOngoru ? (
                  <View style={{ gap: 6, paddingTop: 4 }}>
                    <View style={styles.detayBilgiSatir}>
                      <Text style={styles.detayEtiket}>Planlı Alacak</Text>
                      <Text style={[styles.detayDeger, { color: tema.basari }]}>
                        {tlBicimle(seciliOngoru.planli_alacak)}
                      </Text>
                    </View>
                    <View style={styles.detayBilgiSatir}>
                      <Text style={styles.detayEtiket}>Planlı Ödeme</Text>
                      <Text style={[styles.detayDeger, { color: tema.hata }]}>
                        {tlBicimle(seciliOngoru.planli_odeme)}
                      </Text>
                    </View>
                    <View style={styles.detayBilgiSatir}>
                      <Text style={styles.detayEtiket}>Tahmini Net Nakit</Text>
                      <Text
                        style={[
                          styles.detayDeger,
                          {
                            fontWeight: '800',
                            color:
                              seciliOngoru.tahmini_net >= 0
                                ? tema.basari
                                : tema.hata,
                          },
                        ]}
                      >
                        {tlBicimle(seciliOngoru.tahmini_net)}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>

              {/* Çoklu Panelde Tıklanabilir İşletme Bazlı Net Dağılım */}
              {finansPanelleri.length > 1 &&
              finansSorguPanelId === null &&
              ozet.panel_kirilimi.length > 1 ? (
                <View style={[styles.kart, { gap: 8 }]}>
                  <Text style={styles.kartBaslik}>İşletme Bazlı Net Dağılım</Text>
                  {ozet.panel_kirilimi.map((pk) => (
                    <TepkiliKart
                      key={pk.panel_id}
                      onPress={() => {
                        setKonsolideSecildi(false);
                        setSeciliPanelId(pk.panel_id);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingTop: 8,
                        borderTopWidth: 1,
                        borderTopColor: tema.sinir,
                        gap: 8,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '700',
                            color: tema.metin,
                          }}
                        >
                          {pk.panel_adi}
                        </Text>
                        <Text style={styles.panelEtiket}>
                          Bekleyen: {tlBicimle(pk.bekleyen_tahsilat)}
                        </Text>
                      </View>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: '800',
                            color:
                              pk.net_nakit >= 0 ? tema.basari : tema.hata,
                          }}
                        >
                          {tlBicimle(pk.net_nakit)}
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color={tema.solukMetin}
                        />
                      </View>
                    </TepkiliKart>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            /* Son Hareketler (Defter) */
            <View style={[styles.kart, { gap: 10 }]}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <Text style={styles.kartBaslik}>
                  Son Hareketler ({filtrelenmisHareketler.length})
                </Text>
                {yonFiltresi || kanalFiltresi ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {yonFiltresi ? (
                      <TouchableOpacity
                        onPress={() => setYonFiltresi(null)}
                        style={[
                          styles.filtreHap,
                          styles.aktifFiltreHap,
                          { paddingHorizontal: 9, paddingVertical: 4 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            styles.aktifFiltreYazi,
                            { fontSize: 11 },
                          ]}
                        >
                          {yonFiltresi === 'gelir' ? 'Gelir' : 'Gider'}
                        </Text>
                        <Ionicons
                          name="close-circle"
                          size={13}
                          color={tema.monokromButonYazi}
                        />
                      </TouchableOpacity>
                    ) : null}
                    {kanalFiltresi ? (
                      <TouchableOpacity
                        onPress={() => setKanalFiltresi(null)}
                        style={[
                          styles.filtreHap,
                          styles.aktifFiltreHap,
                          { paddingHorizontal: 9, paddingVertical: 4 },
                        ]}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            styles.aktifFiltreYazi,
                            { fontSize: 11 },
                          ]}
                        >
                          {ODEME_KANALI_ETIKETLERI[kanalFiltresi] ??
                            kanalFiltresi}
                        </Text>
                        <Ionicons
                          name="close-circle"
                          size={13}
                          color={tema.monokromButonYazi}
                        />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>

              {filtrelenmisHareketler.length === 0 ? (
                <Text style={styles.panelEtiket}>
                  {yonFiltresi || kanalFiltresi
                    ? 'Seçili filtreye uyan finans hareketi bulunmuyor.'
                    : 'Henüz kayıtlı finans hareketi bulunmuyor.'}
                </Text>
              ) : (
                filtrelenmisHareketler.map((h) => {
                  const panel = finansPanelleri.find((p) => p.id === h.panel_id);
                  const vadeliBekliyor =
                    h.durum === 'bekliyor' && !h.iptal_edildi;
                  const kasayaIsleyebilir =
                    vadeliBekliyor && panelYazmaYetkiliMi(h.panel_id);
                  const tersKayitAcabilir =
                    !h.iptal_edildi &&
                    !saltOkunurDenetimMi &&
                    panel &&
                    YETKILI_TERS_KAYIT_ROLLERI.has(panel.rol);

                  return (
                    <View
                      key={h.id}
                      style={{
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: tema.sinir,
                        gap: 5,
                        opacity: h.iptal_edildi ? 0.55 : 1,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 6,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 13.5,
                                fontWeight: '700',
                                color: tema.metin,
                                textDecorationLine: h.iptal_edildi
                                  ? 'line-through'
                                  : 'none',
                              }}
                            >
                              {h.kategori ||
                                (h.yon === 'gelir' ? 'Gelir' : 'Gider')}
                            </Text>
                            {vadeliBekliyor ? (
                              <View
                                style={[
                                  styles.durumRozet,
                                  { backgroundColor: tema.uyariYumusak },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.durumRozetYazi,
                                    { color: tema.uyari },
                                  ]}
                                >
                                  Vadeli
                                </Text>
                              </View>
                            ) : null}
                            {h.muhatap ? (
                              <View
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: 999,
                                  backgroundColor: tema.ikincilYuzey,
                                  borderWidth: 1,
                                  borderColor: tema.sinir,
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10.5,
                                    fontWeight: '700',
                                    color: tema.ikincilMetin,
                                  }}
                                  numberOfLines={1}
                                >
                                  {h.muhatap}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.panelEtiket}>
                            {h.panel_adi} •{' '}
                            {ODEME_KANALI_ETIKETLERI[h.odeme_kanali] ??
                              h.odeme_kanali}{' '}
                            •{' '}
                            {vadeliBekliyor && h.vade_tarihi
                              ? `Vade: ${tarihKisaBicimle(h.vade_tarihi)}`
                              : tarihKisaBicimle(h.islem_tarihi)}
                            {h.kaydeden_ad_soyad
                              ? ` • Kaydeden: ${h.kaydeden_ad_soyad}`
                              : ''}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end', gap: 3 }}>
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: '800',
                              color:
                                h.yon === 'gelir' ? tema.basari : tema.hata,
                              textDecorationLine: h.iptal_edildi
                                ? 'line-through'
                                : 'none',
                            }}
                          >
                            {h.yon === 'gelir' ? '+' : '-'}
                            {tlBicimle(h.tutar)}
                          </Text>
                          {h.iptal_edildi ? (
                            <View
                              style={[
                                styles.durumRozet,
                                { backgroundColor: tema.hataYumusak },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.durumRozetYazi,
                                  { color: tema.hata },
                                ]}
                              >
                                Ters Kayıt
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>

                      {h.aciklama ? (
                        <Text style={styles.panelEtiket}>{h.aciklama}</Text>
                      ) : null}

                      {h.belge_yolu || kasayaIsleyebilir || tersKayitAcabilir ? (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                            paddingTop: 2,
                          }}
                        >
                          {h.belge_yolu ? (
                            <TouchableOpacity
                              disabled={onizlemeYukleniyor}
                              onPress={() => void belgeOnizle(h.belge_yolu!)}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 4,
                                paddingHorizontal: 9,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor: tema.vurguYumusak,
                              }}
                            >
                              <Ionicons
                                name="document-attach-outline"
                                size={12}
                                color={tema.vurgu}
                              />
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: '700',
                                  color: tema.vurgu,
                                }}
                              >
                                Fiş / Dekont
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                          {kasayaIsleyebilir ? (
                            <TouchableOpacity
                              disabled={tahsilEdilenId === h.id}
                              onPress={() => void hareketiTahsilEt(h)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor: tema.basariYumusak,
                                borderWidth: 1,
                                borderColor: tema.basari,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: '700',
                                  color: tema.basari,
                                }}
                              >
                                {tahsilEdilenId === h.id
                                  ? 'İşleniyor...'
                                  : 'Kasaya İşle'}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                          {tersKayitAcabilir ? (
                            <TouchableOpacity
                              onPress={() => {
                                setTersHedefHareket(h);
                                setTersGerekce('');
                                setTersHatasi('');
                              }}
                              style={{
                                marginLeft: 'auto',
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 999,
                                borderWidth: 1,
                                borderColor: tema.hata,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: '700',
                                  color: tema.hata,
                                }}
                              >
                                İptal / Ters Kayıt
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {onGecmisAc ? (
            <TepkiliKart
              onPress={onGecmisAc}
              style={[
                styles.kart,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  marginBottom: 0,
                  gap: 12,
                },
              ]}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  backgroundColor: tema.ikincilYuzey,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="time-outline" size={18} color={tema.vurgu} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}>
                  İşlem Geçmişi
                </Text>
                <Text style={styles.panelEtiket} numberOfLines={1}>
                  Tüm hareketler, onaylar ve düzeltme kayıtları
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
            </TepkiliKart>
          ) : null}
        </>
      ) : null}
        </>
      )}

      {/* Kişi Açık Kartları Çekmecesi */}
      {kisiKartlariSheet}

      {/* İşletme Seçici Çekmecesi */}
      {isletmeSeciciSheet}

      {/* Hızlı Hareket Ekle Modalı */}
      <BottomSheetKapsayici
        acikMi={hareketModalAcik}
        onKapat={() => {
          setHareketModalAcik(false);
          hareketFormuTemizle();
        }}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        klavyeKorumali
        onUstKatmanKapat={() => setDuzenlenecekBelge(null)}
        ustKatman={
          duzenlenecekBelge ? (
            <KvkkGorselModali
              acikMi={Boolean(duzenlenecekBelge)}
              gorsel={duzenlenecekBelge}
              ekTipi="dekont"
              tema={tema}
              modalOlmadan
              onKapat={() => setDuzenlenecekBelge(null)}
              onHazirlandi={(hazirEk) => {
                setHazirBelge(hazirEk);
                setDuzenlenecekBelge(null);
              }}
            />
          ) : null
        }
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Gelir / Gider Kaydet</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => {
              setHareketModalAcik(false);
              hareketFormuTemizle();
            }}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 18 }}
        >
          <Text style={styles.alanEtiketi}>Panel</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
          >
            {yazmaYetkiliPaneller.map((p) => {
              const aktifMi = formPanelId === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormPanelId(p.id)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {p.ad}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.alanEtiketi}>Yön</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(['gelir', 'gider'] as const).map((y) => {
              const aktifMi = formYon === y;
              return (
                <TouchableOpacity
                  key={y}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormYon(y)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {y === 'gelir' ? 'Gelir' : 'Gider'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Durum</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(
              [
                ['gerceklesti', 'Kasada (Gerçekleşti)'],
                ['bekliyor', 'Vadeli / Bekliyor'],
              ] as const
            ).map(([kod, etiket]) => {
              const aktifMi = formDurum === kod;
              return (
                <TouchableOpacity
                  key={kod}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormDurum(kod)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {etiket}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {formDurum === 'bekliyor' ? (
            <PremiumTarihSaatSecici
              etiket="Vade Tarihi"
              tarihIso={formVadeTarihi}
              saatModu="yok"
              tema={tema}
              onTarihDegisti={setFormVadeTarihi}
            />
          ) : null}

          <Text style={styles.alanEtiketi}>Kategori</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {FINANS_KATEGORI_SECENEKLERI.map((kat) => {
              const aktifMi = formKategori === kat;
              return (
                <TouchableOpacity
                  key={kat}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormKategori(kat)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {kat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Kimden / Kime (Cari)</Text>
          <TextInput
            style={styles.girdi}
            value={formMuhatap}
            onChangeText={setFormMuhatap}
            placeholder={
              formYon === 'gelir'
                ? 'Örn: ABC İnşaat / Müşteri'
                : 'Örn: Tedarikçi / Personel'
            }
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Tutar (₺)</Text>
          <TextInput
            style={styles.girdi}
            value={formTutar}
            onChangeText={(m) => {
              setFormTutar(m);
              if (formHatasi) setFormHatasi('');
            }}
            placeholder="Örn: 2500"
            placeholderTextColor={tema.placeholder}
            keyboardType="numeric"
          />

          <Text style={styles.alanEtiketi}>Ödeme Kanalı</Text>
          <View style={[styles.filtreSatir, { marginBottom: 10 }]}>
            {(
              ['havale_eft', 'nakit', 'kart', 'cek_senet'] as OdemeKanali[]
            ).map((k) => {
              const aktifMi = formKanal === k;
              return (
                <TouchableOpacity
                  key={k}
                  style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                  onPress={() => setFormKanal(k)}
                >
                  <Text
                    style={[
                      styles.filtreYazi,
                      aktifMi && styles.aktifFiltreYazi,
                    ]}
                  >
                    {ODEME_KANALI_ETIKETLERI[k]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.alanEtiketi}>Kısa Açıklama (İsteğe Bağlı)</Text>
          <TextInput
            style={styles.girdi}
            value={formAciklama}
            onChangeText={setFormAciklama}
            placeholder="Örn: Ocak aidat tahsilatı"
            placeholderTextColor={tema.placeholder}
          />

          <Text style={styles.alanEtiketi}>Fiş / Dekont Ekle (İsteğe Bağlı)</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <TouchableOpacity
              disabled={belgeSeciliyor}
              onPress={() => void belgeSec('kamera')}
              style={[styles.ikincilButon, { flex: 1, paddingVertical: 9 }]}
            >
              <Ionicons name="camera-outline" size={16} color={tema.metin} />
              <Text style={styles.ikincilButonYazi}>Kamera</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={belgeSeciliyor}
              onPress={() => void belgeSec('galeri')}
              style={[styles.ikincilButon, { flex: 1, paddingVertical: 9 }]}
            >
              <Ionicons name="images-outline" size={16} color={tema.metin} />
              <Text style={styles.ikincilButonYazi}>Galeri</Text>
            </TouchableOpacity>
          </View>

          {hazirBelge ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                padding: 8,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.basari,
                backgroundColor: tema.basariYumusak,
                marginBottom: 12,
              }}
            >
              <Image
                source={{
                  uri: `data:image/jpeg;base64,${hazirBelge.onizlemeBase64}`,
                }}
                style={{ width: 46, height: 36, borderRadius: 8 }}
                resizeMode="cover"
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  fontWeight: '700',
                  color: tema.metin,
                }}
              >
                Fiş / dekont eklendi (KVKK temiz)
              </Text>
              <TouchableOpacity onPress={() => setHazirBelge(null)}>
                <Ionicons name="close-circle" size={20} color={tema.hata} />
              </TouchableOpacity>
            </View>
          ) : null}

          {formHatasi ? (
            <Text style={styles.hataYazi}>{formHatasi}</Text>
          ) : null}

          <TouchableOpacity
            style={[styles.anaButon, formKaydediliyor && { opacity: 0.7 }]}
            onPress={hareketKaydet}
            disabled={formKaydediliyor}
          >
            <Text style={styles.anaButonYazi}>
              {formKaydediliyor
                ? 'Kaydediliyor...'
                : formDurum === 'bekliyor'
                ? 'Vadeli Kaydı Ekle'
                : 'Hareketi Kaydet'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </BottomSheetKapsayici>

      {/* Bekleyen / Vadesi Geçen Tahsilat & Vadeli Kayıtlar Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(tahsilatSheetTipi)}
        onKapat={() => setTahsilatSheetTipi(null)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>
            {tahsilatSheetTipi === 'vadesi_gecen'
              ? 'Vadesi Geçenler'
              : 'Bekleyenler & Vadeler'}
          </Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setTahsilatSheetTipi(null)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: 430 }}
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        >
          {tahsilatSheetHareketleri.length === 0 &&
          tahsilatSheetKartlari.length === 0 ? (
            <View style={{ paddingVertical: 18, alignItems: 'center', gap: 6 }}>
              <Text style={styles.panelEtiket}>
                {tahsilatSheetTipi === 'vadesi_gecen'
                  ? 'Vadesi geçmiş alacak veya ödeme bulunmuyor.'
                  : 'Bekleyen tahsilat kartı veya vadeli kayıt bulunmuyor.'}
              </Text>
            </View>
          ) : null}

          {tahsilatSheetHareketleri.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Vadeli Defter Kayıtları ({tahsilatSheetHareketleri.length})
              </Text>
              {tahsilatSheetHareketleri.map((h) => {
                const vade = h.vade_tarihi
                  ? vadeDurumuHesapla(h.vade_tarihi)
                  : null;
                const yetkiliMi = panelYazmaYetkiliMi(h.panel_id);
                const isleniyor = tahsilEdilenId === h.id;
                return (
                  <View
                    key={h.id}
                    style={[
                      styles.kart,
                      {
                        marginBottom: 0,
                        padding: 12,
                        gap: 8,
                      },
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
                      <View style={{ flex: 1, gap: 2 }}>
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <View
                            style={[
                              styles.durumRozet,
                              {
                                backgroundColor:
                                  h.yon === 'gelir'
                                    ? tema.basariYumusak
                                    : tema.hataYumusak,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.durumRozetYazi,
                                {
                                  color:
                                    h.yon === 'gelir'
                                      ? tema.basari
                                      : tema.hata,
                                },
                              ]}
                            >
                              {h.yon === 'gelir' ? 'Alacak' : 'Ödeme'}
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 13.5,
                              fontWeight: '700',
                              color: tema.metin,
                              flexShrink: 1,
                            }}
                            numberOfLines={1}
                          >
                            {h.muhatap || h.kategori}
                          </Text>
                        </View>
                        <Text style={styles.panelEtiket} numberOfLines={1}>
                          {h.kategori}
                          {finansPanelleri.length > 1 ? ` · ${h.panel_adi}` : ''}
                          {h.vade_tarihi
                            ? ` · Vade: ${tarihKisaBicimle(h.vade_tarihi)}${
                                vade?.geciktiMi ? ` (${vade.etiket})` : ''
                              }`
                            : ''}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '800',
                          color: vade?.geciktiMi
                            ? tema.hata
                            : h.yon === 'gelir'
                            ? tema.basari
                            : tema.hata,
                        }}
                      >
                        {tutarBicimle(h.tutar, h.para_birimi)}
                      </Text>
                    </View>
                    {yetkiliMi ? (
                      <TouchableOpacity
                        disabled={Boolean(tahsilEdilenId)}
                        onPress={() => void hareketiTahsilEt(h)}
                        style={{
                          alignSelf: 'flex-end',
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor:
                            h.yon === 'gelir'
                              ? tema.basariYumusak
                              : tema.uyariYumusak,
                          borderWidth: 1,
                          borderColor:
                            h.yon === 'gelir' ? tema.basari : tema.uyari,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color:
                              h.yon === 'gelir' ? tema.basari : tema.uyari,
                          }}
                        >
                          {isleniyor
                            ? 'İşleniyor...'
                            : h.yon === 'gelir'
                            ? 'Tahsil Edildi'
                            : 'Ödendi'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}

          {tahsilatSheetKartlari.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={[styles.alanEtiketi, { marginBottom: 0 }]}>
                Açık Tahsilat Kartları ({tahsilatSheetKartlari.length})
              </Text>
              {tahsilatSheetKartlari.map((kart) => {
                const kalan = Math.max(
                  0,
                  Number(kart.tutar ?? 0) - Number(kart.odenen_tutar ?? 0)
                );
                const vade = kart.vade_tarihi
                  ? vadeDurumuHesapla(kart.vade_tarihi)
                  : null;
                return (
                  <TepkiliKart
                    key={kart.id}
                    onPress={() => {
                      setTahsilatSheetTipi(null);
                      onKartDetayAc?.(kart);
                    }}
                    style={[
                      styles.kart,
                      {
                        marginBottom: 0,
                        padding: 12,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: tema.metin,
                        }}
                        numberOfLines={1}
                      >
                        {kart.baslik}
                      </Text>
                      <Text style={styles.panelEtiket} numberOfLines={1}>
                        {panelAdiBul(kart.panel_id, paneller)}
                        {kart.vade_tarihi
                          ? ` · Vade: ${tarihKisaBicimle(kart.vade_tarihi)}${
                              vade?.geciktiMi ? ` (${vade.etiket})` : ''
                            }`
                          : ''}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '800',
                          color: vade?.geciktiMi ? tema.hata : tema.vurgu,
                        }}
                      >
                        {tutarBicimle(kalan, kart.para_birimi)}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={tema.solukMetin}
                      />
                    </View>
                  </TepkiliKart>
                );
              })}
            </View>
          ) : null}

          {!saltOkunurDenetimMi && yazmaYetkiliPaneller.length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                setTahsilatSheetTipi(null);
                setTimeout(() => {
                  hareketModaliniAc('bekliyor');
                }, 180);
              }}
              style={[styles.ikincilButon, { marginTop: 4 }]}
            >
              <Text style={styles.ikincilButonYazi}>
                + Vadeli Alacak / Borç Ekle
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </BottomSheetKapsayici>

      {/* Belge Önizleme Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(onizlenenBelgeUrl)}
        onKapat={() => setOnizlenenBelgeUrl(null)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Fiş / Dekont</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setOnizlenenBelgeUrl(null)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        {onizlenenBelgeUrl ? (
          <Image
            source={{ uri: onizlenenBelgeUrl }}
            style={{
              width: '100%',
              height: 360,
              borderRadius: 14,
              backgroundColor: tema.ikincilYuzey,
            }}
            resizeMode="contain"
          />
        ) : null}
      </BottomSheetKapsayici>

      {/* Ters Kayıt Modalı */}
      <BottomSheetKapsayici
        acikMi={Boolean(tersHedefHareket)}
        onKapat={() => setTersHedefHareket(null)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
        klavyeKorumali
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Ters Kayıt Oluştur</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setTersHedefHareket(null)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>

        <Text style={styles.alanEtiketi}>İptal / Ters Kayıt Gerekçesi *</Text>
        <TextInput
          style={styles.girdi}
          value={tersGerekce}
          onChangeText={(m) => {
            setTersGerekce(m);
            if (tersHatasi) setTersHatasi('');
          }}
          placeholder="Örn: Yanlış tutar girildi"
          placeholderTextColor={tema.placeholder}
        />

        {tersHatasi ? <Text style={styles.hataYazi}>{tersHatasi}</Text> : null}

        <TouchableOpacity
          style={[
            styles.anaButon,
            { backgroundColor: tema.hata },
            tersKaydediliyor && { opacity: 0.7 },
          ]}
          onPress={tersKayitOnayla}
          disabled={tersKaydediliyor}
        >
          <Text style={[styles.anaButonYazi, { color: '#FFFFFF' }]}>
            {tersKaydediliyor ? 'İşleniyor...' : 'Ters Kaydı Onayla'}
          </Text>
        </TouchableOpacity>
      </BottomSheetKapsayici>
    </View>
  );
}
