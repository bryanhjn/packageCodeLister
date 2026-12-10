import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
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
import type { PackageRecord } from '../db/packageRepo';
import { formatDateTime } from '../utils/time';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '../theme';

interface DetailModalProps {
  pkg: PackageRecord | null;
  visible: boolean;
  onClose: () => void;
  onSaveNote: (id: number, note: string) => void;
  onRestore: (id: number) => void;
}

/** 将短信原文按取件码切分，命中的取件码返回橙色加粗片段 */
function renderBodyWithCode(body: string, code: string) {
  if (!code) {
    return body;
  }
  const parts: React.ReactNode[] = [];
  let from = 0;
  let index = body.indexOf(code, from);
  let key = 0;
  while (index !== -1) {
    if (index > from) {
      parts.push(body.slice(from, index));
    }
    parts.push(
      <Text key={`code-${key++}`} style={styles.smsCode}>
        {code}
      </Text>,
    );
    from = index + code.length;
    index = body.indexOf(code, from);
  }
  if (from < body.length) {
    parts.push(body.slice(from));
  }
  return parts;
}

export function DetailModal({ pkg, visible, onClose, onSaveNote, onRestore }: DetailModalProps) {
  const [note, setNote] = useState('');
  const scale = useSharedValue(0.92);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (visible && pkg) {
      setNote(pkg.note ?? '');
      scale.value = 0.92;
      opacity.value = 0;
      scale.value = withSpring(1, { damping: 52, stiffness: 1200 });
      opacity.value = withTiming(1, { duration: 40, easing: Easing.out(Easing.ease) });
    }
  }, [visible, pkg]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const isDone = pkg?.status === 'done';

  const handleSave = () => {
    if (!pkg) {
      return;
    }
    onSaveNote(pkg.id, note.trim());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const handleRestore = () => {
    if (!pkg) {
      return;
    }
    onRestore(pkg.id);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); onClose(); }}>
        <Animated.View style={[styles.backdrop, backdropStyle]} />
      </TouchableWithoutFeedback>

      <View style={styles.center} pointerEvents="box-none">
        <Animated.View style={[styles.card, cardStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="关闭" onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </Pressable>

          {pkg ? (
            <View>
              <Text style={styles.code}>{pkg.code}</Text>
              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.location} numberOfLines={1}>
                  {pkg.location}
                </Text>
              </View>

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>送达时间</Text>
                <Text style={styles.fieldValue}>{formatDateTime(pkg.smsTime)}</Text>
              </View>

              {isDone && pkg.doneTime ? (
                <View style={styles.field}>
                  <Text style={styles.fieldLabel}>取件时间</Text>
                  <Text style={styles.fieldValue}>{formatDateTime(pkg.doneTime)}</Text>
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={styles.fieldLabel}>备注</Text>
                <TextInput
                  style={styles.noteInput}
                  value={note}
                  onChangeText={setNote}
                  placeholder="添加备注，例如「大件，需手推车」"
                  placeholderTextColor={colors.textTertiary}
                  multiline
                  textAlignVertical="top"
                />
              </View>

              {pkg.body ? (
                <View style={styles.smsSection}>
                  <Text style={styles.fieldLabel}>短信原文</Text>
                  <ScrollView style={styles.smsBodyBox} contentContainerStyle={styles.smsBodyContent}>
                    <Text style={styles.smsBodyText} selectable>
                      {renderBodyWithCode(pkg.body, pkg.code)}
                    </Text>
                  </ScrollView>
                </View>
              ) : null}

              <View style={styles.actions}>
                {isDone ? (
                  <Pressable accessibilityRole="button" style={styles.secondaryBtn} onPress={handleRestore}>
                    <Text style={styles.secondaryText}>恢复待取</Text>
                  </Pressable>
                ) : null}
                <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={handleSave}>
                  <Text style={styles.primaryText}>保存备注</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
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
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    ...shadow.modal,
  },
  closeBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  code: {
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    color: colors.text,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  location: {
    fontSize: fontSize.md,
    color: colors.textSecondary,
    marginLeft: 4,
    flexShrink: 1,
  },
  field: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: fontSize.xs,
    color: colors.textTertiary,
    fontWeight: '600',
    marginBottom: 4,
  },
  fieldValue: {
    fontSize: fontSize.md,
    color: colors.text,
  },
  noteInput: {
    minHeight: 72,
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: fontSize.md,
    color: colors.text,
    textAlignVertical: 'top',
  },
  smsSection: {
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  smsBodyBox: {
    maxHeight: 140,
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.md,
  },
  smsBodyContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  smsBodyText: {
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  smsCode: {
    color: colors.primary,
    fontWeight: fontWeight.bold,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.md,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginLeft: spacing.sm,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: fontSize.md,
    fontWeight: '600',
  },
  secondaryBtn: {
    backgroundColor: colors.surfaceVariant,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  secondaryText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    fontWeight: '600',
  },
});
