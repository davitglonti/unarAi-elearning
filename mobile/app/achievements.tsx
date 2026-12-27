import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Flame, Lock, Sparkles, Trophy } from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';

export default function AchievementsScreen() {
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const playedLevelRef = React.useRef(false);
  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const stats = statsQuery.data;

  React.useEffect(() => {
    if (!playedLevelRef.current && stats && (stats.totalXp ?? 0) > 0) {
      playedLevelRef.current = true;
      playSound('level_up');
    }
  }, [stats]);

  const levels = stats?.levels || [];
  const badges = stats?.achievements || [];
  const earnedCount = badges.filter((b) => b.isEarned || b.unlocked).length;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={statsQuery.isRefetching}
          onRefresh={() => {
            statsQuery.refetch();
          }}
          tintColor={colors.violet}
        />
      }
    >
      {statsQuery.isLoading ? (
        <ActivityIndicator
          size="large"
          color={colors.violet}
          style={{ marginTop: 48 }}
        />
      ) : (
        <>
          {/* Level & XP Hero Card */}
          <LinearGradient
            colors={['#0B0719', '#1D1044', '#4C1D95']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <UnarFox mood="celebrate" size={64} />
            <Text style={styles.levelNum}>
              დონე {stats?.levelNumber ?? 1}
            </Text>
            <Text style={styles.levelTitle}>
              {stats?.levelTitle || 'დამწყები მკვლევარი'}
            </Text>

            <View style={styles.xpRow}>
              <View style={styles.xpPill}>
                <Sparkles size={13} color="#6FFBBE" />
                <Text style={styles.xpText}>{stats?.totalXp ?? 0} XP</Text>
              </View>
              <View style={styles.xpPill}>
                <Flame size={13} color="#FCD34D" />
                <Text style={styles.xpText}>
                  {stats?.currentStreakDays ?? 0} დღე სტრიქი
                </Text>
              </View>
            </View>

            <View style={styles.barWrap}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, Math.max(5, stats?.levelProgressPercent ?? 0))}%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.barCaption}>
                შემდეგ დონემდე: {stats?.levelProgressPercent ?? 0}% ({stats?.totalXp ?? 0} /{' '}
                {stats?.nextLevelXp ?? 200} XP)
              </Text>
            </View>
          </LinearGradient>

          {/* Living Knowledge Galaxy Entry Card */}
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              playSound('tap');
              router.push('/galaxy');
            }}
            style={{
              backgroundColor: '#0B061E',
              borderRadius: 18,
              padding: 16,
              marginBottom: 18,
              borderWidth: 1,
              borderColor: 'rgba(123,44,255,0.45)',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: 'rgba(123,44,255,0.22)',
                borderWidth: 1,
                borderColor: 'rgba(0,200,150,0.45)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={22} color="#00C896" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                ცოცხალი ცოდნის გალაქტიკა
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.68)', fontSize: 12, marginTop: 2 }}>
                ნახე რომელი ვარსკვლავი ანთია და გადაარჩინე 45 წამში
              </Text>
            </View>
          </TouchableOpacity>

          {/* Levels Progression */}
          {levels.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>დონეების გზა</Text>
              {levels.map((lvl) => (
                <View key={lvl.levelNumber} style={styles.levelCard}>
                  <View style={styles.levelTop}>
                    <View
                      style={[
                        styles.lvlBadge,
                        lvl.isCompleted && { backgroundColor: colors.emeraldBg },
                      ]}
                    >
                      {lvl.isCompleted ? (
                        <CheckCircle2 size={16} color={colors.emerald} />
                      ) : lvl.isUnlocked ? (
                        <Trophy size={16} color={colors.violet} />
                      ) : (
                        <Lock size={15} color={colors.textMuted} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lvlName}>
                        Level {lvl.levelNumber}: {lvl.title}
                      </Text>
                      <Text style={styles.lvlSub}>
                        {lvl.completedQuestsCount}/{lvl.totalQuestsCount} მისია •{' '}
                        {lvl.progressPercent}%
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Badges */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              მიღწევების ბეიჯები ({earnedCount}/{badges.length})
            </Text>
            {badges.length === 0 ? (
              <Text style={styles.empty}>ბეიჯები მალე გამოჩნდება.</Text>
            ) : (
              badges.map((b) => {
                const earned = Boolean(b.isEarned || b.unlocked);
                return (
                  <View
                    key={b.key}
                    style={[styles.badgeCard, !earned && { opacity: 0.65 }]}
                  >
                    <View
                      style={[
                        styles.badgeIcon,
                        earned
                          ? { backgroundColor: colors.emeraldBg }
                          : { backgroundColor: colors.mutedBg },
                      ]}
                    >
                      {earned ? (
                        <Trophy size={18} color={colors.emerald} />
                      ) : (
                        <Lock size={16} color={colors.textMuted} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.badgeTitle}>{b.title}</Text>
                      {b.description ? (
                        <Text style={styles.badgeDesc}>{b.description}</Text>
                      ) : null}
                    </View>
                    {(b.xpReward || b.xp) ? (
                      <Text style={styles.badgeXp}>+{b.xpReward || b.xp} XP</Text>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, gap: 18, paddingBottom: 36 },
  hero: {
    borderRadius: 24,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  levelNum: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6FFBBE',
    textTransform: 'uppercase',
    marginTop: 6,
  },
  levelTitle: { fontSize: 20, fontWeight: '800', color: colors.white },
  xpRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  xpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  xpText: { color: colors.white, fontSize: 12, fontWeight: '700' },
  barWrap: { width: '100%', marginTop: 12, gap: 6 },
  barTrack: {
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: '#6FFBBE', borderRadius: 99 },
  barCaption: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
  section: { gap: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  levelCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
  },
  levelTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lvlBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lvlName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  lvlSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  badgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  badgeDesc: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  badgeXp: { fontSize: 12, fontWeight: '800', color: colors.violet },
  empty: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
});
