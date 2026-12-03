import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useEffect, useRef } from 'react';
import { Animated, Platform, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema } from '../theme';
import { GorunumModu, SekmeAdi } from '../types';

const MOD_LISTESI: GorunumModu[] = ['tumu', 'bireysel', 'kurumsal'];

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

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const radiusAnim = useRef(new Animated.Value(modBilgi.hedefRadius)).current;
  const halkaRadiusAnim = useRef(
    new Animated.Value(modBilgi.hedefRadius + 4)
  ).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    if (ilkRenderMi.current) {
      ilkRenderMi.current = false;
      return;
    }

    olcekAnim.setValue(0.86);

    Animated.parallel([
      Animated.spring(olcekAnim, {
        toValue: 1,
        friction: 5,
        tension: 165,
        useNativeDriver: true,
      }),
      Animated.spring(radiusAnim, {
        toValue: modBilgi.hedefRadius,
        friction: 6,
        tension: 140,
        useNativeDriver: false,
      }),
      Animated.spring(halkaRadiusAnim, {
        toValue: modBilgi.hedefRadius + 4,
        friction: 6,
        tension: 140,
        useNativeDriver: false,
      }),
    ]).start();
  }, [gorunumModu, modBilgi.hedefRadius, olcekAnim, radiusAnim, halkaRadiusAnim]);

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
          {gorunumModu === 'kurumsal'
            ? sekmeOgesi('ozet', 'Özet', 'pie-chart', 'pie-chart-outline')
            : sekmeOgesi('gelenler', 'Akış', 'layers', 'layers-outline')}
          {gorunumModu === 'kurumsal'
            ? sekmeOgesi('paneller', 'Paneller', 'grid', 'grid-outline')
            : sekmeOgesi('ozet', 'Özet', 'pie-chart', 'pie-chart-outline')}

          <View style={styles.dockOrtaYuva} collapsable={false}>
            <Animated.View style={{ transform: [{ scale: olcekAnim }] }}>
              <Animated.View
                style={[
                  styles.cekirdekCamHalka,
                  { borderRadius: halkaRadiusAnim },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.86}
                  onPress={modButonunaBasildi}
                >
                  <Animated.View
                    style={[
                      styles.cekirdekButon,
                      { borderRadius: radiusAnim },
                    ]}
                  >
                    <LinearGradient
                      colors={tema.vurguGradient}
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
                          'rgba(255,255,255,0.24)',
                          'rgba(255,255,255,0)',
                        ]}
                        style={styles.cekirdekUstParlama}
                      />
                      <Ionicons
                        name={modBilgi.ikon}
                        size={24}
                        color={tema.cekirdekIkonRenk}
                      />
                    </LinearGradient>
                  </Animated.View>
                </TouchableOpacity>
              </Animated.View>
            </Animated.View>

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
            ? sekmeOgesi('gecmis', 'Geçmiş', 'time', 'time-outline')
            : gorunumModu === 'kurumsal'
            ? sekmeOgesi('gelenler', 'Akış', 'layers', 'layers-outline')
            : sekmeOgesi('paneller', 'Paneller', 'grid', 'grid-outline')}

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
