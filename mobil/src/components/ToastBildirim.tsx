import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import { Tema } from '../theme';

interface ToastBildirimProps {
  mesaj: string;
  tema: Tema;
  onKapat: () => void;
}

export function ToastBildirim({ mesaj, tema, onKapat }: ToastBildirimProps) {
  const gorunurluk = useRef(new Animated.Value(0)).current;
  const kaymaY = useRef(new Animated.Value(-24)).current;
  const zamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kapaniyorRef = useRef(false);

  const kapatAnimasyonlu = () => {
    if (kapaniyorRef.current) return;
    kapaniyorRef.current = true;
    if (zamanlayiciRef.current) {
      clearTimeout(zamanlayiciRef.current);
      zamanlayiciRef.current = null;
    }
    Animated.parallel([
      Animated.timing(gorunurluk, {
        toValue: 0,
        duration: 190,
        useNativeDriver: true,
      }),
      Animated.timing(kaymaY, {
        toValue: -24,
        duration: 190,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) onKapat();
    });
  };

  useEffect(() => {
    if (!mesaj) return;
    kapaniyorRef.current = false;
    gorunurluk.setValue(0);
    kaymaY.setValue(-24);

    Animated.parallel([
      Animated.spring(kaymaY, {
        toValue: 0,
        tension: 80,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(gorunurluk, {
        toValue: 1,
        duration: 210,
        useNativeDriver: true,
      }),
    ]).start();

    zamanlayiciRef.current = setTimeout(() => {
      kapatAnimasyonlu();
    }, 2200);

    return () => {
      if (zamanlayiciRef.current) {
        clearTimeout(zamanlayiciRef.current);
        zamanlayiciRef.current = null;
      }
    };
  }, [mesaj]);

  if (!mesaj) return null;

  const hataMi =
    /hata|olamadı|edilemedi|alınamadı|bulunamadı|silinemedi|reddedildi|geçersiz|iptal|yetki|eksik|uyarı|bekleniyor|yok|gir/i.test(
      mesaj
    );
  const ikonAdi: keyof typeof Ionicons.glyphMap = hataMi
    ? 'alert-circle-outline'
    : 'checkmark-circle-outline';
  const ikonRengi = hataMi ? tema.uyari : tema.vurgu;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: Platform.OS === 'ios' ? 54 : 42,
        left: 16,
        right: 16,
        alignItems: 'center',
        zIndex: 9999,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          opacity: gorunurluk,
          transform: [{ translateY: kaymaY }],
          maxWidth: '92%',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.camKenarlik,
            backgroundColor: tema.koyuMu
              ? 'rgba(18, 20, 32, 0.94)'
              : 'rgba(255, 255, 255, 0.95)',
            shadowColor: tema.golgeRenk,
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: tema.koyuMu ? 0.38 : 0.14,
            shadowRadius: 14,
            elevation: 12,
          }}
        >
          <Ionicons name={ikonAdi} size={16} color={ikonRengi} />
          <Text
            numberOfLines={2}
            style={{
              color: tema.metin,
              fontSize: 12.5,
              fontWeight: '600',
              flexShrink: 1,
            }}
          >
            {mesaj}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
