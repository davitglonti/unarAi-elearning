import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { ArrowRight, Sparkles } from 'lucide-react-native';

import { useTheme } from '@/src/context/ThemeContext';
import type { DailyWatchStat, StudentWatchStats } from '@/src/types/api';

const DAY_LETTERS = ['ო', 'ს', 'ო', 'ხ', 'პ', 'შ', 'კ'];

interface DailyGoalBentoProps {
  stats?: StudentWatchStats | null;
  dueFlashcardsCount: number;
  onPressDailyGoal: () => void;
  onPressFlashcards: () => void;
}

export function DailyGoalBento({
  stats,
  dueFlashcardsCount,
  onPressDailyGoal,
  onPressFlashcards,
}: DailyGoalBentoProps) {
  const { isDark, palette } = useTheme();

  const weeklyGoalMin = stats?.weeklyGoalMinutes ?? 210;
  const dailyGoalMin = Math.max(15, Math.round(weeklyGoalMin / 7));

  const todayIdxFallback = (new Date().getDay() + 6) % 7;
  const breakdown: DailyWatchStat[] =
    stats?.weeklyBreakdown && stats.weeklyBreakdown.length >= 7
      ? stats.weeklyBreakdown.slice(0, 7)
      : DAY_LETTERS.map((dayLabel, idx) => ({
          dayLabel,
          watchedSeconds: 0,
          watchedMinutes: 0,
          isToday: idx === todayIdxFallback,
        }));

  const todayStat = breakdown.find((d) => d.isToday) ?? breakdown[todayIdxFallback];
  const todayMinutes =
    typeof todayStat?.watchedMinutes === 'number'
      ? todayStat.watchedMinutes
      : Math.floor((todayStat?.watchedSeconds || 0) / 60);

  const progress = Math.min(1, Math.max(0, dailyGoalMin > 0 ? todayMinutes / dailyGoalMin : 0));

  // SVG Ring geometry
  const size = 104;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <View style={styles.row}>
      {/* Left Card: Daily Goal with Circular Progress & 7-Day Dots */}
      <Pressable
        onPress={onPressDailyGoal}
        style={({ pressed }) => [
          styles.leftCard,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
          pressed && { opacity: 0.9 },
        ]}
      >
        <Text style={[styles.leftTitle, { color: palette.textPrimary }]} numberOfLines={1}>
          დღის მიზანი
        </Text>

        <View style={styles.ringWrap}>
          <Svg width={size} height={size}>
            <Defs>
              <SvgLinearGradient id="dailyGoalRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#7C3AED" />
                <Stop offset="60%" stopColor="#A855F7" />
                <Stop offset="100%" stopColor="#D8B4FE" />
              </SvgLinearGradient>
            </Defs>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={isDark ? 'rgba(255,255,255,0.10)' : 'rgba(108,43,255,0.12)'}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {progress > 0 && (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="url(#dailyGoalRingGrad)"
                strokeWidth={strokeWidth}
                strokeDasharray={`${circumference} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                fill="none"
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            )}
          </Svg>
          <View style={styles.ringCenter} pointerEvents="none">
            <Text style={[styles.ringValue, { color: palette.textPrimary }]} numberOfLines={1}>
              {todayMinutes} / {dailyGoalMin}
            </Text>
            <Text style={[styles.ringUnit, { color: palette.textMuted }]}>წთ</Text>
          </View>
        </View>

        {/* 7-Day Dot Strip */}
        <View style={styles.dotsRow}>
          {breakdown.map((d, i) => {
            const mins =
              typeof d.watchedMinutes === 'number'
                ? d.watchedMinutes
                : Math.floor((d.watchedSeconds || 0) / 60);
            const active = mins > 0 || (d.watchedSeconds || 0) >= 30;
            const isToday = Boolean(d.isToday);
            const letter = DAY_LETTERS[i] ?? (d.dayLabel || '').slice(0, 1);

            return (
              <View key={`day-${i}`} style={styles.dayCol}>
                <View
                  style={[
                    styles.dot,
                    active
                      ? styles.dotActive
                      : isToday
                        ? {
                            backgroundColor: isDark
                              ? 'rgba(168,85,247,0.28)'
                              : 'rgba(108,43,255,0.18)',
                            borderWidth: 1.5,
                            borderColor: '#A855F7',
                          }
                        : {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.14)'
                              : 'rgba(15,23,42,0.12)',
                          },
                  ]}
                />
                <Text
                  style={[
                    styles.dayLetter,
                    {
                      color: isToday
                        ? palette.violet
                        : active
                          ? palette.textPrimary
                          : palette.textMuted,
                      fontWeight: isToday ? '800' : '600',
                    },
                  ]}
                >
                  {letter}
                </Text>
              </View>
            );
          })}
        </View>
      </Pressable>

      {/* Right Card: UnarFox AI Daily Flashcards */}
      <Pressable
        onPress={onPressFlashcards}
        style={({ pressed }) => [styles.rightCardWrap, pressed && { opacity: 0.92 }]}
      >
        <LinearGradient
          colors={['#8B3DFF', '#6C2BFF', '#5319E0']}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.95, y: 1 }}
          style={styles.rightCard}
        >
          <View style={styles.aiHeaderRow}>
            <Sparkles size={15} color="#FFFFFF" />
            <Text style={styles.aiHeaderText} numberOfLines={1}>
              UnarFox AI
            </Text>
          </View>

          <View style={styles.aiBody}>
            <Text style={styles.aiCount}>{dueFlashcardsCount}</Text>
            <Text style={styles.aiLabel}>{'ფლეშქარდი\nდღეს'}</Text>
          </View>

          <View style={styles.aiCtaPill}>
            <Text style={styles.aiCtaText}>დაწყება</Text>
            <ArrowRight size={14} color="#FFFFFF" />
          </View>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  leftCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 15,
    paddingHorizontal: 13,
    justifyContent: 'space-between',
    gap: 10,
  },
  leftTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontSize: 16.5,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  ringUnit: {
    fontSize: 11.5,
    fontWeight: '700',
    marginTop: 1,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  dayCol: {
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 999,
  },
  dotActive: {
    backgroundColor: '#A855F7',
  },
  dayLetter: {
    fontSize: 10.5,
  },
  rightCardWrap: {
    flex: 1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  rightCard: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingVertical: 15,
    paddingHorizontal: 15,
    justifyContent: 'space-between',
    gap: 10,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiHeaderText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  aiBody: {
    gap: 4,
    paddingVertical: 2,
  },
  aiCount: {
    color: '#FFFFFF',
    fontSize: 40,
    fontWeight: '900',
    lineHeight: 44,
    letterSpacing: -1,
  },
  aiLabel: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 19,
  },
  aiCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  aiCtaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
});
