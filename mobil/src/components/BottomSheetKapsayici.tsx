import { BlurView } from 'expo-blur';
import React, { ComponentRef, RefObject, useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  PanResponder,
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
  const tutamacPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 8 || (gesture.dx > 16 && Math.abs(gesture.dy) < 20),
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 55 || gesture.dx > 75) {
            onKapat();
          }
        },
      }),
    [onKapat]
  );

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
        <View
          {...tutamacPanResponder.panHandlers}
          style={{ paddingVertical: 6, alignItems: 'center' }}
        >
          <View style={styles.cekmeTutacagi} />
        </View>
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
