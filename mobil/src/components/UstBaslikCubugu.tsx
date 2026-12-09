import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { KullaniciKaydi } from '../types';
import { basHarfleriBul } from '../utils/helpers';

interface UstBaslikCubuguProps {
  kullanici: KullaniciKaydi | null;
  aktifSekme: string;
  sekmeBasligi: string;
  altBaslikMetni: string;
  akisAramaAcik: boolean;
  akisAramaMetni: string;
  tema: Tema;
  styles: UygulamaStilleri;
  onGecmistenGeriDon: () => void;
  onAramaAcKapa: () => void;
  onHesapAc: () => void;
}

export function UstBaslikCubugu({
  kullanici,
  aktifSekme,
  sekmeBasligi,
  altBaslikMetni,
  akisAramaAcik,
  akisAramaMetni,
  tema,
  styles,
  onGecmistenGeriDon,
  onAramaAcKapa,
  onHesapAc,
}: UstBaslikCubuguProps) {
  const aramaVurgulu = akisAramaAcik || akisAramaMetni.trim().length > 0;
  return (
    <View style={styles.ustBar}>
      <View
        style={[
          styles.ustSol,
          { flexDirection: 'row', alignItems: 'center', gap: 10 },
        ]}
      >
        {kullanici && aktifSekme === 'gecmis' ? (
          <TouchableOpacity
            style={styles.avatarButon}
            activeOpacity={0.8}
            onPress={onGecmistenGeriDon}
          >
            <Ionicons name="chevron-back" size={18} color={tema.metin} />
          </TouchableOpacity>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.ekranBaslik} numberOfLines={1}>
            {sekmeBasligi}
          </Text>
          <View style={styles.modAltSatir}>
            <View style={styles.modNokta} />
            <Text style={styles.modAltYazi} numberOfLines={1}>
              {altBaslikMetni}
            </Text>
          </View>
        </View>
      </View>

      {kullanici ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          {aktifSekme === 'gelenler' ? (
            <TouchableOpacity
              style={[
                styles.avatarButon,
                aramaVurgulu && { borderColor: tema.vurgu },
              ]}
              activeOpacity={0.8}
              onPress={onAramaAcKapa}
            >
              <Ionicons
                name="search-outline"
                size={17}
                color={aramaVurgulu ? tema.vurgu : tema.metin}
              />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={[
              styles.avatarButon,
              {
                backgroundColor: tema.vurguYumusak,
                borderColor: tema.vurgu,
              },
            ]}
            activeOpacity={0.8}
            onPress={onHesapAc}
          >
            <Text style={[styles.avatarYazi, { color: tema.metin }]}>
              {basHarfleriBul(kullanici.ad_soyad)}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
