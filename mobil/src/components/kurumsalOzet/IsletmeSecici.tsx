import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { ComponentRef, RefObject } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { UygulamaStilleri } from '../../styles';
import { Tema } from '../../theme';
import { KartKaydi, PanelGorunumu } from '../../types';
import { panelAdiBul, tarihKisaBicimle } from '../../utils/helpers';
import { BottomSheetKapsayici } from '../BottomSheetKapsayici';
import { TepkiliKart } from '../TepkiliKart';

interface IsletmeSeciciKapsuluProps {
  cokluIsletmeVar: boolean;
  seciliIsletmeEtiketi: string;
  onAc: () => void;
  tema: Tema;
  styles: UygulamaStilleri;
}

export function IsletmeSeciciKapsulu({
  cokluIsletmeVar,
  seciliIsletmeEtiketi,
  onAc,
  tema,
  styles,
}: IsletmeSeciciKapsuluProps) {
  if (!cokluIsletmeVar) return null;
  return (
    <TepkiliKart
      onPress={() => {
        void Haptics.selectionAsync();
        onAc();
      }}
      style={[
        styles.kart,
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingVertical: 11,
          paddingHorizontal: 14,
          marginBottom: 0,
          gap: 10,
        },
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 9,
          flex: 1,
        }}
      >
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 9,
            backgroundColor: tema.vurguYumusak,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="business-outline" size={15} color={tema.vurgu} />
        </View>
        <Text
          style={{
            flex: 1,
            fontSize: 13.5,
            fontWeight: '700',
            color: tema.metin,
          }}
          numberOfLines={1}
        >
          {seciliIsletmeEtiketi}
        </Text>
      </View>
      <Ionicons name="chevron-down" size={16} color={tema.ikincilMetin} />
    </TepkiliKart>
  );
}

interface IsletmeSeciciSheetProps {
  acikMi: boolean;
  onKapat: () => void;
  kurumsalPaneller: PanelGorunumu[];
  seciliPanelId: string | null;
  ustSekme: 'operasyon' | 'kasa';
  onKonsolideSec: () => void;
  onPanelSec: (panel: PanelGorunumu) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

export function IsletmeSeciciSheet({
  acikMi,
  onKapat,
  kurumsalPaneller,
  seciliPanelId,
  onKonsolideSec,
  onPanelSec,
  tema,
  styles,
  blurTargetRef,
}: IsletmeSeciciSheetProps) {
  return (
    <BottomSheetKapsayici
      acikMi={acikMi}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>İşletme Seç</Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 420 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
      >
        <TepkiliKart
          onPress={() => {
            void Haptics.selectionAsync();
            onKonsolideSec();
          }}
          style={[
            styles.kart,
            {
              marginBottom: 0,
              padding: 13,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              borderColor: seciliPanelId === null ? tema.vurgu : tema.sinir,
            },
          ]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}>
              Tüm İşletmeler (Konsolide)
            </Text>
            <Text style={styles.panelEtiket}>
              {kurumsalPaneller.length} işletme · Birleşik görünüm
            </Text>
          </View>
          {seciliPanelId === null ? (
            <Ionicons name="checkmark-circle" size={20} color={tema.vurgu} />
          ) : null}
        </TepkiliKart>

        {kurumsalPaneller.map((p) => {
          const aktifMi = seciliPanelId === p.id;
          return (
            <TepkiliKart
              key={p.id}
              onPress={() => {
                void Haptics.selectionAsync();
                onPanelSec(p);
              }}
              style={[
                styles.kart,
                {
                  marginBottom: 0,
                  padding: 13,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  borderColor: aktifMi ? tema.vurgu : tema.sinir,
                },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{ fontSize: 14, fontWeight: '700', color: tema.metin }}
                  numberOfLines={1}
                >
                  {p.ad}
                </Text>
                <Text style={styles.panelEtiket}>
                  {p.finans_katmani_aktif
                    ? 'Finans & Operasyon'
                    : 'Yalnızca Operasyon'}
                </Text>
              </View>
              {aktifMi ? (
                <Ionicons name="checkmark-circle" size={20} color={tema.vurgu} />
              ) : null}
            </TepkiliKart>
          );
        })}
      </ScrollView>
    </BottomSheetKapsayici>
  );
}

interface KisiKartlariSheetProps {
  seciliKisiGrubu: { ad: string; kartlar: KartKaydi[] } | null;
  paneller: PanelGorunumu[];
  onKapat: () => void;
  onKartDetayAc?: (kart: KartKaydi) => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
}

export function KisiKartlariSheet({
  seciliKisiGrubu,
  paneller,
  onKapat,
  onKartDetayAc,
  tema,
  styles,
  blurTargetRef,
}: KisiKartlariSheetProps) {
  return (
    <BottomSheetKapsayici
      acikMi={Boolean(seciliKisiGrubu)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
    >
      <View style={styles.modalUst}>
        <Text style={styles.modalBaslik}>
          {seciliKisiGrubu?.ad ?? 'Açık Kartlar'}
        </Text>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: 400 }}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
      >
        {(seciliKisiGrubu?.kartlar ?? []).map((k) => (
          <TepkiliKart
            key={k.id}
            onPress={() => {
              onKapat();
              onKartDetayAc?.(k);
            }}
            style={[
              styles.kart,
              {
                marginBottom: 0,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: tema.metin,
                }}
                numberOfLines={1}
              >
                {k.baslik}
              </Text>
              <Text style={styles.panelEtiket} numberOfLines={1}>
                {panelAdiBul(k.panel_id, paneller)}
                {k.vade_tarihi ? ` · Vade: ${tarihKisaBicimle(k.vade_tarihi)}` : ''}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={15}
              color={tema.solukMetin}
            />
          </TepkiliKart>
        ))}
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
