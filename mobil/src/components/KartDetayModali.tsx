import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, {
  ComponentRef,
  RefObject,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { olayBildirimiTetikle } from '../services/bildirimServisi';
import {
  finansHareketiEkle,
  kartAksiyonIsleRpc,
  kartAltMaddeGuncelleRpc,
  kartAltMaddeleriEkleRpc,
  kartAltMaddeleriniGetir,
  kartEkiKaliciSil,
  kartEkleriniGetir,
  kartEkiYukle,
  kartKatilimcilariniGetir,
  kartKismiIlerlemeEkleRpc,
  kartYanitNotlariniGetir,
  kartYanitNotuKaydet,
  kopruKartiAktarRpc,
} from '../services/veriServisi';
import { supabase } from '../supabase';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import { KartDetayAksiyonCubugu } from './kartDetay/KartDetayAksiyonCubugu';
import { KartBumerangVeErteleBolumu } from './kartDetay/KartBumerangVeErteleBolumu';
import { KartDetayKatilimcilar } from './kartDetay/KartDetayKatilimcilar';
import { KartDetayOdemeKutusu } from './kartDetay/KartDetayOdemeKutusu';
import { KartDetayZamanCizelgesi } from './kartDetay/KartDetayZamanCizelgesi';
import {
  AKSIYON_ETIKETLERI,
  ARKETIP_ETIKETLERI,
  BIREYSEL_ARKETIP_ETIKETLERI,
  HareketKaydi,
  HazirKartEki,
  KAPANIS_ETIKETLERI,
  KART_DURUM_ETIKETLERI,
  KATILIM_KARAR_ETIKETLERI,
  KartAksiyonTipi,
  KartAltMaddesi,
  KartEkiKaydi,
  KartKatilimNotu,
  KartKatilimcisi,
  KartKaydi,
  KullaniciKaydi,
  ODEME_KANALI_ETIKETLERI,
  OdemeKanali,
  PanelGorunumu,
} from '../types';
import {
  DINAMIK_OZEL_ALAN_ETIKETLERI,
  altMaddeKonfigurasyonuGetir,
  ibanBicimle,
  ibanTemizle,
  kalipBilgisi,
  kullaniciDostuHataMesaji,
  kisiAdiBul,
  kisiAdiVeEtiketiBul,
  misafirKartMesajiUret,
  panelAdiBul,
  panelYoneticiMi,
  tarihKisaBicimle,
  tarihSaatBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
  whatsappIleDavetPaylas,
} from '../utils/helpers';
import {
  HazirlananGorsel,
  kameraVeyaGaleridenGorselSec,
} from '../utils/kvkkGorsel';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { KvkkGorselModali } from './KvkkGorselModali';

interface KartDetayModaliProps {
  kart: KartKaydi | null;
  kullanici: KullaniciKaydi | null;
  paneller: PanelGorunumu[];
  kopruPanelleri?: PanelGorunumu[];
  hareketler: HareketKaydi[];
  kullaniciAdlari: Record<string, string>;
  panelEtiketleri: Record<string, string>;
  islemdekiKartId: string | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
  onKartYenile?: (bilgiMesaji?: string) => Promise<void>;
  onVarlikKarnesiAc?: (etiket: string) => void;
  onBumerangYeniKartAc?: (kart: KartKaydi) => void;
}

const GIZLI_OZEL_ALANLAR = new Set([
  'alt_tur',
  'alt_tur_etiket',
  'tamamlanma_notu',
  'saat_baslangic',
  'saat_bitis',
]);

const OZEL_ALAN_ETIKETLERI: Record<string, string> = {
  ...DINAMIK_OZEL_ALAN_ETIKETLERI,
  tahmini_butce: 'Tahmini Bütçe (₺)',
  reyon_notu: 'Reyon / Marka Tercihi',
  karar_kriteri: 'Öncelikli Kriter',
  iletisim_tercihi: 'Dönüş Şekli',
  tahmini_sure: 'Tahmini Süre',
  katilim_durumu_notu: 'Masa / Rezervasyon',
  randevu_ref: 'Randevu / Sıra No',
  konaklama_bilgisi: 'Otel / Konaklama',
  rezervasyon_kodu: 'PNR / Rezervasyon Kodu',
  ev_butce: 'Tahmini Bütçe (₺)',
  hatirlatma_kanali: 'Önem Derecesi',
  rutin_notu: 'Uygulama Kuralı',
  hediye_fikri: 'Hediye / Kutlama Fikri',
  hediye_butcesi: 'Bütçe (₺)',
  servis_iletisim: 'Yetkili Servis / Kurum',
  tahmini_maliyet: 'Tahmini Ücret (₺)',
  odeme_yontemi: 'Ödeme Şekli',
  harcama_yeri: 'Harcama Yeri / Fiş No',
  abone_tesisat_no: 'Abone / Tesisat No',
  banka_hesap_adi: 'Banka / Kart Adı',
  tahmini_efor: 'Tahmini Efor',
  referans_kodu: 'Evrak / Form Kodu',
  teslim_alan_kisi: 'Teslim Alan Yetkili',
  toplanti_turu: 'Katılım Şekli',
  yedek_personel: 'Yedek / Devralacak Kişi',
  cikis_km_saat: 'Çıkış Sayaç / Durum',
  hedef_cikti: 'Beklenen Çıktı',
  servis_firmasi: 'Servis / Teknisyen',
  bakim_maliyeti: 'Bakım Bedeli (₺)',
  lokasyon_bolum: 'Sayaç Konumu',
  sozlesme_no: 'Sözleşme No',
  teslim_lokasyonu: 'Kullanım Yeri',
  yetkili_telefon: 'Cari İrtibat Notu',
  alici_iban: 'Alıcı IBAN',
  fatura_fis_no: 'Fatura / Fiş No',
  gecerlilik_gun: 'Teklif Geçerliliği',
  teslim_kosulu: 'Teslim / Ödeme Koşulu',
  aidat_iban: 'Tahsilat IBAN',
  oncelik: 'Öncelik',
  hedef_tarih: 'Tarih',
  tarih: 'Tarih',
  bitis_tarihi: 'Bitiş Tarihi',
  saat: 'Saat',
  saat_araligi: 'Saat Aralığı',
  konum: 'Yer',
  mekan: 'Yer',
  yer_konum: 'Yer / Konum',
  konum_link: 'Konum / Link',
  tutar: 'Tutar',
  ara_toplam: 'Ara Toplam',
  kdv_orani: 'KDV Oranı',
  genel_toplam: 'Genel Toplam',
  teklif_kalemleri: 'Teklif Kalemleri',
  kisi_basi_pay: 'Kişi Başı Pay',
  kisi_sayisi: 'Kişi Sayısı',
  dagitim_modu: 'Dağıtım Modu',
  donem: 'Dönem',
  gorev_yeri_rol: 'Görev Yeri / Rol',
  yillik_tekrar: 'Yıllık Tekrar',
  aylik_tekrar: 'Aylık Tekrar',
  hesap_yonu: 'Yön',
  kurum_kalem: 'Kurum / Kalem',
  odeme_periyodu: 'Ödeme Periyodu',
  odeme_gunu: 'Ödeme Günü',
  belge_cihaz_plaka: 'Belge / Cihaz / Plaka',
  erken_uyari: 'Erken Uyarı',
  ne_zamana_kadar: 'Ne Zamana Kadar',
  kisi_kurum: 'Kişi / Kurum',
  adres_not: 'Adres / Not',
  rota_yer: 'Rota / Yer',
  teslim_ref_yer: 'Teslim Ref / Yer',
  kaynak_adi: 'Kaynak',
  kullanim_amaci: 'Kullanım Amacı',
  sorumlu_birim: 'Sorumlu Birim',
  varlik_cihaz_plaka: 'Varlık / Cihaz / Plaka',
  bakim_periyodu: 'Bakım Periyodu',
  cihaz_sayac_adi: 'Cihaz / Sayaç',
  mevcut_deger: 'Mevcut Değer',
  hedef_esik: 'Hedef / Eşik',
  karsi_taraf_firma: 'Karşı Taraf / Firma',
  yenileme_uyarisi: 'Yenileme Uyarısı',
  demirbas_adi: 'Demirbaş',
  seri_kod_no: 'Seri / Kod No',
  envanter_durumu: 'Durum',
  odeme_kanali: 'Ödeme Kanalı',
  cari_musteri: 'Cari / Müşteri',
  belge_fatura_no: 'Belge / Fatura No',
  gider_kalemi: 'Gider Kalemi',
  magaza_market: 'Market / Yer',
  degerlendirme_notu: 'Değerlendirme Notu',
  kisa_not: 'Not',
  plan_notu: 'Plan Notu',
};

const ONCELIK_ETIKETLERI: Record<string, string> = {
  dusuk: 'Düşük',
  normal: 'Normal',
  yuksek: 'Yüksek',
  acil: 'Acil',
};

function ozelAlanAnahtariFormatla(anahtar: string): string {
  if (OZEL_ALAN_ETIKETLERI[anahtar]) {
    return OZEL_ALAN_ETIKETLERI[anahtar];
  }
  return anahtar
    .split('_')
    .filter(Boolean)
    .map((parca) => parca.charAt(0).toUpperCase() + parca.slice(1))
    .join(' ');
}

function ozelAlanDegeriFormatla(
  anahtar: string,
  deger: unknown,
  paraBirimi: string
): string {
  if (deger === null || deger === undefined || String(deger).trim() === '') {
    return '-';
  }
  if (typeof deger === 'boolean') {
    return deger ? 'Evet' : 'Hayır';
  }

  if (Array.isArray(deger)) {
    return deger
      .map((item: any) =>
        item && typeof item === 'object' && 'ad' in item
          ? `${item.ad} (${item.adet} × ${item.birimFiyat} ₺)`
          : String(item)
      )
      .join('\n');
  }

  const metin = String(deger).trim();

  if (anahtar === 'oncelik') {
    return ONCELIK_ETIKETLERI[metin.toLowerCase()] ?? metin;
  }

  if (
    anahtar === 'hedef_tarih' ||
    anahtar === 'tarih' ||
    anahtar === 'bitis_tarihi' ||
    /^\d{4}-\d{2}-\d{2}/.test(metin)
  ) {
    const tarih = new Date(metin.length === 10 ? `${metin}T00:00:00` : metin);
    if (!Number.isNaN(tarih.getTime())) {
      return tarih.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  if (
    (anahtar === 'tutar' ||
      anahtar === 'ara_toplam' ||
      anahtar === 'genel_toplam' ||
      anahtar === 'kisi_basi_pay') &&
    !Number.isNaN(Number(metin))
  ) {
    return tutarBicimle(Number(metin), paraBirimi || 'TRY');
  }

  return metin;
}

export function KartDetayModali({
  kart,
  kullanici,
  paneller,
  kopruPanelleri = [],
  hareketler,
  kullaniciAdlari,
  panelEtiketleri,
  islemdekiKartId,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onDuzeltmeKaydiAc,
  onKartYenile,
  onVarlikKarnesiAc,
  onBumerangYeniKartAc,
}: KartDetayModaliProps) {
  const [kopyalananAlan, setKopyalananAlan] = useState<
    'iban' | 'alici' | 'aciklama' | null
  >(null);
  const [ekler, setEkler] = useState<KartEkiKaydi[]>([]);
  const [eklerYukleniyor, setEklerYukleniyor] = useState(false);
  const [ekYukleniyor, setEkYukleniyor] = useState(false);
  const [ekHatasi, setEkHatasi] = useState('');
  const [katilimcilar, setKatilimcilar] = useState<KartKatilimcisi[]>([]);
  const [yanitNotlari, setYanitNotlari] = useState<KartKatilimNotu[]>([]);
  const [yanitNotuMetni, setYanitNotuMetni] = useState('');
  const [kayitliYanitNotum, setKayitliYanitNotum] = useState('');
  const [notKaydediliyor, setNotKaydediliyor] = useState(false);
  const [aksiyonYukleniyor, setAksiyonYukleniyor] = useState(false);
  const [aksiyonHatasi, setAksiyonHatasi] = useState('');
  const [eklenenMiktarMetni, setEklenenMiktarMetni] = useState('');
  const [tahsilatFormAcik, setTahsilatFormAcik] = useState(false);
  const [tahsilatTutarMetni, setTahsilatTutarMetni] = useState('');
  const [tahsilatKanali, setTahsilatKanali] = useState<OdemeKanali>('havale_eft');
  const [tahsilatNotu, setTahsilatNotu] = useState('');
  const [tahsilatKaydediliyor, setTahsilatKaydediliyor] = useState(false);
  const [geriCekFormAcik, setGeriCekFormAcik] = useState(false);
  const [geriCekGerekce, setGeriCekGerekce] = useState('');
  const [itirazFormAcik, setItirazFormAcik] = useState(false);
  const [itirazGerekce, setItirazGerekce] = useState('');
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [onizlemeEki, setOnizlemeEki] = useState<KartEkiKaydi | null>(null);
  const [siliniyorId, setSiliniyorId] = useState<string | null>(null);
  const [altMaddeler, setAltMaddeler] = useState<KartAltMaddesi[]>([]);
  const [altMaddeYukleniyor, setAltMaddeYukleniyor] = useState(false);
  const [altMaddeIslemId, setAltMaddeIslemId] = useState<string | null>(null);
  const [mazeretAcikMaddeId, setMazeretAcikMaddeId] = useState<string | null>(null);
  const [mazeretGirdisi, setMazeretGirdisi] = useState('');
  const [yeniMaddeAcik, setYeniMaddeAcik] = useState(false);
  const [yeniMaddeMetni, setYeniMaddeMetni] = useState('');
  const [yeniMaddeEkleniyor, setYeniMaddeEkleniyor] = useState(false);
  const [kopruSecimAcik, setKopruSecimAcik] = useState(false);
  const [kopruAktariliyor, setKopruAktariliyor] = useState(false);
  const [gecmisCekmeceAcik, setGecmisCekmeceAcik] = useState(false);
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const gorselBolumuYRef = useRef(0);

  useEffect(() => {
    setKopyalananAlan(null);
    setEkHatasi('');
    setAksiyonHatasi('');
    setEklenenMiktarMetni('');
    setTahsilatFormAcik(false);
    setTahsilatTutarMetni('');
    setKopruSecimAcik(false);
    setKopruAktariliyor(false);
    setGecmisCekmeceAcik(false);
    setTahsilatKanali('havale_eft');
    setTahsilatNotu('');
    setGeriCekFormAcik(false);
    setGeriCekGerekce('');
    setItirazFormAcik(false);
    setItirazGerekce('');
    setDuzenlenecekGorsel(null);
    setOnizlemeEki(null);
    setAltMaddeIslemId(null);
    setMazeretAcikMaddeId(null);
    setMazeretGirdisi('');
    setYeniMaddeAcik(false);
    setYeniMaddeMetni('');
    if (!kart?.id) {
      setEkler([]);
      setKatilimcilar([]);
      setYanitNotlari([]);
      setYanitNotuMetni('');
      setKayitliYanitNotum('');
      setAltMaddeler([]);
      return;
    }

    let iptal = false;
    setEklerYukleniyor(true);
    kartEkleriniGetir(kart.id)
      .then((liste) => {
        if (!iptal) setEkler(liste);
      })
      .catch((e: unknown) => {
        if (!iptal) {
          setEkHatasi(kullaniciDostuHataMesaji(e, 'Ekler yüklenemedi.'));
        }
      })
      .finally(() => {
        if (!iptal) setEklerYukleniyor(false);
      });

    kartKatilimcilariniGetir(kart.id)
      .then((liste) => {
        if (!iptal) setKatilimcilar(liste);
      })
      .catch((err) => {
        console.warn('[KartDetayModali] Katılımcılar alınamadı:', err);
      });

    const notlariYukle = () => {
      kartYanitNotlariniGetir(kart.id)
        .then((notListesi) => {
          if (iptal) return;
          setYanitNotlari(notListesi);
          const benimNotum = notListesi.find(
            (n) => n.kullaniciId === kullanici?.id
          );
          const metin = benimNotum?.notMetni ?? '';
          setYanitNotuMetni(metin);
          setKayitliYanitNotum(metin);
        })
        .catch((err) => {
          console.warn('[KartDetayModali] Yanıt notları alınamadı:', err);
        });
    };

    notlariYukle();

    const notKanal = supabase
      .channel(`kart-detay-not-${kart.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kart_katilim_notlari',
          filter: `kart_id=eq.${kart.id}`,
        },
        () => {
          notlariYukle();
        }
      )
      .subscribe();

    const altMaddeleriYukle = () => {
      setAltMaddeYukleniyor(true);
      kartAltMaddeleriniGetir(kart.id)
        .then((liste) => {
          if (!iptal) setAltMaddeler(liste);
        })
        .catch((err) => {
          console.warn('[KartDetayModali] Alt maddeler alınamadı:', err);
        })
        .finally(() => {
          if (!iptal) setAltMaddeYukleniyor(false);
        });
    };

    altMaddeleriYukle();

    const altMaddeKanal = supabase
      .channel(`kart-detay-altmadde-${kart.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kart_alt_maddeleri',
          filter: `kart_id=eq.${kart.id}`,
        },
        () => {
          altMaddeleriYukle();
        }
      )
      .subscribe();

    return () => {
      iptal = true;
      void supabase.removeChannel(notKanal);
      void supabase.removeChannel(altMaddeKanal);
      if (kopyaZamanlayiciRef.current) {
        clearTimeout(kopyaZamanlayiciRef.current);
      }
    };
  }, [kart?.id, kart?.versiyon, kullanici?.id]);

  const kartHareketleri = useMemo(() => {
    if (!kart) return [];
    return hareketler.filter((h) => h.kart_id === kart.id);
  }, [kart, hareketler]);

  const yanitNotuHaritasi = useMemo(() => {
    const map: Record<string, KartKatilimNotu> = {};
    for (const n of yanitNotlari) {
      if (n.kullaniciId && !map[n.kullaniciId]) {
        map[n.kullaniciId] = n;
      }
    }
    return map;
  }, [yanitNotlari]);

  const ekstraNotluKullanicilar = useMemo(() => {
    const katilimciIdSet = new Set(
      katilimcilar.map((k) => k.kullanici_id).filter(Boolean) as string[]
    );
    return yanitNotlari.filter(
      (n) => n.kullaniciId && !katilimciIdSet.has(n.kullaniciId) && n.notMetni.trim()
    );
  }, [katilimcilar, yanitNotlari]);

  const aktifKart = kart && kullanici ? kart : null;
  const aktifKullanici = kart && kullanici ? kullanici : null;
  const seciliPanel = aktifKart
    ? paneller.find((p) => p.id === aktifKart.panel_id)
    : undefined;
  const bireyselKartMi = seciliPanel?.tip === 'kisisel';
  const yoneticiMi = panelYoneticiMi(seciliPanel?.rol);
  const denetciMi = seciliPanel?.rol === 'mali_musavir_denetci';
  const sahaVeyaYoneticiMi =
    yoneticiMi || seciliPanel?.rol === 'saha_gorevlisi';
  const finansAktifMi = seciliPanel?.finans_katmani_aktif !== false;
  const gercekMaliKartMi = Boolean(
    aktifKart &&
      finansAktifMi &&
      (aktifKart.arketip === 'transfer_deger' ||
        (aktifKart.tutar !== null &&
          aktifKart.tutar !== undefined &&
          Number(aktifKart.tutar) > 0) ||
        (!aktifKart.arketip && aktifKart.kalip === 'tahsilat_odeme'))
  );
  const benimKatilim =
    aktifKart && aktifKullanici
      ? katilimcilar.find((k) => k.kullanici_id === aktifKullanici.id)
      : undefined;
  const kilitliMi = Boolean(
    aktifKart &&
      (aktifKart.durum === 'tamamlandi' ||
        aktifKart.durum === 'gecersiz_kilindi' ||
        aktifKart.durum === 'arsivlendi' ||
        benimKatilim?.durum === 'tamamlandi')
  );

  const ustKatmanNode = !aktifKart || !aktifKullanici
    ? null
    : duzenlenecekGorsel
    ? (
      <KvkkGorselModali
        acikMi={Boolean(duzenlenecekGorsel)}
        gorsel={duzenlenecekGorsel}
        ekTipi={gercekMaliKartMi ? 'dekont' : 'foto'}
        varsayilanSaklamaGun={90}
        tema={tema}
        modalOlmadan
        onKapat={() => setDuzenlenecekGorsel(null)}
        onHazirlandi={async (hazirEk) => {
          setDuzenlenecekGorsel(null);
          setEkYukleniyor(true);
          setEkHatasi('');
          try {
            const yeniEk = await kartEkiYukle({
              panelId: aktifKart.panel_id,
              kartId: aktifKart.id,
              ek: hazirEk,
            });
            setEkler((onceki) => [yeniEk, ...onceki]);
            if (onKartYenile) await onKartYenile('Ek yüklendi.');
          } catch (e: unknown) {
            setEkHatasi(kullaniciDostuHataMesaji(e, 'Ek yüklenemedi.'));
          } finally {
            setEkYukleniyor(false);
          }
        }}
      />
    )
    : onizlemeEki
    ? (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000000' }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 12,
          }}
        >
          <TouchableOpacity
            onPress={() => setOnizlemeEki(null)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: 'rgba(255,255,255,0.14)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
              {onizlemeEki.ek_tipi === 'dekont' && gercekMaliKartMi
                ? 'Dekont Önizleme'
                : 'Görsel Önizleme'}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11.5 }}>
              {onizlemeEki.sansur_uygulandi
                ? 'KVKK Sansürlü · EXIF Temiz'
                : 'EXIF Temiz'}
            </Text>
          </View>
          <View style={{ width: 38 }} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          {onizlemeEki.imzaliUrl ? (
            <Image
              source={{ uri: onizlemeEki.imzaliUrl }}
              style={{ width: '100%', height: '100%' }}
              resizeMode="contain"
            />
          ) : (
            <Text style={{ color: 'rgba(255,255,255,0.7)' }}>
              Görsel yüklenemedi.
            </Text>
          )}
        </View>
        {!denetciMi &&
        !kilitliMi &&
        (onizlemeEki.yukleyen_id === aktifKullanici.id || yoneticiMi) ? (
          <View style={{ padding: 16 }}>
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  'Eki Kalıcı Sil',
                  'Bu ek KVKK kapsamında kalıcı olarak silinecek. Emin misiniz?',
                  [
                    { text: 'Vazgeç', style: 'cancel' },
                    {
                      text: 'Sil',
                      style: 'destructive',
                      onPress: () => {
                        void (async () => {
                          setSiliniyorId(onizlemeEki.id);
                          try {
                            await kartEkiKaliciSil(onizlemeEki.id);
                            setEkler((o) =>
                              o.filter((x) => x.id !== onizlemeEki.id)
                            );
                            setOnizlemeEki(null);
                            if (onKartYenile) await onKartYenile('Ek silindi.');
                          } catch (err: unknown) {
                            setEkHatasi(
                              kullaniciDostuHataMesaji(err, 'Ek silinemedi.')
                            );
                          } finally {
                            setSiliniyorId(null);
                          }
                        })();
                      },
                    },
                  ]
                );
              }}
              disabled={siliniyorId === onizlemeEki.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 13,
                borderRadius: 999,
                backgroundColor: '#FF385C',
                opacity: siliniyorId === onizlemeEki.id ? 0.6 : 1,
              }}
            >
              {siliniyorId === onizlemeEki.id ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                    KVKK Gereği Kalıcı Sil
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </SafeAreaView>
    )
    : null;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(aktifKart && aktifKullanici)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
      ustKatman={ustKatmanNode}
      onUstKatmanKapat={() => {
        if (duzenlenecekGorsel) setDuzenlenecekGorsel(null);
        else if (onizlemeEki) setOnizlemeEki(null);
      }}
    >
      {!aktifKart || !aktifKullanici
        ? null
        : (() => {
            const kart = aktifKart;
            const kullanici = aktifKullanici;

  const panoyaKopyala = async (
    alan: 'iban' | 'alici' | 'aciklama',
    metin: string
  ) => {
    if (!metin.trim()) return;
    await Clipboard.setStringAsync(metin.trim());
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setKopyalananAlan(alan);
    if (kopyaZamanlayiciRef.current) {
      clearTimeout(kopyaZamanlayiciRef.current);
    }
    kopyaZamanlayiciRef.current = setTimeout(() => {
      setKopyalananAlan(null);
    }, 2000);
  };

  const bilgi = kalipBilgisi(kart.kalip);
  const gorsel = KALIP_GORSELLERI[kart.kalip];

  const notDegistiMi =
    yanitNotuMetni.trim() !== kayitliYanitNotum.trim() &&
    (yanitNotuMetni.trim().length > 0 || kayitliYanitNotum.trim().length > 0);

  const mevcutKullaniciDurumuBul = (): string => {
    const benimKatilim = katilimcilar.find(
      (k) => k.kullanici_id === kullanici.id
    );
    if (benimKatilim?.karar) return benimKatilim.karar;
    return yanitNotuHaritasi[kullanici.id]?.durum || kart.durum || 'yanit';
  };

  const yalnizcaNotuKaydet = async () => {
    if (denetciMi || !notDegistiMi || notKaydediliyor) return;
    setNotKaydediliyor(true);
    setAksiyonHatasi('');
    try {
      await kartYanitNotuKaydet(
        kart.id,
        mevcutKullaniciDurumuBul(),
        yanitNotuMetni.trim()
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setKayitliYanitNotum(yanitNotuMetni.trim());
      const guncelNotlar = await kartYanitNotlariniGetir(kart.id);
      setYanitNotlari(guncelNotlar);
    } catch (e: unknown) {
      setAksiyonHatasi(
        kullaniciDostuHataMesaji(e, 'Yanıt notu kaydedilemedi.')
      );
    } finally {
      setNotKaydediliyor(false);
    }
  };

  const odemeBilgisiVarMi =
    gercekMaliKartMi &&
    Boolean(
      kart.iban?.trim() ||
        kart.alici_adi?.trim() ||
        kart.banka_adi?.trim() ||
        kart.odeme_aciklamasi?.trim()
    );
  const vadeBilgisi =
    gercekMaliKartMi && kart.vade_tarihi
      ? vadeDurumuHesapla(kart.vade_tarihi)
      : null;

  const versiyonCakismasiMi = (err: any) => {
    const code = String(err?.code ?? '');
    const msg = String(err?.message ?? '').toLowerCase();
    return code === '40001' || msg.includes('40001') || msg.includes('versiyon');
  };

  const yeniKapanisAksiyonuCalistir = async (
    aksiyon: KartAksiyonTipi,
    hedefKatilimciId?: string,
    ozelNot?: string
  ) => {
    if (denetciMi) return;
    setAksiyonYukleniyor(true);
    setAksiyonHatasi('');
    const temizYanitNotu = yanitNotuMetni.trim();
    try {
      const sonuc = await kartAksiyonIsleRpc({
        kartId: kart.id,
        aksiyon,
        beklenenVersiyon: kart.versiyon ?? null,
        hedefKatilimciId: hedefKatilimciId ?? null,
        not: ozelNot ?? (temizYanitNotu || null),
      });

      if (temizYanitNotu) {
        try {
          await kartYanitNotuKaydet(kart.id, aksiyon, temizYanitNotu);
          setKayitliYanitNotum(temizYanitNotu);
        } catch (notErr) {
          console.warn('[KartDetayModali] Yanıt notu kaydedilemedi:', notErr);
        }
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setGeriCekFormAcik(false);
      setGeriCekGerekce('');
      setItirazFormAcik(false);
      setItirazGerekce('');

      if (!sonuc.kuyrugaAlindi) {
        const karsiId =
          kart.gonderen_kullanici_id &&
          kart.gonderen_kullanici_id !== kullanici.id
            ? kart.gonderen_kullanici_id
            : kart.hedef_kullanici_id &&
              kart.hedef_kullanici_id !== kullanici.id
            ? kart.hedef_kullanici_id
            : null;

        if (karsiId) {
          const veriObj = (Array.isArray(sonuc.veri)
            ? sonuc.veri[0]
            : sonuc.veri) as { durum?: string } | null | undefined;
          const yeniDurum = veriObj?.durum ?? '';

          let baslik = `Güncelleme: ${kart.baslik}`;
          let mesaj = `${kullanici.ad_soyad} kart üzerinde işlem yaptı.`;
          let tip:
            | 'teyit_istendi'
            | 'kart_onaylandi'
            | 'itiraz_edildi'
            | 'yeniden_acildi' = 'teyit_istendi';

          if (aksiyon === 'onayla' || aksiyon === 'kapat') {
            if (yeniDurum === 'teyit_bekliyor') {
              baslik = `Teyit Bekleniyor: ${kart.baslik}`;
              mesaj = `${kullanici.ad_soyad} işlemi tamamladı, onayınız bekleniyor.`;
              tip = 'teyit_istendi';
            } else {
              baslik = `Onaylandı: ${kart.baslik}`;
              mesaj = `${kullanici.ad_soyad} kartı onayladı ve tamamladı.`;
              tip = 'kart_onaylandi';
            }
          } else if (aksiyon === 'reddet') {
            const gerekceMetni = (ozelNot ?? '').trim();
            baslik = `İtiraz Edildi: ${kart.baslik}`;
            mesaj = gerekceMetni
              ? `${kullanici.ad_soyad}: ${gerekceMetni}`
              : `${kullanici.ad_soyad} karta itiraz etti.`;
            tip = 'itiraz_edildi';
          } else if (aksiyon === 'yeniden_ac') {
            baslik = `Yeniden Onaya Sunuldu: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} kartı yeniden onaya sundu.`;
            tip = 'yeniden_acildi';
          } else if (aksiyon === 'uygunum') {
            baslik = `Talip Var: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} görev için uygun olduğunu bildirdi.`;
            tip = 'teyit_istendi';
          } else if (aksiyon === 'sec') {
            baslik = `Görev Atandı: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} katılımcı seçimini tamamladı.`;
            tip = 'kart_onaylandi';
          } else if (aksiyon === 'geri_cek') {
            baslik = `Geri Çekildi: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} kartı geri çekti.`;
            tip = 'itiraz_edildi';
          } else if (aksiyon === 'teslim_et') {
            baslik = `Onayınız Bekleniyor: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} işi teslim etti, onayınız bekleniyor.`;
            tip = 'teyit_istendi';
          } else if (aksiyon === 'kisi_onayla') {
            baslik = `Onaylandı: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} teslimatı onayladı.`;
            tip = 'kart_onaylandi';
          } else if (aksiyon === 'revize_iste') {
            const revNot = (ozelNot ?? '').trim();
            baslik = `Revize İstendi: ${kart.baslik}`;
            mesaj = revNot
              ? `${kullanici.ad_soyad}: ${revNot}`
              : `${kullanici.ad_soyad} revize talep etti.`;
            tip = 'itiraz_edildi';
          } else if (aksiyon === 'gordum') {
            baslik = `Duyuru Görüldü: ${kart.baslik}`;
            mesaj = `${kullanici.ad_soyad} duyuruyu gördü.`;
            tip = 'kart_onaylandi';
          }

          void olayBildirimiTetikle({
            hedefKullaniciIdleri: [karsiId],
            panelId: kart.panel_id,
            baslik,
            mesaj,
            acilMi: Boolean(kart.acil_mi),
            kartId: kart.id,
            tip,
          });
        }
      }
      if (onKartYenile) {
        await onKartYenile(
          sonuc.kuyrugaAlindi
            ? 'Çevrimdışı kuyruk: İşlem bağlantı gelince gönderilecek.'
            : undefined
        );
      }
      const [guncelKatilimcilar, guncelNotlar] = await Promise.all([
        kartKatilimcilariniGetir(kart.id).catch(() => []),
        kartYanitNotlariniGetir(kart.id).catch(() => []),
      ]);
      setKatilimcilar(guncelKatilimcilar);
      setYanitNotlari(guncelNotlar);
    } catch (e: any) {
      if (versiyonCakismasiMi(e)) {
        setAksiyonHatasi('Kart başka biri tarafından güncellendi, yenileniyor...');
        if (onKartYenile) {
          await onKartYenile('Kart başka biri tarafından güncellendi, yenilendi.');
        }
        const guncel = await kartKatilimcilariniGetir(kart.id).catch(() => []);
        setKatilimcilar(guncel);
      } else {
        setAksiyonHatasi(
          kullaniciDostuHataMesaji(e, 'İşlem gerçekleştirilemedi.')
        );
      }
    } finally {
      setAksiyonYukleniyor(false);
    }
  };

  const kismiIlerlemeKaydet = async () => {
    if (denetciMi) return;
    const miktar = Number(eklenenMiktarMetni.replace(',', '.'));
    if (!Number.isFinite(miktar) || miktar <= 0) {
      setAksiyonHatasi('Geçerli bir ilerleme miktarı giriniz.');
      return;
    }
    setAksiyonYukleniyor(true);
    setAksiyonHatasi('');
    try {
      const sonuc = await kartKismiIlerlemeEkleRpc({
        kartId: kart.id,
        eklenenMiktar: miktar,
        beklenenVersiyon: kart.versiyon ?? null,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEklenenMiktarMetni('');
      if (onKartYenile) {
        await onKartYenile(
          sonuc.kuyrugaAlindi
            ? 'Çevrimdışı kuyruk: İlerleme bağlantı gelince işlenecek.'
            : undefined
        );
      }
    } catch (e: any) {
      if (versiyonCakismasiMi(e)) {
        setAksiyonHatasi('Kart başka biri tarafından güncellendi, yenileniyor...');
        if (onKartYenile) {
          await onKartYenile('Kart başka biri tarafından güncellendi, yenilendi.');
        }
      } else {
        setAksiyonHatasi(kullaniciDostuHataMesaji(e, 'İlerleme eklenemedi.'));
      }
    } finally {
      setAksiyonYukleniyor(false);
    }
  };

  const toplamKartTutari = Number(kart.tutar ?? 0);
  const odenenKartTutari = Number(kart.odenen_tutar ?? 0);
  const kalanKartTutari = Math.max(0, toplamKartTutari - odenenKartTutari);
  const tahsilatYetkiliMi =
    !denetciMi &&
    (seciliPanel?.rol === 'sahip' ||
      seciliPanel?.rol === 'yedek_sahip' ||
      seciliPanel?.rol === 'saha_gorevlisi');
  const kismiTahsilatGoster =
    finansAktifMi &&
    toplamKartTutari > 0 &&
    kart.kapanis !== 'toplu_dagitim';

  const kismiTahsilatKaydet = async () => {
    if (!tahsilatYetkiliMi) return;
    const tutar = Number(tahsilatTutarMetni.replace(',', '.'));
    if (!Number.isFinite(tutar) || tutar <= 0) {
      setAksiyonHatasi('Geçerli bir tahsilat/ödeme tutarı giriniz.');
      return;
    }
    setTahsilatKaydediliyor(true);
    setAksiyonHatasi('');
    try {
      const sonuc = await finansHareketiEkle({
        panelId: kart.panel_id,
        yon: kart.finans_yonu ?? 'gelir',
        tutar,
        odemeKanali: tahsilatKanali,
        kartId: kart.id,
        aciklama: tahsilatNotu.trim() || null,
        paraBirimi: kart.para_birimi || 'TRY',
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTahsilatFormAcik(false);
      setTahsilatNotu('');
      if (onKartYenile) {
        await onKartYenile(
          sonuc.kuyrugaAlindi
            ? 'Çevrimdışı kuyruk: Tahsilat bağlantı gelince işlenecek.'
            : 'Tahsilat / ödeme kaydedildi.'
        );
      }
    } catch (e: unknown) {
      setAksiyonHatasi(kullaniciDostuHataMesaji(e, 'Tahsilat kaydedilemedi.'));
    } finally {
      setTahsilatKaydediliyor(false);
    }
  };

  const ekGorselSec = async (kaynak: 'kamera' | 'galeri') => {
    setEkHatasi('');
    try {
      const secilen = await kameraVeyaGaleridenGorselSec(kaynak);
      if (secilen) {
        setDuzenlenecekGorsel(secilen);
      }
    } catch (e: unknown) {
      setEkHatasi(kullaniciDostuHataMesaji(e, 'Görsel seçilemedi.'));
    }
  };

  const kalipRenk = gercekMaliKartMi
    ? tema.koyuMu
      ? KALIP_GORSELLERI.tahsilat_odeme.renkKoyu
      : KALIP_GORSELLERI.tahsilat_odeme.renkAcik
    : kart.arketip === 'zaman_kaynak'
    ? tema.koyuMu
      ? '#60A5FA'
      : '#2563EB'
    : kart.arketip === 'varlik_dongu'
    ? tema.koyuMu
      ? '#FBBF24'
      : '#D97706'
    : tema.koyuMu
    ? gorsel.renkKoyu
    : gorsel.renkAcik;
  const ustRozetIkon: keyof typeof Ionicons.glyphMap = gercekMaliKartMi
    ? 'wallet-outline'
    : kart.arketip === 'zaman_kaynak'
    ? 'calendar-outline'
    : kart.arketip === 'varlik_dongu'
    ? bireyselKartMi
      ? 'notifications-outline'
      : 'construct-outline'
    : kart.arketip === 'surec_gorev'
    ? 'checkmark-done-outline'
    : gorsel.ikon;
  const ustRozetMetni = gercekMaliKartMi
    ? bireyselKartMi
      ? 'Hesap / Paylaşım'
      : 'Tahsilat / Ödeme'
    : kart.arketip === 'zaman_kaynak'
    ? bireyselKartMi
      ? 'Buluşma / Plan'
      : 'Randevu / Plan'
    : kart.arketip === 'varlik_dongu'
    ? bireyselKartMi
      ? 'Hatırlatma'
      : 'Bakım / Takip'
    : kart.arketip === 'surec_gorev'
    ? bireyselKartMi
      ? 'Görev'
      : 'İş / Görev'
    : bilgi.etiket;

  const insanDiliArketipEtiketi =
    kart.arketip === 'transfer_deger'
      ? bireyselKartMi
        ? 'Hesap / Paylaşım'
        : 'Tahsilat / Ödeme'
      : kart.arketip === 'zaman_kaynak'
      ? bireyselKartMi
        ? 'Buluşma / Plan'
        : 'Randevu / Plan'
      : kart.arketip === 'varlik_dongu'
      ? bireyselKartMi
        ? 'Hatırlatma'
        : 'Bakım / Takip'
      : kart.arketip === 'surec_gorev'
      ? bireyselKartMi
        ? 'Görev'
        : 'İş / Görev'
      : kart.arketip
      ? (bireyselKartMi
          ? BIREYSEL_ARKETIP_ETIKETLERI[kart.arketip]
          : ARKETIP_ETIKETLERI[kart.arketip]) ?? kart.arketip
      : null;

  const insanDiliDurumEtiketi =
    kart.durum === 'tamamlandi'
      ? 'Tamamlandı'
      : kart.durum === 'ihtilafli'
      ? 'İnceleme bekliyor'
      : kart.durum === 'teyit_bekliyor'
      ? 'Onayınız bekleniyor'
      : kart.durum === 'iletilen' || kart.durum === 'islemde' || kart.durum === 'goruldu'
      ? 'İşlemde'
      : KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum;

  const tamamlandi = kart.durum === 'tamamlandi';
  const teyitBekliyor = kart.durum === 'teyit_bekliyor';
  const ihtilafliMi = kart.durum === 'ihtilafli';
  const mesgul = islemdekiKartId === kart.id;

  const durumArkaPlan = tamamlandi
    ? tema.basariYumusak
    : ihtilafliMi
    ? 'rgba(239, 68, 68, 0.16)'
    : teyitBekliyor
    ? tema.uyariYumusak
    : tema.ikincilYuzey;
  const durumYaziRenk = tamamlandi
    ? tema.basari
    : ihtilafliMi
    ? '#F87171'
    : teyitBekliyor
    ? tema.uyari
    : tema.solukMetin;

  return (
    <>
      <View style={styles.modalUst}>
        <View style={styles.kategoriSatir}>
          <Ionicons name={ustRozetIkon} size={17} color={kalipRenk} />
          <Text style={[styles.kalipRozet, { color: kalipRenk }]}>
            {ustRozetMetni}
          </Text>
          <View style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}>
            <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
              {insanDiliDurumEtiketi}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={{ paddingTop: 8, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {denetciMi ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: tema.uyariYumusak,
              marginBottom: 8,
            }}
          >
            <Ionicons name="eye-outline" size={14} color={tema.uyari} />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.uyari }}>
              Salt-Okunur Denetim
            </Text>
          </View>
        ) : null}

        <Text
          style={[
            styles.ekranBaslik,
            { fontSize: 21, lineHeight: 28, marginBottom: 4 },
          ]}
        >
          {kart.baslik}
        </Text>

        {insanDiliArketipEtiketi ? (
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: tema.ikincilMetin,
              marginBottom: 8,
            }}
          >
            {insanDiliArketipEtiketi}
          </Text>
        ) : null}

        {finansAktifMi && kart.tutar !== null && kart.tutar !== undefined ? (
          <Text
            style={[
              styles.tutarVurgu,
              { fontSize: 22, color: kalipRenk, marginBottom: 8 },
            ]}
          >
            {tutarBicimle(kart.tutar, kart.para_birimi)}
          </Text>
        ) : null}

        {kismiTahsilatGoster ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              borderRadius: 16,
              padding: 12,
              marginBottom: 12,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
                Ödenen: {tutarBicimle(odenenKartTutari, kart.para_birimi)} / Toplam:{' '}
                {tutarBicimle(toplamKartTutari, kart.para_birimi)}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: kalanKartTutari > 0 ? tema.uyari : tema.basari,
                }}
              >
                Kalan: {tutarBicimle(kalanKartTutari, kart.para_birimi)}
              </Text>
            </View>
            <View
              style={{
                height: 8,
                borderRadius: 999,
                backgroundColor: tema.sinir,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${Math.min(
                    100,
                    Math.round((odenenKartTutari / toplamKartTutari) * 100)
                  )}%`,
                  backgroundColor: tema.basari,
                }}
              />
            </View>

            {tahsilatYetkiliMi &&
            kalanKartTutari > 0 &&
            kart.durum !== 'gecersiz_kilindi' &&
            kart.durum !== 'arsivlendi' ? (
              !tahsilatFormAcik ? (
                <TouchableOpacity
                  onPress={() => {
                    setTahsilatTutarMetni(String(kalanKartTutari));
                    setTahsilatKanali('havale_eft');
                    setTahsilatNotu('');
                    setTahsilatFormAcik(true);
                  }}
                  style={[
                    styles.monokromHapButon,
                    { paddingVertical: 10, marginTop: 2 },
                  ]}
                >
                  <Ionicons
                    name="cash-outline"
                    size={16}
                    color={tema.monokromButonYazi}
                  />
                  <Text style={styles.monokromHapButonYazi}>
                    Tahsilat / Ödeme İşle
                  </Text>
                </TouchableOpacity>
              ) : (
                <View
                  style={{
                    gap: 8,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: tema.sinir,
                  }}
                >
                  <Text style={styles.alanEtiketi}>Tutar ({kart.para_birimi})</Text>
                  <TextInput
                    style={[styles.girdi, { marginBottom: 0 }]}
                    value={tahsilatTutarMetni}
                    onChangeText={setTahsilatTutarMetni}
                    keyboardType="numeric"
                    placeholder="Tutar"
                    placeholderTextColor={tema.placeholder}
                  />

                  <Text style={styles.alanEtiketi}>Ödeme Kanalı</Text>
                  <View style={[styles.filtreSatir, { marginBottom: 0 }]}>
                    {(
                      ['havale_eft', 'nakit', 'kart', 'cek_senet'] as OdemeKanali[]
                    ).map((k) => {
                      const aktifMi = tahsilatKanali === k;
                      return (
                        <TouchableOpacity
                          key={k}
                          style={[styles.filtreHap, aktifMi && styles.aktifFiltreHap]}
                          onPress={() => setTahsilatKanali(k)}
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

                  <TextInput
                    style={[styles.girdi, { marginBottom: 0 }]}
                    value={tahsilatNotu}
                    onChangeText={setTahsilatNotu}
                    placeholder="Kısa not (isteğe bağlı)"
                    placeholderTextColor={tema.placeholder}
                  />

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setTahsilatFormAcik(false)}
                      style={[
                        styles.ikincilButon,
                        { flex: 1, alignItems: 'center', paddingVertical: 10 },
                      ]}
                    >
                      <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={kismiTahsilatKaydet}
                      disabled={tahsilatKaydediliyor}
                      style={[
                        styles.monokromHapButon,
                        { flex: 1, paddingVertical: 10 },
                        tahsilatKaydediliyor && { opacity: 0.6 },
                      ]}
                    >
                      <Text style={styles.monokromHapButonYazi}>
                        {tahsilatKaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )
            ) : null}
          </View>
        ) : null}

        {kart.aciklama ? (
          <Text style={[styles.kartOzet, { marginBottom: 12 }]}>
            {kart.aciklama}
          </Text>
        ) : null}

        {kart.ozel_alanlar?.tamamlanma_notu ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: tema.basariYumusak,
              marginBottom: 10,
            }}
          >
            <Ionicons name="checkmark-done" size={14} color={tema.basari} />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.basari }}>
              {String(kart.ozel_alanlar.tamamlanma_notu)}
            </Text>
          </View>
        ) : null}

        {(() => {
          const gorunurAlanlar = kart.ozel_alanlar
            ? Object.entries(kart.ozel_alanlar).filter(
                ([anahtar, deger]) =>
                  !GIZLI_OZEL_ALANLAR.has(anahtar) &&
                  deger !== null &&
                  deger !== undefined &&
                  String(deger).trim() !== ''
              )
            : [];
          if (gorunurAlanlar.length === 0) return null;
          return (
            <View style={[styles.detayBilgiKutu, { marginBottom: 12 }]}>
              {gorunurAlanlar.map(([anahtar, deger]) => (
                <View key={anahtar} style={styles.detayBilgiSatir}>
                  <Text style={styles.detayEtiket}>
                    {ozelAlanAnahtariFormatla(anahtar)}
                  </Text>
                  <Text style={styles.detayDeger}>
                    {ozelAlanDegeriFormatla(anahtar, deger, kart.para_birimi)}
                  </Text>
                </View>
              ))}
            </View>
          );
        })()}

        {kart.hedef_miktar !== null &&
        kart.hedef_miktar !== undefined &&
        kart.hedef_miktar > 0 ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              borderRadius: 16,
              padding: 12,
              marginBottom: 12,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
                Kısmi İlerleme
              </Text>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.vurgu }}>
                {Number(kart.tamamlanan_miktar ?? 0)} / {kart.hedef_miktar}{' '}
                {kart.birim ?? ''}
              </Text>
            </View>
            <View
              style={{
                height: 8,
                borderRadius: 999,
                backgroundColor: tema.sinir,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${Math.min(
                    100,
                    Math.round(
                      (Number(kart.tamamlanan_miktar ?? 0) / kart.hedef_miktar) * 100
                    )
                  )}%`,
                  backgroundColor: tema.basari,
                }}
              />
            </View>
            {!denetciMi && !tamamlandi && sahaVeyaYoneticiMi ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  style={[styles.girdi, { flex: 1, marginBottom: 0, paddingVertical: 8 }]}
                  value={eklenenMiktarMetni}
                  onChangeText={setEklenenMiktarMetni}
                  placeholder={`Miktar (${kart.birim ?? 'birim'})`}
                  placeholderTextColor={tema.placeholder}
                  keyboardType="numeric"
                />
                <TouchableOpacity
                  style={[
                    styles.monokromHapButon,
                    { paddingHorizontal: 14, paddingVertical: 10 },
                    aksiyonYukleniyor && { opacity: 0.6 },
                  ]}
                  onPress={kismiIlerlemeKaydet}
                  disabled={aksiyonYukleniyor}
                >
                  <Text style={styles.monokromHapButonYazi}>+ İlerleme Ekle</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        ) : null}

        <KartDetayKatilimcilar
          kart={kart}
          kullanici={kullanici}
          katilimcilar={katilimcilar}
          ekstraNotluKullanicilar={ekstraNotluKullanicilar}
          yanitNotuHaritasi={yanitNotuHaritasi}
          kullaniciAdlari={kullaniciAdlari}
          bireyselKartMi={bireyselKartMi}
          yoneticiMi={yoneticiMi}
          denetciMi={denetciMi}
          tamamlandi={tamamlandi}
          aksiyonYukleniyor={aksiyonYukleniyor}
          onAksiyonCalistir={yeniKapanisAksiyonuCalistir}
          tema={tema}
          styles={styles}
        />

        {(() => {
          const altTurKod =
            typeof kart.ozel_alanlar?.alt_tur === 'string'
              ? kart.ozel_alanlar.alt_tur
              : null;
          const altMaddeKonfig = altMaddeKonfigurasyonuGetir(
            kart.arketip,
            altTurKod,
            bireyselKartMi
          );
          const kapaliVeyaIhtilafli =
            tamamlandi ||
            kart.durum === 'gecersiz_kilindi' ||
            kart.durum === 'arsivlendi' ||
            kart.durum === 'ihtilafli' ||
            kart.durum === 'teyit_bekliyor';
          const mutabakatKilitli =
            kart.kapanis === 'ikili_mutabakat' ||
            kart.kapanis === 'cogunluk_onayi' ||
            kart.kapanis === 'kademeli_onay';
          const sonradanMaddeEklenebilirMi =
            !denetciMi &&
            !kilitliMi &&
            !kapaliVeyaIhtilafli &&
            !mutabakatKilitli &&
            !gercekMaliKartMi &&
            (kart.gonderen_kullanici_id === kullanici.id || yoneticiMi);
          const listeOdakliAltTurler = new Set([
            'alisveris_liste',
            'yapilacak',
            'rica_istek',
            'gunluk_plan',
            'talep_istek',
            'teslim_kontrol',
            'gorev_atama',
            'is_plani_program',
            'periyodik_bakim',
            'envanter_zimmet',
            'ev_esya_bakimi',
          ]);
          const bosListeyiGizle =
            altMaddeler.length === 0 &&
            (!sonradanMaddeEklenebilirMi ||
              (Boolean(altTurKod) && !listeOdakliAltTurler.has(altTurKod!)));
          if (bosListeyiGizle) {
            return null;
          }
          const tamamlananSayi = altMaddeler.filter((m) => m.tamamlandi).length;
          const saltOkunurMu =
            denetciMi ||
            kilitliMi ||
            tamamlandi ||
            kart.durum === 'gecersiz_kilindi' ||
            kart.durum === 'arsivlendi';

          const maddeDurumDegistir = async (madde: KartAltMaddesi) => {
            if (saltOkunurMu || altMaddeIslemId) return;
            setAltMaddeIslemId(madde.id);
            setAksiyonHatasi('');
            try {
              await kartAltMaddeGuncelleRpc(
                madde.id,
                !madde.tamamlandi,
                madde.mazeret_notu
              );
              await Haptics.selectionAsync();
              const guncel = await kartAltMaddeleriniGetir(kart.id);
              setAltMaddeler(guncel);
            } catch (e: unknown) {
              setAksiyonHatasi(
                kullaniciDostuHataMesaji(e, 'Alt madde güncellenemedi.')
              );
            } finally {
              setAltMaddeIslemId(null);
            }
          };

          const mazeretKaydet = async (madde: KartAltMaddesi) => {
            if (saltOkunurMu || altMaddeIslemId) return;
            setAltMaddeIslemId(madde.id);
            setAksiyonHatasi('');
            try {
              await kartAltMaddeGuncelleRpc(
                madde.id,
                false,
                mazeretGirdisi.trim() || null
              );
              await Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success
              );
              setMazeretAcikMaddeId(null);
              setMazeretGirdisi('');
              const guncel = await kartAltMaddeleriniGetir(kart.id);
              setAltMaddeler(guncel);
            } catch (e: unknown) {
              setAksiyonHatasi(
                kullaniciDostuHataMesaji(e, 'Gerekçe kaydedilemedi.')
              );
            } finally {
              setAltMaddeIslemId(null);
            }
          };

          const hizliMaddeEkle = async () => {
            const temiz = yeniMaddeMetni.trim();
            if (!temiz || yeniMaddeEkleniyor) return;
            setYeniMaddeEkleniyor(true);
            setAksiyonHatasi('');
            try {
              await kartAltMaddeleriEkleRpc(kart.id, [temiz]);
              await Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success
              );
              setYeniMaddeMetni('');
              setYeniMaddeAcik(false);
              const guncel = await kartAltMaddeleriniGetir(kart.id);
              setAltMaddeler(guncel);
            } catch (e: unknown) {
              setAksiyonHatasi(
                kullaniciDostuHataMesaji(e, 'Alt madde eklenemedi.')
              );
            } finally {
              setYeniMaddeEkleniyor(false);
            }
          };

          return (
            <View
              style={{
                backgroundColor: tema.ikincilYuzey,
                borderWidth: 1,
                borderColor: tema.sinir,
                borderRadius: 16,
                padding: 12,
                marginBottom: 12,
                gap: 8,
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
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="checkbox-outline" size={15} color={tema.metin} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
                    {altMaddeler.length > 0
                      ? `${altMaddeKonfig.baslik} · ${tamamlananSayi}/${altMaddeler.length}`
                      : altMaddeKonfig.baslik}
                  </Text>
                </View>
                {sonradanMaddeEklenebilirMi ? (
                  <TouchableOpacity
                    onPress={() => setYeniMaddeAcik((o) => !o)}
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: tema.kart,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: tema.metin,
                      }}
                    >
                      {yeniMaddeAcik ? 'Vazgeç' : '+ Madde ekle'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {altMaddeYukleniyor && altMaddeler.length === 0 ? (
                <ActivityIndicator size="small" color={tema.vurgu} />
              ) : null}

              {altMaddeler.map((madde) => {
                const isleniyorMu = altMaddeIslemId === madde.id;
                const mazeretAcikMi = mazeretAcikMaddeId === madde.id;
                return (
                  <View
                    key={madde.id}
                    style={{
                      paddingVertical: 7,
                      paddingHorizontal: 9,
                      borderRadius: 12,
                      backgroundColor: tema.kart,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                      gap: 6,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => void maddeDurumDegistir(madde)}
                        disabled={saltOkunurMu || Boolean(altMaddeIslemId)}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          opacity: isleniyorMu ? 0.55 : 1,
                        }}
                      >
                        <Ionicons
                          name={
                            madde.tamamlandi ? 'checkbox' : 'square-outline'
                          }
                          size={20}
                          color={
                            madde.tamamlandi ? tema.basari : tema.solukMetin
                          }
                        />
                        <Text
                          style={{
                            flex: 1,
                            fontSize: 13,
                            color: madde.tamamlandi
                              ? tema.solukMetin
                              : tema.metin,
                            textDecorationLine: madde.tamamlandi
                              ? 'line-through'
                              : 'none',
                          }}
                        >
                          {madde.baslik}
                        </Text>
                      </TouchableOpacity>

                      {!madde.tamamlandi && !saltOkunurMu && !mazeretAcikMi ? (
                        <TouchableOpacity
                          onPress={() => {
                            setMazeretAcikMaddeId(madde.id);
                            setMazeretGirdisi(madde.mazeret_notu ?? '');
                          }}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            borderRadius: 999,
                            borderWidth: 1,
                            borderColor: madde.mazeret_notu
                              ? tema.vurgu
                              : tema.sinir,
                            backgroundColor: tema.ikincilYuzey,
                          }}
                        >
                          <Ionicons
                            name="create-outline"
                            size={13}
                            color={
                              madde.mazeret_notu
                                ? tema.vurgu
                                : tema.solukMetin
                            }
                          />
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '600',
                              color: madde.mazeret_notu
                                ? tema.vurgu
                                : tema.solukMetin,
                            }}
                          >
                            Not
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    {madde.mazeret_notu && !mazeretAcikMi ? (
                      <Text
                        style={{
                          fontSize: 11.5,
                          color: tema.solukMetin,
                          paddingLeft: 28,
                        }}
                      >
                        Not: {madde.mazeret_notu}
                      </Text>
                    ) : null}

                    {mazeretAcikMi ? (
                      <View
                        style={{
                          flexDirection: 'row',
                          gap: 6,
                          alignItems: 'center',
                          paddingLeft: 28,
                        }}
                      >
                        <TextInput
                          style={[
                            styles.girdi,
                            {
                              flex: 1,
                              marginBottom: 0,
                              paddingVertical: 6,
                              fontSize: 12,
                            },
                          ]}
                          value={mazeretGirdisi}
                          onChangeText={setMazeretGirdisi}
                          placeholder="Örn: Stokta yoktu, yarın alınacak"
                          placeholderTextColor={tema.placeholder}
                          maxLength={160}
                        />
                        <TouchableOpacity
                          onPress={() => void mazeretKaydet(madde)}
                          disabled={Boolean(altMaddeIslemId)}
                          style={[
                            styles.monokromHapButon,
                            { paddingHorizontal: 10, paddingVertical: 7 },
                            Boolean(altMaddeIslemId) && { opacity: 0.55 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.monokromHapButonYazi,
                              { fontSize: 11.5 },
                            ]}
                          >
                            Kaydet
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setMazeretAcikMaddeId(null);
                            setMazeretGirdisi('');
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={{
                            padding: 6,
                            borderRadius: 999,
                            backgroundColor: tema.ikincilYuzey,
                            borderWidth: 1,
                            borderColor: tema.sinir,
                          }}
                        >
                          <Ionicons
                            name="close"
                            size={15}
                            color={tema.ikincilMetin}
                          />
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })}

              {yeniMaddeAcik && sonradanMaddeEklenebilirMi ? (
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    style={[
                      styles.girdi,
                      { flex: 1, marginBottom: 0, paddingVertical: 8 },
                    ]}
                    value={yeniMaddeMetni}
                    onChangeText={setYeniMaddeMetni}
                    placeholder="Yeni alt madde yaz..."
                    placeholderTextColor={tema.placeholder}
                    maxLength={140}
                    returnKeyType="done"
                    onSubmitEditing={() => void hizliMaddeEkle()}
                  />
                  <TouchableOpacity
                    onPress={() => void hizliMaddeEkle()}
                    disabled={!yeniMaddeMetni.trim() || yeniMaddeEkleniyor}
                    style={[
                      styles.monokromHapButon,
                      { paddingHorizontal: 12, paddingVertical: 9 },
                      (!yeniMaddeMetni.trim() || yeniMaddeEkleniyor) && {
                        opacity: 0.5,
                      },
                    ]}
                  >
                    <Text style={styles.monokromHapButonYazi}>
                      {yeniMaddeEkleniyor ? '...' : 'Ekle'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })()}

        {aksiyonHatasi ? (
          <Text style={[styles.hataYazi, { marginTop: 0, marginBottom: 10 }]}>
            {aksiyonHatasi}
          </Text>
        ) : null}

        {!kilitliMi && !denetciMi ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              marginBottom: 12,
            }}
          >
            <TextInput
              style={[
                styles.girdi,
                {
                  flex: 1,
                  marginBottom: 0,
                  paddingVertical: 8,
                  fontSize: 13,
                },
              ]}
              value={yanitNotuMetni}
              onChangeText={setYanitNotuMetni}
              placeholder="Kısa yanıt notu ekle..."
              placeholderTextColor={tema.placeholder}
              maxLength={220}
              returnKeyType="done"
              onSubmitEditing={() => void yalnizcaNotuKaydet()}
            />
            <TouchableOpacity
              disabled={!notDegistiMi || notKaydediliyor}
              onPress={() => void yalnizcaNotuKaydet()}
              style={[
                styles.monokromHapButon,
                { paddingHorizontal: 14, paddingVertical: 10 },
                (!notDegistiMi || notKaydediliyor) && { opacity: 0.45 },
              ]}
            >
              <Text style={styles.monokromHapButonYazi}>
                {notKaydediliyor ? '...' : 'Kaydet'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <KartDetayAksiyonCubugu
          kart={kart}
          kullanici={kullanici}
          katilimcilar={katilimcilar}
          ekler={ekler}
          bireyselPanelMi={bireyselKartMi}
          gercekMaliKartMi={gercekMaliKartMi}
          yoneticiMi={yoneticiMi}
          denetciMi={denetciMi}
          tamamlandi={tamamlandi}
          kilitliMi={kilitliMi}
          aksiyonYukleniyor={aksiyonYukleniyor}
          geriCekFormAcik={geriCekFormAcik}
          setGeriCekFormAcik={setGeriCekFormAcik}
          geriCekGerekce={geriCekGerekce}
          setGeriCekGerekce={setGeriCekGerekce}
          itirazFormAcik={itirazFormAcik}
          setItirazFormAcik={setItirazFormAcik}
          itirazGerekce={itirazGerekce}
          setItirazGerekce={setItirazGerekce}
          onAksiyonCalistir={yeniKapanisAksiyonuCalistir}
          onGorselEksikUyarisi={(mesaj) => {
            setAksiyonHatasi(mesaj);
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, gorselBolumuYRef.current - 12),
              animated: true,
            });
          }}
          tema={tema}
          styles={styles}
        />

        {odemeBilgisiVarMi ? (
          <KartDetayOdemeKutusu
            kart={kart}
            seciliPanel={seciliPanel}
            bireyselKartMi={bireyselKartMi}
            kopyalananAlan={kopyalananAlan}
            onPanoyaKopyala={panoyaKopyala}
            tema={tema}
            styles={styles}
          />
        ) : null}

        {kart.misafir_erisim_kodu ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor:
                kart.misafir_durum === 'onaylandi'
                  ? 'rgba(16, 185, 129, 0.35)'
                  : tema.sinir,
              borderRadius: 14,
              padding: 12,
              marginBottom: 12,
              gap: 8,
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
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons
                  name={
                    kart.misafir_durum === 'onaylandi'
                      ? 'checkmark-circle'
                      : kart.misafir_durum === 'goruldu'
                      ? 'eye-outline'
                      : 'globe-outline'
                  }
                  size={16}
                  color={
                    kart.misafir_durum === 'onaylandi'
                      ? '#059669'
                      : kart.misafir_durum === 'goruldu'
                      ? '#2563EB'
                      : tema.vurgu
                  }
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color:
                      kart.misafir_durum === 'onaylandi'
                        ? '#059669'
                        : kart.misafir_durum === 'goruldu'
                        ? '#2563EB'
                        : tema.metin,
                  }}
                >
                  {kart.misafir_durum === 'onaylandi'
                    ? 'Müşteri Onayladı ✓'
                    : kart.misafir_durum === 'goruldu'
                    ? 'Müşteri Görüntüledi'
                    : 'Web Kartı Gönderildi'}
                </Text>
              </View>
              {kart.misafir_alici_adi ? (
                <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                  {kart.misafir_alici_adi}
                </Text>
              ) : null}
            </View>
            {kart.misafir_onay_tarihi ? (
              <Text style={{ fontSize: 12, color: tema.ikincilMetin }}>
                Onay: {tarihSaatBicimle(kart.misafir_onay_tarihi)}
              </Text>
            ) : null}
            {kart.misafir_onay_notu ? (
              <Text style={{ fontSize: 12.5, color: tema.metin }}>
                Müşteri Notu: “{kart.misafir_onay_notu}”
              </Text>
            ) : null}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                void whatsappIleDavetPaylas(
                  misafirKartMesajiUret({
                    baslik: kart.baslik,
                    erisimKodu: kart.misafir_erisim_kodu!,
                    aliciAdi: kart.misafir_alici_adi,
                    gonderenAdi: kullanici?.ad_soyad,
                  })
                )
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: '#25D366',
              }}
            >
              <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFFFFF' }}>
                Web Kartını WhatsApp'ta Paylaş
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <KartBumerangVeErteleBolumu
          kart={kart}
          kapaliMi={tamamlandi || kilitliMi}
          denetciMi={denetciMi}
          tema={tema}
          styles={styles}
          onVarlikKarnesiAc={(etiket) => {
            onKapat();
            onVarlikKarnesiAc?.(etiket);
          }}
          onBumerangYeniKartAc={(kaynak) => {
            onKapat();
            onBumerangYeniKartAc?.(kaynak);
          }}
          onGuncellendi={() => {
            void onKartYenile?.();
          }}
        />

        <KartDetayZamanCizelgesi
          kart={kart}
          kullanici={kullanici}
          paneller={paneller}
          kopruPanelleri={kopruPanelleri}
          kullaniciAdlari={kullaniciAdlari}
          panelEtiketleri={panelEtiketleri}
          kartHareketleri={kartHareketleri}
          ekler={ekler}
          eklerYukleniyor={eklerYukleniyor}
          ekYukleniyor={ekYukleniyor}
          ekHatasi={ekHatasi}
          bireyselKartMi={bireyselKartMi}
          gercekMaliKartMi={gercekMaliKartMi}
          denetciMi={denetciMi}
          tamamlandi={tamamlandi}
          kilitliMi={kilitliMi}
          mesgul={mesgul}
          onEkGorselSec={ekGorselSec}
          onOnizlemeEkiAc={setOnizlemeEki}
          onGorselBolumuKonum={(y) => {
            gorselBolumuYRef.current = y;
          }}
          gecmisCekmeceAcik={gecmisCekmeceAcik}
          setGecmisCekmeceAcik={setGecmisCekmeceAcik}
          kopruSecimAcik={kopruSecimAcik}
          setKopruSecimAcik={setKopruSecimAcik}
          kopruAktariliyor={kopruAktariliyor}
          onKopruAktar={async (hedefPanel) => {
            setKopruAktariliyor(true);
            setAksiyonHatasi('');
            try {
              const sonuc = await kopruKartiAktarRpc({
                kaynakKartId: kart.id,
                hedefPanelId: hedefPanel.id,
                not: yanitNotuMetni.trim() || null,
              });
              void olayBildirimiTetikle({
                hedefKullaniciIdleri: sonuc.hedef_kullanici_id
                  ? [sonuc.hedef_kullanici_id]
                  : undefined,
                panelId: hedefPanel.id,
                kartId: sonuc.kart_id,
                baslik: `Köprü Kart: ${kart.baslik}`,
                mesaj: `${kullanici.ad_soyad} kartı "${hedefPanel.ad}" paneline aktardı.`,
                tip: 'yeni_kart',
              });
              setKopruSecimAcik(false);
              await onKartYenile?.(
                `Kart "${hedefPanel.ad}" paneline aktarıldı.`
              );
            } catch (err: unknown) {
              setAksiyonHatasi(
                kullaniciDostuHataMesaji(err, 'Bağlı panele aktarılamadı.')
              );
            } finally {
              setKopruAktariliyor(false);
            }
          }}
          onDuzeltmeKaydiAc={onDuzeltmeKaydiAc}
          tema={tema}
          styles={styles}
        />
      </ScrollView>
    </>
  );
          })()}
    </BottomSheetKapsayici>
  );
}
