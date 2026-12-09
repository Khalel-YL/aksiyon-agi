import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import Svg, {
  Circle,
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
  const koyuMu = tema.koyuMu;

  const karsiSinyalVarMi = aktifBireyselMi
    ? kurumsalBekleyenSayisi > 0 || kurumsalAcilVarMi
    : bireyselBekleyenSayisi > 0 || bireyselAcilVarMi;
  const karsiAcilMi = aktifBireyselMi ? kurumsalAcilVarMi : bireyselAcilVarMi;
  const karsiSayi = aktifBireyselMi
    ? kurumsalBekleyenSayisi
    : bireyselBekleyenSayisi;

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const basmaOlcek = useRef(new Animated.Value(1)).current;
  const haleOlcek = useRef(new Animated.Value(0.97)).current;
  const haleOpaklik = useRef(new Animated.Value(0.72)).current;
  const karsiNabizOpaklik = useRef(new Animated.Value(0.42)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefes = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(haleOlcek, {
            toValue: 1.045,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haleOlcek, {
            toValue: 0.97,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(haleOpaklik, {
            toValue: 1,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haleOpaklik, {
            toValue: 0.65,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );
    nefes.start();
    return () => nefes.stop();
  }, [haleOlcek, haleOpaklik]);

  useEffect(() => {
    if (!karsiSinyalVarMi) {
      karsiNabizOpaklik.setValue(0.42);
      return;
    }
    const nabiz = Animated.loop(
      Animated.sequence([
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.96,
          duration: 1050,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.35,
          duration: 1050,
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
    olcekAnim.setValue(0.88);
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

  const rozetMetni = (s: number) => (s > 9 ? '9+' : String(s));

  return (
    <View
      style={{
        marginTop: -26,
        alignItems: 'center',
        justifyContent: 'center',
        width: 78,
        height: 78,
        overflow: 'visible',
      }}
    >
      {/* Yumuşak, pürüzsüz, nefes alan çift tonlu ambient hale (noktacık yok) */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 78,
          height: 78,
          opacity: haleOpaklik,
          transform: [{ scale: haleOlcek }],
        }}
      >
        <Svg width={78} height={78} viewBox="0 0 78 78">
          <Defs>
            <RadialGradient id="solAmbientHale" cx="34%" cy="50%" r="55%">
              <Stop
                offset="52%"
                stopColor="#F472B6"
                stopOpacity={aktifBireyselMi ? (koyuMu ? 0.34 : 0.24) : 0.1}
              />
              <Stop offset="100%" stopColor="#F472B6" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="sagAmbientHale" cx="66%" cy="50%" r="55%">
              <Stop
                offset="52%"
                stopColor="#38BDF8"
                stopOpacity={!aktifBireyselMi ? (koyuMu ? 0.34 : 0.24) : 0.1}
              />
              <Stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="ciftTonYay" x1="0%" y1="50%" x2="100%" y2="50%">
              <Stop offset="0%" stopColor="#F472B6" stopOpacity={koyuMu ? 0.85 : 0.7} />
              <Stop offset="48%" stopColor="#FBCFE8" stopOpacity={koyuMu ? 0.45 : 0.35} />
              <Stop offset="52%" stopColor="#BAE6FD" stopOpacity={koyuMu ? 0.45 : 0.35} />
              <Stop offset="100%" stopColor="#38BDF8" stopOpacity={koyuMu ? 0.85 : 0.7} />
            </LinearGradient>
          </Defs>

          <Circle cx="36" cy="39" r="36" fill="url(#solAmbientHale)" />
          <Circle cx="42" cy="39" r="36" fill="url(#sagAmbientHale)" />

          <Circle
            cx="39"
            cy="39"
            r="32.2"
            fill="none"
            stroke="url(#ciftTonYay)"
            strokeWidth={1.6}
          />
        </Svg>
      </Animated.View>

      {/* Karşı dünyada bekleyen varsa pasif yarının dış yayında nabız */}
      {karsiSinyalVarMi ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 78,
            height: 78,
            opacity: karsiNabizOpaklik,
          }}
        >
          <Svg width={78} height={78} viewBox="0 0 78 78">
            <Path
              d={
                aktifBireyselMi
                  ? 'M 39 5.5 A 33.5 33.5 0 0 1 39 72.5'
                  : 'M 39 5.5 A 33.5 33.5 0 0 0 39 72.5'
              }
              fill="none"
              stroke={aktifBireyselMi ? '#38BDF8' : '#F472B6'}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      ) : null}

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
            backgroundColor: koyuMu ? '#0D1220' : '#FFFFFF',
            borderWidth: 1.2,
            borderColor: koyuMu
              ? 'rgba(255, 255, 255, 0.16)'
              : 'rgba(15, 23, 42, 0.08)',
            shadowColor: aktifBireyselMi ? '#BE185D' : '#1D4ED8',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: koyuMu ? 0.34 : 0.14,
            shadowRadius: 8,
            elevation: 6,
          }}
        >
          <Svg width={58} height={58} viewBox="0 0 100 100">
            <Defs>
              {/* Küre Zemini: Açıkta inci-kristal cam, koyuda derin safir-gece */}
              <RadialGradient id="orbZemin" cx="46%" cy="28%" r="74%">
                <Stop offset="0%" stopColor={koyuMu ? '#1C2438' : '#FFFFFF'} />
                <Stop offset="58%" stopColor={koyuMu ? '#131A2B' : '#F5F0F6'} />
                <Stop offset="100%" stopColor={koyuMu ? '#0D1220' : '#EDF3FA'} />
              </RadialGradient>

              {/* Alt derinlik gölgesi */}
              <LinearGradient id="altDerinlik" x1="50%" y1="68%" x2="50%" y2="100%">
                <Stop offset="0%" stopColor="#000000" stopOpacity="0" />
                <Stop
                  offset="100%"
                  stopColor={koyuMu ? '#040711' : '#94A3B8'}
                  stopOpacity={koyuMu ? 0.42 : 0.16}
                />
              </LinearGradient>

              {/* Sol Yarı 3D Pudra-Gül Hacim Gradyanı */}
              <RadialGradient id="solPudra3D" cx="35%" cy="28%" r="72%">
                <Stop offset="0%" stopColor={koyuMu ? '#FCE7F3' : '#F48FB6'} />
                <Stop offset="48%" stopColor={koyuMu ? '#F472B6' : '#CE3976'} />
                <Stop offset="100%" stopColor={koyuMu ? '#BE185D' : '#88134A'} />
              </RadialGradient>

              {/* Sağ Yarı 3D Safir Ceket Hacim Gradyanı */}
              <RadialGradient id="sagCeket3D" cx="62%" cy="28%" r="74%">
                <Stop offset="0%" stopColor={koyuMu ? '#93C5FD' : '#3B82F6'} />
                <Stop offset="52%" stopColor={koyuMu ? '#2563EB' : '#1D4ED8'} />
                <Stop offset="100%" stopColor={koyuMu ? '#1E3A8A' : '#0F2557'} />
              </RadialGradient>

              {/* Üst cam yansıması */}
              <LinearGradient id="camParlama" x1="50%" y1="0%" x2="50%" y2="100%">
                <Stop
                  offset="0%"
                  stopColor="#FFFFFF"
                  stopOpacity={koyuMu ? 0.34 : 0.78}
                />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>

              {/* Ortadan dikey çizgi olmadan temiz negatif boşluk */}
              <ClipPath id="solYariKlip">
                <Rect x="0" y="0" width="48.2" height="100" />
              </ClipPath>
              <ClipPath id="sagYariKlip">
                <Rect x="51.8" y="0" width="48.2" height="100" />
              </ClipPath>
            </Defs>

            {/* Küre arka planı */}
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbZemin)" />

            {/* SOL YARI: Bireysel — 3D Pudra-Gül İnsan Silüeti */}
            <G
              clipPath="url(#solYariKlip)"
              opacity={aktifBireyselMi ? 1 : 0.52}
            >
              <Ellipse
                cx="34"
                cy="50"
                rx="30"
                ry="36"
                fill="#F472B6"
                opacity={aktifBireyselMi ? (koyuMu ? 0.16 : 0.11) : 0.04}
              />
              {/* Baş sol yarısı */}
              <Path
                d="M48.2 20.5 C38.4 20.5 31.8 27.4 31.8 35.8 C31.8 44.2 38.4 50.8 48.2 50.8 Z"
                fill="url(#solPudra3D)"
              />
              {/* Baş üst rim light */}
              <Path
                d="M48.2 21.3 C40.8 21.3 35.2 25.4 33.4 31.4"
                fill="none"
                stroke="#FCE7F3"
                strokeOpacity={koyuMu ? 0.6 : 0.45}
                strokeWidth={1.3}
                strokeLinecap="round"
              />
              {/* Yumuşak günlük omuz */}
              <Path
                d="M48.2 56.2 C34.5 56.2 21.8 65.2 18.8 79.8 C18.1 83.2 20.6 86 24.1 86 L48.2 86 Z"
                fill="url(#solPudra3D)"
              />
              {/* Omuz rim light */}
              <Path
                d="M48.2 57.0 C37.2 57.0 27.6 62.6 22.8 71.2"
                fill="none"
                stroke="#FCE7F3"
                strokeOpacity={koyuMu ? 0.5 : 0.35}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
            </G>

            {/* SAĞ YARI: Kurumsal — 3D Ceket + Yaka (Lapel) + Yarım Kravat (Yaka Kartı YOK) */}
            <G
              clipPath="url(#sagYariKlip)"
              opacity={!aktifBireyselMi ? 1 : 0.52}
            >
              <Ellipse
                cx="66"
                cy="50"
                rx="30"
                ry="36"
                fill="#38BDF8"
                opacity={!aktifBireyselMi ? (koyuMu ? 0.16 : 0.1) : 0.04}
              />
              {/* Baş sağ yarısı */}
              <Path
                d="M51.8 20.5 C61.6 20.5 68.2 27.4 68.2 35.8 C68.2 44.2 61.6 50.8 51.8 50.8 Z"
                fill="url(#sagCeket3D)"
              />
              {/* Baş üst rim light */}
              <Path
                d="M51.8 21.3 C59.2 21.3 64.8 25.4 66.6 31.4"
                fill="none"
                stroke={koyuMu ? '#E0F2FE' : '#93C5FD'}
                strokeOpacity={koyuMu ? 0.65 : 0.55}
                strokeWidth={1.3}
                strokeLinecap="round"
              />
              {/* Keskin ceket gövdesi */}
              <Path
                d="M51.8 56.2 L62.8 58.0 C72.6 60.4 79.4 68.6 81.2 80.0 C81.7 83.2 79.2 86 75.8 86 L51.8 86 Z"
                fill="url(#sagCeket3D)"
              />
              {/* Omuz rim light */}
              <Path
                d="M58.5 57.6 C68.0 59.6 74.8 64.8 78.4 72.2"
                fill="none"
                stroke={koyuMu ? '#BAE6FD' : '#93C5FD'}
                strokeOpacity={koyuMu ? 0.55 : 0.42}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
              {/* Yarım kravat — yüksek kontrast derin lacivert */}
              <Path
                d="M51.8 56.2 L55.8 56.2 L54.8 61.5 L57.2 74.8 L51.8 81.6 Z"
                fill={koyuMu ? '#091534' : '#0B1D48'}
                stroke={koyuMu ? '#7DD3FC' : '#3B82F6'}
                strokeWidth={0.75}
                strokeLinejoin="round"
              />
              {/* Ceket yakası (lapel) — derin lacivert dolgu + parlak safir kenar vurgusu */}
              <Path
                d="M55.8 56.2 L64.8 58.6 L59.6 72.2 L55.2 66.0 Z"
                fill={koyuMu ? '#091534' : '#0F2557'}
                stroke={koyuMu ? '#BAE6FD' : '#60A5FA'}
                strokeWidth={1.15}
                strokeLinejoin="round"
              />
            </G>

            {/* Alt derinlik gölgesi ve üst cam specular highlight */}
            <Rect x="0" y="68" width="100" height="32" fill="url(#altDerinlik)" />
            <Ellipse
              cx="48"
              cy="17"
              rx="28"
              ry="11"
              fill="url(#camParlama)"
            />
          </Svg>

          {/* Karşı taraf sinyal veriyorsa pasif yarı üzerinde yumuşak nabız */}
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
                  ? 'rgba(56, 189, 248, 0.2)'
                  : 'rgba(244, 114, 182, 0.2)',
                opacity: karsiNabizOpaklik,
              }}
            />
          ) : null}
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
              backgroundColor: bireyselAcilVarMi ? '#F43F5E' : '#BE185D',
              borderWidth: 1.5,
              borderColor: tema.zemin,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: aktifBireyselMi ? 0.96 : karsiNabizOpaklik,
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
              opacity: !aktifBireyselMi ? 0.96 : karsiNabizOpaklik,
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
