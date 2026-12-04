import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  deletePrivateCard,
  getPrivateCardNotes,
  togglePrivateCardStatus,
  upsertPrivateCardNote,
} from '../services/personalPrivacyService';
import { UygulamaStilleri } from '../styles';
import { supabase } from '../supabase';
import { Tema } from '../theme';
import {
  PrivateCardNoteRow,
  PrivateCardTemplate,
  PrivateCardWithMembers,
} from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface IzoleKartDetayModaliProps {
  kart: PrivateCardWithMembers | null;
  aktifAuthUserId?: string;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
  onGuncellendi: (bilgiMesaji?: string) => Promise<void> | void;
}

const IZOLE_SABLON_ETIKETI: Record<PrivateCardTemplate, string> = {
  spouse_only: 'Sadece Eş',
  family_plan: 'Aile Planı',
  custom_group: 'Özel Çember',
};

export function IzoleKartDetayModali({
  kart,
  aktifAuthUserId,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onGuncellendi,
}: IzoleKartDetayModaliProps) {
  const [notlar, setNotlar] = useState<PrivateCardNoteRow[]>([]);
  const [notlarYukleniyor, setNotlarYukleniyor] = useState(false);
  const [yanitNotu, setYanitNotu] = useState('');
  const [islemSuruyor, setIslemSuruyor] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');

  const notlariYukle = useCallback(async (cardId: string) => {
    setNotlarYukleniyor(true);
    try {
      const liste = await getPrivateCardNotes(cardId);
      setNotlar(liste);
    } catch (err: any) {
      console.warn('[IzoleKartDetayModali] Notlar yüklenemedi:', err);
    } finally {
      setNotlarYukleniyor(false);
    }
  }, []);

  useEffect(() => {
    if (!kart?.id) {
      setNotlar([]);
      setYanitNotu('');
      setHataMesaji('');
      return;
    }

    setHataMesaji('');
    setYanitNotu('');
    void notlariYukle(kart.id);

    const kanal = supabase
      .channel(`izole-notlar-${kart.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'private_card_notes',
          filter: `card_id=eq.${kart.id}`,
        },
        () => {
          void notlariYukle(kart.id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(kanal);
    };
  }, [kart?.id, notlariYukle]);

  if (!kart) {
    return null;
  }

  const tamamlandiMi = kart.status === 'completed';
  const olusturanBenMiyim = Boolean(
    aktifAuthUserId && kart.creator_id === aktifAuthUserId
  );
  const icerik = (kart.content ?? {}) as {
    not?: unknown;
    tarih?: unknown;
  };
  const aciklamaMetni =
    typeof icerik.not === 'string' ? icerik.not.trim() : '';
  const tarihMetni =
    typeof icerik.tarih === 'string' ? icerik.tarih.trim() : '';

  const notuKaydet = async () => {
    const temiz = yanitNotu.trim();
    if (!temiz || islemSuruyor) return;
    setIslemSuruyor(true);
    setHataMesaji('');
    try {
      await upsertPrivateCardNote(kart.id, temiz);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setYanitNotu('');
      await notlariYukle(kart.id);
      await onGuncellendi('Yanıt notu kaydedildi.');
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Yanıt notu kaydedilemedi.');
    } finally {
      setIslemSuruyor(false);
    }
  };

  const durumDegistir = async () => {
    if (islemSuruyor) return;
    setIslemSuruyor(true);
    setHataMesaji('');
    const hedefDurum: 'active' | 'completed' = tamamlandiMi
      ? 'active'
      : 'completed';
    try {
      if (yanitNotu.trim()) {
        await upsertPrivateCardNote(kart.id, yanitNotu.trim());
        setYanitNotu('');
      }
      await togglePrivateCardStatus(kart.id, hedefDurum);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await onGuncellendi(
        hedefDurum === 'completed'
          ? 'İzole kart tamamlandı.'
          : 'İzole kart tekrar açıldı.'
      );
      onKapat();
    } catch (err: any) {
      setHataMesaji(err?.message ?? 'Durum güncellenemedi.');
    } finally {
      setIslemSuruyor(false);
    }
  };

  const kartiSilOnayli = () => {
    if (islemSuruyor) return;
    Alert.alert(
      'İzole Kartı Sil',
      'Bu izole kart ve tüm yanıt notları kalıcı olarak silinecek. Emin misin?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIslemSuruyor(true);
              setHataMesaji('');
              try {
                await deletePrivateCard(kart.id);
                await Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                await onGuncellendi('İzole kart silindi.');
                onKapat();
              } catch (err: any) {
                setHataMesaji(err?.message ?? 'İzole kart silinemedi.');
              } finally {
                setIslemSuruyor(false);
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(kart)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              backgroundColor: 'rgba(255, 56, 92, 0.12)',
            }}
          >
            <Ionicons name="lock-closed" size={12} color="#FF385C" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#FF385C' }}>
              {IZOLE_SABLON_ETIKETI[kart.template] ?? kart.template}
            </Text>
          </View>
          <View
            style={[
              styles.durumRozet,
              {
                backgroundColor: tamamlandiMi
                  ? tema.basariYumusak
                  : tema.ikincilYuzey,
              },
            ]}
          >
            <Text
              style={[
                styles.durumRozetYazi,
                { color: tamamlandiMi ? tema.basari : tema.solukMetin },
              ]}
            >
              {tamamlandiMi ? 'Tamamlandı' : 'Aktif'}
            </Text>
          </View>
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flexShrink: 1 }}
        contentContainerStyle={{ paddingBottom: 16, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.modalBaslik, { fontSize: 19 }]}>{kart.title}</Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Text style={styles.panelEtiket}>
            Oluşturan: {kart.creatorFullName ?? 'Kullanıcı'}
          </Text>
          {tarihMetni ? (
            <Text style={[styles.panelEtiket, { color: tema.metin }]}>
              • {tarihMetni}
            </Text>
          ) : null}
        </View>

        {aciklamaMetni ? (
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: tema.ikincilYuzey,
              borderWidth: 1,
              borderColor: tema.sinir,
            }}
          >
            <Text style={styles.kartOzet}>{aciklamaMetni}</Text>
          </View>
        ) : null}

        {/* Katılımcı Yanıt Notları */}
        <View style={{ gap: 8 }}>
          <Text style={styles.alanEtiketi}>Katılımcı Yanıt Notları</Text>
          {notlarYukleniyor ? (
            <ActivityIndicator size="small" color={tema.vurgu} />
          ) : notlar.length === 0 ? (
            <Text style={styles.panelEtiket}>Henüz yanıt notu eklenmemiş.</Text>
          ) : (
            notlar.map((notItem) => (
              <View
                key={notItem.id}
                style={{
                  padding: 11,
                  borderRadius: 12,
                  backgroundColor: tema.ikincilYuzey,
                  borderWidth: 1,
                  borderColor: tema.sinir,
                  gap: 3,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: tema.metin,
                  }}
                >
                  {notItem.authorFullName ?? 'Kullanıcı'}
                </Text>
                <Text style={styles.kartOzet}>{notItem.note_text}</Text>
              </View>
            ))
          )}
        </View>

        {/* Kısa Yanıt Notu Ekle */}
        <View style={{ gap: 8 }}>
          <Text style={styles.alanEtiketi}>Yanıt Notu</Text>
          <TextInput
            style={[
              styles.girdi,
              { minHeight: 68, textAlignVertical: 'top', marginBottom: 0 },
            ]}
            value={yanitNotu}
            onChangeText={setYanitNotu}
            placeholder="Kısa yanıt veya güncelleme notu yaz..."
            placeholderTextColor={tema.placeholder}
            multiline
          />
          <TouchableOpacity
            style={[
              styles.ikincilButon,
              (!yanitNotu.trim() || islemSuruyor) && { opacity: 0.55 },
            ]}
            onPress={notuKaydet}
            disabled={!yanitNotu.trim() || islemSuruyor}
          >
            <Ionicons name="chatbubble-outline" size={16} color={tema.metin} />
            <Text style={styles.ikincilButonYazi}>Notu Kaydet</Text>
          </TouchableOpacity>
        </View>

        {hataMesaji ? (
          <Text style={[styles.hataYazi, { marginTop: 0 }]}>{hataMesaji}</Text>
        ) : null}
      </ScrollView>

      <View
        style={{
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: tema.sinir,
          gap: 8,
        }}
      >
        <TouchableOpacity
          style={[
            styles.anaButon,
            { marginTop: 0 },
            islemSuruyor && { opacity: 0.7 },
          ]}
          onPress={durumDegistir}
          disabled={islemSuruyor}
        >
          <Ionicons
            name={
              tamamlandiMi
                ? 'refresh-circle-outline'
                : 'checkmark-circle-outline'
            }
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {islemSuruyor
              ? 'İşleniyor...'
              : tamamlandiMi
              ? 'Tekrar Aç'
              : 'Tamamladım'}
          </Text>
        </TouchableOpacity>

        {olusturanBenMiyim ? (
          <TouchableOpacity
            style={[
              styles.ikincilButon,
              { borderColor: '#FF385C' },
              islemSuruyor && { opacity: 0.6 },
            ]}
            onPress={kartiSilOnayli}
            disabled={islemSuruyor}
          >
            <Ionicons name="trash-outline" size={16} color="#FF385C" />
            <Text style={[styles.ikincilButonYazi, { color: '#FF385C' }]}>
              Kartı Sil
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </BottomSheetKapsayici>
  );
}
