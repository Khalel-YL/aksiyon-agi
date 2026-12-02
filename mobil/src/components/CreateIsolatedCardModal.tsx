import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { createIsolatedCard } from '../services/personalPrivacyService';
import { UygulamaStilleri, createStyles } from '../styles';
import { Tema, useUygulamaTemasi } from '../theme';
import {
  CardTemplate,
  EnrichedConnection,
  PRIVATE_CARD_TEMPLATE_META,
  RELATION_LABELS,
  VISIBILITY_META,
} from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface CreateIsolatedCardModalProps {
  visible: boolean;
  acceptedConnections: EnrichedConnection[];
  onClose: () => void;
  onCreated: () => void;
  tema?: Tema;
  styles?: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

const SABLON_SECENEKLERI: {
  deger: CardTemplate;
  etiket: string;
  ikon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    deger: 'spouse_only',
    etiket: PRIVATE_CARD_TEMPLATE_META.spouse_only.label,
    ikon: 'heart-outline',
  },
  {
    deger: 'family_plan',
    etiket: PRIVATE_CARD_TEMPLATE_META.family_plan.label,
    ikon: 'home-outline',
  },
  {
    deger: 'custom_group',
    etiket: PRIVATE_CARD_TEMPLATE_META.custom_group.label,
    ikon: 'people-outline',
  },
];

