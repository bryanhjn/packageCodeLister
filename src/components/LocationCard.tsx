import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import type { PackageRecord } from '../db/packageRepo';
import type { LocationGroup } from '../hooks/usePackages';
import { PackageRow } from './PackageRow';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '../theme';

interface LocationCardProps {
  group: LocationGroup;
  index: number;
  confirmingIds: number[];
  onToggle: (id: number) => void;
  onOpenDetail: (pkg: PackageRecord) => void;
}

/** 地点卡片：地点名 + 件数角标 + 该地点全部取件码行 */
export function LocationCard({
  group,
  index,
  confirmingIds,
  onToggle,
  onOpenDetail,
}: LocationCardProps) {
  return (
    <Animated.View
      entering={FadeInDown.delay(index * 25).springify().damping(48).stiffness(1040)}
      style={styles.card}
    >
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name="location" size={18} color={colors.primary} />
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {group.location}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{group.items.length} 件</Text>
        </View>
      </View>
      <View style={styles.divider} />
      {group.items.map((pkg) => (
        <PackageRow
          key={pkg.id}
          pkg={pkg}
          confirming={confirmingIds.includes(pkg.id)}
          onToggle={onToggle}
          onOpenDetail={onOpenDetail}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    marginBottom: spacing.lg,
    paddingVertical: spacing.sm,
    ...shadow.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.primarySofter,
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
  badge: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
  },
  badgeText: {
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.primary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginHorizontal: spacing.lg,
  },
});
