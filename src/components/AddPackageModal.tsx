import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '../theme';
import { UNKNOWN_LOCATION, extractFromSms } from '../sms/matchEngine';
import type { MatchConfig } from '../sms/matchEngine';

interface AddPackageModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (code: string, location: string, note: string, body: string) => void;
  /** 地点下拉选项，来自设置中的取件地址关键词 */
  locationOptions: string[];
  /** 识别取件码与地点时使用的匹配配置 */
  config: MatchConfig;
}

/** 手动添加取件码：智能识别 + 取件码 + 地点下拉 + 备注 */
export function AddPackageModal({
  visible,
  onClose,
  onAdd,
  locationOptions,
  config,
}: AddPackageModalProps) {
  const [rawText, setRawText] = useState('');
  const [recognizeHint, setRecognizeHint] = useState('');
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [locationOpen, setLocationOpen] = useState(false);
  const scale = useSharedValue(0.9);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setRawText('');
      setRecognizeHint('');
      setCode('');
      setLocation('');
      setNote('');
      setLocationOpen(false);
      scale.value = 0.9;
      opacity.value = 0;
      scale.value = withSpring(1, { damping: 52, stiffness: 1200 });
      opacity.value = withTiming(1, { duration: 40, easing: Easing.out(Easing.ease) });
    }
  }, [visible]);

  /** 从粘贴的短信里提取取件码与地点，自动填入表单 */
  const handleRecognize = () => {
    const text = rawText.trim();
    if (!text) {
      return;
    }
    const extracted = extractFromSms(text, config);
    if (extracted.length === 0) {
      setRecognizeHint('未识别到取件码，可手动填写');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const first = extracted[0];
    setCode(first.code);
    if (first.location && first.location !== UNKNOWN_LOCATION) {
      setLocation(first.location);
    }
    setLocationOpen(false);
    setRecognizeHint(
      extracted.length > 1
        ? `识别到 ${extracted.length} 个取件码，已填入 ${first.code}`
        : '已自动填写，请核对',
    );
    Keyboard.dismiss();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const backdropStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const canSubmit = code.trim().length > 0 && location.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) {
      return;
    }
    onAdd(code.trim(), location.trim(), note.trim(), rawText.trim());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close}>
      <Animated.View style={[styles.backdrop, backdropStyle]} />

      <View style={styles.center} pointerEvents="box-none">
        <Animated.View style={[styles.card, cardStyle]}>
          <View style={styles.header}>
            <Text style={styles.title}>手动新增</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="关闭"
              onPress={close}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.field}>
            <View style={styles.recognizeHeader}>
              <Text style={styles.fieldLabel}>智能识别</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="识别短信内容"
                disabled={rawText.trim().length === 0}
                onPress={handleRecognize}
                style={({ pressed }) => [
                  styles.recognizeBtn,
                  rawText.trim().length === 0 ? styles.recognizeBtnDisabled : null,
                  pressed && styles.btnPressed,
                ]}
              >
                <Ionicons name="sparkles" size={14} color={colors.primary} />
                <Text style={styles.recognizeBtnText}>识别</Text>
              </Pressable>
            </View>
            <TextInput
              style={[styles.input, styles.recognizeInput]}
              value={rawText}
              onChangeText={(text) => {
                setRawText(text);
                if (recognizeHint) {
                  setRecognizeHint('');
                }
              }}
              placeholder="把取件短信粘贴到这里，点「识别」自动填写"
              placeholderTextColor={colors.textTertiary}
              multiline
              textAlignVertical="top"
            />
            {recognizeHint ? <Text style={styles.recognizeHintText}>{recognizeHint}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>取件码</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="如 1-2-3040"
              placeholderTextColor={colors.textTertiary}
              returnKeyType="next"
              autoCapitalize="characters"
              autoCorrect={false}
            />
          </View>

          <View style={[styles.field, styles.locationField]}>
            <Text style={styles.fieldLabel}>取件地点</Text>
            <View style={styles.selectWrap}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="选择取件地点"
                onPress={() => {
                  Keyboard.dismiss();
                  setLocationOpen((prev) => !prev);
                }}
                style={({ pressed }) => [styles.input, styles.selectRow, pressed && styles.btnPressed]}
              >
                <Text
                  style={[styles.selectText, location ? null : styles.placeholder]}
                  numberOfLines={1}
                >
                  {location || '请选择地点'}
                </Text>
                <Ionicons
                  name={locationOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={colors.textSecondary}
                />
              </Pressable>

              {locationOpen ? (
                <View style={styles.optionPanel}>
                  {locationOptions.length > 0 ? (
                    <ScrollView
                      style={styles.optionList}
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                    >
                      {locationOptions.map((option) => {
                        const selected = option === location;
                        return (
                          <Pressable
                            key={option}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              setLocation(option);
                              setLocationOpen(false);
                            }}
                            style={[styles.optionRow, selected && styles.optionRowSelected]}
                          >
                            <Text
                              style={[styles.optionText, selected && styles.optionTextSelected]}
                              numberOfLines={1}
                            >
                              {option}
                            </Text>
                            {selected ? (
                              <Ionicons name="checkmark" size={16} color={colors.primary} />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  ) : (
                    <Text style={styles.emptyHint}>暂无地点，请先在设置中添加取件地址关键词</Text>
                  )}
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>备注（可选）</Text>
            <TextInput
              style={[styles.input, styles.noteInput]}
              value={note}
              onChangeText={setNote}
              placeholder="如「大件，需手推车」"
              placeholderTextColor={colors.textTertiary}
              multiline
              textAlignVertical="top"
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="确认添加"
            disabled={!canSubmit}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitBtn,
              canSubmit ? null : styles.submitDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.submitText}>确认添加</Text>
          </Pressable>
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadow.modal,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
  },
  field: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    fontWeight: '600',
    marginBottom: 4,
  },
  recognizeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  recognizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySofter,
  },
  recognizeBtnDisabled: {
    opacity: 0.4,
  },
  recognizeBtnText: {
    fontSize: fontSize.xs,
    color: colors.primary,
    fontWeight: '600',
  },
  recognizeInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  recognizeHintText: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 4,
  },
  input: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: fontSize.md,
    color: colors.text,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    marginRight: spacing.sm,
  },
  placeholder: {
    color: colors.textTertiary,
  },
  locationField: {
    zIndex: 10,
  },
  selectWrap: {
    position: 'relative',
  },
  optionPanel: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    zIndex: 20,
    ...shadow.card,
    elevation: 8,
  },
  optionList: {
    maxHeight: 160,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  optionRowSelected: {
    backgroundColor: colors.primarySofter,
  },
  optionText: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    marginRight: spacing.sm,
  },
  optionTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  emptyHint: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.sm,
    color: colors.textTertiary,
  },
  noteInput: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  submitDisabled: {
    opacity: 0.4,
  },
  btnPressed: {
    opacity: 0.85,
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: fontSize.md,
    fontWeight: '700',
  },
});
