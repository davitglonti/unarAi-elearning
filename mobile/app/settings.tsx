import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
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
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Camera,
  Check,
  KeyRound,
  Lock,
  Moon,
  ShieldCheck,
  Sliders,
  User,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  getBackgroundAudioEnabled,
  getBiometricLockEnabled,
  getDailyReminderEnabled,
  getWifiOnlyDownloads,
  setBackgroundAudioEnabled,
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
  const { user, refreshProfile } = useAuth();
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
  const [backgroundAudio, setBackgroundAudio] = useState(true);
  const [dailyReminder, setDailyReminder] = useState(false);
  const [wifiOnlyDownloads, setWifiOnlyState] = useState(true);
  const [biometricLock, setBiometricLockState] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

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

  const avatarUri = resolveBackendUrl(user?.avatarUrl);

  const handlePickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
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
      Alert.alert('შენახულია', 'პროფილის ფოტო წარმატებით განახლდა!');
    } catch (err) {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : 'ფოტოს ატვირთვა ვერ მოხერხდა.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    getBackgroundAudioEnabled().then((v) => mounted && setBackgroundAudio(v)).catch(() => {});
    getDailyReminderEnabled().then((v) => mounted && setDailyReminder(v)).catch(() => {});
    getWifiOnlyDownloads().then((v) => mounted && setWifiOnlyState(v)).catch(() => {});
    getBiometricLockEnabled().then((v) => mounted && setBiometricLockState(v)).catch(() => {});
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
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : '2FA-ს ინიციალიზაცია ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleConfirm2faSetup = async () => {
    if (!twoFaCode.trim()) {
      Alert.alert('შეცდომა', 'შეიყვანე 6-ნიშნა კოდი Authenticator აპიდან.');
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
      Alert.alert(
        '2FA გააქტიურდა',
        'შეინახე ქვემოთ მოცემული Recovery კოდები უსაფრთხო ადგილას.'
      );
    } catch (err) {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : 'კოდი არასწორია.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2fa = async () => {
    if (!twoFaCode.trim()) {
      Alert.alert('შეცდომა', 'შეიყვანე 6-ნიშნა ან Recovery კოდი.');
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
      Alert.alert('გამორთულია', 'ორფაქტორიანი ავთენტიფიკაცია გამორთულია.');
    } catch (err) {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : '2FA-ს გამორთვა ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleRegenRecovery = async () => {
    if (!twoFaCode.trim()) {
      Alert.alert('შეცდომა', 'შეიყვანე მიმდინარე 6-ნიშნა კოდი.');
      return;
    }
    setTwoFaLoading(true);
    try {
      const res = await api.auth.regenerateRecoveryCodes(twoFaCode.trim());
      setRecoveryCodes(res.recoveryCodes || []);
      setRecoveryRemaining(res.recoveryCodes?.length || 8);
      setTwoFaActionMode('none');
      setTwoFaCode('');
      Alert.alert('განახლდა', 'ახალი Recovery კოდები შექმნილია — შეინახე უსაფრთხოდ.');
    } catch (err) {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : 'კოდების განახლება ვერ მოხერხდა.'
      );
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('შეცდომა', 'სახელი და გვარი სავალდებულოა.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      Alert.alert('შეცდომა', 'ახალი პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს.');
      return;
    }
    if (newPassword && !currentPassword) {
      Alert.alert('შეცდომა', 'პაროლის შესაცვლელად შეიყვანე მიმდინარე პაროლი.');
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
      Alert.alert('შენახულია', 'პროფილის პარამეტრები წარმატებით განახლდა!');
    } catch (err) {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : 'პარამეტრების შენახვა ვერ მოხერხდა.'
      );
    } finally {
      setSaving(false);
    }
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
        {/* 0. Profile Avatar Upload */}
        <View
          style={[
            styles.card,
            styles.avatarCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View
            style={[
              styles.avatarCircle,
              { backgroundColor: palette.violetLight, borderColor: palette.border },
            ]}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <User size={30} color={palette.violet} />
            )}
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              პროფილის ფოტო
            </Text>
            <Text style={[styles.switchSub, { color: palette.textMuted }]}>
              აირჩიე ფოტო ტელეფონის გალერეიდან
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
                  <Camera size={15} color={palette.violet} />
                  <Text style={[styles.avatarBtnText, { color: palette.violet }]}>
                    ფოტოს შეცვლა
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* Appearance / Dark Mode */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.switchRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <Moon size={16} color={palette.violet} />
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                მუქი თემა (Dark Mode)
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

        {/* 1. Personal Info */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <User size={16} color={palette.violet} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              პირადი ინფორმაცია
            </Text>
          </View>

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
        </View>

        {/* 2. Learning Preferences */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Sliders size={16} color={palette.violet} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              სწავლის პარამეტრები
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              კვირის სასწავლო მიზანი
            </Text>
            <View style={styles.pillsRow}>
              {WEEKLY_GOALS.map((g) => {
                const active = weeklyGoalMinutes === g.minutes;
                return (
                  <Pressable
                    key={g.minutes}
                    style={[
                      styles.pill,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                      active && { backgroundColor: palette.violet, borderColor: palette.violet },
                    ]}
                    onPress={() => setWeeklyGoalMinutes(g.minutes)}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? palette.white : palette.textSecondary },
                      ]}
                    >
                      {g.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              ვიდეოს სტანდარტული სიჩქარე
            </Text>
            <View style={styles.pillsRow}>
              {PLAYBACK_SPEEDS.map((spd) => {
                const active = defaultPlaybackSpeed === spd;
                return (
                  <Pressable
                    key={spd}
                    style={[
                      styles.pill,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                      active && { backgroundColor: palette.violet, borderColor: palette.violet },
                    ]}
                    onPress={() => setDefaultPlaybackSpeed(spd)}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? palette.white : palette.textSecondary },
                      ]}
                    >
                      {spd}x
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                შემდეგი ლექციის ავტო-გაშვება
              </Text>
              <Text style={[styles.switchSub, { color: palette.textMuted }]}>
                ლექციის დასრულებისას ავტომატურად გადავიდეს შემდეგზე
              </Text>
            </View>
            <Switch
              value={autoPlayNextLesson}
              onValueChange={setAutoPlayNextLesson}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </View>

        {/* 3. Notifications */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Bell size={16} color={palette.violet} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              შეტყობინებები
            </Text>
          </View>

          <View style={styles.switchRow}>
            <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
              ელფოსტის შეტყობინებები
            </Text>
            <Switch
              value={emailNotificationsEnabled}
              onValueChange={setEmailNotificationsEnabled}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          <View style={styles.switchRow}>
            <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
              კვირის მიზნის შეხსენება
            </Text>
            <Switch
              value={weeklyGoalReminderEnabled}
              onValueChange={setWeeklyGoalReminderEnabled}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          <View style={styles.switchRow}>
            <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
              კურსების განახლებები
            </Text>
            <Switch
              value={courseUpdatesEnabled}
              onValueChange={setCourseUpdatesEnabled}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                ფონური მოსმენა ჩაკეცილ ეკრანზე
              </Text>
              <Text style={[styles.switchSub, { color: palette.textMuted }]}>
                ხმა გაგრძელდება დაბლოკილ ეკრანზეც (80%-იან ბარიერში ითვლება მხოლოდ ღია ეკრანი)
              </Text>
            </View>
            <Switch
              value={backgroundAudio}
              onValueChange={(val) => {
                setBackgroundAudio(val);
                setBackgroundAudioEnabled(val).catch(() => {});
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                დღის სწავლის Push შეხსენება (20:00)
              </Text>
              <Text style={[styles.switchSub, { color: palette.textMuted }]}>
                ყოველდღიური სისტემური შეხსენება სტრიქის შესანარჩუნებლად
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
                  Alert.alert(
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

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                მხოლოდ Wi-Fi-ზე ჩამოტვირთვა
              </Text>
              <Text style={[styles.switchSub, { color: palette.textMuted }]}>
                დაიცავი მობილური ინტერნეტი — ოფლაინ ვიდეოები ჩამოიტვირთება მხოლოდ Wi-Fi-ზე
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

          <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                თითის ანაბეჭდით / Face ID-ით დაცვა
              </Text>
              <Text style={[styles.switchSub, { color: palette.textMuted }]}>
                აპლიკაციის გახსნისას მოითხოვოს ბიომეტრიული დადასტურება
              </Text>
            </View>
            <Switch
              value={biometricLock}
              onValueChange={async (val) => {
                if (val && Platform.OS !== 'web') {
                  const hasHw = await LocalAuthentication.hasHardwareAsync();
                  const enrolled = await LocalAuthentication.isEnrolledAsync();
                  if (!hasHw || !enrolled) {
                    Alert.alert(
                      'ბიომეტრია მიუწვდომელია',
                      'ჯერ დააყენე თითის ანაბეჭდი ან Face ID ტელეფონის პარამეტრებში.'
                    );
                    return;
                  }
                  const auth = await LocalAuthentication.authenticateAsync({
                    promptMessage: 'დაადასტურე ბიომეტრიული დაცვის ჩართვა',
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

        {/* 4. Optional Password Change */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Lock size={16} color={palette.violet} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              პაროლის შეცვლა (სურვილისამებრ)
            </Text>
          </View>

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

        {/* 5. Two-Factor Authentication (2FA) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.sectionHeader}>
            <ShieldCheck
              size={16}
              color={is2faEnabled ? palette.emerald : palette.violet}
            />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary, flex: 1 }]}>
              ორფაქტორიანი დაცვა (2FA)
            </Text>
            <View
              style={[
                styles.twoFaBadge,
                {
                  backgroundColor: is2faEnabled
                    ? palette.emeraldBg
                    : palette.mutedBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.twoFaBadgeText,
                  { color: is2faEnabled ? palette.emerald : palette.textMuted },
                ]}
              >
                {is2faEnabled ? 'ჩართულია' : 'გამორთულია'}
              </Text>
            </View>
          </View>

          <Text style={[styles.switchSub, { color: palette.textSecondary }]}>
            {is2faEnabled
              ? `ანგარიში დაცულია Authenticator აპით. დარჩენილი Recovery კოდები: ${recoveryRemaining}`
              : 'დაიცავი ანგარიში Google Authenticator / Authy 6-ნიშნა კოდით.'}
          </Text>

          {/* Newly generated Recovery Codes display */}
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
                          Alert.alert(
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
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
});
