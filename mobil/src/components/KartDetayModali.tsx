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
  karsiTarafOnayiBekleniyorMu,
  kisiAdiBul,
  kisiAdiVeEtiketiBul,
  panelAdiBul,
  panelYoneticiMi,
  tarihKisaBicimle,
  tarihSaatBicimle,
  tutarBicimle,
  vadeDurumuHesapla,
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
  onKartIslemYap: (kart: KartKaydi) => void;
  onDuzeltmeKaydiAc: (kart: KartKaydi) => void;
  onKartYenile?: (bilgiMesaji?: string) => Promise<void>;
}

const GIZLI_OZEL_ALANLAR = new Set([
  'alt_tur',
  'alt_tur_etiket',
  'tamamlanma_notu',
]);

const OZEL_ALAN_ETIKETLERI: Record<string, string> = {
  ...DINAMIK_OZEL_ALAN_ETIKETLERI,
  oncelik: 'Öncelik',
  hedef_tarih: 'Tarih',
  saat: 'Saat',
  konum: 'Yer',
  mekan: 'Yer',
  tutar: 'Tutar',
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
  const metin = String(deger).trim();

  if (anahtar === 'oncelik') {
    return ONCELIK_ETIKETLERI[metin.toLowerCase()] ?? metin;
  }

  if (anahtar === 'hedef_tarih' || /^\d{4}-\d{2}-\d{2}/.test(metin)) {
    const tarih = new Date(metin.length === 10 ? `${metin}T00:00:00` : metin);
    if (!Number.isNaN(tarih.getTime())) {
      return tarih.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  if (anahtar === 'tutar' && !Number.isNaN(Number(metin))) {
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
  onKartIslemYap,
  onDuzeltmeKaydiAc,
  onKartYenile,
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
  const [aksiyonNotu, setAksiyonNotu] = useState('');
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
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setKopyalananAlan(null);
    setEkHatasi('');
    setAksiyonHatasi('');
    setAksiyonNotu('');
    setEklenenMiktarMetni('');
    setTahsilatFormAcik(false);
    setTahsilatTutarMetni('');
    setKopruSecimAcik(false);
    setKopruAktariliyor(false);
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
        not: ozelNot ?? (temizYanitNotu || aksiyonNotu.trim() || null),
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
      setAksiyonNotu('');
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

  const ekYuklemeyiTamamla = async (hazirEk: HazirKartEki) => {
    setDuzenlenecekGorsel(null);
    setEkYukleniyor(true);
    setEkHatasi('');
    try {
      await kartEkiYukle({
        panelId: kart.panel_id,
        kartId: kart.id,
        ek: hazirEk,
      });
      const guncelListe = await kartEkleriniGetir(kart.id);
      setEkler(guncelListe);
    } catch (e: unknown) {
      setEkHatasi(kullaniciDostuHataMesaji(e, 'Ek yüklenemedi.'));
    } finally {
      setEkYukleniyor(false);
    }
  };

  const ekSilOnay = (ek: KartEkiKaydi) => {
    Alert.alert(
      'KVKK Gereği Kalıcı Sil',
      'Bu ek hem veritabanından hem de gizli depolamadan kalıcı olarak silinecektir. Devam edilsin mi?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Kalıcı Sil',
          style: 'destructive',
          onPress: async () => {
            setSiliniyorId(ek.id);
            try {
              await kartEkiKaliciSil(ek.id);
              await Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success
              );
              setEkler((onceki) => onceki.filter((x) => x.id !== ek.id));
              setOnizlemeEki(null);
            } catch (e: unknown) {
              setEkHatasi(kullaniciDostuHataMesaji(e, 'Ek silinemedi.'));
            } finally {
              setSiliniyorId(null);
            }
          },
        },
      ]
    );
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

  const insanDiliKapanisEtiketi =
    kart.kapanis === 'tekil'
      ? 'Tekil'
      : kart.kapanis === 'ikili_mutabakat'
      ? bireyselKartMi
        ? 'Ortak Katılım'
        : 'Karşı Onaylı'
      : kart.kapanis === 'pasif_onay'
      ? 'Süreli Onay'
      : kart.kapanis === 'cogunluk_onayi'
      ? 'Çoğunluk Oyu'
      : kart.kapanis
      ? KAPANIS_ETIKETLERI[kart.kapanis] ?? kart.kapanis
      : null;

  const tamamlandi = kart.durum === 'tamamlandi';
  const teyitBekliyor = kart.durum === 'teyit_bekliyor';
  const ihtilafliMi = kart.durum === 'ihtilafli';
  const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(
    kart,
    kullanici.id,
    hareketler
  );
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
              {bireyselKartMi && kart.durum === 'teyit_bekliyor'
                ? 'Yanıt Bekliyor'
                : KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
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

        {insanDiliArketipEtiketi || insanDiliKapanisEtiketi ? (
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: tema.ikincilMetin,
              marginBottom: 8,
            }}
          >
            {[insanDiliArketipEtiketi, insanDiliKapanisEtiketi]
              .filter(Boolean)
              .join(' · ')}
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

        {katilimcilar.length > 0 || ekstraNotluKullanicilar.length > 0 ? (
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
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
              Katılımcı Durumları (
              {katilimcilar.length + ekstraNotluKullanicilar.length})
            </Text>
            {katilimcilar.map((kat) => {
              const ad = kat.kullanici_id
                ? kisiAdiBul(kat.kullanici_id, kullaniciAdlari, kullanici)
                : 'Dış Bağlantı';
              const katNot = kat.kullanici_id
                ? yanitNotuHaritasi[kat.kullanici_id]
                : undefined;
              const secilebilirTalip =
                !denetciMi &&
                !tamamlandi &&
                kart.kapanis === 'havuz_secim' &&
                (yoneticiMi || kart.gonderen_kullanici_id === kullanici.id) &&
                kat.karar === 'uygunum';

              const kararMetni =
                bireyselKartMi && kat.karar === 'onaylandi'
                  ? kart.kalip === 'karar_katilim' ||
                    kart.ozel_alanlar?.alt_tur === 'karar'
                    ? 'Katılıyor'
                    : 'Geliyor'
                  : bireyselKartMi && kat.karar === 'reddedildi'
                  ? 'Katılamıyor'
                  : KATILIM_KARAR_ETIKETLERI[kat.karar] ?? kat.karar;

              return (
                <View
                  key={kat.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 6,
                    borderTopWidth: 1,
                    borderTopColor: tema.sinir,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin }}>
                      {ad}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }}>
                      {kararMetni}
                    </Text>
                    {katNot?.notMetni ? (
                      <Text
                        style={{
                          fontSize: 11.5,
                          color: tema.metin,
                          marginTop: 2,
                        }}
                      >
                        “{katNot.notMetni}”
                        {katNot.guncellenmeTarihi
                          ? ` · ${tarihSaatBicimle(katNot.guncellenmeTarihi)}`
                          : ''}
                      </Text>
                    ) : null}
                  </View>
                  {secilebilirTalip ? (
                    <TouchableOpacity
                      style={[
                        styles.monokromHapButon,
                        { paddingHorizontal: 12, paddingVertical: 7 },
                      ]}
                      onPress={() => yeniKapanisAksiyonuCalistir('sec', kat.id)}
                      disabled={aksiyonYukleniyor}
                    >
                      <Text style={[styles.monokromHapButonYazi, { fontSize: 11.5 }]}>
                        Seç ve Onayla
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
            {ekstraNotluKullanicilar.map((notKaydi) => (
              <View
                key={`not-${notKaydi.kullaniciId}`}
                style={{
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderTopColor: tema.sinir,
                  gap: 2,
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin }}>
                  {kisiAdiBul(notKaydi.kullaniciId, kullaniciAdlari, kullanici)}
                </Text>
                <Text style={{ fontSize: 11.5, color: tema.metin }}>
                  “{notKaydi.notMetni}”
                  {notKaydi.guncellenmeTarihi
                    ? ` · ${tarihSaatBicimle(notKaydi.guncellenmeTarihi)}`
                    : ''}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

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

        {!denetciMi &&
        kart.durum !== 'gecersiz_kilindi' &&
        kart.durum !== 'arsivlendi' ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              borderRadius: 14,
              paddingHorizontal: 12,
              paddingVertical: 10,
              marginBottom: 10,
              gap: 6,
            }}
          >
            <Text style={styles.alanEtiketi}>Yanıt Notu (İsteğe Bağlı)</Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: tema.kart,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                paddingLeft: 12,
                paddingRight: 6,
                paddingVertical: 4,
              }}
            >
              <TextInput
                style={{
                  flex: 1,
                  color: tema.metin,
                  fontSize: 13.5,
                  paddingVertical: 6,
                }}
                value={yanitNotuMetni}
                onChangeText={setYanitNotuMetni}
                placeholder={
                  bireyselKartMi
                    ? "Kısa not ekle (Örn: 20:30'da oradayım veya mazeret...)"
                    : 'Durum notu ekle (isteğe bağlı)...'
                }
                placeholderTextColor={tema.placeholder}
                maxLength={220}
              />
              <TouchableOpacity
                onPress={() => void yalnizcaNotuKaydet()}
                disabled={!notDegistiMi || notKaydediliyor || aksiyonYukleniyor}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: notDegistiMi
                    ? tema.vurgu
                    : tema.ikincilYuzey,
                  opacity:
                    !notDegistiMi || notKaydediliyor || aksiyonYukleniyor
                      ? 0.45
                      : 1,
                }}
              >
                {notKaydediliyor ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons
                    name="send"
                    size={15}
                    color={notDegistiMi ? '#FFFFFF' : tema.solukMetin}
                  />
                )}
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {aksiyonHatasi ? (
          <Text style={[styles.hataYazi, { marginTop: 0, marginBottom: 10 }]}>
            {aksiyonHatasi}
          </Text>
        ) : null}

        {/* Birincil Aksiyon — Salt-Okunur Denetimde gizli */}
        {!tamamlandi && !denetciMi && kart.durum !== 'gecersiz_kilindi' && kart.durum !== 'arsivlendi' ? (
          (() => {
            const bireyselPanelMi = seciliPanel?.tip === 'kisisel';
            const benGonderenim = kart.gonderen_kullanici_id === kullanici.id;
            const baskasinaGiden =
              benGonderenim &&
              Boolean(kart.hedef_kullanici_id) &&
              kart.hedef_kullanici_id !== kullanici.id;
            const benMuhatabim = kart.hedef_kullanici_id === kullanici.id;

            const geriCekKutusu = (
              <View style={{ gap: 8 }}>
                {!geriCekFormAcik ? (
                  <TouchableOpacity
                    style={{
                      paddingVertical: 12,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: tema.hata,
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexDirection: 'row',
                      gap: 6,
                      opacity: aksiyonYukleniyor ? 0.6 : 1,
                    }}
                    onPress={() => setGeriCekFormAcik(true)}
                    disabled={aksiyonYukleniyor}
                  >
                    <Ionicons name="return-up-back-outline" size={17} color={tema.hata} />
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                      Geri Çek / İptal Et
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View
                    style={{
                      backgroundColor: tema.ikincilYuzey,
                      borderWidth: 1,
                      borderColor: tema.hata,
                      borderRadius: 14,
                      padding: 12,
                      gap: 8,
                    }}
                  >
                    <Text style={styles.alanEtiketi}>Geri Çekme Gerekçesi</Text>
                    <TextInput
                      style={[styles.girdi, { marginBottom: 0 }]}
                      value={geriCekGerekce}
                      onChangeText={setGeriCekGerekce}
                      placeholder="Örn: Yanlış kişiye gönderildi"
                      placeholderTextColor={tema.placeholder}
                    />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[
                          styles.ikincilButon,
                          { flex: 1, alignItems: 'center', paddingVertical: 10 },
                        ]}
                        onPress={() => setGeriCekFormAcik(false)}
                      >
                        <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.monokromHapButon,
                          { flex: 1, paddingVertical: 10, backgroundColor: tema.hata },
                        ]}
                        disabled={aksiyonYukleniyor}
                        onPress={() =>
                          yeniKapanisAksiyonuCalistir(
                            'geri_cek',
                            undefined,
                            geriCekGerekce.trim() || 'Gönderen tarafından geri çekildi'
                          )
                        }
                      >
                        <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                          Onayla
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );

            const itirazFormKutusu = (
              <View
                style={{
                  backgroundColor: tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: tema.hata,
                  borderRadius: 14,
                  padding: 12,
                  gap: 8,
                }}
              >
                <Text style={styles.alanEtiketi}>İtiraz Gerekçesi (Zorunlu)</Text>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={itirazGerekce}
                  onChangeText={setItirazGerekce}
                  placeholder="Örn: Tutar hatalı veya hizmet tamamlanmadı"
                  placeholderTextColor={tema.placeholder}
                  maxLength={220}
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.ikincilButon,
                      { flex: 1, alignItems: 'center', paddingVertical: 10 },
                    ]}
                    onPress={() => {
                      setItirazFormAcik(false);
                      setItirazGerekce('');
                    }}
                  >
                    <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { flex: 1, paddingVertical: 10, backgroundColor: tema.hata },
                      (!itirazGerekce.trim() || aksiyonYukleniyor) && { opacity: 0.55 },
                    ]}
                    disabled={!itirazGerekce.trim() || aksiyonYukleniyor}
                    onPress={() => {
                      const temiz = itirazGerekce.trim();
                      if (!temiz) return;
                      void yeniKapanisAksiyonuCalistir('reddet', undefined, temiz);
                    }}
                  >
                    <Text style={[styles.monokromHapButonYazi, { color: '#FFFFFF' }]}>
                      İtirazı Gönder
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );

            // 1. İhtilaflı durum
            if (ihtilafliMi) {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 8,
                      padding: 12,
                      borderRadius: 14,
                      backgroundColor: 'rgba(239, 68, 68, 0.14)',
                      borderWidth: 1,
                      borderColor: 'rgba(239, 68, 68, 0.45)',
                    }}
                  >
                    <Ionicons
                      name="alert-circle-outline"
                      size={18}
                      color="#F87171"
                      style={{ marginTop: 1 }}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#F87171' }}>
                        İhtilaf Bildirildi
                      </Text>
                      <Text style={{ fontSize: 12, color: tema.metin, lineHeight: 17 }}>
                        {kart.gecersiz_kilinma_gerekcesi?.trim() || 'İtiraz edildi.'}
                      </Text>
                    </View>
                  </View>

                  {benGonderenim || yoneticiMi ? (
                    <>
                      <TouchableOpacity
                        style={[
                          styles.monokromHapButon,
                          { width: '100%', paddingVertical: 13 },
                          aksiyonYukleniyor && { opacity: 0.6 },
                        ]}
                        onPress={() => yeniKapanisAksiyonuCalistir('yeniden_ac')}
                        disabled={aksiyonYukleniyor}
                      >
                        <Ionicons
                          name="refresh-outline"
                          size={18}
                          color={tema.monokromButonYazi}
                        />
                        <Text style={styles.monokromHapButonYazi}>
                          {aksiyonYukleniyor ? 'Gönderiliyor...' : 'Yeniden Onaya Sun'}
                        </Text>
                      </TouchableOpacity>
                      {geriCekKutusu}
                    </>
                  ) : (
                    <View style={styles.karsiOnayBekliyorKutu}>
                      <Ionicons name="time-outline" size={16} color={tema.uyari} />
                      <Text style={styles.karsiOnayBekliyorYazi}>
                        İtirazınız iletildi, gönderenin yanıtı bekleniyor
                      </Text>
                    </View>
                  )}
                </View>
              );
            }

            // 2. Karşı onaylı / çoklu akış
            const cokluOnayAkisiMi =
              kart.kapanis === 'ikili_mutabakat' ||
              kart.kapanis === 'kademeli_onay' ||
              kart.kapanis === 'cogunluk_onayi' ||
              kart.kapanis === 'pasif_onay';

            if (cokluOnayAkisiMi) {
              const bekleyenOnaycilar = katilimcilar
                .filter((k) => k.katilim_tipi === 'onayci' && k.karar !== 'onaylandi')
                .sort((a, b) => (a.sira_no ?? 999) - (b.sira_no ?? 999));

              let benimSiramMi = false;
              if (katilimcilar.length > 0) {
                if (
                  kart.kapanis === 'kademeli_onay' ||
                  kart.kapanis === 'ikili_mutabakat'
                ) {
                  benimSiramMi = bekleyenOnaycilar[0]?.kullanici_id === kullanici.id;
                } else {
                  benimSiramMi = bekleyenOnaycilar.some(
                    (k) => k.kullanici_id === kullanici.id
                  );
                }
              } else {
                benimSiramMi = benMuhatabim && !benGonderenim;
              }

              const onayButonMetni = gercekMaliKartMi
                ? benGonderenim
                  ? 'Ödemeyi Onayla'
                  : 'Ödemeyi Yaptım'
                : bireyselPanelMi
                ? kart.kalip === 'karar_katilim' ||
                  kart.ozel_alanlar?.alt_tur === 'karar'
                  ? 'Katılıyorum'
                  : 'Geliyorum'
                : 'Onaylıyorum';

              if (benimSiramMi) {
                return (
                  <View style={{ marginBottom: 14, gap: 8 }}>
                    {itirazFormAcik ? (
                      itirazFormKutusu
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          style={[
                            styles.monokromHapButon,
                            { flex: 1, paddingVertical: 14 },
                            aksiyonYukleniyor && { opacity: 0.6 },
                          ]}
                          onPress={() => yeniKapanisAksiyonuCalistir('onayla')}
                          disabled={aksiyonYukleniyor}
                        >
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={18}
                            color={tema.monokromButonYazi}
                          />
                          <Text style={styles.monokromHapButonYazi}>
                            {aksiyonYukleniyor ? 'Kaydediliyor...' : onayButonMetni}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{
                            flex: 1,
                            paddingVertical: 14,
                            borderRadius: 999,
                            borderWidth: 1,
                            borderColor: tema.hata,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexDirection: 'row',
                            gap: 6,
                            opacity: aksiyonYukleniyor ? 0.6 : 1,
                          }}
                          onPress={() => setItirazFormAcik(true)}
                          disabled={aksiyonYukleniyor}
                        >
                          <Ionicons
                            name="close-circle-outline"
                            size={18}
                            color={tema.hata}
                          />
                          <Text
                            style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}
                          >
                            {bireyselPanelMi ? 'Katılamıyorum' : 'İtiraz Et'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {benGonderenim || yoneticiMi ? geriCekKutusu : null}
                  </View>
                );
              }

              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  <View style={styles.karsiOnayBekliyorKutu}>
                    <Ionicons name="time-outline" size={16} color={tema.uyari} />
                    <Text style={styles.karsiOnayBekliyorYazi}>
                      Karşı tarafın onayı bekleniyor
                    </Text>
                  </View>
                  {benGonderenim || yoneticiMi ? geriCekKutusu : null}
                </View>
              );
            }

            // 3. havuz_secim
            if (kart.kapanis === 'havuz_secim') {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { width: '100%', paddingVertical: 14 },
                      aksiyonYukleniyor && { opacity: 0.6 },
                    ]}
                    onPress={() => yeniKapanisAksiyonuCalistir('uygunum')}
                    disabled={aksiyonYukleniyor}
                  >
                    <Ionicons
                      name="hand-left-outline"
                      size={18}
                      color={tema.monokromButonYazi}
                    />
                    <Text style={styles.monokromHapButonYazi}>
                      {aksiyonYukleniyor ? 'Gönderiliyor...' : 'Ben Uygunum'}
                    </Text>
                  </TouchableOpacity>
                  {benGonderenim || yoneticiMi ? geriCekKutusu : null}
                </View>
              );
            }

            // 4. tekil (veya kapanis boş)
            if (!bireyselPanelMi && baskasinaGiden) {
              return <View style={{ marginBottom: 14, gap: 8 }}>{geriCekKutusu}</View>;
            }

            if (bireyselPanelMi && baskasinaGiden) {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  {!gercekMaliKartMi ? (
                    <TouchableOpacity
                      style={[
                        styles.monokromHapButon,
                        { width: '100%', paddingVertical: 13 },
                        aksiyonYukleniyor && { opacity: 0.6 },
                      ]}
                      onPress={() =>
                        yeniKapanisAksiyonuCalistir(
                          'kapat',
                          undefined,
                          'Gönderen tarafından halledildi'
                        )
                      }
                      disabled={aksiyonYukleniyor}
                    >
                      <Ionicons
                        name="checkmark-done-outline"
                        size={18}
                        color={tema.monokromButonYazi}
                      />
                      <Text style={styles.monokromHapButonYazi}>Ben Hallettim</Text>
                    </TouchableOpacity>
                  ) : null}
                  {geriCekKutusu}
                </View>
              );
            }

            if (benMuhatabim && !benGonderenim) {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  {itirazFormAcik ? (
                    itirazFormKutusu
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[
                          styles.monokromHapButon,
                          { flex: 1, paddingVertical: 14 },
                          aksiyonYukleniyor && { opacity: 0.6 },
                        ]}
                        onPress={() => yeniKapanisAksiyonuCalistir('kapat')}
                        disabled={aksiyonYukleniyor}
                      >
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={18}
                          color={tema.monokromButonYazi}
                        />
                        <Text style={styles.monokromHapButonYazi}>Tamamladım</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{
                          flex: 1,
                          paddingVertical: 14,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: tema.hata,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexDirection: 'row',
                          gap: 6,
                          opacity: aksiyonYukleniyor ? 0.6 : 1,
                        }}
                        onPress={() => setItirazFormAcik(true)}
                        disabled={aksiyonYukleniyor}
                      >
                        <Ionicons
                          name="close-circle-outline"
                          size={18}
                          color={tema.hata}
                        />
                        <Text
                          style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}
                        >
                          İtiraz Et
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            }

            if (benGonderenim || yoneticiMi) {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { width: '100%', paddingVertical: 14 },
                      aksiyonYukleniyor && { opacity: 0.6 },
                    ]}
                    onPress={() => yeniKapanisAksiyonuCalistir('kapat')}
                    disabled={aksiyonYukleniyor}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color={tema.monokromButonYazi}
                    />
                    <Text style={styles.monokromHapButonYazi}>
                      {aksiyonYukleniyor ? 'Kaydediliyor...' : 'Tamamla'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            }

            return null;
          })()
        ) : null}

        {odemeBilgisiVarMi ? (
          <View
            style={{
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
              borderRadius: 18,
              padding: 14,
              marginBottom: 14,
              gap: 10,
            }}
          >
            {(() => {
              if (!kart.iban?.trim()) return null;
              const panelVarsayilanIban = ibanTemizle(
                seciliPanel?.varsayilan_iban
              );
              const kartIban = ibanTemizle(kart.iban);
              if (
                panelVarsayilanIban &&
                kartIban &&
                kartIban !== panelVarsayilanIban
              ) {
                return (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 8,
                      padding: 10,
                      borderRadius: 12,
                      backgroundColor: 'rgba(239, 68, 68, 0.14)',
                      borderWidth: 1,
                      borderColor: 'rgba(239, 68, 68, 0.45)',
                    }}
                  >
                    <Ionicons
                      name="shield-half-outline"
                      size={18}
                      color="#EF4444"
                      style={{ marginTop: 1 }}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 12,
                        fontWeight: '700',
                        color: '#EF4444',
                        lineHeight: 17,
                      }}
                    >
                      IBAN Değişikliği Uyarısı: Bu karttaki IBAN, panelin kayıtlı
                      varsayılan hesabından farklı. Ödeme yapmadan önce alıcıyı
                      doğrulayın.
                    </Text>
                  </View>
                );
              }
              if (!bireyselKartMi && !panelVarsayilanIban) {
                return (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 10,
                      backgroundColor: tema.kart,
                      borderWidth: 1,
                      borderColor: tema.sinir,
                    }}
                  >
                    <Ionicons
                      name="information-circle-outline"
                      size={15}
                      color={tema.solukMetin}
                    />
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 11.5,
                        color: tema.solukMetin,
                      }}
                    >
                      Bu panelde kayıtlı varsayılan IBAN yok — ödeme öncesi alıcı
                      adını teyit edin.
                    </Text>
                  </View>
                );
              }
              return null;
            })()}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <Ionicons
                  name="wallet-outline"
                  size={16}
                  color={tema.metin}
                />
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  Ödeme Bilgileri
                </Text>
              </View>
              {kart.banka_adi ? (
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: tema.solukMetin,
                  }}
                >
                  {kart.banka_adi}
                </Text>
              ) : null}
            </View>

            {kart.iban ? (
              <View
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
                <View style={{ flex: 1 }}>
                  <Text style={styles.detayEtiket}>IBAN</Text>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                      marginTop: 2,
                    }}
                  >
                    {ibanBicimle(kart.iban)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor:
                      kopyalananAlan === 'iban'
                        ? tema.basariYumusak
                        : tema.kart,
                    borderWidth: 1,
                    borderColor:
                      kopyalananAlan === 'iban' ? tema.basari : tema.sinir,
                  }}
                  onPress={() =>
                    panoyaKopyala('iban', ibanTemizle(kart.iban))
                  }
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color:
                        kopyalananAlan === 'iban'
                          ? tema.basari
                          : tema.metin,
                    }}
                  >
                    {kopyalananAlan === 'iban' ? 'Kopyalandı ✓' : 'Kopyala'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {kart.alici_adi ? (
              <View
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
                <View style={{ flex: 1 }}>
                  <Text style={styles.detayEtiket}>Alıcı Adı</Text>
                  <Text style={[styles.detayDeger, { marginTop: 2 }]}>
                    {kart.alici_adi}
                  </Text>
                </View>
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor:
                      kopyalananAlan === 'alici'
                        ? tema.basariYumusak
                        : tema.kart,
                    borderWidth: 1,
                    borderColor:
                      kopyalananAlan === 'alici' ? tema.basari : tema.sinir,
                  }}
                  onPress={() => panoyaKopyala('alici', kart.alici_adi ?? '')}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color:
                        kopyalananAlan === 'alici'
                          ? tema.basari
                          : tema.metin,
                    }}
                  >
                    {kopyalananAlan === 'alici' ? 'Kopyalandı ✓' : 'Kopyala'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View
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
              <View style={{ flex: 1 }}>
                <Text style={styles.detayEtiket}>Ödeme Açıklaması</Text>
                <Text style={[styles.detayDeger, { marginTop: 2 }]}>
                  {kart.odeme_aciklamasi?.trim() || kart.baslik}
                </Text>
              </View>
              <TouchableOpacity
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor:
                    kopyalananAlan === 'aciklama'
                      ? tema.basariYumusak
                      : tema.kart,
                  borderWidth: 1,
                  borderColor:
                    kopyalananAlan === 'aciklama' ? tema.basari : tema.sinir,
                }}
                onPress={() =>
                  panoyaKopyala(
                    'aciklama',
                    kart.odeme_aciklamasi?.trim() || kart.baslik
                  )
                }
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color:
                      kopyalananAlan === 'aciklama'
                        ? tema.basari
                        : tema.metin,
                  }}
                >
                  {kopyalananAlan === 'aciklama' ? 'Kopyalandı ✓' : 'Kopyala'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        {/* KVKK Korumalı Dekont & Fotoğraf Ekleri */}
        {bireyselKartMi && ekler.length === 0 && !eklerYukleniyor ? (
          !denetciMi ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
                marginBottom: 14,
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: tema.ikincilMetin }}>
                {gercekMaliKartMi ? 'Görsel / Dekont Ekle' : 'Görsel Ekle'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => ekGorselSec('kamera')}
                  disabled={ekYukleniyor}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.kart,
                  }}
                >
                  <Ionicons name="camera-outline" size={13} color={tema.metin} />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}>
                    Kamera
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => ekGorselSec('galeri')}
                  disabled={ekYukleniyor}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.kart,
                  }}
                >
                  <Ionicons name="images-outline" size={13} color={tema.metin} />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}>
                    Galeri
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null
        ) : (
          <View style={{ marginBottom: 16, gap: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Text style={[styles.bolumBaslik, { marginBottom: 0 }]}>
                {gercekMaliKartMi
                  ? `Görsel & Dekontlar (${ekler.length})`
                  : `Görseller (${ekler.length})`}
              </Text>
              {!denetciMi ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                <TouchableOpacity
                  onPress={() => ekGorselSec('kamera')}
                  disabled={ekYukleniyor}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                  }}
                >
                  <Ionicons name="camera-outline" size={14} color={tema.metin} />
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}>
                    Kamera
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => ekGorselSec('galeri')}
                  disabled={ekYukleniyor}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                  }}
                >
                  <Ionicons name="images-outline" size={14} color={tema.metin} />
                    <Text style={{ fontSize: 11.5, fontWeight: '600', color: tema.metin }}>
                      Galeri
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {ekYukleniyor ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color={tema.metin} />
                <Text style={styles.panelEtiket}>KVKK güvenli ek yükleniyor...</Text>
              </View>
            ) : null}

            {ekHatasi ? (
              <Text style={[styles.hataYazi, { marginTop: 0 }]}>{ekHatasi}</Text>
            ) : null}

            {eklerYukleniyor ? (
              <ActivityIndicator size="small" color={tema.ikincilMetin} />
            ) : ekler.length === 0 ? (
              <Text style={styles.panelEtiket}>
                {gercekMaliKartMi
                  ? 'Henüz görsel veya dekont eklenmemiş.'
                  : 'Henüz görsel eklenmemiş.'}
              </Text>
            ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {ekler.map((ek) => (
                <TouchableOpacity
                  key={ek.id}
                  activeOpacity={0.85}
                  onPress={() => setOnizlemeEki(ek)}
                  style={{
                    width: 146,
                    borderRadius: 12,
                    overflow: 'hidden',
                    borderWidth: 1,
                    borderColor: tema.sinir,
                    backgroundColor: tema.ikincilYuzey,
                  }}
                >
                  {ek.imzaliUrl ? (
                    <Image
                      source={{ uri: ek.imzaliUrl }}
                      style={{ width: 146, height: 96, backgroundColor: '#0A0C10' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={{
                        width: 146,
                        height: 96,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: tema.kart,
                      }}
                    >
                      <Ionicons name="image-outline" size={24} color={tema.ikincilMetin} />
                    </View>
                  )}
                  <View style={{ padding: 8, gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: tema.metin }}>
                        {ek.ek_tipi === 'dekont'
                          ? 'Dekont'
                          : ek.ek_tipi === 'belge'
                          ? 'Belge'
                          : 'Fotoğraf'}
                      </Text>
                      <Text style={{ fontSize: 10, fontWeight: '600', color: tema.basari }}>
                        {ek.sansur_uygulandi ? 'KVKK Sansürlü' : 'EXIF Temiz'}
                      </Text>
                    </View>
                    {ek.saklama_bitis_tarihi ? (
                      <Text style={{ fontSize: 10, color: tema.ikincilMetin }}>
                        Son: {tarihKisaBicimle(ek.saklama_bitis_tarihi)}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          </View>
        )}

        {/* İkincil / Teknik Detaylar (Düşük Görsel Hiyerarşi) */}
        <View style={[styles.detayBilgiKutu, { opacity: 0.92 }]}>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Panel</Text>
            <Text style={styles.detayDeger}>
              {panelAdiBul(kart.panel_id, paneller)}
            </Text>
          </View>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Gönderen</Text>
            <Text style={styles.detayDeger}>
              {bireyselKartMi
                ? kisiAdiBul(
                    kart.gonderen_kullanici_id,
                    kullaniciAdlari,
                    kullanici
                  )
                : kisiAdiVeEtiketiBul(
                    kart.panel_id,
                    kart.gonderen_kullanici_id,
                    kullaniciAdlari,
                    panelEtiketleri,
                    kullanici
                  )}
            </Text>
          </View>
          {kart.hedef_kullanici_id &&
          kart.hedef_kullanici_id !== kart.gonderen_kullanici_id ? (
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>
                {bireyselKartMi ? 'Katılımcı' : 'Muhatap'}
              </Text>
              <Text style={styles.detayDeger}>
                {bireyselKartMi
                  ? kisiAdiBul(
                      kart.hedef_kullanici_id,
                      kullaniciAdlari,
                      kullanici
                    )
                  : kisiAdiVeEtiketiBul(
                      kart.panel_id,
                      kart.hedef_kullanici_id,
                      kullaniciAdlari,
                      panelEtiketleri,
                      kullanici
                    )}
              </Text>
            </View>
          ) : null}
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Oluşturulma</Text>
            <Text style={styles.detayDeger}>
              {tarihSaatBicimle(kart.olusturulma_tarihi)}
            </Text>
          </View>
          {kart.vade_tarihi ? (
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Son Ödeme</Text>
              <Text
                style={[
                  styles.detayDeger,
                  vadeBilgisi?.geciktiMi && !tamamlandi
                    ? { color: tema.hata }
                    : vadeBilgisi?.bugunMu && !tamamlandi
                    ? { color: tema.uyari }
                    : undefined,
                ]}
              >
                {tarihKisaBicimle(kart.vade_tarihi)}
                {vadeBilgisi && !tamamlandi ? ` (${vadeBilgisi.etiket})` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {!bireyselKartMi &&
        !denetciMi &&
        kopruPanelleri.length > 0 &&
        kart.durum !== 'gecersiz_kilindi' &&
        kart.durum !== 'arsivlendi' ? (
          <View style={{ marginBottom: 14, gap: 8 }}>
            <TouchableOpacity
              onPress={() => setKopruSecimAcik((o) => !o)}
              disabled={kopruAktariliyor}
              style={[
                styles.ikincilButon,
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                },
              ]}
            >
              <Ionicons
                name="git-network-outline"
                size={16}
                color={tema.metin}
              />
              <Text style={styles.ikincilButonYazi}>
                {kopruAktariliyor ? 'Aktarılıyor...' : 'Bağlı Panele Aktar'}
              </Text>
            </TouchableOpacity>

            {kopruSecimAcik ? (
              <View
                style={{
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  backgroundColor: tema.ikincilYuzey,
                  padding: 10,
                  gap: 6,
                }}
              >
                <Text style={styles.alanEtiketi}>Hedef Bağlı Panel</Text>
                <View style={styles.filtreSatir}>
                  {kopruPanelleri.map((hedefPanel) => (
                    <TouchableOpacity
                      key={hedefPanel.id}
                      disabled={kopruAktariliyor}
                      onPress={() => {
                        void (async () => {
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
                              mesaj: `${
                                kullanici.ad_soyad
                              } kartı "${hedefPanel.ad}" paneline aktardı.`,
                              tip: 'yeni_kart',
                            });
                            setKopruSecimAcik(false);
                            await onKartYenile?.(
                              `Kart "${hedefPanel.ad}" paneline aktarıldı.`
                            );
                          } catch (err: unknown) {
                            setAksiyonHatasi(
                              kullaniciDostuHataMesaji(
                                err,
                                'Bağlı panele aktarılamadı.'
                              )
                            );
                          } finally {
                            setKopruAktariliyor(false);
                          }
                        })();
                      }}
                      style={styles.filtreHap}
                    >
                      <Text style={styles.filtreYazi}>{hedefPanel.ad}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {tamamlandi ? (
          <View style={[styles.tamamSatir, { marginBottom: 14 }]}>
            <View style={styles.kategoriSatir}>
              <Ionicons
                name="checkmark-done-circle"
                size={18}
                color={tema.basari}
              />
              <Text style={[styles.detayDeger, { color: tema.basari }]}>
                Tamamlandı (Kayıtlı)
              </Text>
            </View>
            {!denetciMi ? (
              <TouchableOpacity
                style={styles.duzeltmeButon}
                onPress={() => onDuzeltmeKaydiAc(kart)}
                disabled={mesgul}
              >
                <Text style={styles.duzeltmeYazi}>
                  {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        <Text style={[styles.bolumBaslik, { marginBottom: 6 }]}>
          Kart Hareket Geçmişi ({kartHareketleri.length})
        </Text>

        {kartHareketleri.length === 0 ? (
          <Text style={styles.panelEtiket}>
            Bu karta ait hareket kaydı henüz görünmüyor.
          </Text>
        ) : (
          kartHareketleri.map((h) => {
            const ikon: keyof typeof Ionicons.glyphMap =
              h.aksiyon_etiketi === 'tamamlandi'
                ? 'checkmark-circle'
                : h.aksiyon_etiketi === 'teyit_istendi'
                ? 'hourglass-outline'
                : h.aksiyon_etiketi === 'duzeltme_kaydi'
                ? 'refresh-circle-outline'
                : 'document-text-outline';

            return (
              <View key={h.id} style={styles.hareketSatir}>
                <View style={styles.hareketIkonDaire}>
                  <Ionicons name={ikon} size={15} color={tema.vurgu} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.kartUst}>
                    <Text style={[styles.detayDeger, { textAlign: 'left' }]}>
                      {AKSIYON_ETIKETLERI[h.aksiyon_etiketi] ??
                        h.aksiyon_etiketi}
                    </Text>
                    <Text style={styles.panelEtiket}>
                      {tarihSaatBicimle(h.olusturulma_tarihi)}
                    </Text>
                  </View>
                  {h.aciklama_notu ? (
                    <Text style={styles.kisiSatiri}>{h.aciklama_notu}</Text>
                  ) : null}
                  <Text style={styles.panelEtiket}>
                    İşlemi yapan:{' '}
                    {kisiAdiBul(
                      h.yapan_kullanici_id,
                      kullaniciAdlari,
                      kullanici
                    )}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </>
  );
          })()}
    </BottomSheetKapsayici>
  );
}
