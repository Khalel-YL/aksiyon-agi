import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Tema } from '../theme';
import { davetKoduAyristir } from '../utils/helpers';

interface QrTarayiciModaliProps {
  acikMi: boolean;
  tema: Tema;
  onKapat: () => void;
  onKodOkundu: (kod: string) => void;
}

export function QrTarayiciModali({
  acikMi,
  tema,
  onKapat,
  onKodOkundu,
}: QrTarayiciModaliProps) {
  const [izin, izinIste] = useCameraPermissions();
  const taramaKilitliRef = useRef(false);

  useEffect(() => {
    if (acikMi) {
      taramaKilitliRef.current = false;
    }
  }, [acikMi]);

  const barkodOkundu = async ({ data }: { data: string }) => {
    if (taramaKilitliRef.current) return;
    const ayrilmisKod = davetKoduAyristir(data);
    if (!ayrilmisKod) return;

    taramaKilitliRef.current = true;
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onKodOkundu(ayrilmisKod);
  };

  return (
    <Modal
      visible={acikMi}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onKapat}
    >
      <View style={[localStyles.kapsayici, { backgroundColor: '#060709' }]}>
        {!izin ? (
          <View style={localStyles.izinKutu}>
            <Text style={localStyles.izinBaslik}>Kamera hazırlanıyor...</Text>
          </View>
        ) : !izin.granted ? (
          <View style={localStyles.izinKutu}>
            <View style={localStyles.izinIkonDaire}>
              <Ionicons name="camera-outline" size={30} color="#FFFFFF" />
            </View>
            <Text style={localStyles.izinBaslik}>Kamera İzni Gerekli</Text>
            <Text style={localStyles.izinAciklama}>
              Panel QR kodunu okutarak hızlıca katılabilmek için kamera erişimine
              izin vermelisin.
            </Text>
            <TouchableOpacity
              style={[
                localStyles.izinButon,
                { backgroundColor: tema.monokromButonZemin },
              ]}
              onPress={izinIste}
            >
              <Text
                style={[
                  localStyles.izinButonYazi,
                  { color: tema.monokromButonYazi },
                ]}
              >
                Kamera İzni Ver
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={localStyles.kapatYaziButon} onPress={onKapat}>
              <Text style={localStyles.kapatYazi}>Vazgeç</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={localStyles.kameraKapsayici}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={barkodOkundu}
            />

            <View style={localStyles.ustBar}>
              <TouchableOpacity
                style={localStyles.kapatDaire}
                onPress={onKapat}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={localStyles.cerceveAlan}>
              <View style={localStyles.cerceve}>
                <View style={[localStyles.kose, localStyles.solUst]} />
                <View style={[localStyles.kose, localStyles.sagUst]} />
                <View style={[localStyles.kose, localStyles.solAlt]} />
                <View style={[localStyles.kose, localStyles.sagAlt]} />
              </View>
              <Text style={localStyles.ipucuYazi}>
                Panel QR kodunu çerçevenin içine hizala
              </Text>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const localStyles = StyleSheet.create({
  kapsayici: {
    flex: 1,
  },
  kameraKapsayici: {
    flex: 1,
    justifyContent: 'space-between',
  },
  ustBar: {
    paddingTop: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  kapatDaire: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(10, 12, 16, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cerceveAlan: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 60,
  },
  cerceve: {
    width: 240,
    height: 240,
    position: 'relative',
  },
  kose: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: '#FFFFFF',
  },
  solUst: {
    top: 0,
    left: 0,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 14,
  },
  sagUst: {
    top: 0,
    right: 0,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 14,
  },
  solAlt: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 14,
  },
  sagAlt: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 14,
  },
  ipucuYazi: {
    marginTop: 22,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    backgroundColor: 'rgba(10, 12, 16, 0.65)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  izinKutu: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  izinIkonDaire: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  izinBaslik: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  izinAciklama: {
    color: '#D1D5DB',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  izinButon: {
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
    marginBottom: 12,
  },
  izinButonYazi: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  kapatYaziButon: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  kapatYazi: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
});
