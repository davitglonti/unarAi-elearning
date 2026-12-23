import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bell, Check, Clock, Layers, Mail } from 'lucide-react-native';

import { api } from '@/src/api';
import { appAlert } from '@/src/components/AppAlertModal';
import {
  SettingsBottomSheet,
  SettingsDivider,
  SettingsGroupCard,
  SettingsSheetOption,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  getDailyReminderEnabled,
  getDailyReminderTime,
  getFlashcardReminderEnabled,
  setDailyReminderEnabled,
  setDailyReminderTime,
  setFlashcardReminderEnabled,
} from '@/src/services/preferences';
import {
  syncDailyStudyReminderAsync,
  syncFlashcardsReminderAsync,
} from '@/src/services/pushNotifications';
import { colors } from '@/src/theme/colors';

const REMINDER_TIMES = [
  '08:00',
  '10:00',
  '12:00',
  '15:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
];

function parseTime(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  return {
    hour: Number.isFinite(h) ? h : 20,
    minute: Number.isFinite(m) ? m : 0,
  };
}

export default function NotificationsSettingsScreen() {
  const { user, refreshProfile } = useAuth();
  const { palette } = useTheme();

  const [dailyReminder, setDailyReminder] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [flashcardReminder, setFlashcardReminder] = useState(false);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    user?.emailNotificationsEnabled ?? true
  );
  const [weeklyGoalReminderEnabled, setWeeklyGoalReminderEnabled] = useState(
    user?.weeklyGoalReminderEnabled ?? true
  );
  const [courseUpdatesEnabled, setCourseUpdatesEnabled] = useState(
    user?.courseUpdatesEnabled ?? true
  );
  const [timeSheetOpen, setTimeSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    getDailyReminderEnabled().then((v) => mounted && setDailyReminder(v)).catch(() => {});
    getDailyReminderTime().then((v) => mounted && setReminderTime(v)).catch(() => {});
    getFlashcardReminderEnabled().then((v) => mounted && setFlashcardReminder(v)).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectTime = async (nextTime: string) => {
    setReminderTime(nextTime);
    setTimeSheetOpen(false);
    await setDailyReminderTime(nextTime);
    if (dailyReminder) {
      const { hour, minute } = parseTime(nextTime);
      await syncDailyStudyReminderAsync(true, hour, minute);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.users.updateProfile({
        fullName: user?.fullName || '',
        headline: user?.headline || '',
        bio: user?.bio || '',
        website: user?.website || '',
        weeklyGoalMinutes: user?.weeklyGoalMinutes ?? 300,
        defaultPlaybackSpeed: user?.defaultPlaybackSpeed ?? 1,
        autoPlayNextLesson: Boolean(user?.autoPlayNextLesson),
        emailNotificationsEnabled,
        weeklyGoalReminderEnabled,
        courseUpdatesEnabled,
      });
      await refreshProfile();
      appAlert('შენახულია', 'შეტყობინებების პარამეტრები განახლდა!');
    } catch (err) {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'შენახვა ვერ მოხერხდა.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        <SettingsGroupCard>
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Bell size={18} color={palette.violet} />
            </View>
            <Pressable
              style={settingsStyles.rowBody}
              onPress={() => setTimeSheetOpen(true)}
            >
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ყოველდღიური შეხსენება
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Clock size={12} color={palette.violet} />
                <Text style={[settingsStyles.rowSub, { color: palette.violet, fontWeight: '700' }]}>
                  ყოველდღე {reminderTime} (დროის შეცვლა)
                </Text>
              </View>
            </Pressable>
            <Switch
              value={dailyReminder}
              onValueChange={async (val) => {
                setDailyReminder(val);
                await setDailyReminderEnabled(val);
                const { hour, minute } = parseTime(reminderTime);
                const ok = await syncDailyStudyReminderAsync(val, hour, minute);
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

          <SettingsDivider />

          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Layers size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ფლეშქარდები და სტრიქი
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                ყოველდღიური Push შეხსენება (19:00)
              </Text>
            </View>
            <Switch
              value={flashcardReminder}
              onValueChange={async (val) => {
                setFlashcardReminder(val);
                await setFlashcardReminderEnabled(val);
                const ok = await syncFlashcardsReminderAsync(val, 19, 0);
                if (val && !ok) {
                  setFlashcardReminder(false);
                  await setFlashcardReminderEnabled(false);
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
        </SettingsGroupCard>

        <SettingsGroupCard>
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Mail size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ელფოსტა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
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

          <SettingsDivider />

          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Bell size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                კვირის მიზნის შეხსენება
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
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

          <SettingsDivider />

          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Bell size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                კურსის განახლებები
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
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
        </SettingsGroupCard>

        <Pressable
          style={[settingsStyles.saveWrap, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <LinearGradient
            colors={[colors.violet, colors.violetDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={settingsStyles.saveBtn}
          >
            {saving ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Check size={18} color={colors.white} />
                <Text style={settingsStyles.saveText}>ცვლილებების შენახვა</Text>
              </>
            )}
          </LinearGradient>
        </Pressable>
      </ScrollView>

      <SettingsBottomSheet
        visible={timeSheetOpen}
        onClose={() => setTimeSheetOpen(false)}
        title="შეხსენების დრო"
        subtitle="აირჩიე სასწავლო შეხსენების ყოველდღიური დრო"
      >
        <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
          {REMINDER_TIMES.map((t) => (
            <SettingsSheetOption
              key={t}
              label={t}
              active={reminderTime === t}
              onPress={() => handleSelectTime(t)}
            />
          ))}
        </ScrollView>
      </SettingsBottomSheet>
    </View>
  );
}
