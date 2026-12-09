import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Tema } from '../../theme';
import { KartSablonu } from '../../types';

interface SablonlarimSeridiProps {
  sablonlar: KartSablonu[];
  seciliSablonId: string | null;
  onSablonSec: (sablon: KartSablonu) => void;
  onSablonSil: (sablonId: string) => void;
  tema: Tema;
}

export function SablonlarimSeridi({
  sablonlar,
  seciliSablonId,
  onSablonSec,
  onSablonSil,
  tema,
}: SablonlarimSeridiProps) {
  if (!sablonlar || sablonlar.length === 0) return null;

  const silOnayiSor = (s: KartSablonu) => {
    Alert.alert(
      'Şablonu Sil',
      `"${s.ad}" şablonunu silmek istiyor musunuz?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => onSablonSil(s.id),
        },
      ]
    );
  };

  return (
    <View style={{ marginBottom: 10, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Ionicons name="flash-outline" size={14} color={tema.vurgu} />
        <Text style={{ fontSize: 12, fontWeight: '700', color: tema.ikincilMetin }}>
          Şablonlarım
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        contentContainerStyle={{ gap: 7, paddingRight: 8 }}
      >
        {sablonlar.map((s) => {
          const aktif = seciliSablonId === s.id;
          return (
            <View
              key={s.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderRadius: 999,
                borderWidth: 1,
                borderColor: aktif ? tema.vurgu : tema.sinir,
                backgroundColor: aktif ? tema.vurguYumusak : tema.ikincilYuzey,
                paddingLeft: 11,
                paddingRight: 7,
                paddingVertical: 6,
                gap: 6,
              }}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSablonSec(s);
                }}
                onLongPress={() => silOnayiSor(s)}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: aktif ? tema.vurgu : tema.metin,
                  }}
                >
                  {s.ad}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                onPress={() => silOnayiSor(s)}
              >
                <Ionicons name="close-circle" size={14} color={tema.solukMetin} />
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
