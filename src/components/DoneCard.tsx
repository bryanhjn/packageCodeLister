import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { PackageRecord } from '../db/packageRepo';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '../theme';

interface DoneCardProps {
  items: PackageRecord[];
  onOpenDetail: (pkg: PackageRecord) => void;
}

/** 已取包裹卡片：固定底部，最近 30 条降序，可折叠 */
export function DoneCard({ items, onOpenDetail }: DoneCardProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={expanded ? '收起已取包裹' : '展开已取包裹'}
        onPress={() => {
          Haptics.selectionAsync();
          setExpanded((v) => !v);
        }}
        style={styles.header}
      >
        <View style={styles.iconWrap}>
          <Ionicons name="checkmark-done" size={18} color={colors.success} />
        </View>
        <Text style={styles.title}>已取包裹</Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textSecondary}
        />
      </Pressable>

      {expanded ? (
        items.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>暂无已取记录</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {items.map((pkg, i) => (
              <Animated.View
                key={pkg.id}
                entering={FadeInDown.delay(i * 10).springify().damping(46).stiffness(960)}
                exiting={FadeOut.duration(30)}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="查看详情"
                  style={styles.row}
                  onPress={() => onOpenDetail(pkg)}
                >
                  <Text style={styles.locationTag} numberOfLines={1}>
                    【{pkg.location}】
                  </Text>
                  <Text style={styles.code} numberOfLines={1}>
                    {pkg.code}
                  </Text>
                  <View style={styles.detailBtn}>
                    <Text style={styles.detailText}>详情</Text>
                  </View>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    marginBottom: spacing.lg,
    marginHorizontal: spacing.lg,
    ...shadow.card,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  title: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
  },
  list: {
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  locationTag: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  code: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginLeft: 2,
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
  emptyWrap: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: fontSize.md,
    color: colors.textTertiary,
  },
});