export function CreateIsolatedCardModal({
  visible,
  acceptedConnections,
  onClose,
  onCreated,
  tema: disTema,
  styles: disStyles,
  blurTargetRef,
}: CreateIsolatedCardModalProps) {
  const varsayilanTema = useUygulamaTemasi('bireysel');
  const tema = disTema ?? varsayilanTema;
  const styles = useMemo(
    () => disStyles ?? createStyles(tema),
    [disStyles, tema]
  );

  const [template, setTemplate] = useState<CardTemplate>('spouse_only');
  const [title, setTitle] = useState('');
  const [notMetni, setNotMetni] = useState('');
  const [tarihMetni, setTarihMetni] = useState('');
  const [seciliUyeIdleri, setSeciliUyeIdleri] = useState<string[]>([]);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');

  const onayliEs = useMemo(
    () =>
      acceptedConnections.find(
        (c) => c.connection.relation_type === 'spouse'
      ) ?? null,
    [acceptedConnections]
  );

  const oncekiVisibleRef = useRef(false);

  useEffect(() => {
    const onceki = oncekiVisibleRef.current;
    oncekiVisibleRef.current = visible;
    if (!onceki && visible) {
      setTemplate(onayliEs ? 'spouse_only' : 'family_plan');
      setTitle('');
      setNotMetni('');
      setTarihMetni('');
      setSeciliUyeIdleri([]);
      setKaydediliyor(false);
      setHataMesaji('');
    }
  }, [visible, onayliEs]);

  const uyeSecimDegistir = (authUserId: string) => {
    setSeciliUyeIdleri((onceki) =>
      onceki.includes(authUserId)
        ? onceki.filter((id) => id !== authUserId)
        : [...onceki, authUserId]
    );
  };

  const seciliAliciAdlari = useMemo(() => {
    if (template === 'spouse_only') {
      return onayliEs ? [onayliEs.otherFullName] : [];
    }
    return acceptedConnections
      .filter((c) => seciliUyeIdleri.includes(c.otherAuthUserId))
      .map((c) => c.otherFullName);
  }, [template, onayliEs, acceptedConnections, seciliUyeIdleri]);

  const gonderilebilirMi =
    title.trim().length > 0 &&
    !kaydediliyor &&
    (template === 'spouse_only'
      ? Boolean(onayliEs)
      : seciliUyeIdleri.length > 0);

  const kartOlustur = async () => {
    if (!gonderilebilirMi) return;
    setKaydediliyor(true);
    setHataMesaji('');

    try {
      const content: Record<string, unknown> = {};
      if (notMetni.trim()) content.not = notMetni.trim();
      if (tarihMetni.trim()) content.tarih = tarihMetni.trim();

      await createIsolatedCard({
        template,
        title: title.trim(),
        content,
        targetMemberIds: template === 'spouse_only' ? [] : seciliUyeIdleri,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onCreated();
      onClose();
    } catch (e: any) {
      setHataMesaji(e?.message ?? 'İzole kart oluşturulamadı.');
    } finally {
      setKaydediliyor(false);
    }
  };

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
        <View style={{ flex: 1 }}>
          <Text style={styles.modalBaslik}>Yeni İzole Kart</Text>
          <Text style={[styles.panelEtiket, { marginTop: 2 }]}>
            Yalnızca seçili kişilerle paylaşılan özel kart
          </Text>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onClose}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.alanEtiketi}>1. Paylaşım Şablonu</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          overScrollMode="never"
          contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
        >
          {SABLON_SECENEKLERI.map((secenek) => {
            const aktif = template === secenek.deger;
            return (
              <TouchableOpacity
                key={secenek.deger}
                style={[styles.filtreHap, aktif && styles.aktifFiltreHap]}
                onPress={() => {
                  setTemplate(secenek.deger);
                  setHataMesaji('');
                }}
              >
                <Ionicons
                  name={secenek.ikon}
                  size={14}
                  color={aktif ? tema.monokromButonYazi : '#FF385C'}
                />
                <Text
                  style={[styles.filtreYazi, aktif && styles.aktifFiltreYazi]}
                >
                  {secenek.etiket}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Şablona Göre Hedef Kişi / Kilit Bandı */}
        {template === 'spouse_only' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 14,
              paddingVertical: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: onayliEs ? tema.basari : tema.uyari,
              backgroundColor: onayliEs
                ? tema.basariYumusak
                : tema.uyariYumusak,
              marginBottom: 14,
            }}
          >
            <Ionicons
              name={onayliEs ? 'lock-closed' : 'alert-circle-outline'}
              size={18}
              color={onayliEs ? tema.basari : tema.uyari}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 12.5,
                fontWeight: '600',
                lineHeight: 18,
                color: tema.metin,
              }}
            >
              {onayliEs
                ? `Yalnızca onaylı eşin (${onayliEs.otherFullName}) görebilir. Başka kişi eklenemez.`
                : 'Onaylı bir eş bağlantısı bulunamadı. Önce Çember & Gizlilik üzerinden eş bağlantısını onaylayın.'}
            </Text>
          </View>
        ) : (
          <View style={{ marginBottom: 14, gap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 8,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: tema.sinir,
                backgroundColor: tema.ikincilYuzey,
              }}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={tema.vurgu}
                style={{ marginTop: 1 }}
              />
              <Text
                style={{
                  flex: 1,
                  fontSize: 12,
                  lineHeight: 17,
                  color: tema.ikincilMetin,
                }}
              >
                {PRIVATE_CARD_TEMPLATE_META[template].description}
              </Text>
            </View>

            <Text style={[styles.alanEtiketi, { marginBottom: 2 }]}>
              2. Görecek Kişileri Seç
            </Text>

            {acceptedConnections.length === 0 ? (
              <Text style={styles.panelEtiket}>
                Henüz onaylı bireysel bağlantın bulunmuyor.
              </Text>
            ) : (
              <View style={{ gap: 6 }}>
                {acceptedConnections.map((baglanti) => {
                  const secili = seciliUyeIdleri.includes(
                    baglanti.otherAuthUserId
                  );
                  const iliski =
                    RELATION_LABELS[baglanti.connection.relation_type] ??
                    'Bağlantı';
                  const mod =
                    baglanti.privacyControl?.visibility_mode ?? 'full';
                  const kisitliVeyaGorunmez =
                    mod === 'restricted' || mod === 'invisible';
                  const modMeta = VISIBILITY_META[mod];

                  return (
                    <TouchableOpacity
                      key={baglanti.connection.id}
                      activeOpacity={0.85}
                      onPress={() => uyeSecimDegistir(baglanti.otherAuthUserId)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: secili ? '#FF385C' : tema.sinir,
                        backgroundColor: secili
                          ? 'rgba(255, 56, 92, 0.10)'
                          : tema.ikincilYuzey,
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
                          {baglanti.otherFullName}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            color: tema.ikincilMetin,
                            marginTop: 1,
                          }}
                        >
                          {iliski}
                        </Text>
                      </View>

                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        {kisitliVeyaGorunmez ? (
                          <View
                            style={{
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: 999,
                              backgroundColor: modMeta.softColor,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '700',
                                color: modMeta.color,
                              }}
                            >
                              {modMeta.label}
                            </Text>
                          </View>
                        ) : null}
                        <Ionicons
                          name={secili ? 'checkbox' : 'square-outline'}
                          size={20}
                          color={secili ? '#FF385C' : tema.solukMetin}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 10,
                backgroundColor:
                  seciliAliciAdlari.length > 0
                    ? tema.ikincilYuzey
                    : tema.uyariYumusak,
                borderWidth: 1,
                borderColor:
                  seciliAliciAdlari.length > 0 ? tema.sinir : tema.uyari,
              }}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '600',
                  lineHeight: 16,
                  color:
                    seciliAliciAdlari.length > 0
                      ? tema.ikincilMetin
                      : tema.uyari,
                }}
              >
                {seciliAliciAdlari.length > 0
                  ? `Alıcı Özeti (${seciliAliciAdlari.length}): ${seciliAliciAdlari.join(', ')} — diğer bağlantılar göremez.`
                  : 'Paylaşmak için en az 1 alıcı seçmelisiniz; alıcı seçilmeden kart gönderilemez.'}
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.alanEtiketi}>Başlık</Text>
        <TextInput
          style={styles.girdi}
          value={title}
          onChangeText={setTitle}
          placeholder="Örn: Hafta sonu aile planı veya ortak alışveriş"
          placeholderTextColor={tema.placeholder}
        />

        <Text style={styles.alanEtiketi}>Kısa Not (İsteğe Bağlı)</Text>
        <TextInput
          style={[styles.girdi, { minHeight: 72, textAlignVertical: 'top' }]}
          value={notMetni}
          onChangeText={setNotMetni}
          placeholder="Kısa detay veya hatırlatma notu..."
          placeholderTextColor={tema.placeholder}
          multiline
        />

        <Text style={styles.alanEtiketi}>Tarih / Saat (İsteğe Bağlı)</Text>
        <TextInput
          style={styles.girdi}
          value={tarihMetni}
          onChangeText={setTarihMetni}
          placeholder="Örn: Cumartesi 14:00"
          placeholderTextColor={tema.placeholder}
        />

        {hataMesaji ? (
          <Text style={[styles.hataYazi, { marginBottom: 8 }]}>
            {hataMesaji}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.anaButon, !gonderilebilirMi && { opacity: 0.5 }]}
          onPress={kartOlustur}
          disabled={!gonderilebilirMi}
        >
          {kaydediliyor ? (
            <ActivityIndicator size="small" color={tema.monokromButonYazi} />
          ) : (
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color={tema.monokromButonYazi}
            />
          )}
          <Text style={styles.anaButonYazi}>
            {kaydediliyor ? 'Oluşturuluyor...' : 'İzole Kartı Oluştur'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
