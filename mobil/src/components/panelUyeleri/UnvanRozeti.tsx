import React from 'react';
import { Text, View } from 'react-native';
import { PanelUnvanBilgisi, UNVAN_RENK_PALETI, UnvanRengi } from '../../types';

interface UnvanRozetiProps {
  bilgi?: PanelUnvanBilgisi | null;
  kompakt?: boolean;
}

export function UnvanRozeti({ bilgi, kompakt = false }: UnvanRozetiProps) {
  const unvan = bilgi?.unvan?.trim();
  if (!unvan) return null;

  const renkAnahtari: UnvanRengi =
    bilgi?.renk && bilgi.renk in UNVAN_RENK_PALETI ? bilgi.renk : 'slate';
  const palet = UNVAN_RENK_PALETI[renkAnahtari];

  return (
    <View
      style={{
        paddingHorizontal: kompakt ? 6 : 8,
        paddingVertical: kompakt ? 1.5 : 2.5,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: palet.kenarlik,
        backgroundColor: palet.arkaPlan,
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          fontSize: kompakt ? 9.5 : 10.5,
          fontWeight: '700',
          color: palet.yazi,
        }}
      >
        {unvan}
      </Text>
    </View>
  );
}
