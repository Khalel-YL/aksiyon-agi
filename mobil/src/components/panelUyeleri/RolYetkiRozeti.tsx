import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  ozelYetkiFarkiVarMi,
  rolRozetStiliGetir,
} from '../../config/panelYetkiMatrisi';
import { Tema } from '../../theme';
import { OzelYetkilerHaritasi } from '../../types';

interface RolYetkiRozetiProps {
  rol: string;
  ozelYetkiler?: OzelYetkilerHaritasi | null;
  tema: Tema;
  kompakt?: boolean;
  onPress?: () => void;
  testID?: string;
}

export function RolYetkiRozeti({
  rol,
  ozelYetkiler,
  tema,
  kompakt = false,
  onPress,
  testID,
}: RolYetkiRozetiProps) {
  const bilgi = rolRozetStiliGetir(rol, tema.koyuMu);
  const ozellestirildi = ozelYetkiFarkiVarMi(rol, ozelYetkiler);

  const icerik = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: kompakt ? 4 : 5,
        paddingHorizontal: kompakt ? 8 : 10,
        paddingVertical: kompakt ? 4 : 5,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: bilgi.stil.kenarlik,
        backgroundColor: bilgi.stil.arkaPlan,
      }}
    >
      <Ionicons
        name={bilgi.ikon}
        size={kompakt ? 12 : 13.5}
        color={bilgi.stil.yazi}
      />
      <Text
        numberOfLines={1}
        style={{
          fontSize: kompakt ? 11 : 12,
          fontWeight: '700',
          color: bilgi.stil.yazi,
        }}
      >
        {kompakt ? bilgi.kisaEtiket : bilgi.etiket}
      </Text>
      {ozellestirildi ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 3,
            marginLeft: 1,
          }}
        >
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: tema.vurgu,
            }}
          />
          {!kompakt ? (
            <Text
              style={{
                fontSize: 10,
                fontWeight: '800',
                color: tema.vurgu,
              }}
            >
              Özel
            </Text>
          ) : null}
        </View>
      ) : null}
      {onPress ? (
        <Ionicons
          name="information-circle-outline"
          size={kompakt ? 12 : 13.5}
          color={bilgi.stil.yazi}
        />
      ) : null}
    </View>
  );

  if (!onPress) return icerik;

  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.78}
      onPress={(e) => {
        e.stopPropagation?.();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${bilgi.etiket} yetki içeriğini gör`}
    >
      {icerik}
    </TouchableOpacity>
  );
}
