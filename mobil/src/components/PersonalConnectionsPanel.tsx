import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  createPersonalGroup,
  deletePersonalGroup,
  getMyConnectionsWithPrivacy,
  listMyPersonalGroups,
  removeConnection,
  respondToConnectionInvite,
} from '../services/personalPrivacyService';
import { UygulamaStilleri, createStyles } from '../styles';
import { Tema, useUygulamaTemasi } from '../theme';
import {
  ConnectionsWithPrivacyResult,
  EnrichedConnection,
  PersonalGroupRow,
  RELATION_LABELS,
  VISIBILITY_META,
} from '../types';
import {
  CEMBER_KATMAN_ETIKETLERI,
  cemberKatmaniBul,
  kullaniciDostuHataMesaji,
  saatMetniFormatla,
} from '../utils/helpers';
import { TepkiliKart } from './TepkiliKart';

interface PersonalConnectionsPanelProps {
  tema?: Tema;
  styles?: UygulamaStilleri;
  disBaglantilar?: ConnectionsWithPrivacyResult;
  disGruplar?: PersonalGroupRow[];
  onChanged?: () => void;
  onOpenPrivacy?: (connection: EnrichedConnection) => void;
  onOpenInviteCreate?: () => void;
  onOpenInviteRedeem?: () => void;
  refreshKey?: number;
}

