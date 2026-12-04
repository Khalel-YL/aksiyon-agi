import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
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
  onSekmeSec,
  onGorunumModuDegistir,
  onGorunumModuSec,
  onYeniKartAc,
}: AltMenuDockProps) {
  const modBilgi = MOD_BILGILERI[gorunumModu];
  const aktifBireyselMi = gorunumModu === 'bireysel';
  const aktifNabizRenk = aktifBireyselMi ? '#FF4D8D' : '#2563EB';
  const aktifGolgeRenk = aktifBireyselMi ? '#C026D3' : '#2563EB';
  const orbRenkleri: [string, string, string, string] = aktifBireyselMi
    ? ['#FF4D8D', '#C026D3', '#1E3A8A', '#1D4ED8']
    : ['#831843', '#6B21A8', '#2563EB', '#06B6D4'];
  const orbKonumlari: [number, number, number, number] = aktifBireyselMi
    ? [0, 0.44, 0.68, 1]
    : [0, 0.32, 0.56, 1];

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.42)).current;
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
            toValue: 0.16,
            duration: 2100,
            useNativeDriver: true,
          }),
          Animated.timing(nabizOpaklik, {
            toValue: 0.44,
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
    pasifIkon: keyof typeof Ionicons.glyphMap
  ) => {
    const aktifMi = aktifSekme === sekme;
    return (
      <TouchableOpacity
        style={styles.dockEleman}
        activeOpacity={0.75}
        onPress={() => onSekmeSec(sekme)}
      >
        <Ionicons
          name={aktifMi ? aktifIkon : pasifIkon}
          size={21}
          color={aktifMi ? tema.metin : tema.dockPasif}
        />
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
                        borderColor: 'rgba(255, 255, 255, 0.30)',
                      }}
                    />

                    {/* Üst cam parlaması */}
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(255, 255, 255, 0.34)',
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

                    {/* Ortadan ikiye bölünmüş tek kişi + sağda kravat/yaka SVG */}
                    <Svg width={28} height={28} viewBox="0 0 28 28">
                      {/* Tek kafa */}
                      <Circle
                        cx="14"
                        cy="7.8"
                        r="3.9"
                        stroke="#FFFFFF"
                        strokeWidth={1.8}
                        fill="none"
                      />

                      {/* Sol yarı (Bireysel): Yuvarlak, sade gündelik omuz/yaka yayı */}
                      <G opacity={aktifBireyselMi ? 1 : 0.58}>
                        <Path
                          d="M4.8 22.8 C5.1 17.4 8.7 14.4 14 14.4"
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          fill="none"
                        />
                      </G>

                      {/* Sağ yarı (Kurumsal): Keskin ceket omuz/yaka + minimalist kravat */}
                      <G opacity={!aktifBireyselMi ? 1 : 0.58}>
                        <Path
                          d="M14 14.4 C19.3 14.4 22.9 17.4 23.2 22.8"
                          stroke="#FFFFFF"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          fill="none"
                        />
                        <Path
                          d="M14 14.6 L16.2 16.4 L14.8 18 L15.6 22.2 L14 23.8 L14 14.6"
                          stroke="#FFFFFF"
                          strokeWidth={1.4}
                          strokeLinejoin="round"
                          fill="rgba(255, 255, 255, 0.25)"
                        />
                      </G>

                      {/* Ortada çok hafif yarı saydam dikey ışık ekseni */}
                      <Line
                        x1="14"
                        y1="3.4"
                        x2="14"
                        y2="24.6"
                        stroke="#FFFFFF"
                        strokeWidth={0.8}
                        strokeOpacity={0.28}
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

          {sekmeOgesi('paneller', 'Paneller', 'grid', 'grid-outline')}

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
