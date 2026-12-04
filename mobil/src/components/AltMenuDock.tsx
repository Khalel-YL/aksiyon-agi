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
  const aktifGolgeRenk = aktifBireyselMi ? '#A855F7' : '#2563EB';

  const olcekAnim = useRef(new Animated.Value(1)).current;
  const vurguKaymaAnim = useRef(
    new Animated.Value(aktifBireyselMi ? 0 : 48)
  ).current;
  const nabizOlcek = useRef(new Animated.Value(1)).current;
  const nabizOpaklik = useRef(new Animated.Value(0.42)).current;
  const ilkRenderMi = useRef(true);

  useEffect(() => {
    const nefesDongusu = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nabizOlcek, {
            toValue: 1.1,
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
            toValue: 0.42,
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
    Animated.spring(vurguKaymaAnim, {
      toValue: aktifBireyselMi ? 0 : 48,
      friction: 7,
      tension: 140,
      useNativeDriver: true,
    }).start();

    if (ilkRenderMi.current) {
      ilkRenderMi.current = false;
      return;
    }

    olcekAnim.setValue(0.92);
    Animated.spring(olcekAnim, {
      toValue: 1,
      friction: 5,
      tension: 170,
      useNativeDriver: true,
    }).start();
  }, [aktifBireyselMi, gorunumModu, olcekAnim, vurguKaymaAnim]);

  const yariyaBasildi = (tiklananMod: GorunumModu) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const hedefMod: GorunumModu =
      gorunumModu === tiklananMod
        ? tiklananMod === 'bireysel'
          ? 'kurumsal'
          : 'bireysel'
        : tiklananMod;

    if (onGorunumModuSec) {
      onGorunumModuSec(hedefMod);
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

          {/* Çift Yarımküreli Tek Orb (Dual-Aura Orb) */}
          <View style={styles.dockOrtaYuva} collapsable={false}>
            <View
              style={{
                marginTop: -22,
                alignItems: 'center',
                justifyContent: 'center',
                width: 102,
                height: 56,
                overflow: 'visible',
              }}
            >
              {/* Dış katman: Yumuşak nefes alan kapsül parlama halkası */}
              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: 102,
                  height: 56,
                  borderRadius: 28,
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
                <View
                  style={{
                    width: 96,
                    height: 50,
                    borderRadius: 25,
                    overflow: 'hidden',
                    shadowColor: aktifGolgeRenk,
                    shadowOffset: { width: 0, height: 6 },
                    shadowOpacity: 0.42,
                    shadowRadius: 12,
                    elevation: 12,
                  }}
                >
                  {/* Tek parça birleşik yatay aurora gradyanı */}
                  <LinearGradient
                    colors={['#FF4D8D', '#A855F7', '#2563EB', '#06B6D4']}
                    locations={[0, 0.36, 0.64, 1]}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={{
                      width: 96,
                      height: 50,
                      borderRadius: 25,
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    {/* Pasif yarının üzerine hafif koyu cam perdesi */}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: aktifBireyselMi ? 48 : 0,
                        width: 48,
                        backgroundColor: 'rgba(8, 10, 16, 0.42)',
                      }}
                    />

                    {/* Kayan aktif ışık vurgusu */}
                    <Animated.View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: 48,
                        height: 50,
                        borderRadius: 25,
                        backgroundColor: 'rgba(255, 255, 255, 0.22)',
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.38)',
                        transform: [{ translateX: vurguKaymaAnim }],
                      }}
                    />

                    {/* İç ince cam çerçeve ve üst yansıma */}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        top: 1,
                        left: 1,
                        right: 1,
                        bottom: 1,
                        borderRadius: 24,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 255, 255, 0.24)',
                      }}
                    />
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        'rgba(255, 255, 255, 0.30)',
                        'rgba(255, 255, 255, 0)',
                      ]}
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: 12,
                        right: 12,
                        height: 16,
                        borderRadius: 12,
                      }}
                    />

                    {/* Sol yarı: Bireysel */}
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => yariyaBasildi('bireysel')}
                      style={{
                        flex: 1,
                        height: '100%',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name="person-outline"
                        size={20}
                        color="#FFFFFF"
                        style={{ opacity: aktifBireyselMi ? 1 : 0.58 }}
                      />
                    </TouchableOpacity>

                    {/* Sağ yarı: Kurumsal */}
                    <TouchableOpacity
                      activeOpacity={0.82}
                      onPress={() => yariyaBasildi('kurumsal')}
                      style={{
                        flex: 1,
                        height: '100%',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons
                        name="briefcase-outline"
                        size={20}
                        color="#FFFFFF"
                        style={{ opacity: !aktifBireyselMi ? 1 : 0.58 }}
                      />
                    </TouchableOpacity>
                  </LinearGradient>
                </View>

                {/* Canlı Bildirim Rozetleri */}
                {bireyselBekleyenSayisi > 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: -6,
                      left: -4,
                      minWidth: 20,
                      height: 20,
                      paddingHorizontal: 5,
                      borderRadius: 10,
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
                        fontSize: 10.5,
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
                      right: -4,
                      minWidth: 20,
                      height: 20,
                      paddingHorizontal: 5,
                      borderRadius: 10,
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
                        fontSize: 10.5,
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
