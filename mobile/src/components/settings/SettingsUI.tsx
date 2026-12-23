import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';

import { useTheme } from '@/src/context/ThemeContext';
import { colors } from '@/src/theme/colors';

export function SettingsGroupCard({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  return (
    <View
      style={[
        styles.groupCard,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      {children}
    </View>
  );
}

export function SettingsDivider() {
  const { palette } = useTheme();
  return <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />;
}

export function SettingsGroupLabel({ label }: { label: string }) {
  const { palette } = useTheme();
  return (
    <Text style={[styles.groupLabel, { color: palette.textMuted }]}>{label}</Text>
  );
}

export function SettingsNavRow({
  icon,
  title,
  subtitle,
  onPress,
  danger,
  rightText,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  danger?: boolean;
  rightText?: string;
}) {
  const { palette, triggerHaptic } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.78 }]}
      onPress={() => {
        triggerHaptic('light');
        onPress();
      }}
    >
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: danger ? palette.dangerBg : palette.violetLight },
        ]}
      >
        {icon}
      </View>
      <View style={styles.rowBody}>
        <Text
          style={[
            styles.rowTitle,
            { color: danger ? palette.danger : palette.textPrimary },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.rowSub, { color: palette.textMuted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightText ? (
        <Text style={[styles.rightText, { color: palette.textSecondary }]}>
          {rightText}
        </Text>
      ) : null}
      <ChevronRight size={18} color={danger ? palette.danger : palette.textMuted} />
    </Pressable>
  );
}

export function SettingsBottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  titleColor,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  titleColor?: string;
  children: React.ReactNode;
}) {
  const { palette, reducedMotion } = useTheme();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.sheetBackdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheetCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: palette.border }]} />
          <Text style={[styles.sheetTitle, { color: titleColor || palette.textPrimary }]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.sheetSub, { color: palette.textMuted }]}>{subtitle}</Text>
          ) : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SettingsSheetOption<T extends string | number>({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  value?: T;
}) {
  const { palette, isDark, triggerHaptic } = useTheme();
  return (
    <Pressable
      style={[
        styles.sheetOptionRow,
        active && { backgroundColor: palette.violetLight },
      ]}
      onPress={() => {
        triggerHaptic('light');
        onPress();
      }}
    >
      <Text
        style={[
          styles.sheetOptionText,
          { color: active ? (isDark ? palette.white : palette.violet) : palette.textPrimary },
          active && { fontWeight: '800' },
        ]}
      >
        {label}
      </Text>
      {active && <Check size={18} color={palette.violet} />}
    </Pressable>
  );
}

export const settingsStyles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 12, paddingBottom: 42 },
  groupLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 6,
    marginLeft: 6,
    marginBottom: -4,
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  rightText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  divider: { height: 1 },
  field: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  textArea: { minHeight: 82 },
  saveWrap: { borderRadius: 16, overflow: 'hidden', marginTop: 4 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  saveText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  sheetDoneBtn: {
    marginTop: 10,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetDoneText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  versionFooter: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  groupLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 6,
    marginLeft: 6,
    marginBottom: -4,
  },
  groupCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  rightText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  divider: { height: 1 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 1, 19, 0.72)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 6,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  sheetSub: {
    fontSize: 13,
    marginBottom: 10,
  },
  sheetOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 14,
  },
  sheetOptionText: {
    fontSize: 15.5,
    fontWeight: '600',
  },
});
