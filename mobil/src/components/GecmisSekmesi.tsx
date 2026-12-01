import React from 'react';
import { Text, View } from 'react-native';
import { styles } from '../styles';
import { HareketKaydi } from '../types';
import { saatBicimle } from '../utils/helpers';

interface GecmisSekmesiProps {
  hareketler: HareketKaydi[];
}

export function GecmisSekmesi({ hareketler }: GecmisSekmesiProps) {
  return (
    <>
      <Text style={styles.bolumBaslik}>Canlı Hareket ve Düzeltme Kayıtları</Text>
      {hareketler.map((h) => (
        <View key={h.id} style={styles.kart}>
          <View style={styles.kartUst}>
            <Text style={styles.kalipRozet}>
              {h.aksiyon_etiketi.toUpperCase()}
            </Text>
            <Text style={styles.panelEtiket}>
              {saatBicimle(h.olusturulma_tarihi)}
            </Text>
          </View>
          <Text style={styles.kartBaslik}>
            {h.aciklama_notu || h.aksiyon_etiketi}
          </Text>
          <Text style={styles.kartOzet}>
            Karşı onay durumu: {h.karsi_onay_durumu}
          </Text>
        </View>
      ))}
    </>
  );
}
