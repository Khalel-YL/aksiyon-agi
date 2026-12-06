import * as Haptics from 'expo-haptics';
import React, { ReactNode, useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  StyleProp,
  ViewStyle,
} from 'react-native';

interface TepkiliKartProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  kapsayiciStyle?: StyleProp<ViewStyle>;
  onPress?: (event: GestureResponderEvent) => void;
  onLongPress?: (event: GestureResponderEvent) => void;
  disabled?: boolean;
  haptik?: boolean;
  olcekHedefi?: number;
}

/**
 * Dokunulduğunda yaylı hafif küçülme (scale: 0.975) ve geri dönüş
 * ile isteğe bağlı ince haptik tık sağlayan ortak kart sarmalayıcısı.
 */
export function TepkiliKart({
  children,
  style,
  kapsayiciStyle,
  onPress,
  onLongPress,
  disabled = false,
  haptik = true,
  olcekHedefi = 0.975,
}: TepkiliKartProps) {
  const olcek = useRef(new Animated.Value(1)).current;

  const basildi = () => {
    if (disabled) return;
    Animated.spring(olcek, {
      toValue: olcekHedefi,
      speed: 28,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  const birakildi = () => {
    Animated.spring(olcek, {
      toValue: 1,
      speed: 22,
      bounciness: 7,
      useNativeDriver: true,
    }).start();
  };

  const tiklandi = (event: GestureResponderEvent) => {
    if (disabled || !onPress) return;
    if (haptik) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress(event);
  };

  return (
    <Animated.View style={[kapsayiciStyle, { transform: [{ scale: olcek }] }]}>
      <Pressable
        onPress={onPress ? tiklandi : undefined}
        onLongPress={onLongPress}
        onPressIn={basildi}
        onPressOut={birakildi}
        disabled={disabled}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
