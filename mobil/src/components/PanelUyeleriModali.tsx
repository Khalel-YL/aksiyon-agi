import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { olayBildirimiTetikle } from '../services/bildirimServisi';
import {
  cemberdenPaneleDavetEtRpc,
  panelUyedenCikarRpc,
  panelUyeRolGuncelleRpc,
  panelUyeleriniGetirRpc,
  uyeUnvanGuncelle,
} from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import {
  PanelGorunumu,
  PanelUyesi,
  PersonalConnectionWithPrivacy,
  RELATION_LABELS,
  UNVAN_RENK_PALETI,
  UnvanRengi,
} from '../types';
import {
  birimEtiketiTemizle,
  kullaniciDostuHataMesaji,
  panelKisiEtiketiBul,
  panelYoneticiMi,
  rolEtiketiBul,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelUyeleriModaliProps {
  panel: PanelGorunumu | null;
  panelEtiketleri: Record<string, string>;
  acceptedConnections?: PersonalConnectionWithPrivacy[];
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onDegisti?: () => Promise<void> | void;
  onBilgiNotu?: (mesaj: string) => void;
}

const RENK_ANAHTARLARI: UnvanRengi[] = [
  'slate',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
];

function gecerliUnvanRengiBul(renk?: string | null): UnvanRengi {
  if (renk && renk in UNVAN_RENK_PALETI) {
    return renk as UnvanRengi;
  }
  return 'slate';
}

function panelTurEtiketiBul(panel: PanelGorunumu): string {
  if (panel.bag_tipi === 'yildiz_panel') return 'Yıldız Panel';
  if (panel.tip === 'departman') return 'Departman';
  if (panel.tip === 'bagimsiz_birim') return 'Birim Paneli';
  if (panel.tip === 'kisisel') return 'Bireysel Alan';
  return 'Kurumsal Ekip';
}

export function PanelUyeleriModali({
  panel,
  panelEtiketleri,
  acceptedConnections = [],
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onDegisti,
  onBilgiNotu,
}: PanelUyeleriModaliProps) {
  const [uyeler, setUyeler] = useState<PanelUyesi[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');

  const [duzenlenenUyeId, setDuzenlenenUyeId] = useState<string | null>(null);
  const [unvanGirdisi, setUnvanGirdisi] = useState('');
  const [seciliRenk, setSeciliRenk] = useState<UnvanRengi>('blue');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [kayitHatasi, setKayitHatasi] = useState('');
  const [davetEdilenIdler, setDavetEdilenIdler] = useState<string[]>([]);
  const [davetGonderilenId, setDavetGonderilenId] = useState<string | null>(
    null
  );
  const [cemberDavetHatasi, setCemberDavetHatasi] = useState('');

  useEffect(() => {
    if (!panel) {
      setUyeler([]);
      setHata('');
      setDuzenlenenUyeId(null);
      setKayitHatasi('');
      setDavetEdilenIdler([]);
      setDavetGonderilenId(null);
      setCemberDavetHatasi('');
      return;
    }

    let iptalEdildi = false;
    setYukleniyor(true);
    setHata('');
    setDuzenlenenUyeId(null);
    setKayitHatasi('');
    setDavetEdilenIdler([]);
    setDavetGonderilenId(null);
    setCemberDavetHatasi('');

    panelUyeleriniGetirRpc(panel.id)
      .then((liste) => {
        if (!iptalEdildi) {
          setUyeler(Array.isArray(liste) ? liste : []);
        }
      })
      .catch((e: unknown) => {
        if (!iptalEdildi) {
          setUyeler([]);
          setHata(kullaniciDostuHataMesaji(e, 'Üyeler alınamadı.'));
        }
      })
      .finally(() => {
        if (!iptalEdildi) {
          setYukleniyor(false);
        }
      });

    return () => {
      iptalEdildi = true;
    };
  }, [panel]);

  const yoneticiYetkiliMi = Boolean(panel && panelYoneticiMi(panel.rol));
  const yildizKatilimciKorumasi =
    panel?.bag_tipi === 'yildiz_panel' &&
    (panel.rol === 'katilimci' || panel.rol === 'uye');

  const cemberdenDavetGonder = async (bag: PersonalConnectionWithPrivacy) => {
    if (!panel || davetGonderilenId) return;
    setDavetGonderilenId(bag.otherAuthUserId);
    setCemberDavetHatasi('');
    try {
      const sonuc = await cemberdenPaneleDavetEtRpc({
        panelId: panel.id,
        hedefAuthUserId: bag.otherAuthUserId,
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

  const unvanDuzenlemeyiAc = (uye: PanelUyesi) => {
    if (duzenlenenUyeId === uye.kullanici_id) {
      setDuzenlenenUyeId(null);
      setKayitHatasi('');
      return;
    }
    setDuzenlenenUyeId(uye.kullanici_id);
    setUnvanGirdisi(uye.ozel_unvan?.trim() ?? '');
    setSeciliRenk(gecerliUnvanRengiBul(uye.unvan_rengi));
    setKayitHatasi('');
  };

  const unvaniKaydet = async (uye: PanelUyesi, temizle = false) => {
    if (!panel || kaydediliyor) return;
    setKaydediliyor(true);
    setKayitHatasi('');
    const yeniUnvan = temizle ? null : unvanGirdisi.trim() || null;

    try {
      await uyeUnvanGuncelle(
        panel.id,
        uye.kullanici_id,
        yeniUnvan,
        seciliRenk
      );
      setUyeler((onceki) =>
        onceki.map((item) =>
          item.kullanici_id === uye.kullanici_id
            ? {
                ...item,
                ozel_unvan: yeniUnvan,
                unvan_rengi: seciliRenk,
              }
            : item
        )
      );
      setDuzenlenenUyeId(null);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: unknown) {
      setKayitHatasi(
        kullaniciDostuHataMesaji(e, 'Özel unvan güncellenemedi.')
      );
    } finally {
      setKaydediliyor(false);
    }
  };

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
            {panel?.ad ?? 'Panel'} — Üyeler
          </Text>
          {panel ? (
            <Text style={styles.panelEtiket}>
              {panelTurEtiketiBul(panel)} • {rolEtiketiBul(panel.rol)} • Kod:{' '}
              {panel.panel_kodu}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      {yildizKatilimciKorumasi ? (
        <View style={styles.yildizBilgiSeridi}>
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={tema.uyari}
          />
          <Text style={styles.yildizBilgiYazi}>
            Yıldız Panel koruması aktif: diğer üyeler gizlidir, yalnızca
            yönetimle iletişim kurabilirsin.
          </Text>
        </View>
      ) : null}

      {yukleniyor ? (
        <View style={styles.uyeYuklemeSatir}>
          <ActivityIndicator size="small" color={tema.vurgu} />
          <Text style={styles.panelEtiket}>Üye listesi yükleniyor...</Text>
        </View>
      ) : hata ? (
        <Text style={styles.hataYazi}>{hata}</Text>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {uyeler.length === 0 ? (
            <View style={styles.bilgiSeridi}>
              <Text style={styles.bilgiSeridiYazi}>
                Görüntülenecek üye kaydı bulunamadı.
              </Text>
            </View>
          ) : (
            uyeler.map((uye) => {
              const etiket =
                birimEtiketiTemizle(uye.sapka_etiketi) ||
                (panel
                  ? panelKisiEtiketiBul(
                      panel.id,
                      uye.kullanici_id,
                      panelEtiketleri
                    )
                  : '');
              const yoneticiMi =
                uye.rol === 'sahip' ||
                uye.rol === 'yedek_sahip' ||
                uye.rol === 'yonetici' ||
                uye.rol === 'ortak';
              const unvanMetni = uye.ozel_unvan?.trim() ?? '';
              const unvanRenkAnahtari = gecerliUnvanRengiBul(uye.unvan_rengi);
              const unvanRenk = UNVAN_RENK_PALETI[unvanRenkAnahtari];
              const duzenleniyorMu = duzenlenenUyeId === uye.kullanici_id;

              return (
                <View key={uye.kullanici_id}>
                  <View style={styles.uyeSatir}>
                    <View style={styles.uyeSol}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        <Text style={styles.uyeAdYazi}>
                          {uye.ad_soyad || 'Üye'}
                          {uye.ben_mi ? ' (Ben)' : ''}
                        </Text>
                        {unvanMetni ? (
                          <View
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 2.5,
                              borderRadius: 999,
                              borderWidth: 1,
                              borderColor: unvanRenk.kenarlik,
                              backgroundColor: unvanRenk.arkaPlan,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '700',
                                color: unvanRenk.yazi,
                              }}
                            >
                              {unvanMetni}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {etiket ? (
                        <Text style={[styles.uyeEtiketYazi, { marginTop: 2 }]}>
                          {etiket}
                        </Text>
                      ) : null}
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <View
                        style={[
                          styles.rolRozet,
                          yoneticiMi && styles.yoneticiRolRozet,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rolRozetYazi,
                            yoneticiMi && styles.yoneticiRolRozetYazi,
                          ]}
                        >
                          {rolEtiketiBul(uye.rol)}
                        </Text>
                      </View>

                      {yoneticiYetkiliMi ? (
                        <TouchableOpacity
                          onPress={() => unvanDuzenlemeyiAc(uye)}
                          activeOpacity={0.8}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 15,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderWidth: 1,
                            borderColor: duzenleniyorMu
                              ? tema.vurgu
                              : tema.sinir,
                            backgroundColor: tema.ikincilYuzey,
                          }}
                        >
                          <Ionicons
                            name="pricetag-outline"
                            size={14}
                            color={
                              duzenleniyorMu ? tema.vurgu : tema.ikincilMetin
                            }
                          />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  {(panel?.rol === 'sahip' || panel?.rol === 'yedek_sahip') &&
                  !uye.ben_mi &&
                  uye.rol !== 'sahip' ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        paddingBottom: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {(
                          [
                            ['yedek_sahip', 'Yedek Sahip'],
                            ['saha_gorevlisi', 'Saha Görevlisi'],
                            ['katilimci', 'Katılımcı'],
                            ['mali_musavir_denetci', 'Denetçi'],
                          ] as const
                        ).map(([rolKod, rolAd]) => {
                          const aktifRolMu = uye.rol === rolKod;
                          return (
                            <TouchableOpacity
                              key={rolKod}
                              disabled={kaydediliyor || aktifRolMu}
                              onPress={() => {
                                if (!panel) return;
                                void (async () => {
                                  setKaydediliyor(true);
                                  try {
                                    await panelUyeRolGuncelleRpc({
                                      panelId: panel.id,
                                      hedefKullaniciId: uye.kullanici_id,
                                      yeniRol: rolKod,
                                    });
                                    await Haptics.selectionAsync();
                                    const guncel = await panelUyeleriniGetirRpc(panel.id);
                                    setUyeler(guncel);
                                    await onDegisti?.();
                                  } catch (e: unknown) {
                                    Alert.alert(
                                      'Rol Güncellenemedi',
                                      kullaniciDostuHataMesaji(e, 'Rol değiştirilemedi.')
                                    );
                                  } finally {
                                    setKaydediliyor(false);
                                  }
                                })();
                              }}
                              style={[
                                styles.filtreHap,
                                { paddingHorizontal: 9, paddingVertical: 4 },
                                aktifRolMu && styles.aktifFiltreHap,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.filtreYazi,
                                  { fontSize: 11 },
                                  aktifRolMu && styles.aktifFiltreYazi,
                                ]}
                              >
                                {rolAd}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <TouchableOpacity
                        disabled={kaydediliyor}
                        onPress={() => {
                          if (!panel) return;
                          Alert.alert(
                            'Üyeyi Çıkar',
                            `${uye.ad_soyad} bu panelden çıkarılsın mı?`,
                            [
                              { text: 'Vazgeç', style: 'cancel' },
                              {
                                text: 'Çıkar',
                                style: 'destructive',
                                onPress: () => {
                                  void (async () => {
                                    setKaydediliyor(true);
                                    try {
                                      await panelUyedenCikarRpc({
                                        panelId: panel.id,
                                        hedefKullaniciId: uye.kullanici_id,
                                      });
                                      await Haptics.notificationAsync(
                                        Haptics.NotificationFeedbackType.Success
                                      );
                                      const guncel = await panelUyeleriniGetirRpc(panel.id);
                                      setUyeler(guncel);
                                      await onDegisti?.();
                                    } catch (e: unknown) {
                                      Alert.alert(
                                        'Çıkarılamadı',
                                        kullaniciDostuHataMesaji(e, 'Üye çıkarılamadı.')
                                      );
                                    } finally {
                                      setKaydediliyor(false);
                                    }
                                  })();
                                },
                              },
                            ]
                          );
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: 999,
                          borderWidth: 1,
                          borderColor: tema.hata,
                        }}
                      >
                        <Ionicons name="person-remove-outline" size={12} color={tema.hata} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: tema.hata }}>
                          Çıkar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {duzenleniyorMu ? (
                    <View
                      style={{
                        padding: 12,
                        marginBottom: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: tema.sinir,
                        backgroundColor: tema.ikincilYuzey,
                        gap: 8,
                      }}
                    >
                      <Text style={styles.alanEtiketi}>
                        Özel Unvan (Örn: Vardiya Amiri, Personel Müdürü)
                      </Text>
                      <TextInput
                        style={[styles.girdi, { marginBottom: 2 }]}
                        value={unvanGirdisi}
                        onChangeText={(m) => {
                          setUnvanGirdisi(m);
                          if (kayitHatasi) setKayitHatasi('');
                        }}
                        placeholder="Özel unvan yazın..."
                        placeholderTextColor={tema.placeholder}
                        maxLength={32}
                      />

                      <Text style={[styles.alanEtiketi, { marginTop: 2 }]}>
                        Rozet Rengi
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          rowGap: 8,
                        }}
                      >
                        {RENK_ANAHTARLARI.map((renkKey) => {
                          const palet = UNVAN_RENK_PALETI[renkKey];
                          const secili = seciliRenk === renkKey;
                          return (
                            <TouchableOpacity
                              key={renkKey}
                              onPress={() => setSeciliRenk(renkKey)}
                              activeOpacity={0.85}
                              style={{
                                width: '31.5%',
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                                paddingHorizontal: 8,
                                paddingVertical: 7,
                                borderRadius: 999,
                                borderWidth: secili ? 1.5 : 1,
                                borderColor: secili
                                  ? palet.yazi
                                  : palet.kenarlik,
                                backgroundColor: palet.arkaPlan,
                              }}
                            >
                              <View
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 4,
                                  backgroundColor: palet.yazi,
                                }}
                              />
                              <Text
                                numberOfLines={1}
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '700',
                                  color: palet.yazi,
                                }}
                              >
                                {palet.etiket}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {kayitHatasi ? (
                        <Text style={styles.hataYazi}>{kayitHatasi}</Text>
                      ) : null}

                      <View
                        style={{
                          flexDirection: 'row',
                          gap: 8,
                          marginTop: 8,
                          marginBottom: 8,
                        }}
                      >
                        {uye.ozel_unvan ? (
                          <TouchableOpacity
                            style={[
                              styles.ikincilButon,
                              { paddingHorizontal: 12, paddingVertical: 8 },
                            ]}
                            disabled={kaydediliyor}
                            onPress={() => void unvaniKaydet(uye, true)}
                          >
                            <Text style={styles.ikincilButonYazi}>
                              Kaldır
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          style={[
                            styles.ikincilButon,
                            { flex: 1, paddingVertical: 8 },
                          ]}
                          disabled={kaydediliyor}
                          onPress={() => setDuzenlenenUyeId(null)}
                        >
                          <Text style={styles.ikincilButonYazi}>İptal</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.monokromHapButon,
                            { flex: 1, paddingVertical: 8 },
                            kaydediliyor && { opacity: 0.6 },
                          ]}
                          disabled={kaydediliyor}
                          onPress={() => void unvaniKaydet(uye, false)}
                        >
                          <Text style={styles.monokromHapButonYazi}>
                            {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          {yoneticiYetkiliMi && acceptedConnections.length > 0 ? (
            <View
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: tema.sinir,
                gap: 8,
              }}
            >
              <Text style={styles.alanEtiketi}>Çemberimden Davet Et</Text>
              {cemberDavetHatasi ? (
                <Text style={styles.hataYazi}>{cemberDavetHatasi}</Text>
              ) : null}
              {acceptedConnections.map((bag) => {
                const normalizeAd = (ad?: string | null) =>
                  (ad ?? '').trim().toLocaleLowerCase('tr-TR');
                const zatenUye = uyeler.some((u) => {
                  if (u.auth_user_id) {
                    return u.auth_user_id === bag.otherAuthUserId;
                  }
                  return (
                    u.kullanici_id === bag.otherAuthUserId ||
                    (normalizeAd(u.ad_soyad) !== '' &&
                      normalizeAd(u.ad_soyad) === normalizeAd(bag.otherFullName))
                  );
                });
                const davetEdildi = davetEdilenIdler.includes(
                  bag.otherAuthUserId
                );
                const gonderiliyor =
                  davetGonderilenId === bag.otherAuthUserId;
                return (
                  <View
                    key={`cember-davet-${bag.connection.id}`}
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
                    {zatenUye ? (
                      <View
                        style={[
                          styles.rolRozet,
                          { paddingHorizontal: 10, paddingVertical: 5, opacity: 0.75 },
                        ]}
                      >
                        <Text style={styles.rolRozetYazi}>Üye</Text>
                      </View>
                    ) : (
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
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      )}
    </BottomSheetKapsayici>
  );
}
