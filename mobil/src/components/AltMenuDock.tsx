import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ComponentRef, RefObject, useState } from 'react';
import {
  Platform,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { MOD_BILGILERI, Tema } from '../theme';
import { GorunumModu, SekmeAdi } from '../types';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';
import { MerkezOrb } from './MerkezOrb';
import { TepkiliKart } from './TepkiliKart';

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
  kurumsalPanelSayisi?: number;
  onSekmeSec: (sekme: SekmeAdi) => void;
  onGorunumModuDegistir: () => void;
  onGorunumModuSec?: (hedefMod: GorunumModu) => void;
  onYeniKartAc: () => void;
  onIsletmeDegistir?: () => void;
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
  kurumsalPanelSayisi = 0,
  onSekmeSec,
  onGorunumModuDegistir,
  onGorunumModuSec,
  onYeniKartAc,
  onIsletmeDegistir,
}: AltMenuDockProps) {
  const modBilgi = MOD_BILGILERI[gorunumModu];
  const aktifBireyselMi = gorunumModu === 'bireysel';
  const [hizliMenuAcik, setHizliMenuAcik] = useState(false);

  const orbBasildi = () => {
    if (onGorunumModuSec) {
      onGorunumModuSec(aktifBireyselMi ? 'kurumsal' : 'bireysel');
    } else {
      onGorunumModuDegistir();
    }
  };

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

          {/* Çizgisiz Bölünmüş 3D Hisli Merkez Orb */}
          <View style={styles.dockOrtaYuva} collapsable={false}>
            <MerkezOrb
              gorunumModu={gorunumModu}
              tema={tema}
              bireyselBekleyenSayisi={bireyselBekleyenSayisi}
              kurumsalBekleyenSayisi={kurumsalBekleyenSayisi}
              bireyselAcilVarMi={bireyselAcilVarMi}
              kurumsalAcilVarMi={kurumsalAcilVarMi}
              onTekDokunus={orbBasildi}
              onUzunBasma={() => setHizliMenuAcik(true)}
            />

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

      <BottomSheetKapsayici
        acikMi={hizliMenuAcik}
        onKapat={() => setHizliMenuAcik(false)}
        tema={tema}
        styles={styles}
        blurTargetRef={blurTargetRef}
      >
        <View style={styles.modalUst}>
          <Text style={styles.modalBaslik}>Hızlı Aksiyon</Text>
          <TouchableOpacity
            style={styles.modalKapatButon}
            onPress={() => setHizliMenuAcik(false)}
          >
            <Ionicons name="close" size={18} color={tema.ikincilMetin} />
          </TouchableOpacity>
        </View>
        <View style={{ gap: 10, paddingBottom: 14 }}>
          {!yazmaKapaliMi ? (
            <TepkiliKart
              onPress={() => {
                setHizliMenuAcik(false);
                onYeniKartAc();
              }}
              style={[
                styles.kart,
                {
                  marginBottom: 0,
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                },
              ]}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  backgroundColor: tema.vurguYumusak,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="add-circle-outline" size={20} color={tema.vurgu} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '700', color: tema.metin }}>
                  Yeni Kart Aç
                </Text>
                <Text style={styles.panelEtiket}>
                  {aktifBireyselMi
                    ? 'Bireysel veya Çemberim için yeni aksiyon'
                    : 'Kurumsal ekip içi yeni görev veya duyuru'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
            </TepkiliKart>
          ) : null}

          {kurumsalPanelSayisi > 0 && onIsletmeDegistir ? (
            <TepkiliKart
              onPress={() => {
                setHizliMenuAcik(false);
                onIsletmeDegistir();
              }}
              style={[
                styles.kart,
                {
                  marginBottom: 0,
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                },
              ]}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  backgroundColor: 'rgba(29, 78, 216, 0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="business-outline" size={19} color="#38BDF8" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '700', color: tema.metin }}>
                  İşletme Değiştir
                </Text>
                <Text style={styles.panelEtiket}>
                  {kurumsalPanelSayisi} kurumsal işletme arasında geçiş yap
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={tema.solukMetin} />
            </TepkiliKart>
          ) : null}
        </View>
      </BottomSheetKapsayici>
    </>
  );
}
