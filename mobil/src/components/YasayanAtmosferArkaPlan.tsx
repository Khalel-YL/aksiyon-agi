import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Tema } from '../theme';
import { GorunumModu } from '../types';

interface YasayanAtmosferArkaPlanProps {
  tema: Tema;
}

interface AtmosferPaleti {
  mod: GorunumModu;
  koyuMu: boolean;
  ustKatman: [string, string, string];
  caprazKatman: [string, string, string];
}

function paletOlustur(tema: Tema): AtmosferPaleti {
  const bireyselMi = tema.mod === 'bireysel';
  if (tema.koyuMu) {
    return bireyselMi
      ? {
          mod: 'bireysel',
          koyuMu: true,
          ustKatman: [
            'rgba(244, 106, 132, 0.14)',
            'rgba(243, 198, 165, 0.05)',
            'rgba(12, 8, 13, 0)',
          ],
          caprazKatman: [
            'rgba(243, 198, 165, 0.08)',
            'rgba(244, 106, 132, 0.04)',
            'rgba(12, 8, 13, 0)',
          ],
        }
      : {
          mod: 'kurumsal',
          koyuMu: true,
          ustKatman: [
            'rgba(91, 124, 250, 0.16)',
            'rgba(148, 197, 255, 0.06)',
            'rgba(7, 11, 20, 0)',
          ],
          caprazKatman: [
            'rgba(148, 197, 255, 0.09)',
            'rgba(59, 91, 219, 0.04)',
            'rgba(7, 11, 20, 0)',
          ],
        };
  }

  return bireyselMi
    ? {
        mod: 'bireysel',
        koyuMu: false,
        ustKatman: [
          'rgba(244, 106, 132, 0.11)',
          'rgba(243, 198, 165, 0.07)',
          'rgba(250, 245, 246, 0)',
        ],
        caprazKatman: [
          'rgba(233, 184, 130, 0.10)',
          'rgba(244, 106, 132, 0.04)',
          'rgba(250, 245, 246, 0)',
        ],
      }
    : {
        mod: 'kurumsal',
        koyuMu: false,
        ustKatman: [
          'rgba(59, 91, 219, 0.10)',
          'rgba(148, 197, 255, 0.08)',
          'rgba(242, 246, 252, 0)',
        ],
        caprazKatman: [
          'rgba(203, 213, 225, 0.16)',
          'rgba(91, 124, 250, 0.05)',
          'rgba(242, 246, 252, 0)',
        ],
      };
}

/**
 * Ana ekranların arkasına keskin kenarsız LinearGradient ile ultra yumuşak
 * moda özel (Bireysel: Gül Altını/Şampanya, Kurumsal: Safir/Buz Gümüşü)
 * atmosfer ışığı yayan bileşen.
 */
export function YasayanAtmosferArkaPlan({ tema }: YasayanAtmosferArkaPlanProps) {
  const hedefPalet = paletOlustur(tema);
  const [aktifPalet, setAktifPalet] = useState<AtmosferPaleti>(hedefPalet);
  const [oncekiPalet, setOncekiPalet] = useState<AtmosferPaleti | null>(null);
  const gecisOpaklik = useRef(new Animated.Value(1)).current;
  const nefesFaz = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const nefes = Animated.loop(
      Animated.sequence([
        Animated.timing(nefesFaz, {
          toValue: 1,
          duration: 6400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(nefesFaz, {
          toValue: 0.45,
          duration: 6400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    nefes.start();
    return () => {
      nefes.stop();
    };
  }, [nefesFaz]);

  useEffect(() => {
    if (
      aktifPalet.mod === tema.mod &&
      aktifPalet.koyuMu === tema.koyuMu
    ) {
      return;
    }
    setOncekiPalet(aktifPalet);
    setAktifPalet(paletOlustur(tema));
    gecisOpaklik.setValue(0);
    Animated.timing(gecisOpaklik, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setOncekiPalet(null);
      }
    });
  }, [tema.mod, tema.koyuMu]);

  const katmanRender = (palet: AtmosferPaleti) => (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={palet.ustKatman}
        locations={[0, 0.46, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 0.92 }}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: nefesFaz }]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={palet.caprazKatman}
          locations={[0, 0.52, 1]}
          start={{ x: 0.9, y: 0.08 }}
          end={{ x: 0.1, y: 0.85 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {oncekiPalet ? katmanRender(oncekiPalet) : null}
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: gecisOpaklik }]}
        pointerEvents="none"
      >
        {katmanRender(aktifPalet)}
      </Animated.View>
    </View>
  );
}
