import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Tema } from '../theme';
import { GorunumModu } from '../types';

interface MerkezOrbProps {
  gorunumModu: GorunumModu;
  tema: Tema;
  bireyselBekleyenSayisi?: number;
  kurumsalBekleyenSayisi?: number;
  bireyselAcilVarMi?: boolean;
  kurumsalAcilVarMi?: boolean;
  onTekDokunus: () => void;
  onUzunBasma?: () => void;
}

export function MerkezOrb({
  gorunumModu,
  tema,
  bireyselBekleyenSayisi = 0,
  kurumsalBekleyenSayisi = 0,
  bireyselAcilVarMi = false,
  kurumsalAcilVarMi = false,
  onTekDokunus,
  onUzunBasma,
}: MerkezOrbProps) {
  const aktifBireyselMi = gorunumModu === 'bireysel';

  const karsiSinyalVarMi = aktifBireyselMi
    ? kurumsalBekleyenSayisi > 0 || kurumsalAcilVarMi
    : bireyselBekleyenSayisi > 0 || bireyselAcilVarMi;
  const karsiAcilMi = aktifBireyselMi ? kurumsalAcilVarMi : bireyselAcilVarMi;
  const karsiSayi = aktifBireyselMi
    ? kurumsalBekleyenSayisi
    : bireyselBekleyenSayisi;

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const basmaOlcek = useRef(new Animated.Value(1)).current;
  const nefesOlcek = useRef(new Animated.Value(1)).current;
  const nefesOpaklik = useRef(new Animated.Value(0.32)).current;
  const karsiNabizOpaklik = useRef(new Animated.Value(0.36)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefes = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nefesOlcek, {
            toValue: 1.13,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(nefesOlcek, {
            toValue: 1,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(nefesOpaklik, {
            toValue: 0.12,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(nefesOpaklik, {
            toValue: 0.34,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    nefes.start();
    return () => nefes.stop();
  }, [nefesOlcek, nefesOpaklik]);

  useEffect(() => {
    if (!karsiSinyalVarMi) {
      karsiNabizOpaklik.setValue(0.4);
      return;
    }
    const nabiz = Animated.loop(
      Animated.sequence([
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.92,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.34,
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    nabiz.start();
    return () => nabiz.stop();
  }, [karsiSinyalVarMi, karsiNabizOpaklik]);

  useEffect(() => {
    if (ilkRenderMi.current) {
      ilkRenderMi.current = false;
      return;
    }
    olcekAnim.setValue(0.86);
    Animated.spring(olcekAnim, {
      toValue: 1,
      friction: 5,
      tension: 185,
      useNativeDriver: true,
    }).start();
  }, [gorunumModu, olcekAnim]);

  const orbBasildi = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onTekDokunus();
  };

  const orbUzunBasildi = () => {
    if (!onUzunBasma) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    onUzunBasma();
  };

  const orbPressIn = () => {
    Animated.spring(basmaOlcek, {
      toValue: 0.91,
      speed: 32,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  const orbPressOut = () => {
    Animated.spring(basmaOlcek, {
      toValue: 1,
      speed: 22,
      bounciness: 9,
      useNativeDriver: true,
    }).start();
  };

  const aktifGolge = aktifBireyselMi ? '#D97706' : '#1D4ED8';
  const rozetMetni = (s: number) => (s > 9 ? '9+' : String(s));

  return (
    <View
      style={{
        marginTop: -24,
        alignItems: 'center',
        justifyContent: 'center',
        width: 68,
        height: 68,
        overflow: 'visible',
      }}
    >
      {/* Çift tonlu nefes alan hale */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 68,
          height: 68,
          borderRadius: 34,
          overflow: 'hidden',
          opacity: nefesOpaklik,
          transform: [{ scale: nefesOlcek }],
        }}
      >
        <ExpoLinearGradient
          colors={
            aktifBireyselMi
              ? ['#F59E0B', '#FBBF24', '#38BDF8']
              : ['#F59E0B', '#1D4ED8', '#38BDF8']
          }
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ width: 68, height: 68, borderRadius: 34 }}
        />
      </Animated.View>

      {/* İnce cam dış halka */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 64,
          height: 64,
          borderRadius: 32,
          borderWidth: 1.4,
          borderColor: tema.koyuMu
            ? 'rgba(255, 255, 255, 0.22)'
            : 'rgba(15, 23, 42, 0.14)',
        }}
      />

      <Animated.View
        style={{
          transform: [{ scale: olcekAnim }, { scale: basmaOlcek }],
          overflow: 'visible',
        }}
      >
        <Pressable
          onPress={orbBasildi}
          onLongPress={orbUzunBasildi}
          delayLongPress={360}
          onPressIn={orbPressIn}
          onPressOut={orbPressOut}
          accessibilityLabel="Mod değiştirici Merkez Orb"
          accessibilityHint="Tek dokunuşla Bireysel ve Kurumsal mod arası geçer, uzun basınca hızlı menü açılır"
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            overflow: 'hidden',
            backgroundColor: tema.koyuMu ? '#0F172A' : '#1E293B',
            shadowColor: aktifGolge,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.42,
            shadowRadius: 12,
            elevation: 12,
          }}
        >
          <Svg width={58} height={58} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="orbKureZemin" cx="50%" cy="32%" r="70%">
                <Stop
                  offset="0%"
                  stopColor={tema.koyuMu ? '#1E293B' : '#334155'}
                />
                <Stop offset="100%" stopColor="#090D16" />
              </RadialGradient>

              {/* Sol Yarı: Sıcak Kehribar-Altın 3D */}
              <LinearGradient id="solKehribar" x1="12%" y1="10%" x2="88%" y2="95%">
                <Stop offset="0%" stopColor="#FEF3C7" />
                <Stop offset="42%" stopColor="#F59E0B" />
                <Stop offset="100%" stopColor="#B45309" />
              </LinearGradient>

              {/* Sağ Yarı: Derin Safir-Buz Mavisi 3D */}
              <LinearGradient id="sagSafir" x1="12%" y1="10%" x2="88%" y2="95%">
                <Stop offset="0%" stopColor="#E0F2FE" />
                <Stop offset="44%" stopColor="#38BDF8" />
                <Stop offset="100%" stopColor="#1D4ED8" />
              </LinearGradient>

              {/* Üst cam yansıması */}
              <LinearGradient id="camParlama" x1="50%" y1="0%" x2="50%" y2="100%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.44" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>

              {/* Merkezde dikey çizgi olmadan temiz negatif boşlukla ayırma */}
              <ClipPath id="solYariKlip">
                <Rect x="0" y="0" width="48.2" height="100" />
              </ClipPath>
              <ClipPath id="sagYariKlip">
                <Rect x="51.8" y="0" width="48.2" height="100" />
              </ClipPath>
            </Defs>

            {/* Küre zemini */}
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbKureZemin)" />

            {/* Sol Yarı: Bireysel (yumuşak günlük omuz/yaka hatlı yarım silüet) */}
            <G
              clipPath="url(#solYariKlip)"
              opacity={aktifBireyselMi ? 1 : 0.42}
            >
              {/* Yumuşak yarım ortam parlaması */}
              <Ellipse
                cx="34"
                cy="48"
                rx="32"
                ry="38"
                fill="#F59E0B"
                opacity={aktifBireyselMi ? 0.22 : 0.08}
              />
              {/* Baş sol yarısı */}
              <Path
                d="M48.2 21 C38.5 21 32 27.8 32 36.2 C32 44.6 38.5 51.2 48.2 51.2 Z"
                fill="url(#solKehribar)"
              />
              {/* Yumuşak yuvarlak günlük omuz/yaka */}
              <Path
                d="M48.2 56.5 C34.5 56.5 22 65.5 19 80 C18.3 83.2 20.8 86 24.2 86 L48.2 86 Z"
                fill="url(#solKehribar)"
              />
            </G>

            {/* Sağ Yarı: Kurumsal (keskin ceket/yaka hatlı yarım silüet) */}
            <G
              clipPath="url(#sagYariKlip)"
              opacity={!aktifBireyselMi ? 1 : 0.42}
            >
              <Ellipse
                cx="66"
                cy="48"
                rx="32"
                ry="38"
                fill="#38BDF8"
                opacity={!aktifBireyselMi ? 0.22 : 0.08}
              />
              {/* Baş sağ yarısı */}
              <Path
                d="M51.8 21 C61.5 21 68 27.8 68 36.2 C68 44.6 61.5 51.2 51.8 51.2 Z"
                fill="url(#sagSafir)"
              />
              {/* Keskin ceket omuzu + yaka çentiği */}
              <Path
                d="M51.8 56.5 L57.5 67.5 L62.5 58.2 C72.2 60.6 79.2 68.8 81 80.2 C81.5 83.3 79.1 86 75.8 86 L51.8 86 Z"
                fill="url(#sagSafir)"
              />
            </G>

            {/* Üst cam specular highlight */}
            <Ellipse
              cx="50"
              cy="19"
              rx="28"
              ry="12"
              fill="url(#camParlama)"
            />
          </Svg>

          {/* Karşı taraf sinyal veriyorsa pasif yarı üzerinde yumuşak nabız parlaması */}
          {karsiSinyalVarMi ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: aktifBireyselMi ? 30 : 0,
                right: aktifBireyselMi ? 0 : 30,
                backgroundColor: aktifBireyselMi
                  ? 'rgba(56, 189, 248, 0.24)'
                  : 'rgba(245, 158, 11, 0.24)',
                opacity: karsiNabizOpaklik,
              }}
            />
          ) : null}

          {/* İç cam kenar parlaması */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 1,
              left: 1,
              right: 1,
              bottom: 1,
              borderRadius: 28,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.28)',
            }}
          />
        </Pressable>

        {/* Karşı dünyadan sinyal noktası / rozeti */}
        {bireyselBekleyenSayisi > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -2,
              left: -6,
              minWidth: 17,
              height: 17,
              paddingHorizontal: 4,
              borderRadius: 9,
              backgroundColor: bireyselAcilVarMi ? '#F43F5E' : '#D97706',
              borderWidth: 1.5,
              borderColor: tema.zemin,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: aktifBireyselMi ? 0.95 : karsiNabizOpaklik,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' }}>
              {rozetMetni(bireyselBekleyenSayisi)}
            </Text>
          </Animated.View>
        ) : null}

        {kurumsalBekleyenSayisi > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: -2,
              right: -6,
              minWidth: 17,
              height: 17,
              paddingHorizontal: 4,
              borderRadius: 9,
              backgroundColor: kurumsalAcilVarMi ? '#F43F5E' : '#1D4ED8',
              borderWidth: 1.5,
              borderColor: tema.zemin,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !aktifBireyselMi ? 0.95 : karsiNabizOpaklik,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' }}>
              {rozetMetni(kurumsalBekleyenSayisi)}
            </Text>
          </Animated.View>
        ) : null}

        {karsiSinyalVarMi && karsiSayi === 0 && karsiAcilMi ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 1,
              left: aktifBireyselMi ? undefined : -3,
              right: aktifBireyselMi ? -3 : undefined,
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: '#F43F5E',
              borderWidth: 1.5,
              borderColor: tema.zemin,
              opacity: karsiNabizOpaklik,
            }}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}
