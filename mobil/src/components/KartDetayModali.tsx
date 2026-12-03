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
  Modal,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  finansHareketiEkle,
  kartAksiyonIsleRpc,
  kartEkiKaliciSil,
  kartEkleriniGetir,
  kartEkiYukle,
  kartKatilimcilariniGetir,
  kartKismiIlerlemeEkleRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  AKSIYON_ETIKETLERI,
  ARKETIP_ETIKETLERI,
  HareketKaydi,
  HazirKartEki,
  KAPANIS_ETIKETLERI,
  KART_DURUM_ETIKETLERI,
  KATILIM_KARAR_ETIKETLERI,
  KartAksiyonTipi,
  KartEkiKaydi,
  KartKatilimcisi,
  KartKaydi,
  KullaniciKaydi,
  ODEME_KANALI_ETIKETLERI,
  OdemeKanali,
  PanelGorunumu,
} from '../types';
import {
  ibanBicimle,
  ibanTemizle,
  kalipBilgisi,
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

export function KartDetayModali({
  kart,
  kullanici,
  paneller,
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
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [onizlemeEki, setOnizlemeEki] = useState<KartEkiKaydi | null>(null);
  const [siliniyorId, setSiliniyorId] = useState<string | null>(null);
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setKopyalananAlan(null);
    setEkHatasi('');
    setAksiyonHatasi('');
    setAksiyonNotu('');
    setEklenenMiktarMetni('');
    setTahsilatFormAcik(false);
    setTahsilatTutarMetni('');
    setTahsilatKanali('havale_eft');
    setTahsilatNotu('');
    setGeriCekFormAcik(false);
    setGeriCekGerekce('');
    setDuzenlenecekGorsel(null);
    setOnizlemeEki(null);
    if (!kart?.id) {
      setEkler([]);
      setKatilimcilar([]);
      return;
    }

    let iptal = false;
    setEklerYukleniyor(true);
    kartEkleriniGetir(kart.id)
      .then((liste) => {
        if (!iptal) setEkler(liste);
      })
      .catch((e: any) => {
        if (!iptal) setEkHatasi(e?.message ?? 'Ekler yüklenemedi.');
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

    return () => {
      iptal = true;
      if (kopyaZamanlayiciRef.current) {
        clearTimeout(kopyaZamanlayiciRef.current);
      }
    };
  }, [kart?.id, kart?.versiyon]);

  const kartHareketleri = useMemo(() => {
    if (!kart) return [];
    return hareketler.filter((h) => h.kart_id === kart.id);
  }, [kart, hareketler]);

  if (!kart || !kullanici) return null;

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
  const seciliPanel = paneller.find((p) => p.id === kart.panel_id);
  const yoneticiMi = panelYoneticiMi(seciliPanel?.rol);
  const denetciMi = seciliPanel?.rol === 'mali_musavir_denetci';
  const sahaVeyaYoneticiMi =
    yoneticiMi || seciliPanel?.rol === 'saha_gorevlisi';
  const finansAktifMi = seciliPanel?.finans_katmani_aktif !== false;

  const odemeBilgisiVarMi =
    finansAktifMi &&
    kart.kalip === 'tahsilat_odeme' &&
    Boolean(
      kart.iban?.trim() ||
        kart.alici_adi?.trim() ||
        kart.banka_adi?.trim() ||
        kart.odeme_aciklamasi?.trim()
    );
  const vadeBilgisi =
    finansAktifMi && kart.kalip === 'tahsilat_odeme' && kart.vade_tarihi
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
    try {
      const sonuc = await kartAksiyonIsleRpc({
        kartId: kart.id,
        aksiyon,
        beklenenVersiyon: kart.versiyon ?? null,
        hedefKatilimciId: hedefKatilimciId ?? null,
        not: ozelNot ?? (aksiyonNotu.trim() || null),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setAksiyonNotu('');
      setGeriCekFormAcik(false);
      setGeriCekGerekce('');
      if (onKartYenile) {
        await onKartYenile(
          sonuc.kuyrugaAlindi
            ? 'Çevrimdışı kuyruk: İşlem bağlantı gelince gönderilecek.'
            : undefined
        );
      }
      const guncelKatilimcilar = await kartKatilimcilariniGetir(kart.id).catch(
        () => []
      );
      setKatilimcilar(guncelKatilimcilar);
    } catch (e: any) {
      if (versiyonCakismasiMi(e)) {
        setAksiyonHatasi('Kart başka biri tarafından güncellendi, yenileniyor...');
        if (onKartYenile) {
          await onKartYenile('Kart başka biri tarafından güncellendi, yenilendi.');
        }
        const guncel = await kartKatilimcilariniGetir(kart.id).catch(() => []);
        setKatilimcilar(guncel);
      } else {
        setAksiyonHatasi(e?.message ?? 'İşlem gerçekleştirilemedi.');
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
        setAksiyonHatasi(e?.message ?? 'İlerleme eklenemedi.');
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
    } catch (e: any) {
      setAksiyonHatasi(e?.message ?? 'Tahsilat kaydedilemedi.');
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
    } catch (e: any) {
      setEkHatasi(e?.message ?? 'Görsel seçilemedi.');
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
    } catch (e: any) {
      setEkHatasi(e?.message ?? 'Ek yüklenemedi.');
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
            } catch (e: any) {
              setEkHatasi(e?.message ?? 'Ek silinemedi.');
            } finally {
              setSiliniyorId(null);
            }
          },
        },
      ]
    );
  };
  const kalipRenk = tema.koyuMu ? gorsel.renkKoyu : gorsel.renkAcik;
  const tamamlandi = kart.durum === 'tamamlandi';
  const teyitBekliyor = kart.durum === 'teyit_bekliyor';
  const karsiOnayKilidi = karsiTarafOnayiBekleniyorMu(
    kart,
    kullanici.id,
    hareketler
  );
  const mesgul = islemdekiKartId === kart.id;

  const durumArkaPlan = tamamlandi
    ? tema.basariYumusak
    : teyitBekliyor
    ? tema.uyariYumusak
    : tema.ikincilYuzey;
  const durumYaziRenk = tamamlandi
    ? tema.basari
    : teyitBekliyor
    ? tema.uyari
    : tema.solukMetin;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(kart)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <View style={styles.kategoriSatir}>
          <Ionicons name={gorsel.ikon} size={17} color={kalipRenk} />
          <Text style={[styles.kalipRozet, { color: kalipRenk }]}>
            {bilgi.etiket}
          </Text>
          <View style={[styles.durumRozet, { backgroundColor: durumArkaPlan }]}>
            <Text style={[styles.durumRozetYazi, { color: durumYaziRenk }]}>
              {KART_DURUM_ETIKETLERI[kart.durum] ?? kart.durum}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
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

        <Text style={[styles.ekranBaslik, { fontSize: 21, marginBottom: 4 }]}>
          {kart.baslik}
        </Text>

        {kart.arketip || kart.kapanis ? (
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: tema.ikincilMetin,
              marginBottom: 8,
            }}
          >
            {[
              kart.arketip ? ARKETIP_ETIKETLERI[kart.arketip] ?? kart.arketip : null,
              kart.kapanis ? KAPANIS_ETIKETLERI[kart.kapanis] ?? kart.kapanis : null,
            ]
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

        {kart.ozel_alanlar && Object.keys(kart.ozel_alanlar).length > 0 ? (
          <View style={[styles.detayBilgiKutu, { marginBottom: 12 }]}>
            {Object.entries(kart.ozel_alanlar).map(([anahtar, deger]) => (
              <View key={anahtar} style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>{anahtar}</Text>
                <Text style={styles.detayDeger}>{String(deger ?? '-')}</Text>
              </View>
            ))}
          </View>
        ) : null}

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

        {katilimcilar.length > 0 ? (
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
              Katılımcı Durumları ({katilimcilar.length})
            </Text>
            {katilimcilar.map((kat) => {
              const ad = kat.kullanici_id
                ? kisiAdiBul(kat.kullanici_id, kullaniciAdlari, kullanici)
                : 'Dış Bağlantı';
              const secilebilirTalip =
                !denetciMi &&
                !tamamlandi &&
                kart.kapanis === 'havuz_secim' &&
                (yoneticiMi || kart.gonderen_kullanici_id === kullanici.id) &&
                kat.karar === 'uygunum';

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
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin }}>
                      {ad}
                    </Text>
                    <Text style={{ fontSize: 11.5, color: tema.ikincilMetin }}>
                      {KATILIM_KARAR_ETIKETLERI[kat.karar] ?? kat.karar}
                    </Text>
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

            // 1. Kurumsal + Başkasına Giden: Gönderen "Tamamla" görmez, sadece "Geri Çek / İptal Et" görür
            if (!bireyselPanelMi && baskasinaGiden) {
              return <View style={{ marginBottom: 14, gap: 8 }}>{geriCekKutusu}</View>;
            }

            // 2. Bireysel + Başkasına Giden:
            if (bireyselPanelMi && baskasinaGiden) {
              return (
                <View style={{ marginBottom: 14, gap: 8 }}>
                  {!kart.mali_kritik ? (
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

            // 3. Başkasından Bana Gelen (Muhatap) veya Kendime / Ortak Havuz:
            if (benMuhatabim && !benGonderenim && kart.kapanis !== 'havuz_secim') {
              return (
                <View style={{ marginBottom: 14, flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { flex: 1, paddingVertical: 14 },
                      aksiyonYukleniyor && { opacity: 0.6 },
                    ]}
                    onPress={() =>
                      yeniKapanisAksiyonuCalistir(
                        kart.kapanis === 'tekil' || !kart.kapanis ? 'kapat' : 'onayla'
                      )
                    }
                    disabled={aksiyonYukleniyor}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color={tema.monokromButonYazi}
                    />
                    <Text style={styles.monokromHapButonYazi}>
                      {bireyselPanelMi ? 'Tamamladım' : 'Tamamladım / Onayla'}
                    </Text>
                  </TouchableOpacity>
                  {!bireyselPanelMi || kart.mali_kritik ? (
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
                      onPress={() => yeniKapanisAksiyonuCalistir('reddet')}
                      disabled={aksiyonYukleniyor}
                    >
                      <Ionicons name="close-circle-outline" size={18} color={tema.hata} />
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                        İtiraz Et
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            }

            return (
              <View style={{ marginBottom: 14, gap: 8 }}>
                {kart.kapanis === 'havuz_secim' ? (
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
                ) : kart.kapanis === 'ikili_mutabakat' ||
                  kart.kapanis === 'kademeli_onay' ||
                  kart.kapanis === 'cogunluk_onayi' ||
                  kart.kapanis === 'pasif_onay' ? (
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
                      <Text style={styles.monokromHapButonYazi}>Onayla</Text>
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
                      onPress={() => yeniKapanisAksiyonuCalistir('reddet')}
                      disabled={aksiyonYukleniyor}
                    >
                      <Ionicons name="close-circle-outline" size={18} color={tema.hata} />
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: tema.hata }}>
                        İtiraz Et
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : kart.kapanis === 'tekil' ? (
                  yoneticiMi || benGonderenim ? (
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
                  ) : null
                ) : karsiOnayKilidi ? (
                  <View style={styles.karsiOnayBekliyorKutu}>
                    <Ionicons name="time-outline" size={16} color={tema.uyari} />
                    <Text style={styles.karsiOnayBekliyorYazi}>
                      Karşı tarafın onayı bekleniyor
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { width: '100%', paddingVertical: 14 },
                      teyitBekliyor && styles.teyitHapButon,
                      mesgul && { opacity: 0.6 },
                    ]}
                    onPress={() => onKartIslemYap(kart)}
                    disabled={mesgul}
                  >
                    <Ionicons
                      name={
                        teyitBekliyor
                          ? 'shield-checkmark-outline'
                          : 'checkmark-circle-outline'
                      }
                      size={18}
                      color={teyitBekliyor ? '#FFFFFF' : tema.monokromButonYazi}
                    />
                    <Text
                      style={[
                        styles.monokromHapButonYazi,
                        teyitBekliyor && styles.teyitHapButonYazi,
                      ]}
                    >
                      {mesgul
                        ? 'Kaydediliyor...'
                        : kart.kalip === 'tahsilat_odeme'
                        ? teyitBekliyor
                          ? 'Ödemeyi Onayla'
                          : 'Ödemeyi Yaptım'
                        : bilgi.kritikMi && !teyitBekliyor
                        ? 'Teyit Adımına Al'
                        : teyitBekliyor
                        ? 'Onayı Tamamla'
                        : 'Tamamlandı İşaretle'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            );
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
              Ekler & Dekontlar ({ekler.length})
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
                  {kart.kalip === 'tahsilat_odeme' ? 'Dekont Çek' : 'Kamera'}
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
                    {kart.kalip === 'tahsilat_odeme' ? 'Dekont Ekle' : 'Galeri'}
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
              {kart.kalip === 'tahsilat_odeme'
                ? 'Henüz dekont eklenmemiş. Ödeme sonrası KVKK korumalı dekont ekleyebilirsiniz.'
                : 'Bu karta eklenmiş fotoğraf veya belge bulunmuyor.'}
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
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.gonderen_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}
            </Text>
          </View>
          <View style={styles.detayBilgiSatir}>
            <Text style={styles.detayEtiket}>Muhatap</Text>
            <Text style={styles.detayDeger}>
              {kisiAdiVeEtiketiBul(
                kart.panel_id,
                kart.hedef_kullanici_id,
                kullaniciAdlari,
                panelEtiketleri,
                kullanici
              )}
            </Text>
          </View>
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

      <KvkkGorselModali
        acikMi={Boolean(duzenlenecekGorsel)}
        gorsel={duzenlenecekGorsel}
        ekTipi={kart.kalip === 'tahsilat_odeme' ? 'dekont' : 'foto'}
        varsayilanSaklamaGun={90}
        tema={tema}
        onKapat={() => setDuzenlenecekGorsel(null)}
        onHazirlandi={ekYuklemeyiTamamla}
      />

      {/* Tam Ekran Siyah Zeminli Ek Önizleme Modalı */}
      <Modal
        visible={Boolean(onizlemeEki)}
        animationType="fade"
        onRequestClose={() => setOnizlemeEki(null)}
      >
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
                {onizlemeEki?.ek_tipi === 'dekont'
                  ? 'Dekont Önizleme'
                  : 'KVKK Korumalı Görsel'}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11.5 }}>
                {onizlemeEki?.sansur_uygulandi
                  ? 'KVKK Sansürlü · EXIF Temiz'
                  : 'EXIF Temiz'}
              </Text>
            </View>

            <View style={{ width: 38 }} />
          </View>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
            {onizlemeEki?.imzaliUrl ? (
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

          {onizlemeEki &&
          !denetciMi &&
          (onizlemeEki.yukleyen_id === kullanici.id || yoneticiMi) ? (
            <View style={{ padding: 16 }}>
              <TouchableOpacity
                onPress={() => ekSilOnay(onizlemeEki)}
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
      </Modal>
    </BottomSheetKapsayici>
  );
}
