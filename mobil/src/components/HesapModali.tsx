import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Share,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BildirimTeshisDurumu,
  bildirimTeshisDurumuGetir,
  kendiCihazimaTestPushGonder,
  kullaniciPushTokeniniKaydet,
} from '../services/bildirimServisi';
import {
  logMetniUret,
  yerelLoglariGetir,
  yerelLoglariTemizle,
} from '../services/logServisi';
import { hesabiTamamenSil } from '../services/authServisi';
import {
  arsivPanellerimiGetir,
  kullaniciAdSoyadGuncelle,
  kullaniciSessizSaatGuncelleRpc,
  panelYasamDongusuIslem,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema, TemaTercihi } from '../theme';
import {
  ArsivPanelKaydi,
  GorunumModu,
  KullaniciKaydi,
  PanelGorunumu,
} from '../types';
import {
  GIZLILIK_POLITIKASI_URL,
  HESAP_SILME_URL,
  SESSIZ_SAAT_SABLONLARI,
  gercekAdSoyadDogrula,
  saatFormatGecerliMi,
  saatMetniFormatla,
  sessizSaatteMi,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface HesapModaliProps {
  acikMi: boolean;
  kullanici: KullaniciKaydi | null;
  gorunumModu: GorunumModu;
  paneller: PanelGorunumu[];
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  temaTercihi: TemaTercihi;
  onTemaTercihiSec: (secim: TemaTercihi) => void;
  bildirimDurumu: BildirimTeshisDurumu;
  onBildirimDurumuGuncelle: (durum: BildirimTeshisDurumu) => void;
  onPushTokenKaydedildi: (token: string | null) => void;
  onKullaniciGuncellendi: (guncel: KullaniciKaydi) => void;
  onArsivPanelGeriAcildi: () => Promise<void> | void;
  onRehberAc: () => void;
  onCikisYap: () => void;
  onBilgiNotu: (mesaj: string) => void;
  onKapat: () => void;
}

export function HesapModali({
  acikMi,
  kullanici,
  gorunumModu,
  paneller,
  tema,
  styles,
  blurTargetRef,
  temaTercihi,
  onTemaTercihiSec,
  bildirimDurumu,
  onBildirimDurumuGuncelle,
  onPushTokenKaydedildi,
  onKullaniciGuncellendi,
  onArsivPanelGeriAcildi,
  onRehberAc,
  onCikisYap,
  onBilgiNotu,
  onKapat,
}: HesapModaliProps) {
  const [profilAdDuzenleniyor, setProfilAdDuzenleniyor] = useState(false);
  const [profilAdGirdisi, setProfilAdGirdisi] = useState('');
  const [profilAdHatasi, setProfilAdHatasi] = useState('');
  const [profilAdKaydediliyor, setProfilAdKaydediliyor] = useState(false);

  const [kisiselSessizAktif, setKisiselSessizAktif] = useState(false);
  const [kisiselSessizBaslangic, setKisiselSessizBaslangic] = useState('22:00');
  const [kisiselSessizBitis, setKisiselSessizBitis] = useState('08:00');
  const [kisiselHaftaSonuSessiz, setKisiselHaftaSonuSessiz] = useState(false);
  const [kisiselSessizKaydediliyor, setKisiselSessizKaydediliyor] = useState(false);
  const [kisiselSessizHata, setKisiselSessizHata] = useState('');

  const [arsivPaneller, setArsivPaneller] = useState<ArsivPanelKaydi[]>([]);
  const [arsivYukleniyor, setArsivYukleniyor] = useState(false);
  const [taniLogSayisi, setTaniLogSayisi] = useState(0);

  const [bildirimYenileniyor, setBildirimYenileniyor] = useState(false);
  const [testPushGonderiliyor, setTestPushGonderiliyor] = useState(false);
  const [testPushSonucu, setTestPushSonucu] = useState<{
    basarili: boolean;
    mesaj: string;
  } | null>(null);

  const [hesapSilOnayAcik, setHesapSilOnayAcik] = useState(false);
  const [hesapSilOnayMetni, setHesapSilOnayMetni] = useState('');
  const [hesapSiliniyor, setHesapSiliniyor] = useState(false);
  const [hesapSilHatasi, setHesapSilHatasi] = useState('');

  const modEtiketi = MOD_BILGILERI[gorunumModu].baslikEtiket;

  useEffect(() => {
    if (!kullanici) {
      setProfilAdDuzenleniyor(false);
      setProfilAdGirdisi('');
      setProfilAdHatasi('');
      setKisiselSessizAktif(false);
      setKisiselSessizBaslangic('22:00');
      setKisiselSessizBitis('08:00');
      setKisiselHaftaSonuSessiz(false);
      setKisiselSessizHata('');
      setArsivPaneller([]);
      setTaniLogSayisi(0);
      setTestPushSonucu(null);
      setHesapSilOnayAcik(false);
      setHesapSilOnayMetni('');
      setHesapSilHatasi('');
      return;
    }

    setKisiselSessizAktif(Boolean(kullanici.sessiz_saat_aktif));
    setKisiselSessizBaslangic(
      saatMetniFormatla(kullanici.sessiz_baslangic ?? '22:00')
    );
    setKisiselSessizBitis(saatMetniFormatla(kullanici.sessiz_bitis ?? '08:00'));
    setKisiselHaftaSonuSessiz(Boolean(kullanici.hafta_sonu_sessiz));
    setKisiselSessizHata('');
    setProfilAdDuzenleniyor(false);
    setProfilAdGirdisi(kullanici.ad_soyad);
    setProfilAdHatasi('');
    setHesapSilOnayAcik(false);
    setHesapSilOnayMetni('');
    setHesapSilHatasi('');
  }, [kullanici, acikMi]);

  useEffect(() => {
    if (!kullanici || !acikMi) return;
    let iptal = false;
    setArsivYukleniyor(true);
    arsivPanellerimiGetir()
      .then((liste) => {
        if (!iptal) setArsivPaneller(liste);
      })
      .catch((err) => {
        console.warn('[HesapModali] Arşiv panelleri alınamadı:', err);
      })
      .finally(() => {
        if (!iptal) setArsivYukleniyor(false);
      });
    yerelLoglariGetir()
      .then((kayitlar) => {
        if (!iptal) setTaniLogSayisi(kayitlar.length);
      })
      .catch((err) => {
        console.warn('[HesapModali] Tanı kayıtları okunamadı:', err);
      });
    return () => {
      iptal = true;
    };
  }, [kullanici, acikMi]);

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
      onKullaniciGuncellendi(guncel);
      setProfilAdDuzenleniyor(false);
      onBilgiNotu('Ad Soyad güncellendi.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      setProfilAdHatasi(e?.message ?? 'Ad Soyad güncellenemedi.');
    } finally {
      setProfilAdKaydediliyor(false);
    }
  };

  const kisiselSessizSaatKaydet = async () => {
    if (!kullanici) return;
    if (
      !saatFormatGecerliMi(kisiselSessizBaslangic) ||
      !saatFormatGecerliMi(kisiselSessizBitis)
    ) {
      setKisiselSessizHata(
        'Saat formatı HH:MM olmalıdır (ör. 22:00 ve 08:00).'
      );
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
      onKullaniciGuncellendi({
        ...kullanici,
        sessiz_saat_aktif: kisiselSessizAktif,
        sessiz_baslangic: kisiselSessizBaslangic.trim(),
        sessiz_bitis: kisiselSessizBitis.trim(),
        hafta_sonu_sessiz: kisiselHaftaSonuSessiz,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onBilgiNotu(
        kisiselSessizAktif
          ? `Bireysel sessiz saat (${kisiselSessizBaslangic}–${kisiselSessizBitis}) kaydedildi.`
          : 'Bireysel sessiz saat kapatıldı.'
      );
    } catch (e: any) {
      setKisiselSessizHata(e?.message ?? 'Sessiz saat ayarı kaydedilemedi.');
    } finally {
      setKisiselSessizKaydediliyor(false);
    }
  };

  const baglantiyiAc = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      onBilgiNotu('Bağlantı açılamadı.');
    }
  };

  const hesabiKaliciSil = async () => {
    if (!kullanici) return;
    const temiz = hesapSilOnayMetni.trim().toLocaleUpperCase('tr-TR');
    if (temiz !== 'SİL' && temiz !== 'SIL') {
      setHesapSilHatasi('Onaylamak için kutucuğa SİL yazmalısınız.');
      return;
    }
    setHesapSiliniyor(true);
    setHesapSilHatasi('');
    try {
      await hesabiTamamenSil(temiz);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onBilgiNotu('Hesabınız ve kimlik kaydınız silindi.');
      onKapat();
      onCikisYap();
    } catch (e: any) {
      setHesapSilHatasi(e?.message ?? 'Hesap silme işlemi tamamlanamadı.');
    } finally {
      setHesapSiliniyor(false);
    }
  };

  const arsivPanelGeriAc = async (panel: ArsivPanelKaydi) => {
    if (!kullanici) return;
    setArsivYukleniyor(true);
    try {
      await panelYasamDongusuIslem(panel.id, 'geri_ac');
      setArsivPaneller((onceki) => onceki.filter((p) => p.id !== panel.id));
      onBilgiNotu(`"${panel.ad}" arşivden geri açıldı.`);
      await onArsivPanelGeriAcildi();
    } catch (e: any) {
      onBilgiNotu('Arşivden açılamadı: ' + (e?.message ?? String(e)));
    } finally {
      setArsivYukleniyor(false);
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
        <Text style={styles.modalBaslik}>Tek Kimlik Hesabım</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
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
            {kullanici.eposta ? (
              <View style={styles.detayBilgiSatir}>
                <Text style={styles.detayEtiket}>E-posta</Text>
                <Text
                  style={[styles.detayDeger, { flex: 1, textAlign: 'right' }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {kullanici.eposta}
                </Text>
              </View>
            ) : null}
            <View style={styles.detayBilgiSatir}>
              <Text style={styles.detayEtiket}>Telefon</Text>
              <Text style={styles.detayDeger}>
                {kullanici.telefon_e164 || 'Belirtilmedi'}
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
                  {
                    kod: 'sistem',
                    etiket: 'Sistem',
                    ikon: 'phone-portrait-outline',
                  },
                  { kod: 'acik', etiket: 'Açık', ikon: 'sunny-outline' },
                  { kod: 'koyu', etiket: 'Koyu', ikon: 'moon-outline' },
                ] as const
              ).map((secenek) => {
                const seciliMi = temaTercihi === secenek.kod;
                return (
                  <TouchableOpacity
                    key={secenek.kod}
                    activeOpacity={0.8}
                    onPress={() => onTemaTercihiSec(secenek.kod)}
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
                        onPushTokenKaydedildi(token);
                        onBildirimDurumuGuncelle(bildirimTeshisDurumuGetir());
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
                        onBildirimDurumuGuncelle(bildirimTeshisDurumuGetir());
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
              onPress={() => void kisiselSessizSaatKaydet()}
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
                    {ap.panel_kodu ||
                    ap.arsivlenme_tarihi ||
                    ap.guncellenme_tarihi ? (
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
                                ap.arsivlenme_tarihi ??
                                  ap.guncellenme_tarihi ??
                                  ''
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
            style={[styles.ikincilButon, { marginTop: 12 }]}
            onPress={() => {
              onKapat();
              setTimeout(() => {
                onRehberAc();
              }, 150);
            }}
          >
            <Ionicons
              name="help-circle-outline"
              size={18}
              color={tema.metin}
            />
            <Text style={styles.ikincilButonYazi}>Nasıl Çalışır?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.ikincilButon, { marginTop: 10 }]}
            onPress={() => void baglantiyiAc(GIZLILIK_POLITIKASI_URL)}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={tema.metin}
            />
            <Text style={styles.ikincilButonYazi}>Gizlilik Politikası</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.ikincilButon,
              {
                backgroundColor: tema.koyuMu
                  ? 'rgba(248, 113, 113, 0.14)'
                  : '#FEF2F2',
                borderColor: tema.koyuMu
                  ? 'rgba(252, 165, 165, 0.36)'
                  : 'rgba(185, 28, 28, 0.28)',
                borderWidth: 1,
                marginTop: 10,
              },
            ]}
            onPress={onCikisYap}
          >
            <Ionicons
              name="log-out-outline"
              size={18}
              color={tema.koyuMu ? '#FCA5A5' : '#B91C1C'}
            />
            <Text
              style={[
                styles.ikincilButonYazi,
                { color: tema.koyuMu ? '#FCA5A5' : '#B91C1C', fontWeight: '700' },
              ]}
            >
              Çıkış Yap
            </Text>
          </TouchableOpacity>

          <View
            style={[
              styles.detayBilgiKutu,
              {
                marginTop: 12,
                gap: 8,
                borderColor: tema.koyuMu
                  ? 'rgba(252, 165, 165, 0.24)'
                  : 'rgba(185, 28, 28, 0.2)',
              },
            ]}
          >
            <TouchableOpacity
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
              onPress={() => {
                setHesapSilOnayAcik((o) => !o);
                setHesapSilOnayMetni('');
                setHesapSilHatasi('');
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons
                  name="person-remove-outline"
                  size={17}
                  color={tema.koyuMu ? '#FCA5A5' : '#B91C1C'}
                />
                <Text
                  style={[
                    styles.kartBaslik,
                    { color: tema.koyuMu ? '#FCA5A5' : '#B91C1C' },
                  ]}
                >
                  Hesabımı Sil
                </Text>
              </View>
              <Ionicons
                name={hesapSilOnayAcik ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={tema.solukMetin}
              />
            </TouchableOpacity>

            {hesapSilOnayAcik ? (
              <View style={{ gap: 8, marginTop: 4 }}>
                <Text style={[styles.kisiSatiri, { lineHeight: 18 }]}>
                  Bu işlem profilinizi anonimleştirir, kimlik doğrulama kaydınızı kalıcı olarak siler ve aktif bağlantılarınızı sonlandırır.
                </Text>
                <TouchableOpacity
                  onPress={() => void baglantiyiAc(HESAP_SILME_URL)}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: tema.vurgu,
                    }}
                  >
                    Hesap ve Veri Silme Bilgilendirmesi ↗
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={hesapSilOnayMetni}
                  onChangeText={(m) => {
                    setHesapSilOnayMetni(m);
                    if (hesapSilHatasi) setHesapSilHatasi('');
                  }}
                  placeholder='Onay için "SİL" yazın'
                  placeholderTextColor={tema.placeholder}
                  autoCapitalize="characters"
                />
                {hesapSilHatasi ? (
                  <Text style={styles.hataYazi}>{hesapSilHatasi}</Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.ikincilButon,
                      { flex: 1, paddingVertical: 9, marginTop: 0 },
                    ]}
                    disabled={hesapSiliniyor}
                    onPress={() => {
                      setHesapSilOnayAcik(false);
                      setHesapSilOnayMetni('');
                      setHesapSilHatasi('');
                    }}
                  >
                    <Text style={styles.ikincilButonYazi}>Vazgeç</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.ikincilButon,
                      {
                        flex: 1,
                        paddingVertical: 9,
                        marginTop: 0,
                        backgroundColor: tema.koyuMu
                          ? 'rgba(220, 38, 38, 0.28)'
                          : '#DC2626',
                        borderColor: tema.koyuMu
                          ? 'rgba(252, 165, 165, 0.4)'
                          : '#DC2626',
                        borderWidth: 1,
                      },
                      hesapSiliniyor && { opacity: 0.6 },
                    ]}
                    disabled={hesapSiliniyor}
                    onPress={() => void hesabiKaliciSil()}
                  >
                    <Text
                      style={[
                        styles.ikincilButonYazi,
                        { color: '#FFFFFF', fontWeight: '700' },
                      ]}
                    >
                      {hesapSiliniyor ? 'Siliniyor...' : 'Kalıcı Olarak Sil'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>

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
                    onBilgiNotu('Tanı kayıtları panoya kopyalandı.');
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
                    onBilgiNotu('Tanı kayıtları temizlendi.');
                  })();
                }}
              >
                <Ionicons
                  name="trash-outline"
                  size={16}
                  color={tema.solukMetin}
                />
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
  );
}