export function PersonalConnectionsPanel({
  tema: disTema,
  styles: disStyles,
  disBaglantilar,
  disGruplar,
  onChanged,
  onOpenPrivacy,
  onOpenInviteCreate,
  onOpenInviteRedeem,
  refreshKey = 0,
}: PersonalConnectionsPanelProps) {
  const varsayilanTema = useUygulamaTemasi('bireysel');
  const tema = disTema ?? varsayilanTema;
  const styles = useMemo(
    () => disStyles ?? createStyles(tema),
    [disStyles, tema]
  );

  const [veriler, setVeriler] = useState<ConnectionsWithPrivacyResult>({
    accepted: [],
    incomingPending: [],
    outgoingPending: [],
  });
  const [gruplar, setGruplar] = useState<PersonalGroupRow[]>([]);
  const [grupOlusturAcik, setGrupOlusturAcik] = useState(false);
  const [yeniGrupAdi, setYeniGrupAdi] = useState('');
  const [seciliGrupUyeleri, setSeciliGrupUyeleri] = useState<string[]>([]);
  const [grupIslemYukleniyor, setGrupIslemYukleniyor] = useState(false);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hataMesaji, setHataMesaji] = useState('');
  const [islemdekiId, setIslemdekiId] = useState<string | null>(null);

  const listeyiYukle = useCallback(async () => {
    setYukleniyor(true);
    setHataMesaji('');
    try {
      const [sonuc, grupListesi] = await Promise.all([
        getMyConnectionsWithPrivacy(),
        listMyPersonalGroups().catch((err) => {
          console.warn('[PersonalConnectionsPanel] Özel gruplar yüklenemedi:', err);
          return [] as PersonalGroupRow[];
        }),
      ]);
      setVeriler(sonuc);
      setGruplar(grupListesi);
    } catch (e: unknown) {
      setHataMesaji(kullaniciDostuHataMesaji(e, 'Bağlantılar yüklenemedi.'));
    } finally {
      setYukleniyor(false);
    }
  }, []);

  const grupUyeSecimiDegistir = (authId: string) => {
    setSeciliGrupUyeleri((onceki) =>
      onceki.includes(authId)
        ? onceki.filter((id) => id !== authId)
        : [...onceki, authId]
    );
  };

  const grupOlustur = async () => {
    if (!yeniGrupAdi.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen bir grup adı yazın.');
      return;
    }
    if (seciliGrupUyeleri.length === 0) {
      Alert.alert('Üye Seçilmedi', 'Lütfen gruba en az bir kişi seçin.');
      return;
    }
    setGrupIslemYukleniyor(true);
    try {
      await createPersonalGroup(yeniGrupAdi.trim(), seciliGrupUyeleri);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setYeniGrupAdi('');
      setSeciliGrupUyeleri([]);
      setGrupOlusturAcik(false);
      await listeyiYukle();
      onChanged?.();
    } catch (e: unknown) {
      Alert.alert(
        'Grup Oluşturulamadı',
        kullaniciDostuHataMesaji(e, 'Özel grup oluşturulamadı.')
      );
    } finally {
      setGrupIslemYukleniyor(false);
    }
  };

  const grupSilOnay = (grup: PersonalGroupRow) => {
    Alert.alert(
      'Grubu Sil',
      `"${grup.name}" grubunu silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            setGrupIslemYukleniyor(true);
            try {
              await deletePersonalGroup(grup.id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              await listeyiYukle();
              onChanged?.();
            } catch (e: unknown) {
              Alert.alert(
                'Silinemedi',
                kullaniciDostuHataMesaji(e, 'Grup silinemedi.')
              );
            } finally {
              setGrupIslemYukleniyor(false);
            }
          },
        },
      ]
    );
  };

  const kademeliBaglantilar = useMemo(() => {
    const cekirdekAile: EnrichedConnection[] = [];
    const genisAile: EnrichedConnection[] = [];
    const arkadaslar: EnrichedConnection[] = [];

    for (const item of veriler.accepted) {
      const katman = cemberKatmaniBul(item.connection.relation_type);
      if (katman === 'cekirdek_aile') {
        cekirdekAile.push(item);
      } else if (katman === 'genis_aile') {
        genisAile.push(item);
      } else {
        arkadaslar.push(item);
      }
    }

    return [
      {
        kod: 'cekirdek_aile' as const,
        baslik: CEMBER_KATMAN_ETIKETLERI.cekirdek_aile,
        altMetin: 'Eş, anne, baba, çocuk, kardeş',
        bosMetin: 'Çekirdek ailenden henüz kimse ekli değil.',
        liste: cekirdekAile,
      },
      {
        kod: 'genis_aile' as const,
        baslik: CEMBER_KATMAN_ETIKETLERI.genis_aile,
        altMetin: 'Akrabalar',
        bosMetin: 'Geniş ailenden henüz kimse ekli değil.',
        liste: genisAile,
      },
      {
        kod: 'arkadaslar' as const,
        baslik: CEMBER_KATMAN_ETIKETLERI.arkadaslar,
        altMetin: 'Yakın arkadaşlar, sosyal çevre',
        bosMetin: 'Arkadaş çevrenden henüz kimse ekli değil.',
        liste: arkadaslar,
      },
    ];
  }, [veriler.accepted]);

  useEffect(() => {
    void listeyiYukle();
  }, [listeyiYukle, refreshKey]);

  useEffect(() => {
    if (disBaglantilar) {
      setVeriler(disBaglantilar);
      setYukleniyor(false);
    }
  }, [disBaglantilar]);

  useEffect(() => {
    if (disGruplar) {
      setGruplar(disGruplar);
    }
  }, [disGruplar]);

  const davetYanitla = async (
    baglantiId: string,
    karar: 'accepted' | 'rejected'
  ) => {
    setIslemdekiId(baglantiId);
    setHataMesaji('');
    try {
      await respondToConnectionInvite(baglantiId, karar);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await listeyiYukle();
      onChanged?.();
    } catch (e: unknown) {
      setHataMesaji(kullaniciDostuHataMesaji(e, 'Davet yanıtlanamadı.'));
    } finally {
      setIslemdekiId(null);
    }
  };

  const baglantiyiKaldirOnay = (
    baglanti: EnrichedConnection,
    gidenDavetMi = false
  ) => {
    Alert.alert(
      gidenDavetMi ? 'Daveti İptal Et' : 'Bağlantıyı Kaldır',
      gidenDavetMi
        ? `${baglanti.otherFullName} kişisine gönderilen bağlantı davetini iptal etmek istiyor musunuz?`
        : `${baglanti.otherFullName} ile bireysel bağlantınızı kaldırmak istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: gidenDavetMi ? 'İptal Et' : 'Kaldır',
          style: 'destructive',
          onPress: async () => {
            setIslemdekiId(baglanti.connection.id);
            setHataMesaji('');
            try {
              await removeConnection(baglanti.connection.id);
              await Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success
              );
              await listeyiYukle();
              onChanged?.();
            } catch (e: unknown) {
              setHataMesaji(
                kullaniciDostuHataMesaji(e, 'İşlem tamamlanamadı.')
              );
            } finally {
              setIslemdekiId(null);
            }
          },
        },
      ]
    );
  };

  const davetAksiyonBari =
    onOpenInviteCreate || onOpenInviteRedeem ? (
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {onOpenInviteCreate ? (
          <TouchableOpacity
            style={[
              styles.monokromHapButon,
              { flex: 1, paddingVertical: 10, paddingHorizontal: 12 },
            ]}
            onPress={onOpenInviteCreate}
          >
            <Ionicons
              name="qr-code-outline"
              size={15}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.monokromHapButonYazi}>Davet Oluştur</Text>
          </TouchableOpacity>
        ) : null}
        {onOpenInviteRedeem ? (
          <TouchableOpacity
            style={[
              styles.ikincilButon,
              { flex: 1, paddingVertical: 10, paddingHorizontal: 12 },
            ]}
            onPress={onOpenInviteRedeem}
          >
            <Ionicons name="key-outline" size={15} color={tema.metin} />
            <Text style={styles.ikincilButonYazi}>Kod ile Bağlan</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    ) : null;

  if (yukleniyor) {
    return (
      <View style={{ gap: 14 }}>
        {davetAksiyonBari}
        <View
          style={[
            styles.kart,
            { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, gap: 10 },
          ]}
        >
          <ActivityIndicator size="small" color={tema.vurgu} />
          <Text style={styles.panelEtiket}>Bağlantılar yükleniyor...</Text>
        </View>
      </View>
    );
  }

  if (hataMesaji && veriler.accepted.length === 0 && veriler.incomingPending.length === 0 && veriler.outgoingPending.length === 0) {
    return (
      <View style={{ gap: 14 }}>
        {davetAksiyonBari}
        <View style={styles.bosModKart}>
          <View style={styles.bosModIkonDaire}>
            <Ionicons name="alert-circle-outline" size={24} color={tema.hata} />
          </View>
          <Text style={styles.bosModBaslik}>Bağlantılar Yüklenemedi</Text>
          <Text style={styles.bosModAciklama}>{hataMesaji}</Text>
          <TouchableOpacity style={styles.anaButon} onPress={listeyiYukle}>
            <Ionicons
              name="refresh-outline"
              size={17}
              color={tema.monokromButonYazi}
            />
            <Text style={styles.anaButonYazi}>Yeniden Dene</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {davetAksiyonBari}

      {hataMesaji ? (
        <Text style={[styles.hataYazi, { marginTop: 0 }]}>{hataMesaji}</Text>
      ) : null}

      {/* Gelen Davetler */}
      {veriler.incomingPending.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.bolumBaslik}>
            Gelen Davetler ({veriler.incomingPending.length})
          </Text>
          {veriler.incomingPending.map((item) => {
            const mesgul = islemdekiId === item.connection.id;
            const iliski =
              RELATION_LABELS[item.connection.relation_type] ?? 'Bağlantı';

            return (
              <View key={item.connection.id} style={[styles.kart, { gap: 10 }]}>
                <View style={styles.kartUst}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kartBaslik} numberOfLines={1}>
                      {item.otherFullName}
                    </Text>
                    <Text style={styles.kisiSatiri}>{iliski}</Text>
                  </View>
                  <View
                    style={[
                      styles.durumRozet,
                      { backgroundColor: tema.uyariYumusak },
                    ]}
                  >
                    <Text style={[styles.durumRozetYazi, { color: tema.uyari }]}>
                      Davet
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[
                      styles.monokromHapButon,
                      { flex: 1 },
                      mesgul && { opacity: 0.6 },
                    ]}
                    disabled={mesgul}
                    onPress={() => davetYanitla(item.connection.id, 'accepted')}
                  >
                    <Ionicons
                      name="checkmark-outline"
                      size={16}
                      color={tema.monokromButonYazi}
                    />
                    <Text style={styles.monokromHapButonYazi}>Onayla</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.ikincilButon,
                      { flex: 1 },
                      mesgul && { opacity: 0.6 },
                    ]}
                    disabled={mesgul}
                    onPress={() => davetYanitla(item.connection.id, 'rejected')}
                  >
                    <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>
                      Reddet
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Tamamen Boş Çember Durumu: Yalnızca hiç kabul/grup ve bekleyen davet yokken */}
      {veriler.accepted.length === 0 &&
      gruplar.length === 0 &&
      veriler.incomingPending.length === 0 &&
      veriler.outgoingPending.length === 0 ? (
        <View style={styles.bosModKart}>
          <View style={styles.bosModIkonDaire}>
            <Ionicons name="people-outline" size={26} color={tema.vurgu} />
          </View>
          <Text style={styles.bosModBaslik}>Çemberin Henüz Boş</Text>
          <Text style={styles.bosModAciklama}>
            Eşin, ailen ve yakın arkadaşlarınla bireysel kart ve gizlilik paylaşımı
            için davet oluşturabilir veya davet koduyla bağlanabilirsin.
          </Text>
        </View>
      ) : (
        <>
          {/* 1–3. Kişi Katmanları: Çekirdek Aile, Geniş Aile, Arkadaşlar */}
          {kademeliBaglantilar.map((kademe) => (
            <View key={kademe.kod} style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Text style={styles.bolumBaslik}>
                  {kademe.baslik} ({kademe.liste.length})
                </Text>
                <Text
                  style={{ fontSize: 11.5, color: tema.solukMetin }}
                  numberOfLines={1}
                >
                  {kademe.altMetin}
                </Text>
              </View>
              {kademe.liste.length === 0 ? (
                <Text
                  style={{
                    fontSize: 12,
                    color: tema.solukMetin,
                    paddingHorizontal: 2,
                  }}
                >
                  {kademe.bosMetin}
                </Text>
              ) : null}
              {kademe.liste.map((item) => {
                const mesgul = islemdekiId === item.connection.id;
                const iliski =
                  RELATION_LABELS[item.connection.relation_type] ?? 'Bağlantı';
                const mod = item.privacyControl?.visibility_mode ?? 'full';
                const modMeta = VISIBILITY_META[mod];
                const saatMetni =
                  mod === 'time_window' &&
                  item.privacyControl?.allowed_start_time &&
                  item.privacyControl?.allowed_end_time
                    ? `${saatMetniFormatla(
                        item.privacyControl.allowed_start_time
                      )}–${saatMetniFormatla(item.privacyControl.allowed_end_time)}`
                    : null;
                const sessizMi = Boolean(item.privacyControl?.mute_notifications);

                return (
                  <TepkiliKart
                    key={item.connection.id}
                    onPress={() => onOpenPrivacy?.(item)}
                    style={[styles.kart, { gap: 10 }]}
                  >
                    <View style={styles.kartUst}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.kartBaslik} numberOfLines={1}>
                          {item.otherFullName}
                        </Text>
                        <Text style={styles.kisiSatiri}>{iliski}</Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        {sessizMi ? (
                          <Ionicons
                            name="notifications-off-outline"
                            size={14}
                            color={tema.uyari}
                          />
                        ) : null}
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 9,
                            paddingVertical: 4,
                            borderRadius: 999,
                            backgroundColor: modMeta.softColor,
                          }}
                        >
                          <View
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: 3.5,
                              backgroundColor: modMeta.color,
                            }}
                          />
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: modMeta.color,
                            }}
                          >
                            {saatMetni
                              ? `${modMeta.label} (${saatMetni})`
                              : modMeta.label}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          onOpenPrivacy?.(item);
                        }}
                        style={[styles.uyelerButon, { paddingHorizontal: 12 }]}
                      >
                        <Ionicons
                          name="shield-outline"
                          size={14}
                          color={tema.vurgu}
                        />
                        <Text style={styles.uyelerButonYazi}>Gizlilik Ayarları</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        disabled={mesgul}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          baglantiyiKaldirOnay(item, false);
                        }}
                        style={[
                          styles.paylasButon,
                          mesgul && { opacity: 0.5 },
                        ]}
                      >
                        <Ionicons
                          name="person-remove-outline"
                          size={14}
                          color={tema.hata}
                        />
                        <Text
                          style={[
                            styles.paylasButonYazi,
                            { color: tema.hata },
                          ]}
                        >
                          Bağlantıyı Kaldır
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </TepkiliKart>
                );
              })}
            </View>
          ))}

          {/* 4. Katman: Özel Gruplarım */}
          <View style={{ gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Text style={styles.bolumBaslik}>
                Özel Gruplarım ({gruplar.length})
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (veriler.accepted.length === 0) {
                    onOpenInviteCreate?.();
                    return;
                  }
                  setGrupOlusturAcik((o) => !o);
                }}
                style={[
                  styles.uyelerButon,
                  { paddingHorizontal: 10, paddingVertical: 5 },
                ]}
              >
                <Ionicons
                  name={grupOlusturAcik ? 'close-outline' : 'add-outline'}
                  size={15}
                  color={tema.vurgu}
                />
                <Text style={styles.uyelerButonYazi}>
                  {grupOlusturAcik ? 'Kapat' : 'Grup Oluştur'}
                </Text>
              </TouchableOpacity>
            </View>

            {grupOlusturAcik ? (
              <View style={[styles.kart, { gap: 10 }]}>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={yeniGrupAdi}
                  onChangeText={setYeniGrupAdi}
                  placeholder="Grup adı (ör: Evimiz, Tatil Ekibi)"
                  placeholderTextColor={tema.solukMetin}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {veriler.accepted.map((k) => {
                    const seciliMi = seciliGrupUyeleri.includes(k.otherAuthUserId);
                    return (
                      <TouchableOpacity
                        key={k.connection.id}
                        onPress={() => grupUyeSecimiDegistir(k.otherAuthUserId)}
                        style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                      >
                        <Text
                          style={[
                            styles.filtreYazi,
                            seciliMi && styles.aktifFiltreYazi,
                          ]}
                        >
                          {k.otherFullName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity
                  disabled={grupIslemYukleniyor}
                  onPress={grupOlustur}
                  style={[
                    styles.monokromHapButon,
                    grupIslemYukleniyor && { opacity: 0.6 },
                  ]}
                >
                  <Ionicons
                    name="checkmark-outline"
                    size={16}
                    color={tema.monokromButonYazi}
                  />
                  <Text style={styles.monokromHapButonYazi}>
                    {grupIslemYukleniyor ? 'Kaydediliyor...' : 'Grubu Kaydet'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {gruplar.length === 0 && !grupOlusturAcik ? (
              <Text
                style={{
                  fontSize: 12,
                  color: tema.solukMetin,
                  paddingHorizontal: 2,
                }}
              >
                Henüz özel grup oluşturulmadı.
              </Text>
            ) : null}

            {gruplar.map((grup) => {
              const uyeAdlari = grup.member_auth_ids
                .map(
                  (uid) =>
                    veriler.accepted.find((a) => a.otherAuthUserId === uid)
                      ?.otherFullName ?? 'Üye'
                )
                .join(', ');
              return (
                <View key={grup.id} style={[styles.kart, { gap: 6 }]}>
                  <View style={styles.kartUst}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.kartBaslik} numberOfLines={1}>
                        {grup.name}
                      </Text>
                      <Text style={styles.kisiSatiri} numberOfLines={2}>
                        {grup.member_auth_ids.length} kişi
                        {uyeAdlari ? ` · ${uyeAdlari}` : ''}
                      </Text>
                    </View>
                    <TouchableOpacity
                      disabled={grupIslemYukleniyor}
                      onPress={() => grupSilOnay(grup)}
                      style={styles.paylasButon}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={15}
                        color={tema.hata}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      {/* 3. Gönderilen Davetler */}
      {veriler.outgoingPending.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.bolumBaslik}>
            Gönderilen Davetler ({veriler.outgoingPending.length})
          </Text>
          {veriler.outgoingPending.map((item) => {
            const mesgul = islemdekiId === item.connection.id;
            const iliski =
              RELATION_LABELS[item.connection.relation_type] ?? 'Bağlantı';

            return (
              <View key={item.connection.id} style={[styles.kart, { gap: 10 }]}>
                <View style={styles.kartUst}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.kartBaslik} numberOfLines={1}>
                      {item.otherFullName}
                    </Text>
                    <Text style={styles.kisiSatiri}>{iliski}</Text>
                  </View>
                  <View
                    style={[
                      styles.durumRozet,
                      { backgroundColor: tema.ikincilYuzey },
                    ]}
                  >
                    <Text
                      style={[
                        styles.durumRozetYazi,
                        { color: tema.ikincilMetin },
                      ]}
                    >
                      Onay Bekliyor
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  disabled={mesgul}
                  onPress={() => baglantiyiKaldirOnay(item, true)}
                  style={[
                    styles.ikincilButon,
                    { alignSelf: 'flex-end', paddingHorizontal: 14 },
                    mesgul && { opacity: 0.5 },
                  ]}
                >
                  <Text style={[styles.ikincilButonYazi, { color: tema.hata }]}>
                    İptal Et
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
