import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fontSize, spacing } from '../theme';

/**
 * 空状态：无待取包裹时的插画式占位
 */
export function EmptyState({ onRefresh }: { onRefresh?: () => void }) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name="mail-open-outline" size={56} color={colors.primaryLight} />
      </View>
      <Text style={styles.title}>暂无待取包裹</Text>
      <Text style={styles.desc}>点击右下角刷新按钮{'\n'}扫描近 3 天短信自动提取取件码</Text>
      {onRefresh ? (
        <Text style={styles.hint} onPress={onRefresh}>
          立即刷新 →
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl + 16,
    paddingHorizontal: spacing.xl,
  },
  iconWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.primarySofter,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  desc: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  hint: {
    marginTop: spacing.lg,
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.primary,
  },
});
