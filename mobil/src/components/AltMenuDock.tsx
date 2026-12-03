import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema } from '../theme';
import { GorunumModu, SekmeAdi } from '../types';

// 1. nokta = Bireysel (sol), 2. nokta = Kurumsal (sağ)
const MOD_LISTESI: GorunumModu[] = ['bireysel', 'kurumsal'];

const ORB_GRADYAN: Record<GorunumModu, [string, string, string]> = {
  bireysel: ['#FF4D8D', '#A855F7', '#38BDF8'],
  kurumsal: ['#2563EB', '#06B6D4', '#6366F1'],
};

interface AltMenuDockProps {
  aktifSekme: SekmeAdi;
  gorunumModu: GorunumModu;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef: RefObject<ComponentRef<typeof View> | null>;
  yazmaKapaliMi?: boolean;
  onSekmeSec: (sekme: SekmeAdi) => void;
  onGorunumModuDegistir: () => void;
  onYeniKartAc: () => void;
}

export function AltMenuDock({
  aktifSekme,
  gorunumModu,
  tema,
  styles,
  blurTargetRef,
  yazmaKapaliMi = false,
  onSekmeSec,
  onGorunumModuDegistir,
  onYeniKartAc,
}: AltMenuDockProps) {
  const modBilgi = MOD_BILGILERI[gorunumModu];
  const orbRenkleri = ORB_GRADYAN[gorunumModu];

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.42)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefesDongusu = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nabizOlcek, {
            toValue: 1.16,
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
            toValue: 0.45,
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

    olcekAnim.setValue(0.84);
    Animated.spring(olcekAnim, {
      toValue: 1,
      friction: 5,
      tension: 170,
      useNativeDriver: true,
    }).start();
  }, [gorunumModu, olcekAnim]);

  const modButonunaBasildi = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onGorunumModuDegistir();
  };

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
        <Text style={[styles.dockEtiket, aktifMi && styles.dockAktifEtiket]}>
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

          {/* Siri Tarzı Yuvarlak Modern Orb Mod Geçiş Küresi */}
          <View style={styles.dockOrtaYuva} collapsable={false}>
            <View
              style={{
                marginTop: -24,
                alignItems: 'center',
                justifyContent: 'center',
                width: 66,
                height: 66,
              }}
            >
              {/* Dış katman: Yumuşak nefes alan parlama halkası */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: orbRenkleri[0],
                  opacity: nabizOpaklik,
                  transform: [{ scale: nabizOlcek }],
                }}
              />

              <Animated.View style={{ transform: [{ scale: olcekAnim }] }}>
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={modButonunaBasildi}
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 29,
                    overflow: 'hidden',
                    shadowColor: orbRenkleri[1],
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.45,
                    shadowRadius: 12,
                    elevation: 12,
                  }}
                >
                  {/* Orta katman: Çok renkli canlı aurora küre */}
                  <LinearGradient
                    colors={orbRenkleri}
                    start={{ x: 0.1, y: 0.05 }}
                    end={{ x: 0.9, y: 0.95 }}
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: 29,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {/* İç katman: Yarı saydam ince cam parlama halkası ve üst yansıma */}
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
                        borderColor: 'rgba(255, 255, 255, 0.28)',
                      }}
                    />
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
                    <Ionicons
                      name={modBilgi.ikon}
                      size={24}
                      color="#FFFFFF"
                    />
                  </LinearGradient>
                </TouchableOpacity>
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
              <Text style={styles.dockEtiket}>Yeni</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.dockEleman, { opacity: 0.45 }]}>
              <Ionicons name="eye-outline" size={21} color={tema.dockPasif} />
              <Text style={styles.dockEtiket}>Denetim</Text>
            </View>
          )}
        </View>
      </View>
    </>
  );
}
