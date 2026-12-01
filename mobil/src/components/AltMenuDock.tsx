import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema } from '../theme';
import { GorunumModu, SekmeAdi } from '../types';

const MOD_LISTESI: GorunumModu[] = ['tumu', 'bireysel', 'kurumsal'];

interface AltMenuDockProps {
  aktifSekme: SekmeAdi;
  gorunumModu: GorunumModu;
  tema: Tema;
  styles: UygulamaStilleri;
  onSekmeSec: (sekme: SekmeAdi) => void;
  onGorunumModuDegistir: () => void;
  onYeniKartAc: () => void;
}

export function AltMenuDock({
  aktifSekme,
  gorunumModu,
  tema,
  styles,
  onSekmeSec,
  onGorunumModuDegistir,
  onYeniKartAc,
}: AltMenuDockProps) {
  const olcekAnim = useRef(new Animated.Value(1)).current;
  const donusAnim = useRef(new Animated.Value(0)).current;
  const parlamaOlcek = useRef(new Animated.Value(0.88)).current;
  const parlamaOpaklik = useRef(new Animated.Value(0)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    if (ilkRenderMi.current) {
      ilkRenderMi.current = false;
      return;
    }

    olcekAnim.setValue(0.86);
    donusAnim.setValue(-0.08);
    parlamaOlcek.setValue(0.92);
    parlamaOpaklik.setValue(0.45);

    Animated.parallel([
      Animated.spring(olcekAnim, {
        toValue: 1,
        friction: 5,
        tension: 150,
        useNativeDriver: true,
      }),
      Animated.spring(donusAnim, {
        toValue: 0,
        friction: 6,
        tension: 120,
        useNativeDriver: true,
      }),
      Animated.timing(parlamaOlcek, {
        toValue: 1.32,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(parlamaOpaklik, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [gorunumModu, olcekAnim, donusAnim, parlamaOlcek, parlamaOpaklik]);

  const donusInterpolasyon = donusAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-360deg', '0deg', '360deg'],
  });

  const modBilgi = MOD_BILGILERI[gorunumModu];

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
          color={aktifMi ? tema.vurgu : tema.solukMetin}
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
        colors={['transparent', tema.zemin, tema.zemin]}
        locations={[0, 0.55, 1]}
        style={styles.dockPerde}
      />

      <View style={styles.dockDisKapsayici} pointerEvents="box-none">
        <View style={styles.dockKapsulBlur}>
          <BlurView
            intensity={55}
            tint={tema.koyuMu ? 'dark' : 'light'}
            experimentalBlurMethod="dimezisBlurView"
            style={styles.dockKapsulIc}
          >
            {sekmeOgesi('gelenler', 'Akış', 'layers', 'layers-outline')}
            {sekmeOgesi('paneller', 'Paneller', 'grid', 'grid-outline')}

            <View style={styles.dockOrtaYuva}>
              <View style={styles.squircleCamCerceve}>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.squircleParlama,
                    {
                      backgroundColor: tema.vurgu,
                      opacity: parlamaOpaklik,
                      transform: [{ scale: parlamaOlcek }],
                    },
                  ]}
                />
                <Animated.View
                  style={{
                    transform: [
                      { scale: olcekAnim },
                      { rotate: donusInterpolasyon },
                    ],
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={0.86}
                    onPress={modButonunaBasildi}
                    style={styles.squircleCekirdek}
                  >
                    <LinearGradient
                      colors={modBilgi.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        width: '100%',
                        height: '100%',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <LinearGradient
                        colors={[
                          'rgba(255,255,255,0.28)',
                          'rgba(255,255,255,0)',
                        ]}
                        style={styles.squircleUstParlama}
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

            {sekmeOgesi('gecmis', 'Geçmiş', 'time', 'time-outline')}

            <TouchableOpacity
              style={styles.dockEleman}
              activeOpacity={0.75}
              onPress={onYeniKartAc}
            >
              <Ionicons name="add" size={24} color={tema.metin} />
              <Text style={styles.dockEtiket}>Yeni</Text>
            </TouchableOpacity>
          </BlurView>
        </View>
      </View>
    </>
  );
}
