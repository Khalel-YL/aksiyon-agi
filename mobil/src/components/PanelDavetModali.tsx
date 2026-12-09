import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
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
  ATANABILIR_ROLLER,
  PANEL_ROL_SABLONLARI,
  panelYetkisiVarMi,
  rolNormalizeEt,
} from '../config/panelYetkiMatrisi';
import { olayBildirimiTetikle } from '../services/bildirimServisi';
import {
  cemberdenPaneleDavetEtRpc,
  panelDavetleriniListeleRpc,
  sureliDavetIptalEtRpc,
  sureliDavetOlusturRpc,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  AtanabilirPanelRolu,
  PanelDaveti,
  PanelGorunumu,
  PersonalConnectionWithPrivacy,
  RELATION_LABELS,
} from '../types';
import {
  davetKalanSureBicimle,
  davetLinkiUret,
  kullaniciDostuHataMesaji,
  tarihSaatBicimle,
  whatsappIleDavetPaylas,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelDavetModaliProps {
  panel: PanelGorunumu | null;
  acceptedConnections?: PersonalConnectionWithPrivacy[];
  davetEdenAd?: string;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: React.RefObject<any>;
  onKapat: () => void;
  onBilgiNotu?: (mesaj: string) => void;
}

const SURE_SECENEKLERI = [
  { dk: 15, etiket: '15 Dk' },
  { dk: 120, etiket: '2 Saat' },
  { dk: 1440, etiket: '24 Saat' },
  { dk: 10080, etiket: '7 Gün' },
] as const;

const LIMIT_SECENEKLERI: { deger: number | null; etiket: string }[] = [
  { deger: null, etiket: 'Sınırsız' },
  { deger: 1, etiket: '1 Kişi' },
  { deger: 10, etiket: '10 Kişi' },
  { deger: 30, etiket: '30 Kişi' },
];

function davetDurumBilgisi(davet: PanelDaveti): {
  etiket: string;
  aktifMi: boolean;
  tip: 'aktif' | 'doldu' | 'limit' | 'iptal';
} {
  if (!davet.aktif) {
    return { etiket: 'İptal', aktifMi: false, tip: 'iptal' };
  }
  const sure = davetKalanSureBicimle(davet.bitis_tarihi);
  if (sure.dolduMu) {
    return { etiket: 'Süresi Doldu', aktifMi: false, tip: 'doldu' };
  }
  if (
    davet.maks_kullanim !== null &&
    davet.kullanim_sayisi >= davet.maks_kullanim
  ) {
    return { etiket: 'Limit Doldu', aktifMi: false, tip: 'limit' };
  }
  return { etiket: 'Aktif', aktifMi: true, tip: 'aktif' };
}

export function PanelDavetModali({
  panel,
  acceptedConnections = [],
  davetEdenAd,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onBilgiNotu,
}: PanelDavetModaliProps) {
  const [sureDakika, setSureDakika] = useState<number>(1440);
  const [maksKullanim, setMaksKullanim] = useState<number | null>(null);
  const [davetEtiketi, setDavetEtiketi] = useState('');
  const [davetler, setDavetler] = useState<PanelDaveti[]>([]);
  const [seciliDavet, setSeciliDavet] = useState<PanelDaveti | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [islemYapiliyor, setIslemYapiliyor] = useState(false);
  const [hata, setHata] = useState('');
  const [kopyalandi, setKopyalandi] = useState(false);
  const [davetEdilenIdler, setDavetEdilenIdler] = useState<string[]>([]);
  const [davetGonderilenId, setDavetGonderilenId] = useState<string | null>(
    null
  );
  const [cemberDavetHatasi, setCemberDavetHatasi] = useState('');
  const [seciliDavetRolu, setSeciliDavetRolu] =
    useState<AtanabilirPanelRolu>('katilimci');
  const kopyaRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const uyeYonetYetkiliMi = Boolean(
    panel && panelYetkisiVarMi(panel, 'uye_yonet')
  );
  const benPatronMuyum = Boolean(panel && rolNormalizeEt(panel.rol) === 'sahip');

  useEffect(() => {
    if (!panel) {
      setDavetler([]);
      setSeciliDavet(null);
      setHata('');
      setDavetEtiketi('');
      setKopyalandi(false);
      setDavetEdilenIdler([]);
      setDavetGonderilenId(null);
      setCemberDavetHatasi('');
      setSeciliDavetRolu('katilimci');
      return;
    }
    setDavetEdilenIdler([]);
    setDavetGonderilenId(null);
    setCemberDavetHatasi('');
    setSeciliDavetRolu('katilimci');

    if (!panelYetkisiVarMi(panel, 'uye_yonet')) {
      setDavetler([]);
      setSeciliDavet(null);
      setYukleniyor(false);
      setHata('Bu panelde üye davet etme yetkiniz bulunmuyor.');
      return;
    }

    let iptal = false;
    setYukleniyor(true);
    setHata('');

    panelDavetleriniListeleRpc(panel.id)
      .then((liste) => {
        if (iptal) return;
        setDavetler(liste);
        const ilkAktif =
          liste.find((d) => davetDurumBilgisi(d).aktifMi) ?? null;
        setSeciliDavet(ilkAktif);
      })
      .catch((e: unknown) => {
        if (!iptal) {
          setDavetler([]);
          setSeciliDavet(null);
          setHata(kullaniciDostuHataMesaji(e, 'Davetler yüklenemedi.'));
        }
      })
      .finally(() => {
        if (!iptal) setYukleniyor(false);
      });

    return () => {
      iptal = true;
    };
  }, [panel]);

  useEffect(() => {
    return () => {
      if (kopyaRef.current) clearTimeout(kopyaRef.current);
    };
  }, []);

  const davetOlustur = async () => {
    if (!panel || !uyeYonetYetkiliMi || islemYapiliyor) return;
    setHata('');
    setIslemYapiliyor(true);
    try {
      const yeni = await sureliDavetOlusturRpc(
        panel.id,
        sureDakika,
        maksKullanim,
        davetEtiketi
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDavetler((onceki) => [yeni, ...onceki]);
      setSeciliDavet(yeni);
      setDavetEtiketi('');
      onBilgiNotu?.(`Süreli davet oluşturuldu: ${yeni.davet_kodu}`);
    } catch (e: unknown) {
      setHata(kullaniciDostuHataMesaji(e, 'Davet oluşturulamadı.'));
    } finally {
      setIslemYapiliyor(false);
    }
  };

  const davetIptalEt = async (davet: PanelDaveti) => {
    if (islemYapiliyor) return;
    setHata('');
    setIslemYapiliyor(true);
    try {
      const guncel = await sureliDavetIptalEtRpc(davet.id);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const yeniListe = davetler.map((d) => (d.id === guncel.id ? guncel : d));
      setDavetler(yeniListe);
      const sonrakiAktif =
        yeniListe.find((d) => davetDurumBilgisi(d).aktifMi) ?? null;
      setSeciliDavet(sonrakiAktif);
      onBilgiNotu?.(`${davet.davet_kodu} daveti iptal edildi.`);
    } catch (e: unknown) {
      setHata(kullaniciDostuHataMesaji(e, 'Davet iptal edilemedi.'));
    } finally {
      setIslemYapiliyor(false);
    }
  };

  const koduKopyala = async (kod: string) => {
    await Clipboard.setStringAsync(kod);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setKopyalandi(true);
    if (kopyaRef.current) clearTimeout(kopyaRef.current);
    kopyaRef.current = setTimeout(() => setKopyalandi(false), 2000);
  };

  const linkiPaylas = async (davet: PanelDaveti) => {
    if (!panel) return;
    const link = davetLinkiUret(davet.davet_kodu);
    const kalan = davetKalanSureBicimle(davet.bitis_tarihi).etiket;
    try {
      await Share.share({
        message: `Aksiyon Ağı "${panel.ad}" paneline katıl!\nDavet Kodu: ${davet.davet_kodu} (${kalan})\nBağlantı: ${link}`,
      });
    } catch (err) {
      if (__DEV__) {
        console.warn('[PanelDavetModali] Paylaşım iptal edildi veya başarısız:', err);
      }
      onBilgiNotu?.(`Davet Kodu: ${davet.davet_kodu}`);
    }
  };

  const cemberdenDavetGonder = async (bag: PersonalConnectionWithPrivacy) => {
    if (!panel || !uyeYonetYetkiliMi || davetGonderilenId) return;
    setDavetGonderilenId(bag.otherAuthUserId);
    setCemberDavetHatasi('');
    try {
      const hedefRol =
        seciliDavetRolu === 'yedek_sahip' && !benPatronMuyum
          ? 'katilimci'
          : seciliDavetRolu;
      const sonuc = await cemberdenPaneleDavetEtRpc({
        panelId: panel.id,
        hedefAuthUserId: bag.otherAuthUserId,
        rol: hedefRol,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDavetEdilenIdler((onceki) =>
        onceki.includes(bag.otherAuthUserId)
          ? onceki
          : [...onceki, bag.otherAuthUserId]
      );
      void olayBildirimiTetikle({
        hedefKullaniciIdleri: [sonuc.hedef_kullanici_id],
        panelId: panel.id,
        baslik: 'Panel Daveti',
        mesaj: `${sonuc.panel_adi} paneline davet edildiniz.`,
      });
      onBilgiNotu?.('Davet gönderildi');
    } catch (e: unknown) {
      setCemberDavetHatasi(
        kullaniciDostuHataMesaji(e, 'Davet gönderilemedi.')
      );
    } finally {
      setDavetGonderilenId(null);
    }
  };

  const seciliDurum = seciliDavet ? davetDurumBilgisi(seciliDavet) : null;

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(panel)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.modalBaslik} numberOfLines={1}>
            {panel?.ad ?? 'Panel'} — QR & Davet
          </Text>
          {panel ? (
            <Text style={styles.panelEtiket}>
              Sabit Panel Kodu: {panel.panel_kodu}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 540 }}
      >
        <Text style={styles.alanEtiketi}>Geçerlilik Süresi</Text>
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
                  style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
                >
                  {s.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          Kişi Limiti
        </Text>
        <View style={styles.filtreSatir}>
          {LIMIT_SECENEKLERI.map((l) => {
            const aktif = maksKullanim === l.deger;
            return (
              <TouchableOpacity
                key={String(l.deger)}
                style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                onPress={() => setMaksKullanim(l.deger)}
              >
                <Text
                  style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
                >
                  {l.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.alanEtiketi, { marginTop: 10 }]}>
          Davet Notu (İsteğe Bağlı)
        </Text>
        <TextInput
          style={styles.girdi}
          value={davetEtiketi}
          onChangeText={setDavetEtiketi}
          placeholder="Örn: E Blok Sakinleri, Yeni Ekip"
          placeholderTextColor={tema.placeholder}
        />

        {hata ? <Text style={styles.hataYazi}>{hata}</Text> : null}

        <TouchableOpacity
          style={[styles.anaButon, islemYapiliyor && { opacity: 0.7 }]}
          onPress={davetOlustur}
          disabled={islemYapiliyor}
        >
          {islemYapiliyor ? (
            <ActivityIndicator size="small" color={tema.monokromButonYazi} />
          ) : (
            <>
              <Ionicons
                name="qr-code-outline"
                size={18}
                color={tema.monokromButonYazi}
              />
              <Text style={styles.anaButonYazi}>QR ve Davet Oluştur</Text>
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
                value={davetLinkiUret(seciliDavet.davet_kodu)}
                size={168}
                color="#111318"
                backgroundColor="#FFFFFF"
              />
            </View>

            <Text
              style={{
                fontSize: 18,
                fontWeight: '800',
                letterSpacing: 1.2,
                color: tema.metin,
              }}
            >
              {seciliDavet.davet_kodu}
            </Text>

            {seciliDavet.etiket ? (
              <Text
                style={{
                  fontSize: 12.5,
                  color: tema.ikincilMetin,
                  marginTop: 3,
                }}
              >
                {seciliDavet.etiket}
              </Text>
            ) : null}

            <Text
              style={{
                fontSize: 12,
                color: tema.solukMetin,
                marginTop: 6,
              }}
            >
              {davetKalanSureBicimle(seciliDavet.bitis_tarihi).etiket} •{' '}
              {seciliDavet.maks_kullanim !== null
                ? `${seciliDavet.kullanim_sayisi} / ${seciliDavet.maks_kullanim} kişi`
                : `${seciliDavet.kullanim_sayisi} kişi • Sınırsız`}
            </Text>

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
                onPress={() => {
                  const link = davetLinkiUret(seciliDavet.davet_kodu);
                  const kalan = davetKalanSureBicimle(
                    seciliDavet.bitis_tarihi
                  ).etiket;
                  const gonderen = davetEdenAd?.trim() || 'Ekip yöneticisi';
                  const msg = `${gonderen} seni Aksiyon Ağı "${
                    panel?.ad ?? 'Kurumsal'
                  }" ekibine davet ediyor!\n\nTek tıkla katıl:\n${link}\n\nYedek Davet Kodu: ${
                    seciliDavet.davet_kodu
                  } (${kalan})`;
                  void whatsappIleDavetPaylas(msg);
                }}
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
                  onPress={() => koduKopyala(seciliDavet.davet_kodu)}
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
                    {kopyalandi ? 'Kopyalandı ✓' : 'Kodu Kopyala'}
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
                  disabled={islemYapiliyor}
                >
                  <Ionicons
                    name="close-circle-outline"
                    size={14}
                    color={tema.hata}
                  />
                  <Text style={[styles.uyelerButonYazi, { color: tema.hata }]}>
                    İptal Et
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        <View style={{ marginTop: 18, marginBottom: 8 }}>
          <Text style={styles.alanEtiketi}>
            Panel Davetleri ({davetler.length})
          </Text>
          {yukleniyor ? (
            <View style={styles.uyeYuklemeSatir}>
              <ActivityIndicator size="small" color={tema.vurgu} />
              <Text style={styles.panelEtiket}>Davetler yükleniyor...</Text>
            </View>
          ) : davetler.length === 0 ? (
            <Text style={styles.panelEtiket}>
              Henüz süreli QR/link daveti oluşturulmadı.
            </Text>
          ) : (
            davetler.map((d) => {
              const durum = davetDurumBilgisi(d);
              const seciliMi = seciliDavet?.id === d.id;
              const rozetArka =
                durum.tip === 'aktif'
                  ? tema.basariYumusak
                  : durum.tip === 'iptal'
                  ? tema.hataYumusak
                  : tema.ikincilYuzey;
              const rozetYazi =
                durum.tip === 'aktif'
                  ? tema.basari
                  : durum.tip === 'iptal'
                  ? tema.hata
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
                      {d.davet_kodu}
                      {d.etiket ? ` • ${d.etiket}` : ''}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11.5,
                        color: tema.solukMetin,
                        marginTop: 2,
                      }}
                    >
                      {durum.tip === 'doldu'
                        ? tarihSaatBicimle(d.bitis_tarihi)
                        : davetKalanSureBicimle(d.bitis_tarihi).etiket}{' '}
                      •{' '}
                      {d.maks_kullanim !== null
                        ? `${d.kullanim_sayisi}/${d.maks_kullanim} kullanım`
                        : `${d.kullanim_sayisi} kullanım`}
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

        {uyeYonetYetkiliMi && acceptedConnections.length > 0 ? (
          <View
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: tema.sinir,
              gap: 8,
              paddingBottom: 12,
            }}
          >
            <Text style={styles.alanEtiketi}>Çemberimden Davet Et</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingBottom: 2 }}
            >
              {ATANABILIR_ROLLER.map((rolKod) => {
                const sablon = PANEL_ROL_SABLONLARI[rolKod];
                const kilitli = rolKod === 'yedek_sahip' && !benPatronMuyum;
                const secili = seciliDavetRolu === rolKod;
                return (
                  <TouchableOpacity
                    key={rolKod}
                    disabled={kilitli}
                    onPress={() => setSeciliDavetRolu(rolKod)}
                    style={[
                      styles.filtreHap,
                      {
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        opacity: kilitli ? 0.45 : 1,
                      },
                      secili && styles.aktifFiltreHap,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        { fontSize: 11 },
                        secili && styles.aktifFiltreYazi,
                      ]}
                    >
                      {sablon.kisaEtiket}
                      {kilitli ? ' (Kilitli)' : ''}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            {cemberDavetHatasi ? (
              <Text style={styles.hataYazi}>{cemberDavetHatasi}</Text>
            ) : null}
            {acceptedConnections.map((bag) => {
              const davetEdildi = davetEdilenIdler.includes(
                bag.otherAuthUserId
              );
              const gonderiliyor =
                davetGonderilenId === bag.otherAuthUserId;
              return (
                <View
                  key={`davet-modal-cember-${bag.connection.id}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    backgroundColor: tema.ikincilYuzey,
                    borderWidth: 1,
                    borderColor: tema.sinir,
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
                      numberOfLines={1}
                    >
                      {bag.otherFullName}
                    </Text>
                    <Text style={styles.panelEtiket} numberOfLines={1}>
                      {RELATION_LABELS[bag.connection.relation_type] ??
                        'Bağlantı'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    disabled={davetEdildi || Boolean(davetGonderilenId)}
                    onPress={() => void cemberdenDavetGonder(bag)}
                    style={[
                      davetEdildi
                        ? styles.ikincilButon
                        : styles.monokromHapButon,
                      { paddingHorizontal: 12, paddingVertical: 7 },
                      (davetEdildi || gonderiliyor) && { opacity: 0.65 },
                    ]}
                  >
                    <Text
                      style={
                        davetEdildi
                          ? styles.ikincilButonYazi
                          : styles.monokromHapButonYazi
                      }
                    >
                      {gonderiliyor
                        ? 'Gönderiliyor...'
                        : davetEdildi
                        ? 'Davet Gönderildi ✓'
                        : 'Davet Et'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
