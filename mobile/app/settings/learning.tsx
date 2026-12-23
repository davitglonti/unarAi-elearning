import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Check,
  Clock,
  HardDrive,
  Headphones,
  Play,
  SlidersHorizontal,
  Trash2,
  Wifi,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { appAlert } from '@/src/components/AppAlertModal';
import {
  SettingsBottomSheet,
  SettingsDivider,
  SettingsGroupCard,
  SettingsGroupLabel,
  SettingsNavRow,
  SettingsSheetOption,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { useAuth } from '@/src/context/AuthContext';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';
import { formatBytes } from '@/src/services/offlineDownloads';
import {
  getBackgroundAudioEnabled,
  getVideoQualityPref,
  getWifiOnlyDownloads,
  setBackgroundAudioEnabled,
  setVideoQualityPref,
  setWifiOnlyDownloads,
  type VideoQualityPref,
} from '@/src/services/preferences';

const WEEKLY_GOALS = [
  { label: '2 სთ', minutes: 120 },
  { label: '5 სთ', minutes: 300 },
  { label: '7 სთ', minutes: 420 },
  { label: '10 სთ', minutes: 600 },
];

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];

const VIDEO_QUALITIES: { value: VideoQualityPref; label: string }[] = [
  { value: 'auto', label: 'ავტო (რეკომენდებული)' },
  { value: '720p', label: '720p (მეხსიერების დაზოგვა)' },
  { value: '1080p', label: '1080p (მაღალი ხარისხი)' },
];

const STORAGE_SOFT_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB visual meter

