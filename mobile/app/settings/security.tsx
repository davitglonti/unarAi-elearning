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
import * as LocalAuthentication from 'expo-local-authentication';
import {
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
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
  getBiometricLockEnabled,
  setBiometricLockEnabled,
} from '@/src/services/preferences';

export default function SecuritySettingsScreen() {
  const { user, refreshProfile } = useAuth();
  const { palette } = useTheme();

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

  const [biometricLock, setBiometricLockState] = useState(false);
  const [hasFaceId, setHasFaceId] = useState(false);
  const [devicesCount, setDevicesCount] = useState<number | null>(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [sheet, setSheet] = useState<'password' | 'twoFa' | null>(null);

  useEffect(() => {
    let mounted = true;
    getBiometricLockEnabled().then((v) => mounted && setBiometricLockState(v)).catch(() => {});
    if (Platform.OS !== 'web') {
      LocalAuthentication.supportedAuthenticationTypesAsync()
        .then((types) => {
          if (mounted) {
            setHasFaceId(
              types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
            );
          }
        })
        .catch(() => {});
    }
    api.users
      .getDevices()
      .then((list) => {
        if (mounted) setDevicesCount(list.length);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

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

  const handleLogoutAllDevices = () => {
    appAlert(
      'ყველა მოწყობილობიდან გასვლა',
      'ყველა სხვა აქტიური სესია გაუქმდება. ამ მოწყობილობაზე დარჩები ავტორიზებული.',
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'გასვლა ყველაგან',
          style: 'destructive',
          onPress: async () => {
            setLoggingOutAll(true);
            try {
              const res = await api.users.logoutAllDevices();
              setDevicesCount(1);
              appAlert(
                'წარმატებით შესრულდა',
                res?.message || 'ყველა სხვა მოწყობილობა გამოვიდა ანგარიშიდან.'
              );
            } catch (err) {
              appAlert(
                'შეცდომა',
                err instanceof Error ? err.message : 'სესიების გაუქმება ვერ მოხერხდა.'
              );
            } finally {
              setLoggingOutAll(false);
            }
          },
        },
      ]
    );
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
              {hasFaceId ? (
                <ScanFace size={18} color={palette.violet} />
              ) : (
                <Fingerprint size={18} color={palette.violet} />
              )}
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                სახის სკანირება / ბიომეტრია
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                Face ID ან თითის ანაბეჭდი შესვლისას
              </Text>
            </View>
            <Switch
              value={biometricLock}
              onValueChange={async (val) => {
                if (val && Platform.OS !== 'web') {
                  const hasHw = await LocalAuthentication.hasHardwareAsync();
                  const enrolled = await LocalAuthentication.isEnrolledAsync();
                  if (!hasHw || !enrolled) {
                    appAlert(
                      'ბიომეტრია მიუწვდომელია',
                      'ჯერ დააყენე სახის სკანირება (Face ID) ან თითის ანაბეჭდი ტელეფონის პარამეტრებში.'
                    );
                    return;
                  }
                  const auth = await LocalAuthentication.authenticateAsync({
                    promptMessage: hasFaceId
                      ? 'დაადასტურე სახის სკანირებით დაცვის ჩართვა'
                      : 'დაადასტურე ბიომეტრიული დაცვის ჩართვა',
                    cancelLabel: 'გაუქმება',
                  });
                  if (!auth.success) return;
                }
                setBiometricLockState(val);
                setBiometricLockEnabled(val).catch(() => {});
                if (!val) {
                  clearBiometricCredentials().catch(() => {});
                }
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </SettingsGroupCard>

        <SettingsGroupCard>
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Smartphone size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                აქტიური სესიები
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                {devicesCount !== null
                  ? `დაკავშირებულია ${devicesCount} მოწყობილობა`
                  : 'მართე შენი აქტიური მოწყობილობები'}
              </Text>
            </View>
          </View>
          <SettingsDivider />
          <Pressable
            style={({ pressed }) => [settingsStyles.row, pressed && { opacity: 0.78 }]}
            onPress={handleLogoutAllDevices}
            disabled={loggingOutAll}
          >
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.dangerBg }]}>
              <LogOut size={18} color={palette.danger} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.danger }]}>
                ყველა მოწყობილობიდან გასვლა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                გააუქმე სხვა სესიები უსაფრთხოებისთვის
              </Text>
            </View>
            {loggingOutAll && <ActivityIndicator size="small" color={palette.danger} />}
          </Pressable>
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
