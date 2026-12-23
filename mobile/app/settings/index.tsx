import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Camera,
  Check,
  Clock,
  Palette,
  ShieldCheck,
  User,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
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
import { colors } from '@/src/theme/colors';

export default function SettingsHubScreen() {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const { palette } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [website, setWebsite] = useState(user?.website || '');
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const avatarUri = resolveBackendUrl(user?.avatarUrl);
  const appVersion = Constants.expoConfig?.version || '1.0.10';

  useEffect(() => {
    setFullName(user?.fullName || '');
    setHeadline(user?.headline || '');
    setBio(user?.bio || '');
    setWebsite(user?.website || '');
  }, [user?.fullName, user?.headline, user?.bio, user?.website]);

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

  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      appAlert('შეცდომა', 'სახელი და გვარი სავალდებულოა.');
      return;
    }
    setSavingProfile(true);
    try {
      await api.users.updateProfile({
        fullName: fullName.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        website: website.trim(),
        weeklyGoalMinutes: user?.weeklyGoalMinutes ?? 300,
        defaultPlaybackSpeed: user?.defaultPlaybackSpeed ?? 1,
        autoPlayNextLesson: Boolean(user?.autoPlayNextLesson),
        emailNotificationsEnabled: user?.emailNotificationsEnabled ?? true,
        weeklyGoalReminderEnabled: user?.weeklyGoalReminderEnabled ?? true,
        courseUpdatesEnabled: user?.courseUpdatesEnabled ?? true,
      });
      await refreshProfile();
      setProfileSheetOpen(false);
      appAlert('შენახულია', 'პირადი ინფორმაცია წარმატებით განახლდა!');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        {/* Profile Card */}
        <SettingsGroupCard>
          <View style={styles.avatarRow}>
            <View
              style={[
                styles.avatarCircle,
                { backgroundColor: palette.violetLight, borderColor: palette.border },
              ]}
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <User size={28} color={palette.violet} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.name, { color: palette.textPrimary }]} numberOfLines={1}>
                {user?.fullName || 'მომხმარებელი'}
              </Text>
              <Text style={[styles.email, { color: palette.textMuted }]} numberOfLines={1}>
                {user?.email || ''}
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

          <SettingsDivider />

          <SettingsNavRow
            icon={<User size={18} color={palette.violet} />}
            title="პირადი ინფორმაცია"
            subtitle={headline || 'სახელი, პროფესია, ბიო და ვებგვერდი'}
            onPress={() => setProfileSheetOpen(true)}
          />
        </SettingsGroupCard>

        {/* Main Navigation Categories */}
        <SettingsGroupCard>
          <SettingsNavRow
            icon={<Clock size={18} color={palette.violet} />}
            title="სწავლა"
            subtitle="მიზანი, სიჩქარე, ფონური აუდიო, ხარისხი და მეხსიერება"
            onPress={() => router.push('/settings/learning' as never)}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<Bell size={18} color={palette.violet} />}
            title="შეტყობინებები"
            subtitle="შეხსენების დრო, ფლეშქარდები, ელფოსტა"
            onPress={() => router.push('/settings/notifications' as never)}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<ShieldCheck size={18} color={palette.violet} />}
            title="უსაფრთხოება"
            subtitle="პაროლი, 2FA, Face ID და აქტიური სესიები"
            onPress={() => router.push('/settings/security' as never)}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<Palette size={18} color={palette.violet} />}
            title="ინტერფეისი"
            subtitle="თემა, ტექსტის ზომა, ვიბრაცია და ანიმაციები"
            onPress={() => router.push('/settings/appearance' as never)}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<ShieldCheck size={18} color={palette.violet} />}
            title="კონფიდენციალურობა და დახმარება"
            subtitle="Privacy Policy, წესები, მხარდაჭერა, ანგარიშის წაშლა"
            onPress={() => router.push('/settings/privacy' as never)}
          />
        </SettingsGroupCard>

        <View style={settingsStyles.versionFooter}>
          <Text style={[settingsStyles.versionText, { color: palette.textMuted }]}>
            UnarAi • v{appVersion}
          </Text>
        </View>
      </ScrollView>

      <SettingsBottomSheet
        visible={profileSheetOpen}
        onClose={() => setProfileSheetOpen(false)}
        title="პირადი ინფორმაცია"
        subtitle="განაახლე შენი პროფილის მონაცემები"
      >
        <ScrollView
          style={{ maxHeight: 360 }}
          contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              სახელი და გვარი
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
              value={fullName}
              onChangeText={setFullName}
              placeholder="შენი სახელი და გვარი"
              placeholderTextColor={palette.textMuted}
            />
          </View>

          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              პროფესია / სათაური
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
              value={headline}
              onChangeText={setHeadline}
              placeholder="მაგ. Frontend Developer"
              placeholderTextColor={palette.textMuted}
            />
          </View>

          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              ჩემს შესახებ (Bio)
            </Text>
            <TextInput
              style={[
                settingsStyles.input,
                settingsStyles.textArea,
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

          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              ვებგვერდი / პორტფოლიო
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
          style={[settingsStyles.saveWrap, savingProfile && { opacity: 0.7 }]}
          onPress={handleSaveProfile}
          disabled={savingProfile}
        >
          <LinearGradient
            colors={[colors.violet, colors.violetDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={settingsStyles.saveBtn}
          >
            {savingProfile ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Check size={17} color={colors.white} />
                <Text style={settingsStyles.saveText}>შენახვა</Text>
              </>
            )}
          </LinearGradient>
        </Pressable>
      </SettingsBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  name: { fontSize: 16, fontWeight: '800' },
  email: { fontSize: 12.5 },
  avatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 2,
  },
  avatarBtnText: { fontSize: 12, fontWeight: '800' },
});
