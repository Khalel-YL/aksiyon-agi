import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { upsertPrivacyControl } from '../services/personalPrivacyService';
import { UygulamaStilleri, createStyles } from '../styles';
import { Tema, useUygulamaTemasi } from '../theme';
import {
  EnrichedConnection,
  RELATION_LABELS,
  VISIBILITY_META,
  VisibilityMode,
} from '../types';
import { saatFormatGecerliMi, saatMetniFormatla } from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PrivacyControlModalProps {
  visible: boolean;
  connection: EnrichedConnection | null;
  onClose: () => void;
  onSaved: () => void;
  tema?: Tema;
  styles?: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

const GORUNURLUK_MODLARI: VisibilityMode[] = [
  'full',
  'time_window',
  'restricted',
  'invisible',
];

const HIZLI_SAAT_SABLONLARI = [
  { etiket: '09:00 - 21:00', baslangic: '09:00', bitis: '21:00' },
  { etiket: '08:00 - 18:00', baslangic: '08:00', bitis: '18:00' },
];

export function PrivacyControlModal({
  visible,
  connection,
  onClose,
  onSaved,
  tema: disTema,
  styles: disStyles,
  blurTargetRef,
}: PrivacyControlModalProps) {
  const varsayilanTema = useUygulamaTemasi('bireysel');
  const tema = disTema ?? varsayilanTema;
  const styles = useMemo(
    () => disStyles ?? createStyles(tema),
    [disStyles, tema]
  );

  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>('full');
  const [allowedStartTime, setAllowedStartTime] = useState('09:00');
  const [allowedEndTime, setAllowedEndTime] = useState('21:00');
  const [muteNotifications, setMuteNotifications] = useState(false);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');

  useEffect(() => {
    if (!visible || !connection) return;
    const mevcut = connection.privacyControl;
    setVisibilityMode(mevcut?.visibility_mode ?? 'full');
    setAllowedStartTime(
      mevcut?.allowed_start_time
        ? saatMetniFormatla(mevcut.allowed_start_time)
        : '09:00'
    );
    setAllowedEndTime(
      mevcut?.allowed_end_time
        ? saatMetniFormatla(mevcut.allowed_end_time)
        : '21:00'
    );
    setMuteNotifications(Boolean(mevcut?.mute_notifications));
    setHataMesaji('');
    setKaydediliyor(false);
  }, [visible, connection]);

  const iliskiEtiketi = connection
    ? RELATION_LABELS[connection.connection.relation_type] ?? 'Bağlantı'
    : 'Bağlantı';

  const kaydet = async () => {
    if (!connection || kaydediliyor) return;
    setHataMesaji('');

    if (visibilityMode === 'time_window') {
      const temizBaslangic = allowedStartTime.trim();
      const temizBitis = allowedEndTime.trim();
      if (
        !saatFormatGecerliMi(temizBaslangic) ||
        !saatFormatGecerliMi(temizBitis)
      ) {
        setHataMesaji(
          'Saat formatı HH:mm olmalıdır (00:00 - 23:59 arası, örn. 09:00).'
        );
        return;
      }
      if (temizBaslangic === temizBitis) {
        setHataMesaji('Başlangıç ve bitiş saati aynı olamaz.');
        return;
      }
    }

    setKaydediliyor(true);
    try {
      await upsertPrivacyControl({
        targetAuthUserId: connection.otherAuthUserId,
        visibilityMode,
        allowedStartTime:
          visibilityMode === 'time_window' ? allowedStartTime.trim() : null,
        allowedEndTime:
          visibilityMode === 'time_window' ? allowedEndTime.trim() : null,
        timezone: connection.privacyControl?.timezone || 'Europe/Istanbul',
        muteNotifications,
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onSaved();
      onClose();
    } catch (e: any) {
      setHataMesaji(e?.message ?? 'Gizlilik ayarı kaydedilemedi.');
    } finally {
      setKaydediliyor(false);
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(visible && connection)}
      onKapat={onClose}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      {connection ? (
      <>
      <View style={styles.modalUst}>
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik} numberOfLines={1}>
            {connection.otherFullName}
          </Text>
          <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
            {iliskiEtiketi} · Tek Taraflı Gizlilik
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onClose}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>Görünürlük Modu</Text>

        <View style={{ gap: 8, marginBottom: 14 }}>
          {GORUNURLUK_MODLARI.map((mod) => {
            const bilgi = VISIBILITY_META[mod];
            const secili = visibilityMode === mod;

            return (
              <TouchableOpacity
                key={mod}
                activeOpacity={0.85}
                onPress={() => {
                  setVisibilityMode(mod);
                  setHataMesaji('');
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: secili ? bilgi.color : tema.sinir,
                  backgroundColor: secili ? bilgi.softColor : tema.ikincilYuzey,
                }}
              >
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: bilgi.color,
                  }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: tema.metin,
                    }}
                  >
                    {bilgi.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      color: tema.ikincilMetin,
                      marginTop: 2,
                    }}
                  >
                    {bilgi.description}
                  </Text>
                </View>
                <Ionicons
                  name={secili ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={secili ? bilgi.color : tema.solukMetin}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {visibilityMode === 'time_window' ? (
          <View
            style={{
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tema.sinir,
              backgroundColor: tema.ikincilYuzey,
              padding: 12,
              marginBottom: 14,
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: tema.metin }}>
              Görünür Saat Aralığı (HH:mm)
            </Text>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {HIZLI_SAAT_SABLONLARI.map((sablon) => {
                const aktifSablon =
                  allowedStartTime === sablon.baslangic &&
                  allowedEndTime === sablon.bitis;
                return (
                  <TouchableOpacity
                    key={sablon.etiket}
                    onPress={() => {
                      setAllowedStartTime(sablon.baslangic);
                      setAllowedEndTime(sablon.bitis);
                      setHataMesaji('');
                    }}
                    style={[
                      styles.filtreHap,
                      aktifSablon && styles.aktifFiltreHap,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filtreYazi,
                        aktifSablon && styles.aktifFiltreYazi,
                      ]}
                    >
                      {sablon.etiket}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.alanEtiketi}>Başlangıç</Text>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={allowedStartTime}
                  onChangeText={setAllowedStartTime}
                  placeholder="09:00"
                  placeholderTextColor={tema.placeholder}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.alanEtiketi}>Bitiş</Text>
                <TextInput
                  style={[styles.girdi, { marginBottom: 0 }]}
                  value={allowedEndTime}
                  onChangeText={setAllowedEndTime}
                  placeholder="21:00"
                  placeholderTextColor={tema.placeholder}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                />
              </View>
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setMuteNotifications((o) => !o)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingHorizontal: 14,
            paddingVertical: 11,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: tema.sinir,
            backgroundColor: tema.ikincilYuzey,
            marginBottom: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Ionicons
              name={
                muteNotifications
                  ? 'notifications-off-outline'
                  : 'notifications-outline'
              }
              size={18}
              color={tema.metin}
            />
            <Text style={{ fontSize: 13, fontWeight: '600', color: tema.metin, flex: 1 }}>
              Bu kişiden gelen bildirimleri sessize al
            </Text>
          </View>
          <Switch
            value={muteNotifications}
            onValueChange={setMuteNotifications}
            trackColor={{ false: tema.sinir, true: tema.uyari }}
            thumbColor="#FFFFFF"
          />
        </TouchableOpacity>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 8,
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: tema.ikincilYuzey,
            marginBottom: 12,
          }}
        >
          <Ionicons
            name="lock-closed-outline"
            size={15}
            color={tema.ikincilMetin}
            style={{ marginTop: 1 }}
          />
          <Text
            style={{
              flex: 1,
              fontSize: 11.5,
              lineHeight: 16,
              color: tema.ikincilMetin,
            }}
          >
            Bu ayar yalnızca senin tarafında geçerlidir. Karşı taraf kısıtlandığını
            veya görünmez modda olduğunu göremez.
          </Text>
        </View>

        {hataMesaji ? (
          <Text style={[styles.hataYazi, { marginBottom: 8 }]}>{hataMesaji}</Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, kaydediliyor && { opacity: 0.65 }]}
          onPress={kaydet}
          disabled={kaydediliyor}
        >
          {kaydediliyor ? (
            <ActivityIndicator size="small" color={tema.monokromButonYazi} />
          ) : (
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
          )}
          <Text style={styles.anaButonYazi}>
            {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
      </>
      ) : null}
    </BottomSheetKapsayici>
  );
}
