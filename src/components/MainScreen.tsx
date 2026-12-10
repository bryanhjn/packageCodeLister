import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '../store/AppContext';
import { useLocationGroups } from '../hooks/usePackages';
import { todayTitle } from '../utils/time';
import type { PackageRecord } from '../db/packageRepo';
import { colors, fontSize, fontWeight, spacing } from '../theme';

import { LocationCard } from './LocationCard';
import { DoneCard } from './DoneCard';
import { EmptyState } from './EmptyState';
import { FabButton } from './FabButton';
import { Toast } from './Toast';
import { AddPackageModal } from './AddPackageModal';
import { DetailModal } from './DetailModal';
import { SettingsModal } from './SettingsModal';

/**
 * 主屏幕：待取包裹（按地点聚合）+ 已取包裹 + 扫描/设置 FAB + 三个弹窗。
 * 全局状态来自 AppProvider，本组件只负责编排与本地弹窗显隐。
 */
export function MainScreen() {
  const {
    pendingPackages,
    donePackages,
    confirmingIds,
    config,
    scanning,
    toast,
    scan,
    ensurePermission,
    toggleConfirm,
    saveNote,
    restorePending,
    addPackageManual,
    dismissToast,
  } = useApp();

  const groups = useLocationGroups(pendingPackages);

  const [detailPkg, setDetailPkg] = useState<PackageRecord | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const openDetail = (pkg: PackageRecord) => {
    setDetailPkg(pkg);
    setDetailVisible(true);
  };
  const closeDetail = () => setDetailVisible(false);

  const handleScan = async () => {
    // 先确保短信权限，再触发扫描；权限缺失时由 ensurePermission 弹窗引导
    const ok = await ensurePermission();
    if (ok) {
      scan();
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>取件码助手</Text>
          <Text style={styles.subtitle}>{todayTitle()}</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{pendingPackages.length}</Text>
          <Text style={styles.countLabel}>待取</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={scanning}
            onRefresh={handleScan}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {groups.length === 0 ? (
          <EmptyState onRefresh={handleScan} />
        ) : (
          <View style={styles.list}>
            {groups.map((group, index) => (
              <LocationCard
                key={`${group.location}-${index}`}
                group={group}
                index={index}
                confirmingIds={confirmingIds}
                onToggle={toggleConfirm}
                onOpenDetail={openDetail}
              />
            ))}
          </View>
        )}

        <DoneCard items={donePackages} onOpenDetail={openDetail} />
      </ScrollView>

      <FabButton
        icon="settings-outline"
        iconColor={colors.textSecondary}
        bgColor={colors.surface}
        side="left"
        onPress={() => setSettingsVisible(true)}
        accessibilityLabel="打开设置"
      />
      <FabButton
        icon="add"
        iconColor="#FFFFFF"
        bgColor={colors.primary}
        side="right"
        onPress={() => setAddVisible(true)}
        accessibilityLabel="手动新增取件码"
      />

      <Toast message={toast} onDismiss={dismissToast} />

      <AddPackageModal
        visible={addVisible}
        onClose={() => setAddVisible(false)}
        onAdd={addPackageManual}
        locationOptions={config.locationKeywords}
        config={config}
      />
      <DetailModal
        pkg={detailPkg}
        visible={detailVisible}
        onClose={closeDetail}
        onSaveNote={saveNote}
        onRestore={restorePending}
      />
      <SettingsModal visible={settingsVisible} onClose={() => setSettingsVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: fontSize.xxl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  subtitle: {
    marginTop: 2,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  countBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 56,
    marginLeft: spacing.md,
  },
  countText: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.primary,
  },
  countLabel: {
    fontSize: fontSize.xs,
    color: colors.primary,
    marginTop: -2,
  },
  scrollContent: {
    flexGrow: 1,
    // 底部留出 FAB 高度，避免最后一张卡片被遮挡
    paddingBottom: spacing.xxxl + 64,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
});
