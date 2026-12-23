import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  Fingerprint,
  KeyRound,
  Lock,
  ScanFace,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { appAlert } from '@/src/components/AppAlertModal';
import {
  SettingsBottomSheet,
  SettingsDivider,
  SettingsGroupCard,
  SettingsNavRow,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  clearBiometricCredentials,
  getFaceIdLockEnabled,
  getFingerprintLockEnabled,
  setBiometricLockEnabled,
  setFaceIdLockEnabled,
  setFingerprintLockEnabled,
} from '@/src/services/preferences';

export default function SecuritySettingsScreen() {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const { palette, triggerHaptic } = useTheme();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [is2faEnabled, setIs2faEnabled] = useState(Boolean(user?.isTwoFactorEnabled));
  const [recoveryRemaining, setRecoveryRemaining] = useState(
    user?.twoFactorRecoveryCodesRemaining ?? 0
  );
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; otpAuthUri: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaActionMode, setTwoFaActionMode] = useState<'none' | 'disable' | 'regen'>('none');
  const [twoFaDisablePassword, setTwoFaDisablePassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const [faceIdLock, setFaceIdLockState] = useState(false);
  const [fingerprintLock, setFingerprintLockState] = useState(false);
  const [devicesCount, setDevicesCount] = useState<number | null>(null);
  const [maxDevices, setMaxDevices] = useState(4);
  const [sheet, setSheet] = useState<'password' | 'twoFa' | null>(null);

  useEffect(() => {
    let mounted = true;
    getFaceIdLockEnabled().then((v) => mounted && setFaceIdLockState(v)).catch(() => {});
    getFingerprintLockEnabled()
      .then((v) => mounted && setFingerprintLockState(v))
      .catch(() => {});
    api.users
      .getDevices()
      .then((overview) => {
        if (!mounted) return;
        setDevicesCount(overview.activeCount);
        setMaxDevices(overview.maxDevices || 4);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const syncLegacyBiometricFlag = (nextFace: boolean, nextFp: boolean) => {
    const anyOn = Boolean(nextFace || nextFp);
    setBiometricLockEnabled(anyOn).catch(() => {});
    if (!anyOn) {
      clearBiometricCredentials().catch(() => {});
    }
  };

  const handleToggleFaceId = async (val: boolean) => {
    if (val && Platform.OS !== 'web') {
      const [hasHw, enrolled, types] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
        LocalAuthentication.supportedAuthenticationTypesAsync(),
      ]);
      const supportsFace = types.includes(
        LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION
      );
      if (!hasHw || !enrolled || !supportsFace) {
        appAlert(
          'სახის სკანირება მიუწვდომელია',
          'დარწმუნდი, რომ შენს ტელეფონში სახის სკანირება (Face ID / Face Unlock) დაყენებულია სისტემურ პარამეტრებში.'
        );
        return;
      }
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'დაადასტურე სახის სკანირების ჩართვა',
        cancelLabel: 'გაუქმება',
        fallbackLabel: 'ტელეფონის კოდი',
        disableDeviceFallback: false,
        // Android Class 2 Face Unlock requires 'weak'
        ...(Platform.OS === 'android' ? { biometricsSecurityLevel: 'weak' } : {}),
      });
      if (!auth.success) return;
    }
    triggerHaptic('light');
    setFaceIdLockState(val);
    setFaceIdLockEnabled(val).catch(() => {});
    syncLegacyBiometricFlag(val, fingerprintLock);
  };

  const handleToggleFingerprint = async (val: boolean) => {
    if (val && Platform.OS !== 'web') {
      const [hasHw, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hasHw || !enrolled) {
        appAlert(
          'ბიომეტრია მიუწვდომელია',
          'ჯერ დააყენე თითის ანაბეჭდი ტელეფონის სისტემურ პარამეტრებში.'
        );
        return;
      }
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: 'დაადასტურე თითის ანაბეჭდით დაცვის ჩართვა',
        cancelLabel: 'გაუქმება',
        fallbackLabel: 'ტელეფონის კოდი',
        disableDeviceFallback: false,
        ...(Platform.OS === 'android' ? { biometricsSecurityLevel: 'strong' } : {}),
      });
      if (!auth.success) return;
    }
    triggerHaptic('light');
    setFingerprintLockState(val);
    setFingerprintLockEnabled(val).catch(() => {});
    syncLegacyBiometricFlag(faceIdLock, val);
  };

  const handleSavePassword = async () => {
    if (!currentPassword) {
      appAlert('შეცდომა', 'შეიყვანე მიმდინარე პაროლი.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      appAlert('შეცდომა', 'ახალი პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.');
      return;
    }
    setSavingPassword(true);
    try {
      await api.users.updateProfile({
        fullName: user?.fullName || '',
        headline: user?.headline || '',
        bio: user?.bio || '',
        website: user?.website || '',
        weeklyGoalMinutes: user?.weeklyGoalMinutes ?? 300,
        defaultPlaybackSpeed: user?.defaultPlaybackSpeed ?? 1,
        autoPlayNextLesson: Boolean(user?.autoPlayNextLesson),
        emailNotificationsEnabled: user?.emailNotificationsEnabled ?? true,
        weeklyGoalReminderEnabled: user?.weeklyGoalReminderEnabled ?? true,
        courseUpdatesEnabled: user?.courseUpdatesEnabled ?? true,
        currentPassword,
        newPassword,
      });
      await refreshProfile();
      setCurrentPassword('');
      setNewPassword('');
      setSheet(null);
      appAlert('შენახულია', 'პაროლი წარმატებით შეიცვალა!');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'პაროლის შეცვლა ვერ მოხერხდა.'
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleStart2faSetup = async () => {
    setTwoFaLoading(true);
    try {
      const res = await api.auth.setupTwoFactor();
      setTwoFaSetup(res);
      setTwoFaCode('');
      setRecoveryCodes(null);
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : '2FA-ს ინიციალიზაცია ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleConfirm2faSetup = async () => {
    if (!twoFaCode.trim()) {
      appAlert('შეცდომა', 'შეიყვანე 6-ნიშნა კოდი Authenticator აპიდან.');
      return;
    }
    setTwoFaLoading(true);
    try {
      const res = await api.auth.confirmTwoFactor(twoFaCode.trim());
      setIs2faEnabled(true);
      setRecoveryCodes(res.recoveryCodes || []);
      setRecoveryRemaining(res.recoveryCodes?.length || 8);
      setTwoFaSetup(null);
      setTwoFaCode('');
      await refreshProfile();
      appAlert(
        '2FA გააქტიურდა',
        'შეინახე Recovery კოდები უსაფრთხო ადგილას.'
      );
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'კოდი არასწორია.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2fa = async () => {
    if (!twoFaCode.trim()) {
      appAlert('შეცდომა', 'შეიყვანე 6-ნიშნა ან Recovery კოდი.');
      return;
    }
    setTwoFaLoading(true);
    try {
      await api.auth.disableTwoFactor(
        twoFaCode.trim(),
        twoFaDisablePassword || undefined
      );
      setIs2faEnabled(false);
      setRecoveryRemaining(0);
      setRecoveryCodes(null);
      setTwoFaActionMode('none');
      setTwoFaCode('');
      setTwoFaDisablePassword('');
      await refreshProfile();
      appAlert('გამორთულია', 'ორფაქტორიანი ავთენტიფიკაცია გამორთულია.');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : '2FA-ს გამორთვა ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleRegenRecovery = async () => {
    if (!twoFaCode.trim()) {
      appAlert('შეცდომა', 'შეიყვანე მიმდინარე 6-ნიშნა კოდი.');
      return;
    }
    setTwoFaLoading(true);
    try {
      const res = await api.auth.regenerateRecoveryCodes(twoFaCode.trim());
      setRecoveryCodes(res.recoveryCodes || []);
      setRecoveryRemaining(res.recoveryCodes?.length || 8);
      setTwoFaActionMode('none');
      setTwoFaCode('');
      appAlert('განახლდა', 'ახალი Recovery კოდები შექმნილია — შეინახე უსაფრთხოდ.');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'კოდების განახლება ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        <SettingsGroupCard>
          <SettingsNavRow
            icon={<Lock size={18} color={palette.violet} />}
            title="პაროლის შეცვლა"
            subtitle="განაახლე ანგარიშის პაროლი"
            onPress={() => setSheet('password')}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={
              <ShieldCheck
                size={18}
                color={is2faEnabled ? palette.emerald : palette.violet}
              />
            }
            title="ორფაქტორიანი დაცვა (2FA)"
            subtitle={is2faEnabled ? 'ჩართულია' : 'გამორთულია'}
            onPress={() => setSheet('twoFa')}
          />
          <SettingsDivider />
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <ScanFace size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                სახის სკანირება (Face ID)
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                აპის გახსნა სახის სკანერით
              </Text>
            </View>
            <Switch
              value={faceIdLock}
              onValueChange={handleToggleFaceId}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
          <SettingsDivider />
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Fingerprint size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                თითის ანაბეჭდი / ბიომეტრია
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                აპის გახსნა თითის ანაბეჭდით
              </Text>
            </View>
            <Switch
              value={fingerprintLock}
              onValueChange={handleToggleFingerprint}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </SettingsGroupCard>

        <SettingsGroupCard>
          <SettingsNavRow
            icon={<Smartphone size={18} color={palette.violet} />}
            title="აქტიური სესიები"
            subtitle={
              devicesCount !== null
                ? `დაკავშირებულია ${devicesCount} / ${maxDevices} მოწყობილობა`
                : 'იხილე და მართე დაკავშირებული მოწყობილობები'
            }
            onPress={() => router.push('/settings/sessions' as never)}
          />
        </SettingsGroupCard>
      </ScrollView>

      {/* Password Sheet */}
      <SettingsBottomSheet
        visible={sheet === 'password'}
        onClose={() => setSheet(null)}
        title="პაროლის შეცვლა"
        subtitle="შეიყვანე მიმდინარე და ახალი პაროლი"
      >
        <View style={{ gap: 12 }}>
          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              მიმდინარე პაროლი
            </Text>
            <TextInput
              style={[
                settingsStyles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry
            />
          </View>
          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              ახალი პაროლი
            </Text>
            <TextInput
              style={[
                settingsStyles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="მინიმუმ 6 სიმბოლო"
              placeholderTextColor={palette.textMuted}
              secureTextEntry
            />
          </View>
        </View>
        <Pressable
          style={[
            settingsStyles.sheetDoneBtn,
            { backgroundColor: palette.violet },
            savingPassword && { opacity: 0.7 },
          ]}
          onPress={handleSavePassword}
          disabled={savingPassword}
        >
          {savingPassword ? (
            <ActivityIndicator size="small" color={palette.white} />
          ) : (
            <Text style={settingsStyles.sheetDoneText}>პაროლის განახლება</Text>
          )}
        </Pressable>
      </SettingsBottomSheet>

      {/* 2FA Sheet */}
      <SettingsBottomSheet
        visible={sheet === 'twoFa'}
        onClose={() => setSheet(null)}
        title="ორფაქტორიანი დაცვა (2FA)"
        subtitle={
          is2faEnabled
            ? `ანგარიში დაცულია Authenticator აპით. Recovery კოდები: ${recoveryRemaining}`
            : 'დაიცავი ანგარიში Google Authenticator / Authy 6-ნიშნა კოდით'
        }
      >
        <ScrollView
          style={{ maxHeight: 380 }}
          contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {recoveryCodes && recoveryCodes.length > 0 && (
            <View
              style={[
                styles.recoveryBox,
                { backgroundColor: palette.surface, borderColor: palette.emerald },
              ]}
            >
              <Text style={[settingsStyles.label, { color: palette.emerald }]}>
                შეინახე ერთჯერადი Recovery კოდები:
              </Text>
              <View style={styles.recoveryGrid}>
                {recoveryCodes.map((rc) => (
                  <Text
                    key={rc}
                    selectable
                    style={[
                      styles.recoveryChip,
                      {
                        backgroundColor: palette.card,
                        color: palette.textPrimary,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    {rc}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {!is2faEnabled ? (
            twoFaSetup ? (
              <View style={{ gap: 10 }}>
                <View
                  style={[
                    styles.secretBox,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Text style={[settingsStyles.label, { color: palette.textMuted }]}>
                    საიდუმლო გასაღები:
                  </Text>
                  <Text selectable style={[styles.secretText, { color: palette.textPrimary }]}>
                    {twoFaSetup.secret}
                  </Text>
                  {twoFaSetup.otpAuthUri ? (
                    <Pressable
                      style={[styles.twoFaSmallBtn, { backgroundColor: palette.violetLight }]}
                      onPress={() => {
                        Linking.openURL(twoFaSetup.otpAuthUri).catch(() => {
                          appAlert(
                            'Authenticator აპი',
                            'დააკოპირე ზემოთ მოცემული საიდუმლო გასაღები შენს Authenticator აპში.'
                          );
                        });
                      }}
                    >
                      <KeyRound size={14} color={palette.violet} />
                      <Text style={[styles.twoFaSmallBtnText, { color: palette.violet }]}>
                        Authenticator აპში გახსნა
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <TextInput
                  style={[
                    settingsStyles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={twoFaCode}
                  onChangeText={setTwoFaCode}
                  placeholder="შეიყვანე 6-ნიშნა კოდი"
                  placeholderTextColor={palette.textMuted}
                  keyboardType="number-pad"
                />
                <View style={styles.btnRow}>
                  <Pressable
                    style={[styles.primaryBtn, { backgroundColor: palette.violet }]}
                    onPress={handleConfirm2faSetup}
                    disabled={twoFaLoading}
                  >
                    {twoFaLoading ? (
                      <ActivityIndicator size="small" color={palette.white} />
                    ) : (
                      <Text style={[styles.primaryBtnText, { color: palette.white }]}>
                        დადასტურება
                      </Text>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.cancelBtn, { borderColor: palette.border }]}
                    onPress={() => {
                      setTwoFaSetup(null);
                      setTwoFaCode('');
                    }}
                  >
                    <Text style={{ color: palette.textSecondary, fontWeight: '700' }}>
                      გაუქმება
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable
                style={[styles.twoFaSmallBtn, { backgroundColor: palette.violetLight }]}
                onPress={handleStart2faSetup}
                disabled={twoFaLoading}
              >
                {twoFaLoading ? (
                  <ActivityIndicator size="small" color={palette.violet} />
                ) : (
                  <>
                    <ShieldCheck size={15} color={palette.violet} />
                    <Text style={[styles.twoFaSmallBtnText, { color: palette.violet }]}>
                      2FA-ს ჩართვა
                    </Text>
                  </>
                )}
              </Pressable>
            )
          ) : twoFaActionMode !== 'none' ? (
            <View style={{ gap: 10 }}>
              <TextInput
                style={[
                  settingsStyles.input,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    color: palette.textPrimary,
                  },
                ]}
                value={twoFaCode}
                onChangeText={setTwoFaCode}
                placeholder="6-ნიშნა ან Recovery კოდი"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="characters"
              />
              {twoFaActionMode === 'disable' && (
                <TextInput
                  style={[
                    settingsStyles.input,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={twoFaDisablePassword}
                  onChangeText={setTwoFaDisablePassword}
                  placeholder="პაროლი (ელფოსტით რეგისტრირებულებისთვის)"
                  placeholderTextColor={palette.textMuted}
                  secureTextEntry
                />
              )}
              <View style={styles.btnRow}>
                <Pressable
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor:
                        twoFaActionMode === 'disable' ? palette.danger : palette.violet,
                    },
                  ]}
                  onPress={
                    twoFaActionMode === 'disable' ? handleDisable2fa : handleRegenRecovery
                  }
                  disabled={twoFaLoading}
                >
                  {twoFaLoading ? (
                    <ActivityIndicator size="small" color={palette.white} />
                  ) : (
                    <Text style={[styles.primaryBtnText, { color: palette.white }]}>
                      {twoFaActionMode === 'disable' ? 'გამორთვა' : 'განახლება'}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  style={[styles.cancelBtn, { borderColor: palette.border }]}
                  onPress={() => {
                    setTwoFaActionMode('none');
                    setTwoFaCode('');
                    setTwoFaDisablePassword('');
                  }}
                >
                  <Text style={{ color: palette.textSecondary, fontWeight: '700' }}>
                    გაუქმება
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.btnRow}>
              <Pressable
                style={[styles.twoFaSmallBtn, { backgroundColor: palette.violetLight, flex: 1 }]}
                onPress={() => {
                  setTwoFaActionMode('regen');
                  setTwoFaCode('');
                }}
              >
                <KeyRound size={14} color={palette.violet} />
                <Text style={[styles.twoFaSmallBtnText, { color: palette.violet }]}>
                  Recovery კოდები
                </Text>
              </Pressable>
              <Pressable
                style={[styles.twoFaSmallBtn, { backgroundColor: palette.dangerBg, flex: 1 }]}
                onPress={() => {
                  setTwoFaActionMode('disable');
                  setTwoFaCode('');
                }}
              >
                <Text style={[styles.twoFaSmallBtnText, { color: palette.danger }]}>
                  გამორთვა
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </SettingsBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  secretBox: { padding: 12, borderRadius: 12, borderWidth: 1, gap: 6 },
  secretText: { fontSize: 15, fontWeight: '800', letterSpacing: 1.5 },
  recoveryBox: { padding: 12, borderRadius: 12, borderWidth: 1, gap: 8 },
  recoveryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recoveryChip: {
    fontSize: 12.5,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    letterSpacing: 0.8,
  },
  btnRow: { flexDirection: 'row', gap: 8 },
  twoFaSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  twoFaSmallBtnText: { fontSize: 13, fontWeight: '800' },
  primaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: { fontSize: 13, fontWeight: '800' },
  cancelBtn: {
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
});
