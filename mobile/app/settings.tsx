import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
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
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, Camera, Check, Lock, Moon, Sliders, User } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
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

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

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
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingProfile(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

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
});
