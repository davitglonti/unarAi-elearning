import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
} from 'lucide-react-native';

import { useTheme } from '@/src/context/ThemeContext';
import { colors } from '@/src/theme/colors';

export interface AppAlertButton {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export type AppAlertVariant = 'success' | 'error' | 'warning' | 'info';

interface AppAlertPayload {
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
  variant?: AppAlertVariant;
}

type AlertListener = (payload: AppAlertPayload | null) => void;

let activeListener: AlertListener | null = null;

function inferVariant(title: string, buttons?: AppAlertButton[]): AppAlertVariant {
  const t = (title || '').toLowerCase();
  if (buttons?.some((b) => b.style === 'destructive')) return 'warning';
  if (
    t.includes('შენახულ') ||
    t.includes('წარმატ') ||
    t.includes('განახლდა') ||
    t.includes('გააქტიურდა') ||
    t.includes('მზად') ||
    t.includes('დადასტურდა')
  ) {
    return 'success';
  }
  if (
    t.includes('შეცდომა') ||
    t.includes('ვერ ') ||
    t.includes('არასწორ')
  ) {
    return 'error';
  }
  if (
    t.includes('ჩაკეტილ') ||
    t.includes('დადასტურება') ||
    t.includes('ნებართვა') ||
    t.includes('მიუწვდომელ') ||
    t.includes('გამორთ') ||
    t.includes('გაფრთხილება') ||
    t.includes('წვდომა')
  ) {
    return 'warning';
  }
  return 'info';
}

export function appAlert(
  title: string,
  message?: string,
  buttons?: AppAlertButton[],
  variant?: AppAlertVariant
): void {
  if (!activeListener) return;
  activeListener({
    title,
    message,
    buttons:
      buttons && buttons.length > 0
        ? buttons
        : [{ text: 'კარგი', style: 'default' }],
    variant: variant || inferVariant(title, buttons),
  });
}

export function AppAlertHost() {
  const { palette, isDark, reducedMotion } = useTheme();
  const [payload, setPayload] = useState<AppAlertPayload | null>(null);

  useEffect(() => {
    activeListener = (next) => setPayload(next);
    return () => {
      activeListener = null;
    };
  }, []);

  if (!payload) return null;

  const variant = payload.variant || 'info';
  const buttons =
    payload.buttons && payload.buttons.length > 0
      ? payload.buttons
      : [{ text: 'კარგი', style: 'default' as const }];

  const iconMeta =
    variant === 'success'
      ? { Icon: CheckCircle2, color: palette.emerald, bg: palette.emeraldBg }
      : variant === 'error'
        ? { Icon: XCircle, color: palette.danger, bg: palette.dangerBg }
        : variant === 'warning'
          ? { Icon: AlertTriangle, color: palette.amber, bg: palette.amberBg }
          : { Icon: Info, color: palette.violet, bg: palette.violetLight };

  const IconComponent = iconMeta.Icon;

  const handlePress = (btn: AppAlertButton) => {
    setPayload(null);
    if (btn.onPress) {
      setTimeout(() => btn.onPress?.(), 80);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      statusBarTranslucent
      onRequestClose={() => setPayload(null)}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            const cancelBtn = buttons.find((b) => b.style === 'cancel');
            if (cancelBtn) {
              handlePress(cancelBtn);
            } else if (buttons.length === 1) {
              handlePress(buttons[0]);
            }
          }}
        />
        <View
          style={[
            styles.card,
            {
              backgroundColor: isDark ? '#140E29' : palette.card,
              borderColor: isDark ? 'rgba(139,92,246,0.32)' : palette.border,
            },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: iconMeta.bg }]}>
            <IconComponent size={28} color={iconMeta.color} />
          </View>

          <Text style={[styles.title, { color: palette.textPrimary }]}>
            {payload.title}
          </Text>

          {payload.message ? (
            <Text style={[styles.message, { color: palette.textSecondary }]}>
              {payload.message}
            </Text>
          ) : null}

          <View
            style={[
              styles.btnRow,
              buttons.length > 2 && { flexDirection: 'column' },
            ]}
          >
            {buttons.map((btn, idx) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              const label = btn.text || (isCancel ? 'გაუქმება' : 'კარგი');

              if (isCancel) {
                return (
                  <Pressable
                    key={`${label}-${idx}`}
                    style={({ pressed }) => [
                      styles.btn,
                      styles.cancelBtn,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.border,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                    onPress={() => handlePress(btn)}
                  >
                    <Text
                      style={[
                        styles.btnText,
                        { color: palette.textSecondary },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              }

              if (isDestructive) {
                return (
                  <Pressable
                    key={`${label}-${idx}`}
                    style={({ pressed }) => [
                      styles.btn,
                      { backgroundColor: palette.danger },
                      pressed && { opacity: 0.85 },
                    ]}
                    onPress={() => handlePress(btn)}
                  >
                    <Text style={[styles.btnText, { color: colors.white }]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              }

              return (
                <Pressable
                  key={`${label}-${idx}`}
                  style={({ pressed }) => [
                    styles.primaryWrap,
                    pressed && { opacity: 0.88 },
                  ]}
                  onPress={() => handlePress(btn)}
                >
                  <LinearGradient
                    colors={[colors.violet, colors.violetDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.btn}
                  >
                    <Text style={[styles.btnText, { color: colors.white }]}>
                      {label}
                    </Text>
                  </LinearGradient>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 1, 19, 0.74)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.45,
    shadowRadius: 28,
    elevation: 18,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  primaryWrap: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  btn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  cancelBtn: {
    borderWidth: 1,
  },
  btnText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
});
