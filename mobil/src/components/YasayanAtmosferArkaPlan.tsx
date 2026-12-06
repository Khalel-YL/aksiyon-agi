import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Tema } from '../theme';

interface YasayanAtmosferArkaPlanProps {
  tema: Tema;
}

interface AuraPaleti {
  renk1: string;
  renk2: string;
  renk3: string;
  koyuMu: boolean;
}

/**
 * Ana ekranların en arkasına yerleşen, saf Animated (useNativeDriver: true)
 * tabanlı 3 katmanlı yaşayan ortam ışığı bileşeni.
 */
export function YasayanAtmosferArkaPlan({ tema }: YasayanAtmosferArkaPlanProps) {
  const [aktifPalet, setAktifPalet] = useState<AuraPaleti>({
    renk1: tema.ortamIsik1,
    renk2: tema.ortamIsik2,
    renk3: tema.ortamIsik3,
    koyuMu: tema.koyuMu,
  });
  const [oncekiPalet, setOncekiPalet] = useState<AuraPaleti | null>(null);
  const gecisOpaklik = useRef(new Animated.Value(1)).current;

  const aura1Faz = useRef(new Animated.Value(0)).current;
  const aura2Faz = useRef(new Animated.Value(0)).current;
  const aura3Faz = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const dongu1 = Animated.loop(
      Animated.sequence([
        Animated.timing(aura1Faz, {
          toValue: 1,
          duration: 9600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(aura1Faz, {
          toValue: 0,
          duration: 9600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const dongu2 = Animated.loop(
      Animated.sequence([
        Animated.timing(aura2Faz, {
          toValue: 1,
          duration: 11800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(aura2Faz, {
          toValue: 0,
          duration: 11800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const dongu3 = Animated.loop(
      Animated.sequence([
        Animated.timing(aura3Faz, {
          toValue: 1,
          duration: 13600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(aura3Faz, {
          toValue: 0,
          duration: 13600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    dongu1.start();
    dongu2.start();
    dongu3.start();

    return () => {
      dongu1.stop();
      dongu2.stop();
      dongu3.stop();
    };
  }, [aura1Faz, aura2Faz, aura3Faz]);

  useEffect(() => {
    if (
      aktifPalet.renk1 === tema.ortamIsik1 &&
      aktifPalet.renk2 === tema.ortamIsik2 &&
      aktifPalet.renk3 === tema.ortamIsik3 &&
      aktifPalet.koyuMu === tema.koyuMu
    ) {
      return;
    }
    setOncekiPalet(aktifPalet);
    setAktifPalet({
      renk1: tema.ortamIsik1,
      renk2: tema.ortamIsik2,
      renk3: tema.ortamIsik3,
      koyuMu: tema.koyuMu,
    });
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
  }, [tema.ortamIsik1, tema.ortamIsik2, tema.ortamIsik3, tema.koyuMu]);

  const aura1Transform = [
    {
      translateX: aura1Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [-18, 22],
      }),
    },
    {
      translateY: aura1Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [-12, 20],
      }),
    },
    {
      scale: aura1Faz.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.96, 1.08, 0.98],
      }),
    },
  ];

  const aura2Transform = [
    {
      translateX: aura2Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [20, -24],
      }),
    },
    {
      translateY: aura2Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [14, -18],
      }),
    },
    {
      scale: aura2Faz.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [1.04, 0.94, 1.06],
      }),
    },
  ];

  const aura3Transform = [
    {
      translateX: aura3Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [-14, 18],
      }),
    },
    {
      translateY: aura3Faz.interpolate({
        inputRange: [0, 1],
        outputRange: [18, -16],
      }),
    },
    {
      scale: aura3Faz.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.95, 1.09, 0.97],
      }),
    },
  ];

  const katmanRender = (palet: AuraPaleti) => {
    const anaOpaklik = palet.koyuMu ? 0.13 : 0.11;
    const ikincilOpaklik = palet.koyuMu ? 0.1 : 0.09;
    const altOpaklik = palet.koyuMu ? 0.11 : 0.08;

    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Üst-Sağ Ana Aura */}
        <Animated.View
          style={[
            stiller.kureAna,
            {
              backgroundColor: palet.renk1,
              opacity: anaOpaklik,
              transform: aura1Transform,
            },
          ]}
        />
        {/* Orta-Sol Sıcak/Buz İkincil Aura */}
        <Animated.View
          style={[
            stiller.kureIkincil,
            {
              backgroundColor: palet.renk2,
              opacity: ikincilOpaklik,
              transform: aura2Transform,
            },
          ]}
        />
        {/* Alt-Sağ Derinlik Aurası */}
        <Animated.View
          style={[
            stiller.kureAlt,
            {
              backgroundColor: palet.renk3,
              opacity: altOpaklik,
              transform: aura3Transform,
            },
          ]}
        />
      </View>
    );
  };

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

const stiller = StyleSheet.create({
  kureAna: {
    position: 'absolute',
    top: -110,
    right: -95,
    width: 340,
    height: 340,
    borderRadius: 170,
  },
  kureIkincil: {
    position: 'absolute',
    top: '30%',
    left: -130,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  kureAlt: {
    position: 'absolute',
    bottom: -110,
    right: -70,
    width: 330,
    height: 330,
    borderRadius: 165,
  },
});
