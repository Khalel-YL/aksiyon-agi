import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, {
  ComponentRef,
  RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Share,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  createPersonalInvite,
  listMyPersonalInvites,
  previewPersonalInvite,
  redeemPersonalInvite,
  revokePersonalInvite,
} from '../services/personalPrivacyService';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  PersonalInvitePreview,
  PersonalInviteRow,
  PersonalRelationType,
  RELATION_LABELS,
} from '../types';
import {
  davetKalanSureBicimle,
  davetKoduAyristir,
  kisiselDavetLinkiUret,
  kullaniciDostuHataMesaji,
  tarihSaatBicimle,
  whatsappIleDavetPaylas,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PersonalInviteModalProps {
  visible: boolean;
  initialTab: 'olustur' | 'kullan';
  initialCode?: string | null;
  davetEdenAd?: string;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onClose: () => void;
  onOpenQrScanner: () => void;
  onChanged: (bilgiMesaji?: string) => void;
}

const SURE_SECENEKLERI = [
  { dk: 15, etiket: '15 Dk' },
  { dk: 120, etiket: '2 Saat' },
  { dk: 1440, etiket: '24 Saat' },
  { dk: 10080, etiket: '7 Gün' },
] as const;

const YAKINLIK_TURLERI: PersonalRelationType[] = [
  'spouse',
  'parent',
  'child',
  'sibling',
  'relative',
  'close_friend',
];

type DavetDurumTipi = 'aktif' | 'kullanildi' | 'doldu' | 'iptal';

function kisiselDavetDurumBilgisi(davet: PersonalInviteRow): {
  etiket: string;
  aktifMi: boolean;
  tip: DavetDurumTipi;
} {
  if (davet.used_by || davet.used_at) {
    return { etiket: 'Kullanıldı', aktifMi: false, tip: 'kullanildi' };
  }
  if (!davet.is_active) {
    return { etiket: 'İptal', aktifMi: false, tip: 'iptal' };
  }
  const sure = davetKalanSureBicimle(davet.expires_at);
  if (sure.dolduMu) {
    return { etiket: 'Süresi Doldu', aktifMi: false, tip: 'doldu' };
  }
  return { etiket: 'Aktif', aktifMi: true, tip: 'aktif' };
}

export function PersonalInviteModal({
  visible,
  initialTab,
  initialCode,
  davetEdenAd,
  tema,
  styles,
  blurTargetRef,
  onClose,
  onOpenQrScanner,
  onChanged,
}: PersonalInviteModalProps) {
  const [aktifSekme, setAktifSekme] = useState<'olustur' | 'kullan'>(initialTab);

  // Sekme 1: Davet Oluştur
  const [yakinlikTuru, setYakinlikTuru] =
    useState<PersonalRelationType>('close_friend');
  const [sureDakika, setSureDakika] = useState<number>(1440);
  const [notMetni, setNotMetni] = useState('');
  const [davetler, setDavetler] = useState<PersonalInviteRow[]>([]);
  const [seciliDavet, setSeciliDavet] = useState<PersonalInviteRow | null>(null);
  const [listeYukleniyor, setListeYukleniyor] = useState(false);
  const [olusturuluyor, setOlusturuluyor] = useState(false);
  const [olusturmaHatasi, setOlusturmaHatasi] = useState('');
  const [kopyalandi, setKopyalandi] = useState(false);

  // Sekme 2: Kod ile Bağlan
  const [kodGirdisi, setKodGirdisi] = useState('');
  const [onizlemeYukleniyor, setOnizlemeYukleniyor] = useState(false);
  const [onizlemeHatasi, setOnizlemeHatasi] = useState('');
  const [onizleme, setOnizleme] = useState<PersonalInvitePreview | null>(null);
  const [baglaniliyor, setBaglaniliyor] = useState(false);

  const oncekiVisibleRef = useRef(false);
  const kopyaZamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const davetListesiniYukle = useCallback(async (seciliId?: string) => {
    setListeYukleniyor(true);
    try {
      const liste = await listMyPersonalInvites();
      setDavetler(liste);
      setSeciliDavet((onceki) => {
        const hedefId = seciliId ?? onceki?.id;
        if (hedefId) {
          const eslesen = liste.find(
            (d) => d.id === hedefId && kisiselDavetDurumBilgisi(d).aktifMi
          );
          if (eslesen) return eslesen;
        }
        return (
          liste.find((d) => kisiselDavetDurumBilgisi(d).aktifMi) ?? null
        );
      });
    } catch (e: unknown) {
      console.warn('Kişisel davet listesi yüklenemedi:', e);
      setOlusturmaHatasi(
        kullaniciDostuHataMesaji(e, 'Davetler yüklenemedi.')
      );
    } finally {
      setListeYukleniyor(false);
    }
  }, []);

  const koduOnizle = useCallback(async (hamKod: string) => {
    const temizKod = davetKoduAyristir(hamKod);
    if (!temizKod) {
      setOnizlemeHatasi('Lütfen geçerli bir davet kodu girin.');
      setOnizleme(null);
      return;
    }

    setOnizlemeYukleniyor(true);
    setOnizlemeHatasi('');
    setOnizleme(null);
    try {
      const sonuc = await previewPersonalInvite(temizKod);
      setOnizleme(sonuc);
    } catch (e: unknown) {
      console.warn('Kişisel davet önizleme hatası:', e);
      setOnizlemeHatasi(
        kullaniciDostuHataMesaji(
          e,
          'Davet kodu bulunamadı veya süresi dolmuş.'
        )
      );
    } finally {
      setOnizlemeYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    const yeniAcildi = visible && !oncekiVisibleRef.current;
    oncekiVisibleRef.current = visible;

    if (!visible) return;
    if (!yeniAcildi) return;

    setAktifSekme(initialTab);
    setOlusturmaHatasi('');
    setOnizlemeHatasi('');
    setKopyalandi(false);

    void davetListesiniYukle();

    const temizBaslangic = initialCode ? davetKoduAyristir(initialCode) : '';
    if (temizBaslangic) {
      setKodGirdisi(temizBaslangic);
      void koduOnizle(temizBaslangic);
    } else {
      setKodGirdisi('');
      setOnizleme(null);
    }
  }, [visible, initialTab, initialCode, davetListesiniYukle, koduOnizle]);

  useEffect(() => {
    return () => {
      if (kopyaZamanlayiciRef.current) {
        clearTimeout(kopyaZamanlayiciRef.current);
      }
    };
  }, []);

  const davetOlustur = async () => {
    if (olusturuluyor) return;
    setOlusturmaHatasi('');
    setOlusturuluyor(true);
    try {
      const yeni = await createPersonalInvite(
        yakinlikTuru,
        sureDakika,
        notMetni.trim() || null
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setNotMetni('');
      setSeciliDavet(yeni);
      await davetListesiniYukle(yeni.id);
    } catch (e: unknown) {
      console.warn('Kişisel davet oluşturma hatası:', e);
      setOlusturmaHatasi(
        kullaniciDostuHataMesaji(e, 'Bireysel davet oluşturulamadı.')
      );
    } finally {
      setOlusturuluyor(false);
    }
  };

  const davetIptalEt = async (davet: PersonalInviteRow) => {
    if (olusturuluyor) return;
    setOlusturmaHatasi('');
    setOlusturuluyor(true);
    try {
      await revokePersonalInvite(davet.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      await davetListesiniYukle();
    } catch (e: unknown) {
      console.warn('Kişisel davet iptal hatası:', e);
      setOlusturmaHatasi(
        kullaniciDostuHataMesaji(e, 'Davet iptal edilemedi.')
      );
    } finally {
      setOlusturuluyor(false);
    }
  };

  const koduKopyala = async (kod: string) => {
    await Clipboard.setStringAsync(kod);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setKopyalandi(true);
    if (kopyaZamanlayiciRef.current) {
      clearTimeout(kopyaZamanlayiciRef.current);
    }
    kopyaZamanlayiciRef.current = setTimeout(() => setKopyalandi(false), 2000);
  };

  const davetMesajiOlustur = (davet: PersonalInviteRow) => {
    const link = kisiselDavetLinkiUret(davet.invite_code);
    const kalan = davetKalanSureBicimle(davet.expires_at).etiket;
    const iliski = RELATION_LABELS[davet.relation_type] ?? 'Bağlantı';
    const gonderen = davetEdenAd?.trim() || 'Aksiyon Ağı kullanıcısı';
    return `${gonderen} seni Aksiyon Ağı Bireysel Çemberine (${iliski}) davet ediyor!\n\nTek tıkla katıl:\n${link}\n\nYedek Davet Kodu: ${davet.invite_code} (${kalan})`;
  };

  const linkiPaylas = async (davet: PersonalInviteRow) => {
    try {
      await Share.share({
        message: davetMesajiOlustur(davet),
      });
    } catch (e: any) {
      console.warn('Kişisel davet paylaşım hatası:', e);
    }
  };

  const baglantiTalebiGonder = async () => {
    if (baglaniliyor || !onizleme || onizleme.is_own_invite) return;
    setOnizlemeHatasi('');
    setBaglaniliyor(true);
    try {
      const sonuc = await redeemPersonalInvite(onizleme.invite_code);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onChanged(
        `${sonuc.target_full_name} kişisine bağlantı talebin iletildi. Onayladığında çemberinde görünecek.`
      );
      onClose();
    } catch (e: unknown) {
      console.warn('Kişisel davet kullanma hatası:', e);
      setOnizlemeHatasi(
        kullaniciDostuHataMesaji(e, 'Bağlantı talebi gönderilemedi.')
      );
    } finally {
      setBaglaniliyor(false);
    }
  };

  const seciliDurum = seciliDavet
    ? kisiselDavetDurumBilgisi(seciliDavet)
    : null;

  return (
    <BottomSheetKapsayici
      acikMi={visible}
      onKapat={onClose}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.modalBaslik}>Bireysel Davet</Text>
          <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
            Tek kullanımlık QR kod ve güvenli bağlantı kodu
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onClose}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {/* Monokrom 2 sekmeli geçiş */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: tema.ikincilYuzey,
          borderRadius: 14,
          padding: 4,
          borderWidth: 1,
          borderColor: tema.sinir,
          marginBottom: 14,
          gap: 4,
        }}
      >
        {(
          [
            { id: 'olustur', etiket: 'Davet Oluştur', ikon: 'qr-code-outline' },
            { id: 'kullan', etiket: 'Kod ile Bağlan', ikon: 'key-outline' },
          ] as const
        ).map((sekme) => {
          const secili = aktifSekme === sekme.id;
          return (
            <TouchableOpacity
              key={sekme.id}
              onPress={() => setAktifSekme(sekme.id)}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 9,
                borderRadius: 10,
                backgroundColor: secili
                  ? tema.monokromButonZemin
                  : 'transparent',
              }}
            >
              <Ionicons
                name={sekme.ikon}
                size={15}
                color={secili ? tema.monokromButonYazi : tema.ikincilMetin}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: secili ? tema.monokromButonYazi : tema.ikincilMetin,
                }}
              >
                {sekme.etiket}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 520 }}
      >
        {aktifSekme === 'olustur' ? (
          <View>
            <Text style={styles.alanEtiketi}>Yakınlık Türü</Text>
            <View style={styles.filtreSatir}>
              {YAKINLIK_TURLERI.map((tur) => {
                const aktif = yakinlikTuru === tur;
                return (
                  <TouchableOpacity
                    key={tur}
                    style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                    onPress={() => setYakinlikTuru(tur)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktif && styles.aktifFiltreYazi,
                      ]}
                    >
                      {RELATION_LABELS[tur]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              Geçerlilik Süresi
            </Text>
            <View style={styles.filtreSatir}>
              {SURE_SECENEKLERI.map((s) => {
                const aktif = sureDakika === s.dk;
                return (
                  <TouchableOpacity
                    key={s.dk}
                    style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                    onPress={() => setSureDakika(s.dk)}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktif && styles.aktifFiltreYazi,
                      ]}
                    >
                      {s.etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
              Kısa Not (İsteğe Bağlı)
            </Text>
            <TextInput
              style={styles.girdi}
              value={notMetni}
              onChangeText={setNotMetni}
              placeholder="Örn: Aile çemberi için davet"
              placeholderTextColor={tema.placeholder}
              maxLength={80}
            />

            {olusturmaHatasi ? (
              <Text style={styles.hataYazi}>{olusturmaHatasi}</Text>
            ) : null}

            <TouchableOpacity
              style={[styles.anaButon, olusturuluyor && { opacity: 0.7 }]}
              onPress={davetOlustur}
              disabled={olusturuluyor}
            >
              {olusturuluyor ? (
                <ActivityIndicator
                  size="small"
                  color={tema.monokromButonYazi}
                />
              ) : (
                <>
                  <Ionicons
                    name="qr-code-outline"
                    size={18}
                    color={tema.monokromButonYazi}
                  />
                  <Text style={styles.anaButonYazi}>
                    Tek Kullanımlık QR & Kod Üret
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {seciliDavet && seciliDurum?.aktifMi ? (
              <View
                style={{
                  marginTop: 18,
                  backgroundColor: tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  borderRadius: 20,
                  padding: 16,
                  alignItems: 'center',
                }}
              >
                <View
                  style={{
                    backgroundColor: '#FFFFFF',
                    padding: 14,
                    borderRadius: 16,
                    marginBottom: 12,
                  }}
                >
                  <QRCode
                    value={kisiselDavetLinkiUret(seciliDavet.invite_code)}
                    size={168}
                    color="#111318"
                    backgroundColor="#FFFFFF"
                  />
                </View>

                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '800',
                    letterSpacing: 1.4,
                    color: tema.metin,
                  }}
                >
                  {seciliDavet.invite_code}
                </Text>

                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: tema.ikincilMetin,
                    marginTop: 4,
                  }}
                >
                  {RELATION_LABELS[seciliDavet.relation_type] ?? 'Bağlantı'} •{' '}
                  {davetKalanSureBicimle(seciliDavet.expires_at).etiket}
                </Text>

                {seciliDavet.note ? (
                  <Text
                    style={{
                      fontSize: 12,
                      color: tema.solukMetin,
                      marginTop: 4,
                      textAlign: 'center',
                    }}
                  >
                    {seciliDavet.note}
                  </Text>
                ) : null}

                <View
                  style={{
                    width: '100%',
                    gap: 8,
                    marginTop: 14,
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.86}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      paddingVertical: 12,
                      paddingHorizontal: 14,
                      borderRadius: 999,
                      backgroundColor: '#25D366',
                    }}
                    onPress={() =>
                      void whatsappIleDavetPaylas(davetMesajiOlustur(seciliDavet))
                    }
                  >
                    <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                    <Text
                      style={{
                        fontSize: 13.5,
                        fontWeight: '800',
                        color: '#FFFFFF',
                      }}
                    >
                      WhatsApp ile Davet Et
                    </Text>
                  </TouchableOpacity>

                  <View
                    style={{
                      flexDirection: 'row',
                      gap: 8,
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                    }}
                  >
                    <TouchableOpacity
                      style={styles.uyelerButon}
                      onPress={() => koduKopyala(seciliDavet.invite_code)}
                    >
                      <Ionicons
                        name={kopyalandi ? 'checkmark' : 'copy-outline'}
                        size={14}
                        color={kopyalandi ? tema.basari : tema.metin}
                      />
                      <Text
                        style={[
                          styles.uyelerButonYazi,
                          kopyalandi && { color: tema.basari },
                        ]}
                      >
                        {kopyalandi ? 'Kopyalandı' : 'Kodu Kopyala'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.uyelerButon}
                      onPress={() => linkiPaylas(seciliDavet)}
                    >
                      <Ionicons
                        name="share-social-outline"
                        size={14}
                        color={tema.metin}
                      />
                      <Text style={styles.uyelerButonYazi}>Linki Paylaş</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.uyelerButon}
                      onPress={() => davetIptalEt(seciliDavet)}
                      disabled={olusturuluyor}
                    >
                      <Ionicons
                        name="close-circle-outline"
                        size={14}
                        color={tema.hata}
                      />
                      <Text
                        style={[styles.uyelerButonYazi, { color: tema.hata }]}
                      >
                        İptal Et
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text
                  style={{
                    fontSize: 11.5,
                    lineHeight: 17,
                    color: tema.solukMetin,
                    textAlign: 'center',
                    marginTop: 12,
                  }}
                >
                  Bu kod tek kullanımlıktır. Karşı taraf kodu girdiğinde
                  doğrudan bağlanmaz; onaylaman için Gelen Davetler listene
                  düşer.
                </Text>
              </View>
            ) : null}

            <View style={{ marginTop: 18, marginBottom: 8 }}>
              <Text style={styles.alanEtiketi}>
                Son Davetlerim ({davetler.length})
              </Text>
              {listeYukleniyor ? (
                <View style={styles.uyeYuklemeSatir}>
                  <ActivityIndicator size="small" color={tema.vurgu} />
                  <Text style={styles.panelEtiket}>Davetler yükleniyor...</Text>
                </View>
              ) : davetler.length === 0 ? (
                <Text style={styles.panelEtiket}>
                  Henüz bireysel davet kodu oluşturulmadı.
                </Text>
              ) : (
                davetler.map((d) => {
                  const durum = kisiselDavetDurumBilgisi(d);
                  const seciliMi = seciliDavet?.id === d.id;
                  const rozetArka =
                    durum.tip === 'aktif'
                      ? tema.basariYumusak
                      : durum.tip === 'iptal'
                      ? tema.hataYumusak
                      : durum.tip === 'kullanildi'
                      ? tema.vurguYumusak
                      : tema.ikincilYuzey;
                  const rozetYazi =
                    durum.tip === 'aktif'
                      ? tema.basari
                      : durum.tip === 'iptal'
                      ? tema.hata
                      : durum.tip === 'kullanildi'
                      ? tema.vurgu
                      : tema.solukMetin;

                  return (
                    <TouchableOpacity
                      key={d.id}
                      activeOpacity={durum.aktifMi ? 0.8 : 1}
                      onPress={() => {
                        if (durum.aktifMi) setSeciliDavet(d);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: 12,
                        borderRadius: 14,
                        backgroundColor: seciliMi
                          ? tema.vurguYumusak
                          : tema.ikincilYuzey,
                        borderWidth: 1,
                        borderColor: seciliMi ? tema.vurgu : tema.sinir,
                        marginBottom: 8,
                        gap: 10,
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
                          {d.invite_code} •{' '}
                          {RELATION_LABELS[d.relation_type] ?? 'Bağlantı'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: tema.solukMetin,
                            marginTop: 2,
                          }}
                        >
                          {durum.tip === 'kullanildi'
                            ? 'Tek kullanım tamamlandı'
                            : durum.tip === 'doldu'
                            ? tarihSaatBicimle(d.expires_at)
                            : davetKalanSureBicimle(d.expires_at).etiket}
                          {d.note ? ` • ${d.note}` : ''}
                        </Text>
                      </View>

                      <View
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: 999,
                          backgroundColor: rozetArka,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '700',
                            color: rozetYazi,
                          }}
                        >
                          {durum.etiket}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>
        ) : (
          <View style={{ paddingBottom: 8 }}>
            <TouchableOpacity
              style={[
                styles.ikincilButon,
                { marginBottom: 14, paddingVertical: 13 },
              ]}
              onPress={onOpenQrScanner}
            >
              <Ionicons
                name="camera-outline"
                size={18}
                color={tema.metin}
              />
              <Text style={styles.ikincilButonYazi}>Kamera ile QR Okut</Text>
            </TouchableOpacity>

            <Text style={styles.alanEtiketi}>Davet Kodu</Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                style={[styles.girdi, { flex: 1, marginBottom: 0 }]}
                value={kodGirdisi}
                onChangeText={(t) => {
                  setKodGirdisi(t.toUpperCase());
                  setOnizlemeHatasi('');
                }}
                placeholder="KIS-XXXXXXXX"
                placeholderTextColor={tema.placeholder}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <TouchableOpacity
                style={[
                  styles.monokromHapButon,
                  { paddingHorizontal: 16, paddingVertical: 13 },
                  onizlemeYukleniyor && { opacity: 0.7 },
                ]}
                onPress={() => koduOnizle(kodGirdisi)}
                disabled={onizlemeYukleniyor}
              >
                {onizlemeYukleniyor ? (
                  <ActivityIndicator
                    size="small"
                    color={tema.monokromButonYazi}
                  />
                ) : (
                  <Text style={styles.monokromHapButonYazi}>Önizle</Text>
                )}
              </TouchableOpacity>
            </View>

            {onizlemeHatasi ? (
              <Text style={styles.hataYazi}>{onizlemeHatasi}</Text>
            ) : null}

            {onizleme ? (
              <View
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 16,
                  backgroundColor: tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  gap: 6,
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
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '700',
                      color: tema.metin,
                      flex: 1,
                    }}
                    numberOfLines={1}
                  >
                    {onizleme.creator_full_name}
                  </Text>
                  <View
                    style={[
                      styles.durumRozet,
                      { backgroundColor: tema.vurguYumusak },
                    ]}
                  >
                    <Text style={[styles.durumRozetYazi, { color: tema.vurgu }]}>
                      {RELATION_LABELS[onizleme.relation_type] ?? 'Bağlantı'}
                    </Text>
                  </View>
                </View>

                <Text style={{ fontSize: 12, color: tema.solukMetin }}>
                  {davetKalanSureBicimle(onizleme.expires_at).etiket}
                </Text>

                {onizleme.note ? (
                  <Text
                    style={{
                      fontSize: 12.5,
                      color: tema.ikincilMetin,
                      marginTop: 2,
                    }}
                  >
                    Not: {onizleme.note}
                  </Text>
                ) : null}

                {onizleme.is_own_invite ? (
                  <Text
                    style={{
                      fontSize: 12,
                      color: tema.uyari,
                      fontWeight: '600',
                      marginTop: 4,
                    }}
                  >
                    Bu davet kodunu siz oluşturdunuz; kendi kodunuzu
                    kullanamazsınız.
                  </Text>
                ) : null}

                <TouchableOpacity
                  style={[
                    styles.anaButon,
                    { marginTop: 10 },
                    (onizleme.is_own_invite || baglaniliyor) && {
                      opacity: 0.45,
                    },
                  ]}
                  onPress={baglantiTalebiGonder}
                  disabled={onizleme.is_own_invite || baglaniliyor}
                >
                  {baglaniliyor ? (
                    <ActivityIndicator
                      size="small"
                      color={tema.monokromButonYazi}
                    />
                  ) : (
                    <>
                      <Ionicons
                        name="person-add-outline"
                        size={17}
                        color={tema.monokromButonYazi}
                      />
                      <Text style={styles.anaButonYazi}>
                        Bağlantı Talebi Gönder
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
