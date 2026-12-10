import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../hooks/useSettings';
import { checkNotificationAccess, openNotificationAccessSettings } from '../sms/smsReader';
import { appVersion } from '../utils/version';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '../theme';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

/** 初始藏匿偏移（足够大，保证任何屏幕下面板完全在屏幕外） */
const SHEET_HIDDEN_OFFSET = 900;
/** 入场：从屏幕外直接滑入到位，无回弹 */
const OPEN_SLIDE_MS = 420;
/** 出场：直接向下滑出，无回弹 */
const CLOSE_SLIDE_MS = 320;

/** 底部抽屉式设置弹窗：格式多选 + 关键词管理 + 版本号 */
export function SettingsModal({ visible, onClose }: SettingsModalProps) {
  const { formats, isFormatEnabled, toggleFormat, config, addKeyword, removeKeyword } =
    useSettings();
  const [keywordInput, setKeywordInput] = useState('');
  const [notificationAccess, setNotificationAccess] = useState<boolean | null>(null);
  const [renderSheet, setRenderSheet] = useState(false);
  const translateY = useSharedValue(SHEET_HIDDEN_OFFSET);
  const backdropOpacity = useSharedValue(0);
  const sheetHeightRef = useRef(0);
  const pendingOpenRef = useRef(false);

  /** 入场：从屏幕外直接滑入到位，无回弹 */
  const startOpen = (offset: number) => {
    translateY.value = offset;
    translateY.value = withTiming(0, { duration: OPEN_SLIDE_MS, easing: Easing.out(Easing.cubic) });
    backdropOpacity.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.ease) });
  };

  useEffect(() => {
    if (visible) {
      setRenderSheet(true);
      if (sheetHeightRef.current > 0) {
        // 已测量过面板高度，直接入场
        startOpen(sheetHeightRef.current + 40);
      } else {
        // 首次打开：等 onLayout 测量高度后再入场
        pendingOpenRef.current = true;
      }
    } else {
      pendingOpenRef.current = false;
      // 关闭：直接向下滑出（无回弹）；Modal 保持挂载到动画播完再卸载，否则看不到关闭动画
      const offset = (sheetHeightRef.current || SHEET_HIDDEN_OFFSET) + 40;
      translateY.value = withTiming(offset, {
        duration: CLOSE_SLIDE_MS,
        easing: Easing.in(Easing.cubic),
      });
      backdropOpacity.value = withTiming(0, { duration: 240 });
      const timer = setTimeout(() => setRenderSheet(false), CLOSE_SLIDE_MS + 30);
      return () => clearTimeout(timer);
    }
  }, [visible, translateY, backdropOpacity]);

  // 打开设置或从授权页返回时刷新通知权限状态
  useEffect(() => {
    if (!visible) {
      return;
    }
    let active = true;
    const sync = () => {
      checkNotificationAccess()
        .then((granted) => {
          if (active) {
            setNotificationAccess(granted);
          }
        })
        .catch((e) => console.error('[settings] 查询通知使用权失败:', e));
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        sync();
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [visible]);

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));

  const handleAddKeyword = () => {
    const value = keywordInput.trim();
    if (!value) {
      return;
    }
    addKeyword(value);
    setKeywordInput('');
  };

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal visible={renderSheet} transparent animationType="none" onRequestClose={close}>
      <TouchableWithoutFeedback onPress={close}>
        <Animated.View style={[styles.backdrop, backdropStyle]} />
      </TouchableWithoutFeedback>

      <View style={styles.sheetHost} pointerEvents="box-none">
        <Animated.View
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height || SHEET_HIDDEN_OFFSET;
            sheetHeightRef.current = h;
            if (pendingOpenRef.current) {
              pendingOpenRef.current = false;
              startOpen(h + 40);
            }
          }}
          style={[styles.sheet, sheetStyle]}
        >
          <View style={styles.grip} />

          <View style={styles.header}>
            <Text style={styles.title}>设置</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="关闭设置" onPress={close} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>取件码格式</Text>
          <Text style={styles.sectionDesc}>勾选要参与匹配的格式，可多选</Text>
          <View style={styles.chipRow}>
            {formats.map((format) => {
              const enabled = isFormatEnabled(format.id);
              return (
                <Pressable
                  key={format.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: enabled }}
                  accessibilityLabel={format.name}
                  onPress={() => toggleFormat(format.id)}
                  style={[styles.chip, enabled ? styles.chipActive : styles.chipIdle]}
                >
                  <Ionicons
                    name={enabled ? 'checkmark-circle' : 'radio-button-off'}
                    size={16}
                    color={enabled ? '#FFFFFF' : colors.textSecondary}
                  />
                  <Text
                    style={[styles.chipText, enabled ? styles.chipTextActive : styles.chipTextIdle]}
                    numberOfLines={1}
                  >
                    {format.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>取件地址关键词</Text>
          <Text style={styles.sectionDesc}>用于筛选取件短信并识别地点，可自行增删</Text>
          <View style={styles.keywordWrap}>
            {config.locationKeywords.map((keyword) => (
              <View key={keyword} style={styles.keywordTag}>
                <Text style={styles.keywordText} numberOfLines={1}>
                  {keyword}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`删除关键词 ${keyword}`}
                  hitSlop={6}
                  onPress={() => removeKeyword(keyword)}
                  style={styles.keywordRemove}
                >
                  <Ionicons name="close" size={14} color={colors.textSecondary} />
                </Pressable>
              </View>
            ))}
            {config.locationKeywords.length === 0 ? (
              <Text style={styles.emptyHint}>暂无关键词（将不过滤，按格式匹配全部短信）</Text>
            ) : null}
          </View>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={keywordInput}
              onChangeText={setKeywordInput}
              placeholder="添加关键词，如「菜鸟驿站」"
              placeholderTextColor={colors.textTertiary}
              returnKeyType="done"
              onSubmitEditing={handleAddKeyword}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="添加关键词"
              onPress={handleAddKeyword}
              style={({ pressed }) => [
                styles.addBtn,
                keywordInput.trim() ? null : styles.addBtnDisabled,
                pressed && styles.btnPressed,
              ]}
            >
              <Text style={styles.addBtnText}>添加</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>5G 消息</Text>
          <Text style={styles.sectionDesc}>
            5G 消息不会写入短信收件箱，授权通知读取后才能识别新到的取件码
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="打开通知使用权设置"
            onPress={openNotificationAccessSettings}
            style={({ pressed }) => [styles.permissionRow, pressed && styles.btnPressed]}
          >
            <Ionicons
              name={notificationAccess ? 'checkmark-circle' : 'alert-circle-outline'}
              size={18}
              color={notificationAccess ? colors.primary : colors.textSecondary}
            />
            <Text style={styles.permissionText}>
              {notificationAccess === null
                ? '正在检查通知权限…'
                : notificationAccess
                  ? '已授权读取消息通知'
                  : '未授权，5G 取件码无法识别'}
            </Text>
            <Text style={styles.permissionAction}>{notificationAccess ? '已开启' : '去授权'}</Text>
          </Pressable>

          <View style={styles.footer}>
            <Text style={styles.versionText}>v{appVersion()}</Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
  },
  sheetHost: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    ...shadow.modal,
  },
  grip: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: fontSize.md,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    marginTop: spacing.md,
  },
  sectionDesc: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipIdle: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  chipText: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginLeft: 4,
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipTextIdle: {
    color: colors.textSecondary,
  },
  keywordWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  keywordTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySofter,
    borderRadius: radius.pill,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: 4,
  },
  keywordText: {
    fontSize: fontSize.sm,
    color: colors.text,
    fontWeight: '500',
    maxWidth: 120,
  },
  keywordRemove: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHint: {
    fontSize: fontSize.sm,
    color: colors.textTertiary,
    flexShrink: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
  },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  addBtnDisabled: {
    opacity: 0.4,
  },
  btnPressed: {
    opacity: 0.85,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  permissionText: {
    flex: 1,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
  },
  permissionAction: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.primary,
  },
  footer: {
    alignItems: 'center',
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  versionText: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
  },
});
