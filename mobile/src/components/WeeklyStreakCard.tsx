import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Flame, Target } from 'lucide-react-native';

import { useTheme } from '@/src/context/ThemeContext';
import type { DailyWatchStat, StudentWatchStats } from '@/src/types/api';

const FALLBACK_DAYS = ['ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];

interface WeeklyStreakCardProps {
  stats?: StudentWatchStats | null;
}

export function WeeklyStreakCard({ stats }: WeeklyStreakCardProps) {
  const { palette } = useTheme();

  const streak = stats?.currentStreakDays ?? 0;
  const weeklyGoalMin = stats?.weeklyGoalMinutes ?? 300;
  const weeklyWatchedMin = Math.floor((stats?.weeklyWatchSeconds ?? 0) / 60);
  const weeklyPct = Math.min(
    100,
    Math.max(
      0,
      stats?.weeklyProgressPercent ??
        (weeklyGoalMin > 0 ? Math.round((weeklyWatchedMin / weeklyGoalMin) * 100) : 0)
    )
  );

  const breakdown: DailyWatchStat[] =
    stats?.weeklyBreakdown && stats.weeklyBreakdown.length >= 7
      ? stats.weeklyBreakdown.slice(0, 7)
      : FALLBACK_DAYS.map((dayLabel, idx) => ({
          dayLabel,
          watchedSeconds: 0,
          watchedMinutes: 0,
          isToday: idx === ((new Date().getDay() + 6) % 7),
        }));

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: palette.card, borderColor: palette.border },
      ]}
    >
      {/* Top Row: Streak + Weekly Goal */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconBox, { backgroundColor: palette.amberBg }]}>
            <Flame size={16} color={palette.amber} />
          </View>
          <View>
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              კვირის აქტივობა
            </Text>
            <Text style={[styles.sub, { color: palette.textMuted }]}>
              სტრიქი: {streak} დღე • მიზანი: {weeklyWatchedMin}/{weeklyGoalMin} წთ
            </Text>
          </View>
        </View>

        <View style={[styles.pctPill, { backgroundColor: palette.violetLight }]}>
          <Target size={12} color={palette.violet} />
          <Text style={[styles.pctText, { color: palette.violet }]}>
            {weeklyPct}%
          </Text>
        </View>
      </View>

      {/* Duolingo-style 7-Day Activity Circles */}
      <View style={styles.daysRow}>
        {breakdown.map((d, i) => {
          const mins =
            typeof d.watchedMinutes === 'number'
              ? d.watchedMinutes
              : Math.floor((d.watchedSeconds || 0) / 60);
          const active = mins > 0 || (d.watchedSeconds || 0) >= 30;
          const isToday = Boolean(d.isToday);
          const label = d.dayLabel || d.dayName || FALLBACK_DAYS[i] || '';

          return (
            <View key={`${label}-${i}`} style={styles.dayCol}>
              <View
                style={[
                  styles.dayCircle,
                  active
                    ? { backgroundColor: '#10B981', borderColor: '#10B981' }
                    : isToday
                      ? {
                          backgroundColor: palette.violetLight,
                          borderColor: palette.violet,
                          borderWidth: 1.5,
                        }
                      : {
                          backgroundColor: palette.surface,
                          borderColor: palette.border,
                        },
                ]}
              >
                {active ? (
                  <Check size={14} color="#FFFFFF" strokeWidth={3} />
                ) : isToday ? (
                  <Flame size={13} color={palette.violet} />
                ) : (
                  <View
                    style={[styles.emptyDot, { backgroundColor: palette.border }]}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.dayLabel,
                  {
                    color: isToday
                      ? palette.violet
                      : active
                        ? palette.textPrimary
                        : palette.textMuted,
                    fontWeight: isToday ? '800' : '600',
                  },
                ]}
                numberOfLines={1}
              >
                {label.slice(0, 3)}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Weekly Goal Bar */}
      <View style={[styles.barTrack, { backgroundColor: palette.mutedBg }]}>
        <LinearGradient
          colors={['#00C896', '#6C2BFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.barFill,
            { width: `${Math.max(weeklyPct > 0 ? 6 : 0, weeklyPct)}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 14, fontWeight: '800' },
  sub: { fontSize: 11.5, marginTop: 1 },
  pctPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pctText: { fontSize: 11.5, fontWeight: '800' },
  daysRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayCol: {
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dayLabel: { fontSize: 10.5 },
  barTrack: {
    height: 6,
    borderRadius: 99,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 99,
  },
});
