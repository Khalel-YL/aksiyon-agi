import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema } from '../theme';
import { GorunumModu, SekmeAdi } from '../types';

// 1. nokta = Bireysel (sol), 2. nokta = Kurumsal (sağ)
const MOD_LISTESI: GorunumModu[] = ['bireysel', 'kurumsal'];

interface AltMenuDockProps {
  aktifSekme: SekmeAdi;
  gorunumModu: GorunumModu;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  yazmaKapaliMi?: boolean;
  bireyselBekleyenSayisi?: number;
  kurumsalBekleyenSayisi?: number;
  bireyselAcilVarMi?: boolean;
  kurumsalAcilVarMi?: boolean;
  bekleyenDavetSayisi?: number;
  onSekmeSec: (sekme: SekmeAdi) => void;
  onGorunumModuDegistir: () => void;
  onGorunumModuSec?: (hedefMod: GorunumModu) => void;
  onYeniKartAc: () => void;
}

export function AltMenuDock({
  aktifSekme,
  gorunumModu,
  tema,
  styles,
  blurTargetRef,
  yazmaKapaliMi = false,
  bireyselBekleyenSayisi = 0,
  kurumsalBekleyenSayisi = 0,
  bireyselAcilVarMi = false,
  kurumsalAcilVarMi = false,
  bekleyenDavetSayisi = 0,
  onSekmeSec,
  onGorunumModuDegistir,
  onGorunumModuSec,
  onYeniKartAc,
}: AltMenuDockProps) {
  const modBilgi = MOD_BILGILERI[gorunumModu];
  const aktifBireyselMi = gorunumModu === 'bireysel';
  const aktifNabizRenk = aktifBireyselMi ? '#F46A84' : '#5B7CFA';
  const aktifGolgeRenk = aktifBireyselMi ? '#F46A84' : '#5B7CFA';
  const orbRenkleri: [string, string, string, string] = aktifBireyselMi
    ? ['#F46A84', '#C084FC', '#1E293B', '#3B5BDB']
    : ['#9D174D', '#4338CA', '#5B7CFA', '#38BDF8'];
  const orbKonumlari: [number, number, number, number] = aktifBireyselMi
    ? [0, 0.44, 0.68, 1]
    : [0, 0.32, 0.56, 1];

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.54)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefesDongusu = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nabizOlcek, {
            toValue: 1.14,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(nabizOlcek, {
            toValue: 1,
            duration: 2100,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(nabizOpaklik, {
            toValue: 0.24,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(nabizOpaklik, {
            toValue: 0.54,
            duration: 2100,
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    nefesDongusu.start();
    return () => {
      nefesDongusu.stop();
    };
  }, [nabizOlcek, nabizOpaklik]);

  useEffect(() => {
    if (ilkRenderMi.current) {
      ilkRenderMi.current = false;
      return;
    }

    olcekAnim.setValue(0.86);
    Animated.spring(olcekAnim, {
      toValue: 1,
      friction: 5,
      tension: 170,
      useNativeDriver: true,
    }).start();
  }, [gorunumModu, olcekAnim]);

  const orbBasildi = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onGorunumModuSec) {
      onGorunumModuSec(aktifBireyselMi ? 'kurumsal' : 'bireysel');
    } else {
      onGorunumModuDegistir();
    }
  };

  const rozetMetni = (sayi: number) => (sayi > 9 ? '9+' : String(sayi));

  const sekmeOgesi = (
    sekme: SekmeAdi,
    etiket: string,
    aktifIkon: keyof typeof Ionicons.glyphMap,
    pasifIkon: keyof typeof Ionicons.glyphMap,
    rozetSayisi = 0
  ) => {
    const aktifMi = aktifSekme === sekme;
    return (
      <TouchableOpacity
        style={styles.dockEleman}
        activeOpacity={0.75}
        onPress={() => onSekmeSec(sekme)}
      >
        <View style={{ position: 'relative' }}>
          <Ionicons
            name={aktifMi ? aktifIkon : pasifIkon}
            size={21}
            color={aktifMi ? tema.metin : tema.dockPasif}
          />
          {rozetSayisi > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -2,
                right: -5,
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: '#EC4899',
              }}
            />
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          style={[styles.dockEtiket, aktifMi && styles.dockAktifEtiket]}
        >
          {etiket}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={['transparent', tema.zemin]}
        locations={[0, 0.72]}
        style={styles.dockPerde}
      />

      <View style={styles.dockDisKapsayici} pointerEvents="box-none">
        <View style={styles.dockCamArkaKatman} pointerEvents="none">
          <BlurView
            intensity={Platform.OS === 'android' ? 32 : 55}
            tint={tema.koyuMu ? 'dark' : 'light'}
            blurMethod="dimezisBlurView"
            blurTarget={blurTargetRef}
            style={styles.dockCamYuzey}
          />
          <View style={styles.dockCamPerde} />
        </View>

        <View style={styles.dockOnKatman} collapsable={false}>
          {sekmeOgesi('gelenler', 'Akış', 'layers', 'layers-outline')}
          {sekmeOgesi('ozet', 'Özet', 'pie-chart', 'pie-chart-outline')}

          {/* Dairesel Tek-Kimlik Orb (Orijinal 3D Split-Aura + Metalik Ceket/Kravat Polish) */}
          <View style={styles.dockOrtaYuva} collapsable={false}>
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
              {/* Dış katman: Tam dairesel nefes alan parlama halkası */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: 68,
                  height: 68,
                  borderRadius: 34,
                  backgroundColor: aktifNabizRenk,
                  opacity: nabizOpaklik,
                  transform: [{ scale: nabizOlcek }],
                }}
              />

              <Animated.View
                style={{
                  transform: [{ scale: olcekAnim }],
                  overflow: 'visible',
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={orbBasildi}
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: 30,
                    overflow: 'hidden',
                    shadowColor: aktifGolgeRenk,
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.45,
                    shadowRadius: 12,
                    elevation: 12,
                  }}
                >
                  {/* İç daire: Blurlu iki yarımküre renk geçişi */}
                  <LinearGradient
                    colors={orbRenkleri}
                    locations={orbKonumlari}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 30,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* İnce iç cam kenarlık */}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 1.5,
                        left: 1.5,
                        right: 1.5,
                        bottom: 1.5,
                        borderRadius: 29,
                        borderWidth: 1.2,
                        borderColor: 'rgba(255, 255, 255, 0.34)',
                      }}
                    />

                    {/* Üst cam parlaması */}
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(255, 255, 255, 0.36)',
                        'rgba(255, 255, 255, 0)',
                      ]}
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: 10,
                        right: 10,
                        height: 20,
                        borderRadius: 14,
                      }}
                    />

                    {/* 3D Heykelsi Cam-Seramik Tek-Kimlik Orb SVG */}
                    <Svg
                      width={60}
                      height={60}
                      viewBox="0 0 60 60"
                      pointerEvents="none"
                    >
                      <Defs>
                        <ClipPath id="orbSolYari">
                          <Rect x="0" y="0" width="30" height="60" />
                        </ClipPath>
                        <ClipPath id="orbSagYari">
                          <Rect x="30" y="0" width="30" height="60" />
                        </ClipPath>
                        <RadialGradient
                          id="kafaAktif"
                          cx="38%"
                          cy="30%"
                          r="70%"
                          fx="34%"
                          fy="26%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="52%" stopColor="#F1F5F9" />
                          <Stop offset="85%" stopColor="#CBD5E1" />
                          <Stop offset="100%" stopColor="#94A3B8" />
                        </RadialGradient>
                        <RadialGradient id="kafaPasif" cx="38%" cy="30%" r="70%">
                          <Stop
                            offset="0%"
                            stopColor="#FFFFFF"
                            stopOpacity="0.65"
                          />
                          <Stop
                            offset="65%"
                            stopColor="#CBD5E1"
                            stopOpacity="0.40"
                          />
                          <Stop
                            offset="100%"
                            stopColor="#64748B"
                            stopOpacity="0.22"
                          />
                        </RadialGradient>
                        <SvgLinearGradient
                          id="omuzSolAktif"
                          x1="15%"
                          y1="0%"
                          x2="85%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="50%" stopColor="#E2E8F0" />
                          <Stop offset="100%" stopColor="#94A3B8" />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="omuzSolPasif"
                          x1="15%"
                          y1="0%"
                          x2="85%"
                          y2="100%"
                        >
                          <Stop
                            offset="0%"
                            stopColor="#FFFFFF"
                            stopOpacity="0.58"
                          />
                          <Stop
                            offset="100%"
                            stopColor="#64748B"
                            stopOpacity="0.24"
                          />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="ceketSagAktif"
                          x1="10%"
                          y1="0%"
                          x2="90%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#94A3B8" />
                          <Stop offset="50%" stopColor="#475569" />
                          <Stop offset="100%" stopColor="#334155" />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="ceketSagPasif"
                          x1="10%"
                          y1="0%"
                          x2="90%"
                          y2="100%"
                        >
                          <Stop
                            offset="0%"
                            stopColor="#94A3B8"
                            stopOpacity="0.52"
                          />
                          <Stop
                            offset="100%"
                            stopColor="#334155"
                            stopOpacity="0.28"
                          />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="kravat3d"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#7DD3FC" />
                          <Stop offset="48%" stopColor="#2563EB" />
                          <Stop offset="100%" stopColor="#1E3A8A" />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="camKubbe"
                          x1="50%"
                          y1="0%"
                          x2="50%"
                          y2="100%"
                        >
                          <Stop
                            offset="0%"
                            stopColor="#FFFFFF"
                            stopOpacity="0.46"
                          />
                          <Stop
                            offset="100%"
                            stopColor="#FFFFFF"
                            stopOpacity="0"
                          />
                        </SvgLinearGradient>
                      </Defs>

                      {/* Katman 1 — Yumuşak Düşme Gölgesi */}
                      <Circle
                        cx="30"
                        cy="22.8"
                        r="8.8"
                        fill="rgba(8, 12, 24, 0.30)"
                      />
                      <Path
                        d="M 9.5 60 C 9.5 44 17.5 34.2 30 34.2 C 42.5 34.2 50.5 44 50.5 60 Z"
                        fill="rgba(8, 12, 24, 0.28)"
                      />

                      {/* Katman 2 — Sol Yarım (Bireysel 3D Sade Profil) */}
                      <G clipPath="url(#orbSolYari)">
                        <Circle
                          cx="30"
                          cy="21"
                          r="8.8"
                          fill={
                            gorunumModu === 'bireysel'
                              ? 'url(#kafaAktif)'
                              : 'url(#kafaPasif)'
                          }
                        />
                        <Ellipse
                          cx="26.6"
                          cy="17.2"
                          rx="2.6"
                          ry="1.4"
                          transform="rotate(-26 26.6 17.2)"
                          fill="#FFFFFF"
                          opacity={gorunumModu === 'bireysel' ? 0.82 : 0.32}
                        />
                        <Path
                          d="M 9 60 C 9 42.8 17.2 32.4 30 32.4 L 30 60 Z"
                          fill={
                            gorunumModu === 'bireysel'
                              ? 'url(#omuzSolAktif)'
                              : 'url(#omuzSolPasif)'
                          }
                        />
                        <Path
                          d="M 22.8 33.4 C 25 36.2 27.6 37 30 37 L 30 32.4 Z"
                          fill="rgba(15, 23, 42, 0.22)"
                        />
                        <Path
                          d="M 10.6 58.5 C 11 43.6 18 33.7 29.8 33.3"
                          stroke="#FFFFFF"
                          strokeWidth="1.1"
                          strokeOpacity={
                            gorunumModu === 'bireysel' ? 0.78 : 0.28
                          }
                          fill="none"
                        />
                      </G>

                      {/* Katman 3 — Sağ Yarım (Kurumsal 3D Metalik Ceket + Katlı Yaka + Parlak Safir Kravat) */}
                      <G clipPath="url(#orbSagYari)">
                        <Circle
                          cx="30"
                          cy="21"
                          r="8.8"
                          fill={
                            gorunumModu === 'kurumsal'
                              ? 'url(#kafaAktif)'
                              : 'url(#kafaPasif)'
                          }
                        />
                        {/* Temiz parlak beyaz V-yaka gömlek */}
                        <Path
                          d="M 30 32.4 L 39.2 32.4 L 30 56 Z"
                          fill="#FFFFFF"
                          opacity={gorunumModu === 'kurumsal' ? 0.96 : 0.48}
                        />
                        {/* Zarif metalik gümüş-lacivert 3D seramik ceket */}
                        <Path
                          d="M 38.6 33.8 C 46.8 37.6 51 46.4 51 60 L 30 60 L 30 54.6 Z"
                          fill={
                            gorunumModu === 'kurumsal'
                              ? 'url(#ceketSagAktif)'
                              : 'url(#ceketSagPasif)'
                          }
                        />
                        {/* Katlı yaka (lapel) iç gölge */}
                        <Path
                          d="M 37.8 33.8 L 42.1 36.1 L 36.2 48.0 L 33.6 47.4 L 30 55.2 Z"
                          fill="rgba(15, 23, 42, 0.28)"
                          opacity={gorunumModu === 'kurumsal' ? 1 : 0.45}
                        />
                        {/* Katlı ceket yakası (lapel) + keskin gümüş-beyaz ışık çizgisi */}
                        <Path
                          d="M 37.8 33.3 L 41.6 35.6 L 35.6 47.4 L 33.2 47.0 L 30 54.6 Z"
                          fill="#F8FAFC"
                          stroke="#E2E8F0"
                          strokeWidth="0.85"
                          strokeLinejoin="round"
                          opacity={gorunumModu === 'kurumsal' ? 0.94 : 0.42}
                        />
                        <Path
                          d="M 30 32.4 L 36.8 33.2 C 34.8 35.8 32.4 36.8 30 36.8 Z"
                          fill="rgba(15, 23, 42, 0.22)"
                        />
                        {/* Parlak safir 3D kravat */}
                        <Path
                          d="M 30 33.0 L 33.6 33.0 L 32.4 36.8 L 30 36.8 Z"
                          fill="url(#kravat3d)"
                          opacity={gorunumModu === 'kurumsal' ? 1 : 0.55}
                        />
                        <Path
                          d="M 30 37.4 L 32.4 37.4 L 34.2 48.2 L 30 53.6 Z"
                          fill="url(#kravat3d)"
                          opacity={gorunumModu === 'kurumsal' ? 1 : 0.55}
                        />
                        <Path
                          d="M 30.8 37.8 L 31.9 37.8 L 33.2 47.6"
                          stroke="#FFFFFF"
                          strokeWidth="0.75"
                          strokeOpacity={
                            gorunumModu === 'kurumsal' ? 0.78 : 0.28
                          }
                          fill="none"
                        />
                      </G>

                      {/* Katman 4 — Cam Küre Kubbe Parlaması + İnce Merkez Ekseni */}
                      <Line
                        x1="30"
                        y1="6"
                        x2="30"
                        y2="57"
                        stroke="#FFFFFF"
                        strokeWidth="0.7"
                        strokeOpacity="0.20"
                      />
                      <Ellipse
                        cx="30"
                        cy="11.5"
                        rx="19"
                        ry="7.8"
                        fill="url(#camKubbe)"
                      />
                    </Svg>
                  </LinearGradient>
                </TouchableOpacity>

                {/* Zarif Bildirim Rozetleri — Dış Çembere Hizalı */}
                {bireyselBekleyenSayisi > 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -6,
                      left: -10,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: bireyselAcilVarMi
                        ? '#EF4444'
                        : '#F46A84',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: aktifBireyselMi ? 0.92 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: '#FFFFFF',
                        fontSize: 10,
                        fontWeight: '800',
                      }}
                    >
                      {rozetMetni(bireyselBekleyenSayisi)}
                    </Text>
                  </View>
                ) : null}

                {kurumsalBekleyenSayisi > 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -6,
                      right: -10,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: kurumsalAcilVarMi
                        ? '#EF4444'
                        : '#5B7CFA',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: !aktifBireyselMi ? 0.92 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: '#FFFFFF',
                        fontSize: 10,
                        fontWeight: '800',
                      }}
                    >
                      {rozetMetni(kurumsalBekleyenSayisi)}
                    </Text>
                  </View>
                ) : null}
              </Animated.View>
            </View>

            <Text style={[styles.kureAltEtiket, { color: tema.vurgu }]}>
              {modBilgi.kisaEtiket}
            </Text>

            <View style={styles.modNoktaSatir}>
              {MOD_LISTESI.map((modItem) => {
                const seciliMi = modItem === gorunumModu;
                return (
                  <View
                    key={modItem}
                    style={[
                      styles.modGostergeNokta,
                      seciliMi && [
                        styles.modGostergeAktifNokta,
                        { backgroundColor: tema.vurgu },
                      ],
                    ]}
                  />
                );
              })}
            </View>
          </View>

          {gorunumModu === 'bireysel'
            ? sekmeOgesi(
                'paneller',
                'Çemberim',
                'people',
                'people-outline',
                bekleyenDavetSayisi
              )
            : sekmeOgesi('paneller', 'Paneller', 'grid', 'grid-outline')}

          {!yazmaKapaliMi ? (
            <TouchableOpacity
              style={styles.dockEleman}
              activeOpacity={0.75}
              onPress={onYeniKartAc}
            >
              <Ionicons name="add" size={24} color={tema.metin} />
              <Text numberOfLines={1} style={styles.dockEtiket}>
                Yeni
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.dockEleman, { opacity: 0.45 }]}>
              <Ionicons name="eye-outline" size={21} color={tema.dockPasif} />
              <Text numberOfLines={1} style={styles.dockEtiket}>
                Denetim
              </Text>
            </View>
          )}
        </View>
      </View>
    </>
  );
}
