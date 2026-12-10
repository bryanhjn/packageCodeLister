import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, radius, shadow, spacing } from '../theme';

interface FabButtonProps {
  /** 图标名（Ionicons） */
  icon: keyof typeof Ionicons.glyphMap;
  /** 图标颜色 */
  iconColor: string;
  /** 背景色 */
  bgColor: string;
  /** 左侧（设置）或右侧（刷新） */
  side: 'left' | 'right';
  /** 按压回调 */
  onPress?: () => void;
  /** 长按回调（刷新手动添加） */
  onLongPress?: () => void;
  /** 是否旋转中（刷新扫描时） */
  spinning?: boolean;
  /** 无障碍标签 */
  accessibilityLabel: string;
}

const SIZE = 56;

export function FabButton({
  icon,
  iconColor,
  bgColor,
  side,
  onPress,
  onLongPress,
  spinning = false,
  accessibilityLabel,
}: FabButtonProps) {
  const pressed = useSharedValue(0);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (spinning) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 225, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      rotation.value = withTiming(0, { duration: 50 });
    }
  }, [spinning, rotation]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(pressed.value, [0, 1], [1, 0.92]) }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View
      style={[
        styles.container,
        side === 'left' ? { left: spacing.lg } : { right: spacing.lg },
        containerStyle,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPressIn={() => {
          pressed.value = withSpring(1, { damping: 61, stiffness: 1680 });
        }}
        onPressOut={() => {
          pressed.value = withSpring(0, { damping: 61, stiffness: 1680 });
        }}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress?.();
        }}
        onLongPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onLongPress?.();
        }}
        delayLongPress={400}
        style={[styles.button, { backgroundColor: bgColor }]}
      >
        <Animated.View style={[iconStyle]}>
          <Ionicons name={icon} size={26} color={iconColor} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: spacing.xl + 8,
    zIndex: 50,
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.fab,
  },
  // 保留以备扩展（避免 Text 未用告警移除）
  label: {},
});
