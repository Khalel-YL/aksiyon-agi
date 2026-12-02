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
  TouchableOpacity,
  View,
} from 'react-native';
import {
  kartEkiKaliciSil,
  kartEkleriniGetir,
  kartEkiYukle,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { KALIP_GORSELLERI, Tema } from '../theme';
import {
  AKSIYON_ETIKETLERI,
  HareketKaydi,
  HazirKartEki,
  KART_DURUM_ETIKETLERI,
  KartEkiKaydi,
  KartKaydi,
  KullaniciKaydi,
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
}: KartDetayModaliProps) {
  const [kopyalananAlan, setKopyalananAlan] = useState<
    'iban' | 'alici' | 'aciklama' | null
  >(null);
  const [ekler, setEkler] = useState<KartEkiKaydi[]>([]);
  const [eklerYukleniyor, setEklerYukleniyor] = useState(false);
  const [ekYukleniyor, setEkYukleniyor] = useState(false);
  const [ekHatasi, setEkHatasi] = useState('');
  const [duzenlenecekGorsel, setDuzenlenecekGorsel] =
    useState<HazirlananGorsel | null>(null);
  const [onizlemeEki, setOnizlemeEki] = useState<KartEkiKaydi | null>(null);
  const [siliniyorId, setSiliniyorId] = useState<string | null>(null);
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setKopyalananAlan(null);
    setEkHatasi('');
    setDuzenlenecekGorsel(null);
    setOnizlemeEki(null);
    if (!kart?.id) {
      setEkler([]);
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

    return () => {
      iptal = true;
      if (kopyaZamanlayiciRef.current) {
        clearTimeout(kopyaZamanlayiciRef.current);
      }
    };
  }, [kart?.id]);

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

  const odemeBilgisiVarMi =
    kart.kalip === 'tahsilat_odeme' &&
    Boolean(
      kart.iban?.trim() ||
        kart.alici_adi?.trim() ||
        kart.banka_adi?.trim() ||
        kart.odeme_aciklamasi?.trim()
    );
  const vadeBilgisi =
    kart.kalip === 'tahsilat_odeme' && kart.vade_tarihi
      ? vadeDurumuHesapla(kart.vade_tarihi)
      : null;

  const bilgi = kalipBilgisi(kart.kalip);
  const gorsel = KALIP_GORSELLERI[kart.kalip];
  const seciliPanel = paneller.find((p) => p.id === kart.panel_id);
  const yoneticiMi = panelYoneticiMi(seciliPanel?.rol);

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
        <Text style={[styles.ekranBaslik, { fontSize: 21, marginBottom: 4 }]}>
          {kart.baslik}
        </Text>

        {kart.tutar !== null && kart.tutar !== undefined ? (
          <Text
            style={[
              styles.tutarVurgu,
              { fontSize: 22, color: kalipRenk, marginBottom: 8 },
            ]}
          >
            {tutarBicimle(kart.tutar, kart.para_birimi)}
          </Text>
        ) : null}

        {kart.aciklama ? (
          <Text style={[styles.kartOzet, { marginBottom: 12 }]}>
            {kart.aciklama}
          </Text>
        ) : null}

        {/* Birincil Aksiyon — En Belirgin Konum */}
        {!tamamlandi ? (
          <View style={{ marginBottom: 14 }}>
            {karsiOnayKilidi ? (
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
            <TouchableOpacity
              style={styles.duzeltmeButon}
              onPress={() => onDuzeltmeKaydiAc(kart)}
              disabled={mesgul}
            >
              <Text style={styles.duzeltmeYazi}>
                {mesgul ? 'İşleniyor...' : 'Düzeltme Kaydı Aç'}
              </Text>
            </TouchableOpacity>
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
