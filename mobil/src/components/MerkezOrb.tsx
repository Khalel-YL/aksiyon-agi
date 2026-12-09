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

const STARDUST_NOKTALARI = [
  // Sol taraf — Pudra Pembe tonları
  { cx: 9, cy: 26, r: 1.5, renk: '#F472B6', op: 0.9, sol: true },
  { cx: 5, cy: 40, r: 1.1, renk: '#FBCFE8', op: 0.75, sol: true },
  { cx: 12, cy: 14, r: 1.2, renk: '#EC4899', op: 0.85, sol: true },
  { cx: 23, cy: 6, r: 1.6, renk: '#F472B6', op: 0.92, sol: true },
  { cx: 36, cy: 3.5, r: 1.0, renk: '#FBCFE8', op: 0.7, sol: true },
  { cx: 8, cy: 56, r: 1.4, renk: '#F472B6', op: 0.82, sol: true },
  { cx: 18, cy: 68, r: 1.2, renk: '#EC4899', op: 0.78, sol: true },
  { cx: 33, cy: 73, r: 1.5, renk: '#FBCFE8', op: 0.88, sol: true },
  // Sağ taraf — Safir / Buz Mavisi tonları
  { cx: 67, cy: 73, r: 1.5, renk: '#38BDF8', op: 0.9, sol: false },
  { cx: 54, cy: 74, r: 1.0, renk: '#BAE6FD', op: 0.7, sol: false },
  { cx: 70, cy: 62, r: 1.2, renk: '#60A5FA', op: 0.82, sol: false },
  { cx: 74, cy: 46, r: 1.5, renk: '#38BDF8', op: 0.9, sol: false },
  { cx: 71, cy: 28, r: 1.1, renk: '#BAE6FD', op: 0.78, sol: false },
  { cx: 64, cy: 14, r: 1.6, renk: '#38BDF8', op: 0.92, sol: false },
  { cx: 53, cy: 5.5, r: 1.2, renk: '#60A5FA', op: 0.84, sol: false },
  { cx: 43, cy: 4.5, r: 0.95, renk: '#BAE6FD', op: 0.68, sol: false },
] as const;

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
  const haleOlcek = useRef(new Animated.Value(0.98)).current;
  const haleOpaklik = useRef(new Animated.Value(0.68)).current;
  const karsiNabizOpaklik = useRef(new Animated.Value(0.45)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefes = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(haleOlcek, {
            toValue: 1.05,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haleOlcek, {
            toValue: 0.98,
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
            toValue: 0.62,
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
      karsiNabizOpaklik.setValue(0.45);
      return;
    }
    const nabiz = Animated.loop(
      Animated.sequence([
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.98,
          duration: 1050,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(karsiNabizOpaklik, {
          toValue: 0.38,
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
      {/* Çift Tonlu İnce Işık Halkası + Noktasal (Stardust) Aydınlatma */}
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
            <LinearGradient id="stardustHalka" x1="0%" y1="50%" x2="100%" y2="50%">
              <Stop offset="0%" stopColor="#F472B6" stopOpacity={koyuMu ? 0.78 : 0.65} />
              <Stop offset="48%" stopColor="#FBCFE8" stopOpacity={koyuMu ? 0.45 : 0.35} />
              <Stop offset="52%" stopColor="#BAE6FD" stopOpacity={koyuMu ? 0.45 : 0.35} />
              <Stop offset="100%" stopColor="#38BDF8" stopOpacity={koyuMu ? 0.78 : 0.65} />
            </LinearGradient>
          </Defs>

          <Circle
            cx="39"
            cy="39"
            r="32.5"
            fill="none"
            stroke="url(#stardustHalka)"
            strokeWidth={1.3}
          />

          {STARDUST_NOKTALARI.map((n, i) => (
            <Circle
              key={i}
              cx={n.cx}
              cy={n.cy}
              r={n.r}
              fill={n.renk}
              opacity={
                (n.sol ? aktifBireyselMi : !aktifBireyselMi)
                  ? n.op
                  : n.op * 0.62
              }
            />
          ))}
        </Svg>
      </Animated.View>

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
            backgroundColor: koyuMu ? '#111728' : '#FFFFFF',
            borderWidth: 1.2,
            borderColor: koyuMu
              ? 'rgba(255, 255, 255, 0.16)'
              : 'rgba(15, 23, 42, 0.08)',
            shadowColor: aktifBireyselMi ? '#BE185D' : '#1D4ED8',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: koyuMu ? 0.35 : 0.16,
            shadowRadius: 8,
            elevation: 6,
          }}
        >
          <Svg width={58} height={58} viewBox="0 0 100 100">
            <Defs>
              {/* Küre Zemini: Açıkta inci beyazı kristal, koyuda derin safir-gece */}
              <RadialGradient id="orbZemin" cx="46%" cy="28%" r="72%">
                <Stop offset="0%" stopColor={koyuMu ? '#1C2438' : '#FFFFFF'} />
                <Stop offset="58%" stopColor={koyuMu ? '#131A2B' : '#F5F0F6'} />
                <Stop offset="100%" stopColor={koyuMu ? '#0D1220' : '#EDF3FA'} />
              </RadialGradient>

              {/* Sol Yarı (Bireysel — Pudra Gül 3D Gradyan) */}
              <LinearGradient id="solPudra" x1="15%" y1="10%" x2="88%" y2="95%">
                <Stop offset="0%" stopColor={koyuMu ? '#FBCFE8' : '#EC6FA0'} />
                <Stop offset="52%" stopColor={koyuMu ? '#F472B6' : '#CE3976'} />
                <Stop offset="100%" stopColor={koyuMu ? '#E2558E' : '#A8245B'} />
              </LinearGradient>

              {/* Sağ Yarı (Kurumsal — Ceket Gövdesi Safir/Buz Gradyan) */}
              <LinearGradient id="sagCeket" x1="12%" y1="10%" x2="88%" y2="95%">
                <Stop offset="0%" stopColor={koyuMu ? '#60A5FA' : '#2563EB'} />
                <Stop offset="100%" stopColor={koyuMu ? '#1D4ED8' : '#1E3A8A'} />
              </LinearGradient>

              {/* Üst cam yansıması */}
              <LinearGradient id="camParlama" x1="50%" y1="0%" x2="50%" y2="100%">
                <Stop
                  offset="0%"
                  stopColor="#FFFFFF"
                  stopOpacity={koyuMu ? 0.32 : 0.75}
                />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>

              {/* Ortadan dikey çizgi olmadan temiz negatif boşluk */}
              <ClipPath id="solYariKlip">
                <Rect x="0" y="0" width="48.3" height="100" />
              </ClipPath>
              <ClipPath id="sagYariKlip">
                <Rect x="51.7" y="0" width="48.3" height="100" />
              </ClipPath>
            </Defs>

            {/* Küre arka planı */}
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbZemin)" />

            {/* SOL YARI: Bireysel — Sade İnsan Silüeti */}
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
                opacity={aktifBireyselMi ? (koyuMu ? 0.16 : 0.12) : 0.04}
              />
              {/* Baş sol yarısı */}
              <Path
                d="M48.3 20.5 C38.4 20.5 31.8 27.4 31.8 35.8 C31.8 44.2 38.4 50.8 48.3 50.8 Z"
                fill="url(#solPudra)"
              />
              {/* Yumuşak günlük omuz */}
              <Path
                d="M48.3 56.2 C34.5 56.2 21.8 65.2 18.8 79.8 C18.1 83.2 20.6 86 24.1 86 L48.3 86 Z"
                fill="url(#solPudra)"
              />
            </G>

            {/* SAĞ YARI: Kurumsal — Ceket Yakası, Yarım Kravat ve Yaka Kartı */}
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
                opacity={!aktifBireyselMi ? (koyuMu ? 0.16 : 0.10) : 0.04}
              />
              {/* Baş sağ yarısı */}
              <Path
                d="M51.7 20.5 C61.6 20.5 68.2 27.4 68.2 35.8 C68.2 44.2 61.6 50.8 51.7 50.8 Z"
                fill="url(#sagCeket)"
              />
              {/* Keskin ceket gövdesi */}
              <Path
                d="M51.7 56.2 L62.8 58.0 C72.6 60.4 79.4 68.6 81.2 80.0 C81.7 83.2 79.2 86 75.8 86 L51.7 86 Z"
                fill="url(#sagCeket)"
              />
              {/* Yarım kravat (merkez boşluğun hemen sağında, yüksek kontrast koyu lacivert) */}
              <Path
                d="M51.7 56.2 L55.4 56.2 L54.6 61.2 L56.8 74.5 L51.7 81.0 Z"
                fill={koyuMu ? '#0B1B3F' : '#0F2557'}
              />
              {/* Ceket yakası (lapel) — koyu lacivert zemin + buz mavi kenar vurgusu */}
              <Path
                d="M55.4 56.2 L64.0 58.4 L59.4 71.5 L55.2 65.8 Z"
                fill={koyuMu ? '#0B1B3F' : '#0F2557'}
                stroke={koyuMu ? '#BAE6FD' : '#60A5FA'}
                strokeWidth={1.1}
                strokeLinejoin="round"
              />
              {/* Sağ göğüste minik yaka kartı (badge) */}
              <Rect
                x="63.5"
                y="67.5"
                width="9.5"
                height="6.2"
                rx="1.6"
                fill={koyuMu ? '#E0F2FE' : '#1E40AF'}
                stroke={koyuMu ? '#38BDF8' : '#93C5FD'}
                strokeWidth={0.9}
              />
              <Rect
                x="65.3"
                y="69.6"
                width="5.8"
                height="1.5"
                rx="0.7"
                fill={koyuMu ? '#1D4ED8' : '#DBEAFE'}
              />
            </G>

            {/* Üst cam specular highlight */}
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
                  ? 'rgba(56, 189, 248, 0.22)'
                  : 'rgba(244, 114, 182, 0.22)',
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
