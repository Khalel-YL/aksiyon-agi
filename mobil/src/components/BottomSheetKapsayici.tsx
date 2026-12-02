import { BlurView } from 'expo-blur';
import React, { ComponentRef, RefObject } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { UygulamaStilleri } from '../styles';
import { Tema } from '../theme';

interface BottomSheetKapsayiciProps {
  acikMi: boolean;
  onKapat: () => void;
  tema: Tema;
  styles: UygulamaStilleri;
  blurTargetRef?: RefObject<ComponentRef<typeof View> | null>;
  klavyeKorumali?: boolean;
  children: React.ReactNode;
}

export function BottomSheetKapsayici({
  acikMi,
  onKapat,
  tema,
  styles,
  blurTargetRef,
  klavyeKorumali = false,
  children,
}: BottomSheetKapsayiciProps) {
  const icerik = (
    <View style={styles.modalArkaPlan}>
      <Pressable style={styles.modalKarartma} onPress={onKapat}>
        <BlurView
          intensity={22}
          tint={tema.koyuMu ? 'dark' : 'light'}
          blurMethod="dimezisBlurView"
          blurTarget={blurTargetRef}
          style={{ flex: 1 }}
        />
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tema.overlay },
          ]}
        />
      </Pressable>
      <View style={styles.modalKutu} collapsable={false}>
        <View style={styles.cekmeTutacagi} />
        {children}
      </View>
    </View>
  );

  return (
    <Modal
      visible={acikMi}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onKapat}
    >
      {klavyeKorumali ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {icerik}
        </KeyboardAvoidingView>
      ) : (
        icerik
      )}
    </Modal>
  );
}
