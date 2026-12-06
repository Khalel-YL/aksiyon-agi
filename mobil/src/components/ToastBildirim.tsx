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
  const kaymaY = useRef(new Animated.Value(20)).current;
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
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(kaymaY, {
        toValue: 20,
        duration: 200,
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
    kaymaY.setValue(20);

    Animated.parallel([
      Animated.spring(kaymaY, {
        toValue: 0,
        tension: 75,
        friction: 11,
        useNativeDriver: true,
      }),
      Animated.timing(gorunurluk, {
        toValue: 1,
        duration: 220,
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
        bottom: Platform.OS === 'ios' ? 124 : 108,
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
          maxWidth: '94%',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 9,
            paddingHorizontal: 16,
            paddingVertical: 11,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tema.koyuMu
              ? 'rgba(255, 255, 255, 0.16)'
              : 'rgba(23, 26, 32, 0.12)',
            backgroundColor: tema.koyuMu
              ? 'rgba(19, 21, 30, 0.96)'
              : 'rgba(23, 26, 32, 0.95)',
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: 0.3,
            shadowRadius: 16,
            elevation: 10,
          }}
        >
          <Ionicons name={ikonAdi} size={17} color={ikonRengi} />
          <Text
            style={{
              color: '#F8FAFC',
              fontSize: 13,
              fontWeight: '600',
              lineHeight: 18,
              flexShrink: 1,
            }}
            numberOfLines={2}
          >
            {mesaj}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}
