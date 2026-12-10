import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors, fontSize, radius, shadow, spacing } from '../theme';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
  duration?: number;
}

export function Toast({ message, onDismiss, duration = 2200 }: ToastProps) {
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!message) {
      opacity.value = withTiming(0, { duration: 40 });
      return;
    }
    opacity.value = withTiming(1, { duration: 45, easing: Easing.out(Easing.ease) });
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [message, onDismiss, duration, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));

  if (!message) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Animated.View style={[styles.bubble, style]}>
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: spacing.xxxl + 8,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 80,
  },
  bubble: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    ...shadow.modal,
  },
  text: {
    color: '#FFFFFF',
    fontSize: fontSize.md,
    fontWeight: '500',
  },
});
