import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient as SvgLinearGradient,
  Path,
  RadialGradient,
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
  const aktifNabizRenk = aktifBireyselMi ? '#FF4D8D' : '#3B82F6';
  const aktifGolgeRenk = aktifBireyselMi ? '#E11D48' : '#2563EB';
  const orbRenkleri: [string, string, string] = aktifBireyselMi
    ? ['#FF6B9D', '#F43F5E', '#E11D48']
    : ['#38BDF8', '#2563EB', '#1D4ED8'];
  const orbKonumlari: [number, number, number] = [0, 0.52, 1];

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.36)).current;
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
            toValue: 0.18,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(nabizOpaklik, {
            toValue: 0.36,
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

          {/* Dairesel Tek-Kimlik Orb (Split-Aura + Kravatlı Tek Kişi SVG) */}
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
                  {/* İç daire: 3D Mücevher-Cam Küre */}
                  <LinearGradient
                    colors={orbRenkleri}
                    locations={orbKonumlari}
                    start={{ x: 0.1, y: 0 }}
                    end={{ x: 0.9, y: 1 }}
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 30,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* İnce parlak iç cam kenarlık */}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 1,
                        left: 1,
                        right: 1,
                        bottom: 1,
                        borderRadius: 29,
                        borderWidth: 1.2,
                        borderColor: 'rgba(255, 255, 255, 0.38)',
                      }}
                    />

                    {/* Üst cam kubbe parlaması */}
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(255, 255, 255, 0.42)',
                        'rgba(255, 255, 255, 0)',
                      ]}
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: 10,
                        right: 10,
                        height: 22,
                        borderRadius: 14,
                      }}
                    />

                    {/* Tam Simetrik, Pürüzsüz İnci Beyazı 3D İkon SVG */}
                    <Svg
                      width={60}
                      height={60}
                      viewBox="0 0 60 60"
                      pointerEvents="none"
                    >
                      <Defs>
                        <RadialGradient
                          id="inciKafa"
                          cx="38%"
                          cy="30%"
                          r="70%"
                          fx="34%"
                          fy="26%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="65%" stopColor="#F8FAFC" />
                          <Stop offset="100%" stopColor="#E2E8F0" />
                        </RadialGradient>
                        <SvgLinearGradient
                          id="inciBireyselOmuz"
                          x1="20%"
                          y1="0%"
                          x2="80%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="65%" stopColor="#F8FAFC" />
                          <Stop offset="100%" stopColor="#E2E8F0" />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="inciKurumsalOmuz"
                          x1="20%"
                          y1="0%"
                          x2="80%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="70%" stopColor="#F1F5F9" />
                          <Stop offset="100%" stopColor="#E2E8F0" />
                        </SvgLinearGradient>
                        <SvgLinearGradient
                          id="kravatBuzMavi"
                          x1="20%"
                          y1="0%"
                          x2="80%"
                          y2="100%"
                        >
                          <Stop offset="0%" stopColor="#FFFFFF" />
                          <Stop offset="45%" stopColor="#BAE6FD" />
                          <Stop offset="100%" stopColor="#7DD3FC" />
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
                            stopOpacity="0.42"
                          />
                          <Stop
                            offset="100%"
                            stopColor="#FFFFFF"
                            stopOpacity="0"
                          />
                        </SvgLinearGradient>
                      </Defs>

                      {/* Hafif alt derinlik gölgesi */}
                      <Circle
                        cx="30"
                        cy="22.4"
                        r="8.6"
                        fill="rgba(15, 23, 42, 0.14)"
                      />
                      <Path
                        d="M 10.5 58 C 11 43.2 18.6 34.2 30 34.2 C 41.4 34.2 49 43.2 49.5 58 Z"
                        fill="rgba(15, 23, 42, 0.14)"
                      />

                      {/* Tam simetrik inci beyazı kafa */}
                      <Circle cx="30" cy="20.8" r="8.6" fill="url(#inciKafa)" />
                      <Ellipse
                        cx="27"
                        cy="17.2"
                        rx="2.5"
                        ry="1.3"
                        transform="rotate(-24 27 17.2)"
                        fill="#FFFFFF"
                        opacity="0.88"
                      />

                      {aktifBireyselMi ? (
                        /* Bireysel Mod: Simetrik yumuşak omuzlar */
                        <Path
                          d="M 10 58 C 10.5 42.2 18.2 32.8 30 32.8 C 41.8 32.8 49.5 42.2 50 58 Z"
                          fill="url(#inciBireyselOmuz)"
                        />
                      ) : (
                        /* Kurumsal Mod: Simetrik V-yaka açıklığı + parlak buz-mavisi minimalist kravat */
                        <>
                          <Path
                            d="M 10 58 C 10.5 42.6 17.6 33.4 22.8 33.0 L 30 51.5 L 37.2 33.0 C 42.4 33.4 49.5 42.6 50 58 Z"
                            fill="url(#inciKurumsalOmuz)"
                          />
                          <Path
                            d="M 27.6 33.4 L 32.4 33.4 L 31.3 37.2 L 28.7 37.2 Z"
                            fill="url(#kravatBuzMavi)"
                          />
                          <Path
                            d="M 28.8 37.8 L 31.2 37.8 L 32.6 46.8 L 30 50.6 L 27.4 46.8 Z"
                            fill="url(#kravatBuzMavi)"
                          />
                          <Path
                            d="M 29.2 38.4 L 28.3 46.3"
                            stroke="#FFFFFF"
                            strokeWidth="0.7"
                            strokeOpacity="0.9"
                            fill="none"
                          />
                        </>
                      )}

                      {/* Üst cam küre kubbe yansıması */}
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

                {/* Zarif Bildirim Rozetleri */}
                {bireyselBekleyenSayisi > 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -4,
                      left: -7,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: bireyselAcilVarMi
                        ? '#FF385C'
                        : '#FF4D8D',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: aktifBireyselMi ? 0.88 : 1,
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
                      top: -4,
                      right: -7,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: kurumsalAcilVarMi
                        ? '#FF385C'
                        : '#2563EB',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: !aktifBireyselMi ? 0.88 : 1,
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
