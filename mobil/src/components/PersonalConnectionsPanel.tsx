import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  getMyConnectionsWithPrivacy,
  removeConnection,
  respondToConnectionInvite,
} from '../services/personalPrivacyService';
import { UygulamaStilleri, createStyles } from '../styles';
import { Tema, useUygulamaTemasi } from '../theme';
import {
  ConnectionsWithPrivacyResult,
  EnrichedConnection,
  RELATION_LABELS,
  VISIBILITY_META,
} from '../types';
import {
  kullaniciDostuHataMesaji,
  saatMetniFormatla,
} from '../utils/helpers';

interface PersonalConnectionsPanelProps {
  tema?: Tema;
  styles?: UygulamaStilleri;
  onChanged?: () => void;
  onOpenPrivacy?: (connection: EnrichedConnection) => void;
  onOpenInviteCreate?: () => void;
  onOpenInviteRedeem?: () => void;
  refreshKey?: number;
}

export function PersonalConnectionsPanel({
  tema: disTema,
  styles: disStyles,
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
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hataMesaji, setHataMesaji] = useState('');
  const [islemdekiId, setIslemdekiId] = useState<string | null>(null);

  const listeyiYukle = useCallback(async () => {
    setYukleniyor(true);
    setHataMesaji('');
    try {
      const sonuc = await getMyConnectionsWithPrivacy();
      setVeriler(sonuc);
    } catch (e: unknown) {
      setHataMesaji(kullaniciDostuHataMesaji(e, 'Bağlantılar yüklenemedi.'));
    } finally {
      setYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    void listeyiYukle();
  }, [listeyiYukle, refreshKey]);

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

  const hicKayitYok =
    veriler.incomingPending.length === 0 &&
    veriler.accepted.length === 0 &&
    veriler.outgoingPending.length === 0;

  return (
    <View style={{ gap: 14 }}>
      {davetAksiyonBari}

      {hataMesaji ? (
        <Text style={[styles.hataYazi, { marginTop: 0 }]}>{hataMesaji}</Text>
      ) : null}

      {hicKayitYok ? (
        <View style={styles.bosModKart}>
          <View style={styles.bosModIkonDaire}>
            <Ionicons name="people-outline" size={24} color={tema.vurgu} />
          </View>
          <Text style={styles.bosModBaslik}>Henüz Bireysel Bağlantın Yok</Text>
          <Text style={styles.bosModAciklama}>
            Yakın aile veya güven çemberinden bir davet geldiğinde ya da bağlantı
            eklediğinde burada yönetebilirsin.
          </Text>
        </View>
      ) : null}

      {/* 1. Gelen Davetler */}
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

      {/* 2. Bağlı Kişilerim */}
      {veriler.accepted.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={styles.bolumBaslik}>
            Bağlı Kişilerim ({veriler.accepted.length})
          </Text>
          {veriler.accepted.map((item) => {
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
              <TouchableOpacity
                key={item.connection.id}
                activeOpacity={0.86}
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
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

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
