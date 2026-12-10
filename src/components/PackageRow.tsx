import React, { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
  Easing,
  withSpring,
  FadeOut,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { PackageRecord } from '../db/packageRepo';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';
import { CONFIRM_DURATION_MS } from '../theme';

const RING_SIZE = 36;
const STROKE = 3;
const R = (RING_SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface PackageRowProps {
  pkg: PackageRecord;
  confirming: boolean;
  onToggle: (id: number) => void;
  onOpenDetail: (pkg: PackageRecord) => void;
}

function PackageRowImpl({ pkg, confirming, onToggle, onOpenDetail }: PackageRowProps) {
  const progress = useSharedValue(1);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (confirming) {
      progress.value = 1;
      progress.value = withTiming(0, {
        duration: CONFIRM_DURATION_MS,
        easing: Easing.linear,
      });
      scale.value = withSpring(0.9, { damping: 54, stiffness: 1280 });
    } else {
      progress.value = 1;
      scale.value = withSpring(1, { damping: 54, stiffness: 1280 });
    }
  }, [confirming, progress, scale]);

  const strokeDashoffset = useDerivedValue(() => CIRC * (1 - progress.value));
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: strokeDashoffset.value,
  }));
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View exiting={FadeOut.duration(55)}>
    <View style={styles.row}>
      {confirming ? (
        <View style={styles.confirmBg} pointerEvents="none" />
      ) : null}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: confirming }}
        accessibilityLabel={`勾选取件码 ${pkg.code}`}
        hitSlop={8}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onToggle(pkg.id);
        }}
        style={styles.checkHit}
      >
        <View style={styles.ringWrap}>
          {confirming ? (
            <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ring}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={R}
                stroke={colors.primarySoft}
                strokeWidth={STROKE}
                fill="none"
              />
              <AnimatedCircle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={R}
                stroke={colors.primary}
                strokeWidth={STROKE}
                fill="none"
                strokeDasharray={CIRC}
                strokeLinecap="round"
                transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                animatedProps={animatedProps}
              />
            </Svg>
          ) : null}
          <Animated.View
            style={[
              styles.dot,
              confirming ? styles.dotActive : styles.dotIdle,
              dotStyle,
            ]}
          >
            {confirming ? (
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
            ) : null}
          </Animated.View>
        </View>
      </Pressable>

      <View style={styles.main}>
        <View style={styles.codeRow}>
          <Text style={styles.code} numberOfLines={1}>
            {pkg.code}
          </Text>
          {!confirming && pkg.note ? (
            <Text style={styles.note} numberOfLines={1}>
              {' · '}
              {pkg.note}
            </Text>
          ) : null}
        </View>
        {confirming ? (
          <Text style={styles.hint}>1.5 秒后移入已取，再次点击撤销</Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="查看详情"
        hitSlop={6}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onOpenDetail(pkg);
        }}
        style={styles.detailBtn}
      >
        <Text style={styles.detailText}>详情</Text>
      </Pressable>
    </View>
    </Animated.View>
  );
}

export const PackageRow = memo(PackageRowImpl);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  confirmBg: {
    position: 'absolute',
    top: 0,
    left: spacing.sm,
    right: spacing.sm,
    bottom: 0,
    backgroundColor: colors.primarySofter,
    borderRadius: radius.md,
  },
  checkHit: {
    padding: spacing.xs,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
  },
  dot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotIdle: {
    borderColor: colors.textTertiary,
    backgroundColor: 'transparent',
  },
  dotActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  main: {
    flex: 1,
    marginLeft: spacing.md,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  code: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    letterSpacing: 0.5,
  },
  note: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    flexShrink: 1,
  },
  hint: {
    marginTop: 2,
    fontSize: fontSize.xs,
    color: colors.primary,
    fontWeight: '500',
  },
  detailBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailText: {
    fontSize: fontSize.sm,
    color: colors.primary,
    fontWeight: '600',
  },
});
