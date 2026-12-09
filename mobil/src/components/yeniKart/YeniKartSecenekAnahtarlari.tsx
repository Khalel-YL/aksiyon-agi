import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Tema } from '../../theme';

interface AnahtarKartProps {
  ikon: keyof typeof Ionicons.glyphMap;
  baslik: string;
  altMetin: string;
  aktif: boolean;
  onToggle: () => void;
  tema: Tema;
}

function AnahtarSatiri({
  ikon,
  baslik,
  altMetin,
  aktif,
  onToggle,
  tema,
}: AnahtarKartProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.84}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onToggle();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 13,
        paddingVertical: 11,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: aktif ? tema.vurgu : tema.sinir,
        backgroundColor: aktif ? tema.vurguYumusak : tema.ikincilYuzey,
        marginBottom: 10,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
        <Ionicons
          name={ikon}
          size={18}
          color={aktif ? tema.vurgu : tema.ikincilMetin}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: '700', color: tema.metin }}>
            {baslik}
          </Text>
          <Text style={{ fontSize: 11.5, color: tema.solukMetin }}>
            {altMetin}
          </Text>
        </View>
      </View>
      <View
        style={{
          width: 44,
          height: 24,
          borderRadius: 999,
          padding: 2,
          backgroundColor: aktif ? tema.vurgu : tema.sinir,
          justifyContent: 'center',
          alignItems: aktif ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: '#FFFFFF',
          }}
        />
      </View>
    </TouchableOpacity>
  );
}

interface YeniKartSecenekAnahtarlariProps {
  duyuruGoster: boolean;
  duyuruAktifMi: boolean;
  onDuyuruToggle: () => void;
  gorselZorunluGoster: boolean;
  gorselZorunlu: boolean;
  onGorselZorunluToggle: () => void;
  tema: Tema;
}

export function YeniKartSecenekAnahtarlari({
  duyuruGoster,
  duyuruAktifMi,
  onDuyuruToggle,
  gorselZorunluGoster,
  gorselZorunlu,
  onGorselZorunluToggle,
  tema,
}: YeniKartSecenekAnahtarlariProps) {
  return (
    <>
      {duyuruGoster ? (
        <AnahtarSatiri
          ikon={duyuruAktifMi ? 'megaphone' : 'megaphone-outline'}
          baslik="Sadece bilgilendirme (Gördüm yeterli)"
          altMetin="Onay beklemez; karşı taraf “Gördüm” deyince kapanır"
          aktif={duyuruAktifMi}
          onToggle={onDuyuruToggle}
          tema={tema}
        />
      ) : null}
      {gorselZorunluGoster ? (
        <AnahtarSatiri
          ikon={gorselZorunlu ? 'camera' : 'camera-outline'}
          baslik="Kapanışta görsel zorunlu"
          altMetin="Kanıt fotoğrafı yüklenmeden onaya gönderilemez"
          aktif={gorselZorunlu}
          onToggle={onGorselZorunluToggle}
          tema={tema}
        />
      ) : null}
    </>
  );
}
