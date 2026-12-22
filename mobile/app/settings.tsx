import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Play,
  ScanFace,
  ShieldCheck,
  Sliders,
  Trash2,
  User,
  Wifi,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { appAlert } from '@/src/components/AppAlertModal';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  clearBiometricCredentials,
  getBiometricLockEnabled,
  getDailyReminderEnabled,
  getWifiOnlyDownloads,
  setBiometricLockEnabled,
  setDailyReminderEnabled,
  setWifiOnlyDownloads,
} from '@/src/services/preferences';
import { syncDailyStudyReminderAsync } from '@/src/services/pushNotifications';
import { colors } from '@/src/theme/colors';
import type { UpdateProfileRequest } from '@/src/types/api';

const WEEKLY_GOALS = [
  { label: '2 სთ', minutes: 120 },
  { label: '5 სთ', minutes: 300 },
  { label: '7 სთ', minutes: 420 },
  { label: '10 სთ', minutes: 600 },
];

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function SettingsScreen() {
  const { user, refreshProfile, logout } = useAuth();
  const { isDark, palette, toggleDarkMode } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [website, setWebsite] = useState(user?.website || '');

  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState(
    user?.weeklyGoalMinutes ?? 300
  );
  const [defaultPlaybackSpeed, setDefaultPlaybackSpeed] = useState(
    user?.defaultPlaybackSpeed ?? 1
  );
  const [autoPlayNextLesson, setAutoPlayNextLesson] = useState(
    Boolean(user?.autoPlayNextLesson)
  );

  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    user?.emailNotificationsEnabled ?? true
  );
  const [weeklyGoalReminderEnabled, setWeeklyGoalReminderEnabled] = useState(
    user?.weeklyGoalReminderEnabled ?? true
  );
  const [courseUpdatesEnabled, setCourseUpdatesEnabled] = useState(
    user?.courseUpdatesEnabled ?? true
  );
  const [dailyReminder, setDailyReminder] = useState(false);
  const [wifiOnlyDownloads, setWifiOnlyState] = useState(true);
  const [biometricLock, setBiometricLockState] = useState(false);
  const [hasFaceId, setHasFaceId] = useState(false);
  const [openGroups, setOpenGroups] = useState<
    Record<'learning' | 'notifications' | 'security' | 'appearance' | 'privacy', boolean>
  >({
    learning: false,
    notifications: false,
    security: false,
    appearance: false,
    privacy: false,
  });

  const toggleGroup = (
    key: 'learning' | 'notifications' | 'security' | 'appearance' | 'privacy'
  ) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Delete Account State
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // 2FA State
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

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [activeSheet, setActiveSheet] = useState<
    'profile' | 'goal' | 'speed' | 'password' | 'twoFa' | 'deleteAccount' | null
  >(null);

  const weeklyGoalLabel =
    WEEKLY_GOALS.find((g) => g.minutes === weeklyGoalMinutes)?.label ||
    `${Math.round(weeklyGoalMinutes / 60)} სთ`;

  const avatarUri = resolveBackendUrl(user?.avatarUrl);

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      appAlert(
        'წვდომა საჭიროა',
        'ავატარის ასარჩევად დაუშვი გალერეაზე წვდომა ტელეფონის პარამეტრებიდან.'
      );
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (picked.canceled || !picked.assets?.[0]?.uri) return;

    const asset = picked.assets[0];
    const fileName = asset.fileName || `avatar-${Date.now()}.jpg`;
    const mimeType = asset.mimeType || 'image/jpeg';

    setUploadingAvatar(true);
    try {
      await api.users.uploadAvatar(asset.uri, fileName, mimeType);
      await refreshProfile();
      appAlert('შენახულია', 'პროფილის ფოტო წარმატებით განახლდა!');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'ფოტოს ატვირთვა ვერ მოხერხდა.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    getDailyReminderEnabled().then((v) => mounted && setDailyReminder(v)).catch(() => {});
    getWifiOnlyDownloads().then((v) => mounted && setWifiOnlyState(v)).catch(() => {});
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
      .getProfile()
      .then((profile) => {
        if (!mounted || !profile) return;
        setFullName(profile.fullName || '');
        setHeadline(profile.headline || '');
        setBio(profile.bio || '');
        setWebsite(profile.website || '');
        setWeeklyGoalMinutes(profile.weeklyGoalMinutes ?? 300);
        setDefaultPlaybackSpeed(profile.defaultPlaybackSpeed ?? 1);
        setAutoPlayNextLesson(Boolean(profile.autoPlayNextLesson));
        setEmailNotificationsEnabled(profile.emailNotificationsEnabled ?? true);
        setWeeklyGoalReminderEnabled(profile.weeklyGoalReminderEnabled ?? true);
        setCourseUpdatesEnabled(profile.courseUpdatesEnabled ?? true);
        setIs2faEnabled(Boolean(profile.isTwoFactorEnabled));
        setRecoveryRemaining(profile.twoFactorRecoveryCodesRemaining ?? 0);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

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
        'შეინახე ქვემოთ მოცემული Recovery კოდები უსაფრთხო ადგილას.'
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

  const handleSave = async () => {
    if (!fullName.trim()) {
      appAlert('შეცდომა', 'სახელი და გვარი სავალდებულოა.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      appAlert('შეცდომა', 'ახალი პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.');
      return;
    }
    if (newPassword && !currentPassword) {
      appAlert('შეცდომა', 'პაროლის შესაცვლელად შეიყვანე მიმდინარე პაროლი.');
      return;
    }

    setSaving(true);
    try {
      const payload: UpdateProfileRequest = {
        fullName: fullName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        website: website.trim(),
        weeklyGoalMinutes,
        defaultPlaybackSpeed,
        autoPlayNextLesson,
        emailNotificationsEnabled,
        weeklyGoalReminderEnabled,
        courseUpdatesEnabled,
        ...(newPassword
          ? { currentPassword, newPassword }
          : {}),
      };

      await api.users.updateProfile(payload);
      await refreshProfile();
      setCurrentPassword('');
      setNewPassword('');
      appAlert('შენახულია', 'პროფილის პარამეტრები წარმატებით განახლდა!');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'პარამეტრების შენახვა ვერ მოხერხდა.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const trimmedEmail = deleteConfirmEmail.trim();
    if (!trimmedEmail || trimmedEmail.toLowerCase() !== (user?.email || '').toLowerCase()) {
      appAlert(
        'დადასტურება საჭიროა',
        'გთხოვ, შეიყვანე შენი ანგარიშის ზუსტი ელ-ფოსტა წაშლის დასადასტურებლად.'
      );
      return;
    }

    appAlert(
      'ანგარიშის წაშლა',
      'დარწმუნებული ხარ? ეს მოქმედება შეუქცევადია — შენი პირადი მონაცემები წაიშლება და წვდომა გაუქმდება.',
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'დიახ, წაშალე',
          style: 'destructive',
          onPress: async () => {
            setDeletingAccount(true);
            try {
              await api.users.deleteAccount({
                confirmEmail: trimmedEmail,
                currentPassword: deletePassword || undefined,
                reason: 'mobile_app_deletion',
              });
              setActiveSheet(null);
              setDeleteConfirmEmail('');
              setDeletePassword('');
              await clearBiometricCredentials();
              await logout();
            } catch (err) {
              appAlert(
                'შეცდომა',
                err instanceof Error ? err.message : 'ანგარიშის წაშლა ვერ მოხერხდა.'
              );
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ]
    );
  };

  if (loadingProfile) {
    return (
      <View style={[styles.center, { backgroundColor: palette.surface }]}>
        <ActivityIndicator size="large" color={palette.violet} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: palette.surface }]}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 64}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* PROFILE GROUP */}
        <Text style={[styles.groupLabel, { color: palette.textMuted }]}>პროფილი</Text>
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          {/* Avatar row */}
          <View style={[styles.row, styles.avatarCard]}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: palette.violetLight, borderColor: palette.border },
              ]}
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <User size={26} color={palette.violet} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                {fullName || 'პროფილის ფოტო'}
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                {user?.email || 'აირჩიე ფოტო ტელეფონის გალერეიდან'}
              </Text>
              <Pressable
                style={[
                  styles.avatarBtn,
                  { backgroundColor: palette.violetLight },
                  uploadingAvatar && { opacity: 0.6 },
                ]}
                onPress={handlePickAvatar}
                disabled={uploadingAvatar}
              >
                {uploadingAvatar ? (
                  <ActivityIndicator size="small" color={palette.violet} />
                ) : (
                  <>
                    <Camera size={14} color={palette.violet} />
                    <Text style={[styles.avatarBtnText, { color: palette.violet }]}>
                      ფოტოს შეცვლა
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          {/* Personal Info bottom-sheet trigger */}
          <Pressable style={styles.row} onPress={() => setActiveSheet('profile')}>
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <User size={18} color={palette.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                პირადი ინფორმაცია
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]} numberOfLines={1}>
                {headline || 'სახელი, პროფესია, ბიო და ვებგვერდი'}
              </Text>
            </View>
            <ChevronRight size={18} color={palette.textMuted} />
          </Pressable>
        </View>

        {/* LEARNING GROUP (Collapsible) */}
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable style={styles.groupHeaderRow} onPress={() => toggleGroup('learning')}>
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Clock size={18} color={palette.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.groupHeaderTitle, { color: palette.textPrimary }]}>
                სწავლა
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                {weeklyGoalLabel} • {defaultPlaybackSpeed}x • ავტო-გაშვება, Wi-Fi
              </Text>
            </View>
            {openGroups.learning ? (
              <ChevronDown size={18} color={palette.violet} />
            ) : (
              <ChevronRight size={18} color={palette.textMuted} />
            )}
          </Pressable>

          {openGroups.learning && (
            <View style={[styles.groupInner, { borderTopColor: palette.mutedBg }]}>
              {/* Weekly Goal */}
              <Pressable style={styles.row} onPress={() => setActiveSheet('goal')}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Clock size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    კვირის მიზანი
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    {weeklyGoalLabel}
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Default Video Speed */}
              <Pressable style={styles.row} onPress={() => setActiveSheet('speed')}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Play size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    ვიდეოს სიჩქარე
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    {defaultPlaybackSpeed}x
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Auto-play next lesson */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Play size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    ავტო-გაშვება
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    შემდეგი ლექცია
                  </Text>
                </View>
                <Switch
                  value={autoPlayNextLesson}
                  onValueChange={setAutoPlayNextLesson}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Wi-Fi only downloads */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Wifi size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    მხოლოდ Wi-Fi-ზე ჩამოტვირთვა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    მობილური ინტერნეტის დაზოგვა
                  </Text>
                </View>
                <Switch
                  value={wifiOnlyDownloads}
                  onValueChange={(val) => {
                    setWifiOnlyState(val);
                    setWifiOnlyDownloads(val).catch(() => {});
                  }}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>
            </View>
          )}
        </View>

        {/* NOTIFICATIONS GROUP (Collapsible) */}
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable
            style={styles.groupHeaderRow}
            onPress={() => toggleGroup('notifications')}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Bell size={18} color={palette.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.groupHeaderTitle, { color: palette.textPrimary }]}>
                შეტყობინებები
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                შეხსენება, ელფოსტა, კურსის განახლებები
              </Text>
            </View>
            {openGroups.notifications ? (
              <ChevronDown size={18} color={palette.violet} />
            ) : (
              <ChevronRight size={18} color={palette.textMuted} />
            )}
          </Pressable>

          {openGroups.notifications && (
            <View style={[styles.groupInner, { borderTopColor: palette.mutedBg }]}>
              {/* Daily Push Reminder */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Bell size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    შეხსენება
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    ყოველდღე 20:00
                  </Text>
                </View>
                <Switch
                  value={dailyReminder}
                  onValueChange={async (val) => {
                    setDailyReminder(val);
                    await setDailyReminderEnabled(val);
                    const ok = await syncDailyStudyReminderAsync(val);
                    if (val && !ok) {
                      setDailyReminder(false);
                      await setDailyReminderEnabled(false);
                      appAlert(
                        'ნებართვა საჭიროა',
                        'შეტყობინებების მისაღებად დაუშვი Notifications ტელეფონის პარამეტრებიდან.'
                      );
                    }
                  }}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Email Notifications */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Mail size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    ელფოსტა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    ელფოსტის შეტყობინებები
                  </Text>
                </View>
                <Switch
                  value={emailNotificationsEnabled}
                  onValueChange={setEmailNotificationsEnabled}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Weekly Goal Reminder */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Bell size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    კვირის მიზნის შეხსენება
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    პროგრესის ყოველკვირეული შეტყობინება
                  </Text>
                </View>
                <Switch
                  value={weeklyGoalReminderEnabled}
                  onValueChange={setWeeklyGoalReminderEnabled}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Course Updates */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Bell size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    კურსის განახლებები
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    ახალი ლექციები და მასალები
                  </Text>
                </View>
                <Switch
                  value={courseUpdatesEnabled}
                  onValueChange={setCourseUpdatesEnabled}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>
            </View>
          )}
        </View>

        {/* SECURITY GROUP (Collapsible) */}
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable style={styles.groupHeaderRow} onPress={() => toggleGroup('security')}>
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <ShieldCheck size={18} color={palette.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.groupHeaderTitle, { color: palette.textPrimary }]}>
                უსაფრთხოება
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                პაროლი, 2FA, სახის სკანირება / Face ID
              </Text>
            </View>
            {openGroups.security ? (
              <ChevronDown size={18} color={palette.violet} />
            ) : (
              <ChevronRight size={18} color={palette.textMuted} />
            )}
          </Pressable>

          {openGroups.security && (
            <View style={[styles.groupInner, { borderTopColor: palette.mutedBg }]}>
              {/* Change Password */}
              <Pressable style={styles.row} onPress={() => setActiveSheet('password')}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <Lock size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    პაროლის შეცვლა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    {newPassword ? 'ახალი პაროლი შეყვანილია' : 'სურვილისამებრ'}
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Two-Factor Authentication */}
              <Pressable style={styles.row} onPress={() => setActiveSheet('twoFa')}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <ShieldCheck
                    size={18}
                    color={is2faEnabled ? palette.emerald : palette.violet}
                  />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    ორფაქტორიანი დაცვა
                  </Text>
                  <Text
                    style={[
                      styles.rowSub,
                      { color: is2faEnabled ? palette.emerald : palette.textMuted },
                    ]}
                  >
                    {is2faEnabled ? 'ჩართულია' : 'გამორთულია'}
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              {/* Biometric / Face Scan Lock */}
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  {hasFaceId ? (
                    <ScanFace size={18} color={palette.violet} />
                  ) : (
                    <Fingerprint size={18} color={palette.violet} />
                  )}
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    სახის სკანირება / ბიომეტრია
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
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
                  }}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>
            </View>
          )}
        </View>

        {/* APPEARANCE GROUP (Collapsible) */}
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable
            style={styles.groupHeaderRow}
            onPress={() => toggleGroup('appearance')}
          >
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              {isDark ? (
                <Moon size={18} color={palette.violet} />
              ) : (
                <Sliders size={18} color={palette.violet} />
              )}
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.groupHeaderTitle, { color: palette.textPrimary }]}>
                გარეგნობა
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                მუქი თემა: {isDark ? 'ჩართულია' : 'გამორთულია'}
              </Text>
            </View>
            {openGroups.appearance ? (
              <ChevronDown size={18} color={palette.violet} />
            ) : (
              <ChevronRight size={18} color={palette.textMuted} />
            )}
          </Pressable>

          {openGroups.appearance && (
            <View style={[styles.groupInner, { borderTopColor: palette.mutedBg }]}>
              <View style={styles.row}>
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  {isDark ? (
                    <Moon size={18} color={palette.violet} />
                  ) : (
                    <Sliders size={18} color={palette.violet} />
                  )}
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    მუქი თემა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    {isDark ? 'ჩართულია' : 'გამორთულია'}
                  </Text>
                </View>
                <Switch
                  value={isDark}
                  onValueChange={toggleDarkMode}
                  trackColor={{ false: palette.border, true: palette.violet }}
                  thumbColor={palette.white}
                />
              </View>
            </View>
          )}
        </View>

        {/* LEGAL & PRIVACY GROUP (Collapsible) */}
        <View
          style={[
            styles.groupCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Pressable style={styles.groupHeaderRow} onPress={() => toggleGroup('privacy')}>
            <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <ShieldCheck size={18} color={palette.violet} />
            </View>
            <View style={styles.rowBody}>
              <Text style={[styles.groupHeaderTitle, { color: palette.textPrimary }]}>
                კონფიდენციალურობა
              </Text>
              <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                Privacy Policy და ანგარიშის წაშლა
              </Text>
            </View>
            {openGroups.privacy ? (
              <ChevronDown size={18} color={palette.violet} />
            ) : (
              <ChevronRight size={18} color={palette.textMuted} />
            )}
          </Pressable>

          {openGroups.privacy && (
            <View style={[styles.groupInner, { borderTopColor: palette.mutedBg }]}>
              <Pressable
                style={styles.row}
                onPress={() => {
                  WebBrowser.openBrowserAsync('https://unarai.com/privacy-policy').catch(() => {
                    Linking.openURL('https://unarai.com/privacy-policy').catch(() => {});
                  });
                }}
              >
                <View style={[styles.rowIcon, { backgroundColor: palette.violetLight }]}>
                  <ShieldCheck size={18} color={palette.violet} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                    კონფიდენციალურობის პოლიტიკა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    Privacy Policy • unarai.com
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>

              <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

              <Pressable
                style={styles.row}
                onPress={() => {
                  setDeleteConfirmEmail('');
                  setDeletePassword('');
                  setActiveSheet('deleteAccount');
                }}
              >
                <View style={[styles.rowIcon, { backgroundColor: palette.dangerBg }]}>
                  <Trash2 size={18} color={palette.danger} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={[styles.rowTitle, { color: palette.danger }]}>
                    ანგარიშის წაშლა
                  </Text>
                  <Text style={[styles.rowSub, { color: palette.textMuted }]}>
                    პირადი მონაცემების შეუქცევადი წაშლა
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.danger} />
              </Pressable>
            </View>
          )}
        </View>

        <Pressable
          style={[styles.saveWrap, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <LinearGradient
            colors={[colors.violet, colors.violetDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.saveBtn}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Check size={18} color={colors.white} />
                <Text style={styles.saveText}>ცვლილებების შენახვა</Text>
              </>
            )}
          </LinearGradient>
        </Pressable>
      </ScrollView>

      {/* Bottom Sheet Panel for expandable Settings fields */}
      <Modal
        visible={activeSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveSheet(null)}
      >
        <KeyboardAvoidingView
          style={styles.sheetBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setActiveSheet(null)}
          />
          <View
            style={[
              styles.sheetCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: palette.border }]} />

            {activeSheet === 'speed' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                  ვიდეოს სიჩქარე
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  გამოიყენება ყველა ლექციაზე
                </Text>
                <View style={styles.sheetOptions}>
                  {PLAYBACK_SPEEDS.map((spd) => {
                    const active = defaultPlaybackSpeed === spd;
                    return (
                      <Pressable
                        key={spd}
                        style={[
                          styles.sheetOptionRow,
                          active && { backgroundColor: palette.violetLight },
                        ]}
                        onPress={() => {
                          setDefaultPlaybackSpeed(spd);
                          setActiveSheet(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.sheetOptionText,
                            { color: active ? (isDark ? palette.white : palette.violet) : palette.textPrimary },
                            active && { fontWeight: '800' },
                          ]}
                        >
                          {spd}x
                        </Text>
                        {active && <Check size={18} color={palette.violet} />}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {activeSheet === 'goal' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                  კვირის მიზანი
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  აირჩიე სასწავლო დროის კვირეული მიზანი
                </Text>
                <View style={styles.sheetOptions}>
                  {WEEKLY_GOALS.map((g) => {
                    const active = weeklyGoalMinutes === g.minutes;
                    return (
                      <Pressable
                        key={g.minutes}
                        style={[
                          styles.sheetOptionRow,
                          active && { backgroundColor: palette.violetLight },
                        ]}
                        onPress={() => {
                          setWeeklyGoalMinutes(g.minutes);
                          setActiveSheet(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.sheetOptionText,
                            { color: active ? (isDark ? palette.white : palette.violet) : palette.textPrimary },
                            active && { fontWeight: '800' },
                          ]}
                        >
                          {g.label}
                        </Text>
                        {active && <Check size={18} color={palette.violet} />}
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            {activeSheet === 'profile' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                  პირადი ინფორმაცია
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  ცვლილებები შეინახება „ცვლილებების შენახვა“ ღილაკით
                </Text>
                <ScrollView
                  style={{ maxHeight: 360 }}
                  contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      სახელი და გვარი
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="შენი სახელი და გვარი"
                      placeholderTextColor={palette.textMuted}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      პროფესია / სათაური
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={headline}
                      onChangeText={setHeadline}
                      placeholder="მაგ. Frontend Developer"
                      placeholderTextColor={palette.textMuted}
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      ჩემს შესახებ (Bio)
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        styles.textArea,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={bio}
                      onChangeText={setBio}
                      placeholder="მოკლედ შენს გამოცდილებასა და მიზნებზე..."
                      placeholderTextColor={palette.textMuted}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      ვებგვერდი / პორტფოლიო
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={website}
                      onChangeText={setWebsite}
                      placeholder="https://..."
                      placeholderTextColor={palette.textMuted}
                      autoCapitalize="none"
                      keyboardType="url"
                    />
                  </View>
                </ScrollView>

                <Pressable
                  style={[styles.sheetDoneBtn, { backgroundColor: palette.violet }]}
                  onPress={() => setActiveSheet(null)}
                >
                  <Text style={styles.sheetDoneText}>მზადაა</Text>
                </Pressable>
              </>
            )}

            {activeSheet === 'password' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                  პაროლის შეცვლა
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  სურვილისამებრ — შეიყვანე მიმდინარე და ახალი პაროლი
                </Text>
                <View style={{ gap: 12 }}>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      მიმდინარე პაროლი
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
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

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      ახალი პაროლი
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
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
                  style={[styles.sheetDoneBtn, { backgroundColor: palette.violet }]}
                  onPress={() => setActiveSheet(null)}
                >
                  <Text style={styles.sheetDoneText}>მზადაა</Text>
                </Pressable>
              </>
            )}

            {activeSheet === 'twoFa' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.textPrimary }]}>
                  ორფაქტორიანი დაცვა (2FA)
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  {is2faEnabled
                    ? `ანგარიში დაცულია Authenticator აპით. Recovery კოდები: ${recoveryRemaining}`
                    : 'დაიცავი ანგარიში Google Authenticator / Authy 6-ნიშნა კოდით'}
                </Text>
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
                      <Text style={[styles.label, { color: palette.emerald }]}>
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
                          <Text style={[styles.label, { color: palette.textMuted }]}>
                            საიდუმლო გასაღები (დააკოპირე Authenticator-ში):
                          </Text>
                          <Text
                            selectable
                            style={[styles.secretText, { color: palette.textPrimary }]}
                          >
                            {twoFaSetup.secret}
                          </Text>
                          {twoFaSetup.otpAuthUri ? (
                            <Pressable
                              style={[
                                styles.twoFaSmallBtn,
                                { backgroundColor: palette.violetLight, marginTop: 6 },
                              ]}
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
                            styles.input,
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

                        <View style={styles.twoFaBtnRow}>
                          <Pressable
                            style={[
                              styles.twoFaPrimaryBtn,
                              { backgroundColor: palette.violet },
                            ]}
                            onPress={handleConfirm2faSetup}
                            disabled={twoFaLoading}
                          >
                            {twoFaLoading ? (
                              <ActivityIndicator size="small" color={palette.white} />
                            ) : (
                              <Text style={[styles.twoFaPrimaryText, { color: palette.white }]}>
                                დადასტურება
                              </Text>
                            )}
                          </Pressable>
                          <Pressable
                            style={[
                              styles.twoFaCancelBtn,
                              { borderColor: palette.border },
                            ]}
                            onPress={() => {
                              setTwoFaSetup(null);
                              setTwoFaCode('');
                            }}
                          >
                            <Text style={{ color: palette.textSecondary, fontWeight: '700', fontSize: 13 }}>
                              გაუქმება
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        style={[
                          styles.twoFaSmallBtn,
                          { backgroundColor: palette.violetLight },
                        ]}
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
                          styles.input,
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
                            styles.input,
                            {
                              backgroundColor: palette.surface,
                              borderColor: palette.border,
                              color: palette.textPrimary,
                            },
                          ]}
                          value={twoFaDisablePassword}
                          onChangeText={setTwoFaDisablePassword}
                          placeholder="პაროლი (თუ ელფოსტით ხარ დარეგისტრირებული)"
                          placeholderTextColor={palette.textMuted}
                          secureTextEntry
                        />
                      )}
                      <View style={styles.twoFaBtnRow}>
                        <Pressable
                          style={[
                            styles.twoFaPrimaryBtn,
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
                            <Text style={[styles.twoFaPrimaryText, { color: palette.white }]}>
                              {twoFaActionMode === 'disable' ? '2FA-ს გამორთვა' : 'კოდების განახლება'}
                            </Text>
                          )}
                        </Pressable>
                        <Pressable
                          style={[styles.twoFaCancelBtn, { borderColor: palette.border }]}
                          onPress={() => {
                            setTwoFaActionMode('none');
                            setTwoFaCode('');
                            setTwoFaDisablePassword('');
                          }}
                        >
                          <Text style={{ color: palette.textSecondary, fontWeight: '700', fontSize: 13 }}>
                            გაუქმება
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.twoFaBtnRow}>
                      <Pressable
                        style={[
                          styles.twoFaSmallBtn,
                          { backgroundColor: palette.violetLight, flex: 1 },
                        ]}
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
                        style={[
                          styles.twoFaSmallBtn,
                          { backgroundColor: palette.dangerBg, flex: 1 },
                        ]}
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
              </>
            )}

            {activeSheet === 'deleteAccount' && (
              <>
                <Text style={[styles.sheetTitle, { color: palette.danger }]}>
                  ანგარიშის წაშლა
                </Text>
                <Text style={[styles.sheetSub, { color: palette.textMuted }]}>
                  ეს მოქმედება შეუქცევადია. წაიშლება შენი პირადი მონაცემები და გაუქმდება წვდომა.
                </Text>
                <View style={{ gap: 12 }}>
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      დასადასტურებლად შეიყვანე შენი ელ-ფოსტა ({user?.email || ''})
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={deleteConfirmEmail}
                      onChangeText={setDeleteConfirmEmail}
                      placeholder={user?.email || 'email@example.com'}
                      placeholderTextColor={palette.textMuted}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>

                  <View style={styles.field}>
                    <Text style={[styles.label, { color: palette.textSecondary }]}>
                      პაროლი (სურვილისამებრ — ელ-ფოსტით რეგისტრირებულებისთვის)
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                          color: palette.textPrimary,
                        },
                      ]}
                      value={deletePassword}
                      onChangeText={setDeletePassword}
                      placeholder="••••••••"
                      placeholderTextColor={palette.textMuted}
                      secureTextEntry
                    />
                  </View>
                </View>

                <View style={[styles.twoFaBtnRow, { marginTop: 10 }]}>
                  <Pressable
                    style={[
                      styles.twoFaPrimaryBtn,
                      { backgroundColor: palette.danger },
                      deletingAccount && { opacity: 0.7 },
                    ]}
                    onPress={handleDeleteAccount}
                    disabled={deletingAccount}
                  >
                    {deletingAccount ? (
                      <ActivityIndicator size="small" color={palette.white} />
                    ) : (
                      <Text style={[styles.twoFaPrimaryText, { color: palette.white }]}>
                        ანგარიშის წაშლა
                      </Text>
                    )}
                  </Pressable>
                  <Pressable
                    style={[styles.twoFaCancelBtn, { borderColor: palette.border }]}
                    onPress={() => setActiveSheet(null)}
                    disabled={deletingAccount}
                  >
                    <Text style={{ color: palette.textSecondary, fontWeight: '700', fontSize: 13 }}>
                      გაუქმება
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  groupLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
    marginLeft: 6,
    marginBottom: -2,
  },
  groupCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  groupHeaderTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  groupInner: {
    borderTopWidth: 1,
    paddingLeft: 8,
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
    gap: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  rowSub: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
  expandBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  field: { gap: 6 },
  label: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14.5,
    color: colors.textPrimary,
  },
  textArea: { minHeight: 82 },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillActive: {
    backgroundColor: colors.violet,
    borderColor: colors.violet,
  },
  pillText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  pillTextActive: { color: colors.white },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTitle: { fontSize: 13.5, fontWeight: '600', color: colors.textPrimary },
  switchSub: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.mutedBg },
  saveWrap: { borderRadius: 16, overflow: 'hidden', marginTop: 4 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  saveText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  avatarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 2,
  },
  avatarBtnText: { fontSize: 12.5, fontWeight: '800' },
  twoFaBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  twoFaBadgeText: { fontSize: 11, fontWeight: '800' },
  secretBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  secretText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  recoveryBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  recoveryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  recoveryChip: {
    fontSize: 12.5,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    letterSpacing: 0.8,
  },
  twoFaBtnRow: { flexDirection: 'row', gap: 8 },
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
  twoFaPrimaryBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
  },
  twoFaPrimaryText: { fontSize: 13, fontWeight: '800' },
  twoFaCancelBtn: {
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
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
  sheetOptions: {
    gap: 4,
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
});
