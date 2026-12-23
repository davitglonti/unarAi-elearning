import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Clock,
  Flame,
  Headphones,
  MonitorPlay,
  Target,
  X,
} from 'lucide-react-native';

import { useTheme } from '@/src/context/ThemeContext';
import type { DailyWatchStat, StudentWatchStats } from '@/src/types/api';

const FALLBACK_DAYS = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];

function formatDurationFull(totalSeconds?: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds || 0));
  if (secs > 0 && secs < 60) return `${secs} წმ`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} წთ`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} სთ ${rem} წთ` : `${hrs} სთ`;
}

interface WatchTimeModalProps {
  visible: boolean;
  onClose: () => void;
  stats?: StudentWatchStats | null;
}

export function WatchTimeModal({ visible, onClose, stats }: WatchTimeModalProps) {
  const { palette, reducedMotion } = useTheme();

  // Backend totalWatchSeconds already includes background audio seconds as a subset
  const combinedTotalSeconds = stats?.totalWatchSeconds ?? stats?.totalWatchedSeconds ?? 0;
  const bgAudioSeconds = Math.min(
    combinedTotalSeconds,
    Math.max(0, stats?.totalBackgroundAudioSeconds ?? 0)
  );
  const videoSeconds = Math.max(0, combinedTotalSeconds - bgAudioSeconds);

  const weeklyGoalMin = stats?.weeklyGoalMinutes ?? 210;
  const dailyGoalMin = Math.max(15, Math.round(weeklyGoalMin / 7));
  const weeklyWatchedMin = Math.floor((stats?.weeklyWatchSeconds ?? 0) / 60);
  const weeklyPct = Math.min(
    100,
    Math.max(
      0,
      stats?.weeklyProgressPercent ??
        (weeklyGoalMin > 0 ? Math.round((weeklyWatchedMin / weeklyGoalMin) * 100) : 0)
    )
  );

  const todayIdxFallback = (new Date().getDay() + 6) % 7;
  const breakdown: DailyWatchStat[] =
    stats?.weeklyBreakdown && stats.weeklyBreakdown.length >= 7
      ? stats.weeklyBreakdown.slice(0, 7)
      : FALLBACK_DAYS.map((dayLabel, idx) => ({
          dayLabel,
          watchedSeconds: 0,
          watchedMinutes: 0,
          isToday: idx === todayIdxFallback,
        }));

  const dayMinsList = breakdown.map((d) =>
    typeof d.watchedMinutes === 'number'
      ? d.watchedMinutes
      : Math.floor((d.watchedSeconds || 0) / 60)
  );
  const maxDayMin = Math.max(dailyGoalMin, ...dayMinsList, 10);
  const todayStat = breakdown.find((d) => d.isToday) ?? breakdown[todayIdxFallback];
  const todayMins =
    typeof todayStat?.watchedMinutes === 'number'
      ? todayStat.watchedMinutes
      : Math.floor((todayStat?.watchedSeconds || 0) / 60);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.border }]} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <View style={[styles.headerIcon, { backgroundColor: palette.violetLight }]}>
                <Clock size={18} color={palette.violet} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.headerTitle, { color: palette.textPrimary }]}
                  numberOfLines={1}
                >
                  სწავლის დროის სტატისტიკა
                </Text>
                <Text
                  style={[styles.headerSub, { color: palette.textMuted }]}
                  numberOfLines={1}
                >
                  საერთო და ყოველკვირეული აქტივობა
                </Text>
              </View>
            </View>
            <Pressable
              style={[styles.closeBtn, { backgroundColor: palette.surface, marginLeft: 8 }]}
              onPress={onClose}
              hitSlop={8}
            >
              <X size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Hero Total Time Banner */}
            <LinearGradient
              colors={['#0F172A', '#1D0F42', '#4C1D95']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <Text style={styles.heroLabel}>საერთო დახარჯული დრო</Text>
              <Text style={styles.heroValue}>{formatDurationFull(combinedTotalSeconds)}</Text>
              <Text style={styles.heroSub}>
                სულ {Math.floor(combinedTotalSeconds / 60)} წუთი სწავლაში
              </Text>

              <View style={styles.heroSplitRow}>
                <View style={styles.heroSplitPill}>
                  <MonitorPlay size={14} color="#6FFBBE" />
                  <Text style={styles.heroSplitText}>
                    ვიდეო: {formatDurationFull(videoSeconds)}
                  </Text>
                </View>
                <View style={styles.heroSplitPill}>
                  <Headphones size={14} color="#C4B5FD" />
                  <Text style={styles.heroSplitText}>
                    ფონური: {formatDurationFull(bgAudioSeconds)}
                  </Text>
                </View>
              </View>
            </LinearGradient>

            {/* 3 Quick Summary Boxes */}
            <View style={styles.summaryRow}>
              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.summaryVal, { color: palette.violet }]}>
                  {todayMins} წთ
                </Text>
                <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
                  დღეს ({dailyGoalMin} წთ-დან)
                </Text>
              </View>

              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.summaryVal, { color: palette.emerald }]}>
                  {formatDurationFull(stats?.weeklyWatchSeconds ?? 0)}
                </Text>
                <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
                  ამ კვირაში
                </Text>
              </View>

              <View
                style={[
                  styles.summaryBox,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
              >
                <View style={styles.streakValRow}>
                  <Flame size={14} color={palette.amber} />
                  <Text style={[styles.summaryVal, { color: palette.amber }]}>
                    {stats?.longestStreakDays ?? stats?.currentStreakDays ?? 0}
                  </Text>
                </View>
                <Text style={[styles.summaryLabel, { color: palette.textMuted }]}>
                  მაქს. სტრიქი
                </Text>
              </View>
            </View>

            {/* Weekly Goal Progress */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.sectionTop}>
                <View style={styles.sectionTitleRow}>
                  <Target size={15} color={palette.violet} />
                  <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                    კვირის მიზანი
                  </Text>
                </View>
                <Text style={[styles.sectionMeta, { color: palette.violet }]}>
                  {weeklyWatchedMin} / {weeklyGoalMin} წთ ({weeklyPct}%)
                </Text>
              </View>
              <View style={[styles.goalTrack, { backgroundColor: palette.mutedBg }]}>
                <LinearGradient
                  colors={['#00C896', '#6C2BFF']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.goalFill,
                    { width: `${Math.max(weeklyPct > 0 ? 5 : 0, weeklyPct)}%` },
                  ]}
                />
              </View>
            </View>

            {/* 7-Day Bar Chart */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                ბოლო 7 დღის დროები
              </Text>
              <View style={styles.chartRow}>
                {breakdown.map((d, i) => {
                  const mins = dayMinsList[i] || 0;
                  const heightPct = Math.max(8, Math.round((mins / maxDayMin) * 100));
                  const isToday = Boolean(d.isToday);
                  const label = (d.dayLabel || d.dayName || FALLBACK_DAYS[i] || '').slice(0, 3);

                  return (
                    <View key={`bar-${i}`} style={styles.barCol}>
                      <Text
                        style={[
                          styles.barMinText,
                          { color: mins > 0 ? palette.textPrimary : palette.textMuted },
                        ]}
                      >
                        {mins > 0 ? `${mins}` : '0'}
                      </Text>
                      <View
                        style={[
                          styles.barTrack,
                          { backgroundColor: palette.mutedBg },
                        ]}
                      >
                        <View
                          style={[
                            styles.barFill,
                            {
                              height: `${mins > 0 ? heightPct : 6}%`,
                              backgroundColor: isToday
                                ? palette.violet
                                : mins > 0
                                  ? '#A855F7'
                                  : palette.border,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.barDayText,
                          {
                            color: isToday ? palette.violet : palette.textMuted,
                            fontWeight: isToday ? '800' : '600',
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 1, 19, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    maxHeight: '86%',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 26,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 12,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    gap: 6,
  },
  heroLabel: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  heroValue: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  heroSplitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  heroSplitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  heroSplitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 4,
    alignItems: 'center',
  },
  summaryVal: {
    fontSize: 15,
    fontWeight: '900',
  },
  streakValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  summaryLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  sectionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '800',
  },
  goalTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 999,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barMinText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  barTrack: {
    width: 18,
    height: 86,
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 999,
  },
  barDayText: {
    fontSize: 11,
  },
});