export default function LearningSettingsScreen() {
  const { user, refreshProfile } = useAuth();
  const { palette, triggerHaptic } = useTheme();
  const { downloads, totalBytes, clearAllDownloads } = useDownloads();

  const [weeklyGoalMinutes, setWeeklyGoalMinutes] = useState(
    user?.weeklyGoalMinutes ?? 300
  );
  const [defaultPlaybackSpeed, setDefaultPlaybackSpeed] = useState(
    user?.defaultPlaybackSpeed ?? 1
  );
  const [autoPlayNextLesson, setAutoPlayNextLesson] = useState(
    Boolean(user?.autoPlayNextLesson)
  );
  const [backgroundAudio, setBackgroundAudio] = useState(true);
  const [wifiOnlyDownloads, setWifiOnlyState] = useState(true);
  const [videoQuality, setVideoQuality] = useState<VideoQualityPref>('auto');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [clearingCache, setClearingCache] = useState(false);
  const [sheet, setSheet] = useState<'goal' | 'speed' | 'quality' | null>(null);

  useEffect(() => {
    let mounted = true;
    getBackgroundAudioEnabled().then((v) => mounted && setBackgroundAudio(v)).catch(() => {});
    getWifiOnlyDownloads().then((v) => mounted && setWifiOnlyState(v)).catch(() => {});
    getVideoQualityPref().then((v) => mounted && setVideoQuality(v)).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const persistLearning = useCallback(
    async (overrides: {
      weeklyGoalMinutes?: number;
      defaultPlaybackSpeed?: number;
      autoPlayNextLesson?: boolean;
    }) => {
      setSaveState('saving');
      try {
        await api.users.updateProfile({
          fullName: user?.fullName || '',
          headline: user?.headline || '',
          bio: user?.bio || '',
          website: user?.website || '',
          weeklyGoalMinutes: overrides.weeklyGoalMinutes ?? weeklyGoalMinutes,
          defaultPlaybackSpeed: overrides.defaultPlaybackSpeed ?? defaultPlaybackSpeed,
          autoPlayNextLesson: overrides.autoPlayNextLesson ?? autoPlayNextLesson,
          emailNotificationsEnabled: user?.emailNotificationsEnabled ?? true,
          weeklyGoalReminderEnabled: user?.weeklyGoalReminderEnabled ?? true,
          courseUpdatesEnabled: user?.courseUpdatesEnabled ?? true,
        });
        await refreshProfile();
        setSaveState('saved');
        setTimeout(() => {
          setSaveState((prev) => (prev === 'saved' ? 'idle' : prev));
        }, 1800);
      } catch (err) {
        setSaveState('idle');
        appAlert(
          'შეცდომა',
          err instanceof Error ? err.message : 'პარამეტრის შენახვა ვერ მოხერხდა.'
        );
      }
    },
    [
      user,
      weeklyGoalMinutes,
      defaultPlaybackSpeed,
      autoPlayNextLesson,
      refreshProfile,
    ]
  );

  const weeklyGoalLabel =
    WEEKLY_GOALS.find((g) => g.minutes === weeklyGoalMinutes)?.label ||
    `${Math.round(weeklyGoalMinutes / 60)} სთ`;

  const qualityLabel =
    videoQuality === '720p' ? '720p' : videoQuality === '1080p' ? '1080p' : 'ავტო';

  const storagePct = Math.min(
    100,
    totalBytes > 0 ? Math.max(4, Math.round((totalBytes / STORAGE_SOFT_LIMIT_BYTES) * 100)) : 0
  );
  const hasOfflineFiles = downloads.length > 0 || totalBytes > 0;

  const handleClearOffline = () => {
    if (!hasOfflineFiles) {
      appAlert('სუფთაა', 'ოფლაინ მეხსიერება უკვე ცარიელია.');
      return;
    }
    appAlert(
      'ქეშის გასუფთავება',
      `წაიშლება ჩამოტვირთული ოფლაინ ვიდეოები (${formatBytes(totalBytes)}). გსურს გაგრძელება?`,
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'გასუფთავება',
          style: 'destructive',
          onPress: async () => {
            setClearingCache(true);
            try {
              await clearAllDownloads();
              triggerHaptic('success');
              appAlert('გასუფთავდა', 'ოფლაინ მეხსიერება წარმატებით გათავისუფლდა.');
            } catch {
              appAlert('შეცდომა', 'მეხსიერების გასუფთავება ვერ მოხერხდა.');
            } finally {
              setClearingCache(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        {saveState !== 'idle' && (
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor:
                  saveState === 'saved' ? palette.emeraldBg : palette.violetLight,
                borderColor:
                  saveState === 'saved' ? palette.emerald : palette.violet,
              },
            ]}
          >
            {saveState === 'saving' ? (
              <ActivityIndicator size="small" color={palette.violet} />
            ) : (
              <Check size={14} color={palette.emerald} />
            )}
            <Text
              style={[
                styles.statusText,
                { color: saveState === 'saved' ? palette.emerald : palette.violet },
              ]}
            >
              {saveState === 'saving' ? 'ინახება...' : 'ავტომატურად შენახულია'}
            </Text>
          </View>
        )}

        <SettingsGroupLabel label="დაკვრა და მიზანი" />
        <SettingsGroupCard>
          <SettingsNavRow
            icon={<Clock size={18} color={palette.violet} />}
            title="კვირის მიზანი"
            subtitle={weeklyGoalLabel}
            onPress={() => setSheet('goal')}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<Play size={18} color={palette.violet} />}
            title="ვიდეოს სიჩქარე"
            subtitle={`${defaultPlaybackSpeed}x`}
            onPress={() => setSheet('speed')}
          />
          <SettingsDivider />
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Play size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ავტო-გაშვება
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                შემდეგი ლექცია ავტომატურად ჩაირთოს
              </Text>
            </View>
            <Switch
              value={autoPlayNextLesson}
              onValueChange={(val) => {
                triggerHaptic('light');
                setAutoPlayNextLesson(val);
                persistLearning({ autoPlayNextLesson: val });
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
          <SettingsDivider />
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Headphones size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ფონური აუდიო დაკვრა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                ლექციის მოსმენა ჩაკეცილ ეკრანზე
              </Text>
            </View>
            <Switch
              value={backgroundAudio}
              onValueChange={(val) => {
                triggerHaptic('light');
                setBackgroundAudio(val);
                setBackgroundAudioEnabled(val).catch(() => {});
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </SettingsGroupCard>

        <SettingsGroupLabel label="ჩამოტვირთვა და ხარისხი" />
        <SettingsGroupCard>
          <SettingsNavRow
            icon={<SlidersHorizontal size={18} color={palette.violet} />}
            title="ვიდეოს / ოფლაინ ხარისხი"
            subtitle={qualityLabel}
            onPress={() => setSheet('quality')}
          />
          <SettingsDivider />
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Wifi size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                მხოლოდ Wi-Fi-ზე ჩამოტვირთვა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                მობილური ინტერნეტის დაზოგვა
              </Text>
            </View>
            <Switch
              value={wifiOnlyDownloads}
              onValueChange={(val) => {
                triggerHaptic('light');
                setWifiOnlyState(val);
                setWifiOnlyDownloads(val).catch(() => {});
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </SettingsGroupCard>

        <SettingsGroupLabel label="მეხსიერება" />
        <View
          style={[
            styles.storageCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.storageTop}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <HardDrive size={18} color={palette.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ქეში და ოფლაინ მეხსიერება
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                ჩამოტვირთული ვიდეოები ინტერნეტის გარეშე
              </Text>
            </View>
            <View style={[styles.countBadge, { backgroundColor: palette.violetLight }]}>
              <Text style={[styles.countBadgeText, { color: palette.violet }]}>
                {downloads.length} ვიდეო
              </Text>
            </View>
          </View>

          <View style={styles.storageMetricsRow}>
            <Text style={[styles.storageBig, { color: palette.textPrimary }]}>
              {formatBytes(totalBytes)}
            </Text>
            <Text style={[styles.storageLimit, { color: palette.textMuted }]}>
              დაკავებულია ოფლაინ ლექციებით
            </Text>
          </View>

          <View style={[styles.barTrack, { backgroundColor: palette.mutedBg }]}>
            <View
              style={[
                styles.barFill,
                { width: `${storagePct}%`, backgroundColor: palette.violet },
              ]}
            />
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.clearBtn,
              {
                backgroundColor: hasOfflineFiles ? palette.dangerBg : palette.mutedBg,
                borderColor: hasOfflineFiles ? 'rgba(220,38,38,0.28)' : palette.border,
                opacity: !hasOfflineFiles || clearingCache ? 0.65 : pressed ? 0.84 : 1,
              },
            ]}
            onPress={handleClearOffline}
            disabled={!hasOfflineFiles || clearingCache}
          >
            {clearingCache ? (
              <ActivityIndicator size="small" color={palette.danger} />
            ) : (
              <>
                <Trash2
                  size={15}
                  color={hasOfflineFiles ? palette.danger : palette.textMuted}
                />
                <Text
                  style={[
                    styles.clearBtnText,
                    { color: hasOfflineFiles ? palette.danger : palette.textMuted },
                  ]}
                >
                  {hasOfflineFiles ? 'მეხსიერების გასუფთავება' : 'მეხსიერება სუფთაა'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <SettingsBottomSheet
        visible={sheet === 'goal'}
        onClose={() => setSheet(null)}
        title="კვირის მიზანი"
        subtitle="აირჩიე სასწავლო დროის კვირეული მიზანი"
      >
        {WEEKLY_GOALS.map((g) => (
          <SettingsSheetOption
            key={g.minutes}
            label={g.label}
            active={weeklyGoalMinutes === g.minutes}
            onPress={() => {
              triggerHaptic('light');
              setWeeklyGoalMinutes(g.minutes);
              setSheet(null);
              persistLearning({ weeklyGoalMinutes: g.minutes });
            }}
          />
        ))}
      </SettingsBottomSheet>

      <SettingsBottomSheet
        visible={sheet === 'speed'}
        onClose={() => setSheet(null)}
        title="ვიდეოს სიჩქარე"
        subtitle="გამოიყენება ყველა ლექციაზე"
      >
        {PLAYBACK_SPEEDS.map((spd) => (
          <SettingsSheetOption
            key={spd}
            label={`${spd}x`}
            active={defaultPlaybackSpeed === spd}
            onPress={() => {
              triggerHaptic('light');
              setDefaultPlaybackSpeed(spd);
              setSheet(null);
              persistLearning({ defaultPlaybackSpeed: spd });
            }}
          />
        ))}
      </SettingsBottomSheet>

      <SettingsBottomSheet
        visible={sheet === 'quality'}
        onClose={() => setSheet(null)}
        title="ვიდეოს / ოფლაინ ხარისხი"
        subtitle="აირჩიე სასურველი ხარისხი ჩამოტვირთვისთვის"
      >
        {VIDEO_QUALITIES.map((q) => (
          <SettingsSheetOption
            key={q.value}
            label={q.label}
            active={videoQuality === q.value}
            onPress={() => {
              triggerHaptic('light');
              setVideoQuality(q.value);
              setVideoQualityPref(q.value).catch(() => {});
              setSheet(null);
            }}
          />
        ))}
      </SettingsBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
  },
  storageCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  storageTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  storageMetricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  storageBig: {
    fontSize: 22,
    fontWeight: '800',
  },
  storageLimit: {
    fontSize: 12,
    fontWeight: '600',
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 2,
  },
  clearBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
