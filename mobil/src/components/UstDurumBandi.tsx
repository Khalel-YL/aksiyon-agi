import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { Tema } from '../theme';

interface UstDurumBandiProps {
  saltOkunurDenetimMi: boolean;
  cevrimdisiMi: boolean;
  bekleyenKuyrukSayisi: number;
  tema: Tema;
}

export function UstDurumBandi({
  saltOkunurDenetimMi,
  cevrimdisiMi,
  bekleyenKuyrukSayisi,
  tema,
}: UstDurumBandiProps) {
  if (!saltOkunurDenetimMi && !cevrimdisiMi && bekleyenKuyrukSayisi === 0) {
    return null;
  }

  return (
    <>
      {saltOkunurDenetimMi ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            alignSelf: 'flex-start',
            paddingHorizontal: 11,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: tema.uyariYumusak,
            marginBottom: 10,
          }}
        >
          <Ionicons name="eye-outline" size={14} color={tema.uyari} />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: tema.uyari,
            }}
          >
            Salt-Okunur Denetim
          </Text>
        </View>
      ) : null}

      {cevrimdisiMi || bekleyenKuyrukSayisi > 0 ? (
        <View
          style={{
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.uyari,
            backgroundColor: tema.uyariYumusak,
            marginBottom: 10,
          }}
        >
          <Ionicons
            name={
              cevrimdisiMi
                ? 'cloud-offline-outline'
                : 'cloud-upload-outline'
            }
            size={14}
            color={tema.uyari}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: tema.uyari,
            }}
          >
            {cevrimdisiMi && bekleyenKuyrukSayisi > 0
              ? `Çevrimdışı · ${bekleyenKuyrukSayisi} işlem kuyrukta`
              : cevrimdisiMi
              ? 'Çevrimdışı · Bağlantı bekleniyor'
              : `Senkronize ediliyor · ${bekleyenKuyrukSayisi} işlem kuyrukta`}
          </Text>
        </View>
      ) : null}
    </>
  );
}
