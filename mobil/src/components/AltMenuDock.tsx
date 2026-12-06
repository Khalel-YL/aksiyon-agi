import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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
  const aktifGolgeRenk = aktifBireyselMi ? '#E11D48' : '#3B5BDB';

  const orbKatmanRenkleri: [string, string, string] = aktifBireyselMi
    ? ['#E11D48', '#F46A84', '#F3C6A5']
    : ['#1E3A8A', '#3B5BDB', '#7DA4F8'];

  const disCamHalkaRenk = aktifBireyselMi
    ? tema.koyuMu
      ? 'rgba(243, 198, 165, 0.42)'
      : 'rgba(225, 29, 72, 0.28)'
    : tema.koyuMu
    ? 'rgba(220, 230, 255, 0.42)'
    : 'rgba(59, 91, 219, 0.28)';

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const basmaOlcek = useRef(new Animated.Value(1)).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.36)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefesDongusu = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nabizOlcek, {
            toValue: 1.12,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(nabizOlcek, {
            toValue: 1,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(nabizOpaklik, {
            toValue: 0.14,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(nabizOpaklik, {
            toValue: 0.36,
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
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
      tension: 180,
      useNativeDriver: true,
    }).start();
  }, [gorunumModu, olcekAnim]);

  const orbBasildi = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (onGorunumModuSec) {
      onGorunumModuSec(aktifBireyselMi ? 'kurumsal' : 'bireysel');
    } else {
      onGorunumModuDegistir();
    }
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
                backgroundColor: tema.vurgu,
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
        locations={[0, 0.75]}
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

          {/* Premium Mücevher Orta Küre (Orb) */}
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
              {/* Dış katman: Sakin nefes alan ortam halkası */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: 66,
                  height: 66,
                  borderRadius: 33,
                  backgroundColor: aktifNabizRenk,
                  opacity: nabizOpaklik,
                  transform: [{ scale: nabizOlcek }],
                }}
              />

              {/* İnce cam dış halka */}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  borderWidth: 1.5,
                  borderColor: disCamHalkaRenk,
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
                  onPressIn={orbPressIn}
                  onPressOut={orbPressOut}
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 29,
                    overflow: 'hidden',
                    shadowColor: aktifGolgeRenk,
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.42,
                    shadowRadius: 12,
                    elevation: 12,
                  }}
                >
                  <LinearGradient
                    colors={orbKatmanRenkleri}
                    locations={[0, 0.54, 1]}
                    start={{ x: 0.1, y: 0.1 }}
                    end={{ x: 0.9, y: 0.92 }}
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 29,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* Keskin iç cam kenarlık */}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 1.5,
                        left: 1.5,
                        right: 1.5,
                        bottom: 1.5,
                        borderRadius: 28,
                        borderWidth: 1.2,
                        borderColor: 'rgba(255, 255, 255, 0.44)',
                      }}
                    />

                    {/* Üst mücevher parlaması */}
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(255, 255, 255, 0.38)',
                        'rgba(255, 255, 255, 0)',
                      ]}
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: 10,
                        right: 10,
                        height: 18,
                        borderRadius: 12,
                      }}
                    />

                    {/* Yüksek kontrastlı net mod ikonu */}
                    <Ionicons
                      name={aktifBireyselMi ? 'person' : 'briefcase'}
                      size={24}
                      color="#FFFFFF"
                    />
                  </LinearGradient>
                </Pressable>

                {/* Dış Çember Köşelerine Hizalı Bildirim Rozetleri */}
                {bireyselBekleyenSayisi > 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -3,
                      left: -8,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: bireyselAcilVarMi
                        ? '#EF4444'
                        : '#E11D48',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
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
                      top: -3,
                      right: -8,
                      minWidth: 18,
                      height: 18,
                      paddingHorizontal: 4,
                      borderRadius: 9,
                      backgroundColor: kurumsalAcilVarMi
                        ? '#EF4444'
                        : '#3B5BDB',
                      borderWidth: 1.5,
                      borderColor: tema.zemin,
                      alignItems: 'center',
                      justifyContent: 'center',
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
