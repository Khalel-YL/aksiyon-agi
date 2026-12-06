import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { panelSessizSaatGuncelleRpc } from '../services/veriServisi';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';
import { PanelGorunumu } from '../types';
import {
  SESSIZ_SAAT_SABLONLARI,
  kullaniciDostuHataMesaji,
  saatFormatGecerliMi,
  saatMetniFormatla,
  sessizSaatteMi,
} from '../utils/helpers';
import { BottomSheetKapsayici } from './BottomSheetKapsayici';

interface PanelSessizSaatModaliProps {
  panel: PanelGorunumu | null;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: React.RefObject<any>;
  onKapat: () => void;
  onGuncellendi: (mesaj: string) => Promise<void>;
}

export function PanelSessizSaatModali({
  panel,
  tema,
  styles,
  blurTargetRef,
  onKapat,
  onGuncellendi,
}: PanelSessizSaatModaliProps) {
  const [aktif, setAktif] = useState(false);
  const [baslangic, setBaslangic] = useState('22:00');
  const [bitis, setBitis] = useState('08:00');
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const [hata, setHata] = useState('');

  useEffect(() => {
    if (!panel) {
      setHata('');
      return;
    }
    setAktif(Boolean(panel.sessiz_saat_aktif));
    setBaslangic(saatMetniFormatla(panel.sessiz_baslangic ?? '22:00'));
    setBitis(saatMetniFormatla(panel.sessiz_bitis ?? '08:00'));
    setHata('');
  }, [panel]);

  const suAnSessizMi = sessizSaatteMi(aktif, baslangic, bitis);

  const kaydet = async () => {
    if (!panel) return;
    if (!saatFormatGecerliMi(baslangic) || !saatFormatGecerliMi(bitis)) {
      setHata('Saat formatı HH:MM olmalıdır (ör. 22:00 ve 08:00).');
      return;
    }

    setKaydediliyor(true);
    setHata('');
    try {
      await panelSessizSaatGuncelleRpc(panel.id, aktif, baslangic, bitis);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onKapat();
      await onGuncellendi(
        aktif
          ? `"${panel.ad}" için sessiz saat (${baslangic}–${bitis}) kaydedildi.`
          : `"${panel.ad}" için sessiz saat kapatıldı.`
      );
    } catch (e: unknown) {
      setHata(
        kullaniciDostuHataMesaji(e, 'Panel sessiz saat ayarı güncellenemedi.')
      );
    } finally {
      setKaydediliyor(false);
    }
  };

  return (
    <BottomSheetKapsayici
      acikMi={Boolean(panel)}
      onKapat={onKapat}
      tema={tema}
      styles={styles}
      blurTargetRef={blurTargetRef}
      klavyeKorumali
    >
      <View style={styles.modalUst}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={styles.modalBaslik} numberOfLines={1}>
            Panel Sessiz Saatleri
          </Text>
          {panel ? (
            <Text style={styles.kisiSatiri} numberOfLines={1}>
              {panel.ad} • {panel.panel_kodu}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity style={styles.modalKapatButon} onPress={onKapat}>
          <Ionicons name="close" size={18} color={tema.ikincilMetin} />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: 500 }}
      >
        <View
          style={[
            styles.detayBilgiKutu,
            {
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 12,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.kartBaslik}>Panel Sessiz Saati</Text>
            <Text style={styles.kisiSatiri}>
              Aktifken acil olmayan yeni kayıtlar üyelerin akışında bekletilir.
            </Text>
          </View>
          <Switch
            value={aktif}
            onValueChange={(deger) => {
              setAktif(deger);
              Haptics.selectionAsync().catch(() => {});
            }}
            trackColor={{ false: tema.sinir, true: tema.vurgu }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 12,
            paddingVertical: 9,
            borderRadius: 12,
            backgroundColor: suAnSessizMi
              ? tema.uyariYumusak
              : tema.ikincilYuzey,
            marginBottom: 14,
          }}
        >
          <Ionicons
            name={suAnSessizMi ? 'moon' : 'sunny-outline'}
            size={15}
            color={suAnSessizMi ? tema.uyari : tema.solukMetin}
          />
          <Text
            style={{
              fontSize: 12.5,
              fontWeight: '600',
              color: suAnSessizMi ? tema.uyari : tema.ikincilMetin,
            }}
          >
            {!aktif
              ? 'Durum: Devre dışı (Normal akış)'
              : suAnSessizMi
              ? 'Durum: Şu an sessiz saat aktif'
              : 'Durum: Planlı (Şu an normal akış)'}
          </Text>
        </View>

        <Text style={styles.alanEtiketi}>Hazır Saat Aralıkları</Text>
        <View style={[styles.filtreSatir, { marginBottom: 12 }]}>
          {SESSIZ_SAAT_SABLONLARI.map((sablon) => {
            const seciliMi =
              baslangic === sablon.baslangic && bitis === sablon.bitis;
            return (
              <TouchableOpacity
                key={sablon.etiket}
                style={[styles.filtreHap, seciliMi && styles.aktifFiltreHap]}
                onPress={() => {
                  setBaslangic(sablon.baslangic);
                  setBitis(sablon.bitis);
                  if (hata) setHata('');
                }}
              >
                <Text
                  style={[
                    styles.filtreYazi,
                    seciliMi && styles.aktifFiltreYazi,
                  ]}
                >
                  {sablon.baslangic} – {sablon.bitis} ({sablon.etiket})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.alanEtiketi}>Başlangıç (SS:DD)</Text>
            <TextInput
              style={styles.girdi}
              value={baslangic}
              onChangeText={(metin) => {
                setBaslangic(metin);
                if (hata) setHata('');
              }}
              placeholder="22:00"
              placeholderTextColor={tema.placeholder}
              maxLength={5}
              keyboardType="numbers-and-punctuation"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.alanEtiketi}>Bitiş (SS:DD)</Text>
            <TextInput
              style={styles.girdi}
              value={bitis}
              onChangeText={(metin) => {
                setBitis(metin);
                if (hata) setHata('');
              }}
              placeholder="08:00"
              placeholderTextColor={tema.placeholder}
              maxLength={5}
              keyboardType="numbers-and-punctuation"
            />
          </View>
        </View>

        {hata ? <Text style={styles.hataYazi}>{hata}</Text> : null}

        <TouchableOpacity
          style={[styles.anaButon, kaydediliyor && { opacity: 0.7 }]}
          onPress={kaydet}
          disabled={kaydediliyor}
        >
          <Ionicons
            name="moon-outline"
            size={18}
            color={tema.monokromButonYazi}
          />
          <Text style={styles.anaButonYazi}>
            {kaydediliyor ? 'Kaydediliyor...' : 'Panel Sessiz Saatini Kaydet'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </BottomSheetKapsayici>
  );
}
