import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject, useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

export const ONBOARDING_TAMAM_ANAHTARI = 'aksiyon_agi_onboarding_tamam_v1';

interface OnboardingAdim {
  baslik: string;
  aciklama: string;
  ikon: keyof typeof Ionicons.glyphMap;
  vurguRenk: string;
}

const ADIMLAR: OnboardingAdim[] = [
  {
    baslik: 'Tek Kimlik, İki Dünya',
    aciklama:
      'Alttaki Orb ile Bireysel ve Kurumsal arasında tek dokunuşla geçiş yapın. Tek telefon numaranız tüm alanlarınızda geçerlidir.',
    ikon: 'planet-outline',
    vurguRenk: '#FF2E63',
  },
  {
    baslik: 'Sıfır Sohbet, Net Aksiyon',
    aciklama:
      'Karşı onaylı, gerekçeli itirazlı ve kayıtlı aksiyon kartlarıyla mesaj kalabalığı olmadan net takip yapın.',
    ikon: 'layers-outline',
    vurguRenk: '#2563EB',
  },
  {
    baslik: 'Çemberin & İzole Paneller',
    aciklama:
      'Bireyselde kişi ve grup gizliliğinizi koruyun, kurumsalda ekip ve müşterilerinizi güvenle yönetin.',
    ikon: 'shield-checkmark-outline',
    vurguRenk: '#059669',
  },
];

interface OnboardingModaliProps {
  acikMi: boolean;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  onKapat: () => void;
}

export function OnboardingModali({
  acikMi,
  tema,
  styles,
  blurTargetRef,
  onKapat,
}: OnboardingModaliProps) {
  const [adimIndeksi, setAdimIndeksi] = useState(0);

  useEffect(() => {
    if (acikMi) {
      setAdimIndeksi(0);
    }
  }, [acikMi]);

  const tamamlaVeKapat = () => {
    void AsyncStorage.setItem(ONBOARDING_TAMAM_ANAHTARI, '1').catch((e) => {
      console.warn('[OnboardingModali] Tercih kaydedilemedi:', e);
    });
    onKapat();
  };

  const sonrakiAdim = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (adimIndeksi < ADIMLAR.length - 1) {
      setAdimIndeksi((onceki) => onceki + 1);
    } else {
      tamamlaVeKapat();
    }
  };

  const aktifAdim = ADIMLAR[adimIndeksi] ?? ADIMLAR[0];
  const sonAdimMi = adimIndeksi === ADIMLAR.length - 1;

  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={tamamlaVeKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {ADIMLAR.map((_, indeks) => {
            const seciliMi = indeks === adimIndeksi;
            return (
              <View
                key={`onb-nokta-${indeks}`}
                style={{
                  width: seciliMi ? 20 : 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: seciliMi ? aktifAdim.vurguRenk : tema.sinir,
                }}
              />
            );
          })}
        </View>

        <TouchableOpacity
          onPress={tamamlaVeKapat}
          activeOpacity={0.75}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1,
            borderColor: tema.sinir,
          }}
        >
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: '600',
              color: tema.ikincilMetin,
            }}
          >
            Atla
          </Text>
        </TouchableOpacity>
      </View>

      <View
        style={{
          alignItems: 'center',
          paddingVertical: 14,
          paddingHorizontal: 8,
          gap: 14,
        }}
      >
        <View
          style={{
            width: 68,
            height: 68,
            borderRadius: 34,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tema.ikincilYuzey,
            borderWidth: 1.5,
            borderColor: aktifAdim.vurguRenk,
          }}
        >
          <Ionicons
            name={aktifAdim.ikon}
            size={32}
            color={aktifAdim.vurguRenk}
          />
        </View>

        <Text
          style={{
            fontSize: 20,
            fontWeight: '800',
            color: tema.metin,
            textAlign: 'center',
            letterSpacing: -0.3,
          }}
        >
          {aktifAdim.baslik}
        </Text>

        <Text
          style={{
            fontSize: 14,
            lineHeight: 21,
            color: tema.ikincilMetin,
            textAlign: 'center',
            paddingHorizontal: 6,
          }}
        >
          {aktifAdim.aciklama}
        </Text>
      </View>

      <View style={{ marginTop: 18, marginBottom: 8 }}>
        <TouchableOpacity
          onPress={sonrakiAdim}
          activeOpacity={0.85}
          style={[
            styles.monokromHapButon,
            {
              alignSelf: 'stretch',
              paddingVertical: 14,
              borderRadius: 999,
            },
          ]}
        >
          <Text
            style={[
              styles.monokromHapButonYazi,
              { fontSize: 15, fontWeight: '700' },
            ]}
          >
            {sonAdimMi ? 'Başla' : 'İleri'}
          </Text>
          <Ionicons
            name={sonAdimMi ? 'checkmark' : 'arrow-forward'}
            size={17}
            color={tema.monokromButonYazi}
          />
        </TouchableOpacity>
      </View>
    </BottomSheetKapsayici>
  );
}
