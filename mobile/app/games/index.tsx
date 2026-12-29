import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bug,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  Layers,
  ListOrdered,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react-native';

import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { usePersonalizedGameData } from '@/src/hooks/usePersonalizedGameData';
import {
  DEFAULT_GAME_PROGRESS,
  getTodayDateKey,
  loadGameProgress,
  type LocalGameProgress,
} from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

export default function GamesHubScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    typeof params.courseId === 'string' ? params.courseId : null
  );
  const [progress, setProgress] = useState<LocalGameProgress>(DEFAULT_GAME_PROGRESS);

  const gameData = usePersonalizedGameData(selectedCourseId);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      loadGameProgress(user?.id).then((res) => {
        if (mounted) setProgress(res);
      });
      return () => {
        mounted = false;
      };
    }, [user?.id])
  );

  const todayKey = getTodayDateKey();
  const dailyDoneToday = progress.dailyDate === todayKey;

  const sourceBannerText = useMemo(() => {
    if (gameData.sourceSummary === 'lesson') {
      return `შენი გავლილი ლექციებიდან (${gameData.realItemsCount} სავარჯიშო)`;
    }
    if (gameData.sourceSummary === 'hybrid') {
      return `შენი ლექციები + ${gameData.domainLabel} (${gameData.realItemsCount} პირადი)`;
    }
    return `თემაზე მორგებული: ${gameData.domainLabel}`;
  }, [gameData.domainLabel, gameData.realItemsCount, gameData.sourceSummary]);

  const openGame = (path: string) => {
    playSound('tap');
    router.push({
      pathname: path as never,
      params: gameData.activeCourseId
        ? { courseId: gameData.activeCourseId }
        : undefined,
    } as never);
  };

  const games = [
    {
      key: 'match' as const,
      leaderboardType: 'match' as const,
      path: '/match-game',
      title: 'ტერმინების დაწყვილება',
      subtitle:
        gameData.realMatchCount > 0
          ? `60 წმ • ${gameData.realMatchCount} შენი ტერმინი`
          : `60 წმ • ${gameData.domainLabel}`,
      bestLabel: progress.bests.match > 0 ? `რეკორდი: ${progress.bests.match}` : '60 წამი',
      icon: Gamepad2,
      tint: '#10B981',
      tintBg: isDark ? 'rgba(16,185,129,0.18)' : '#ECFDF5',
    },
    {
      key: 'bug' as const,
      leaderboardType: 'bug-hunter' as const,
      path: '/games/bug-hunter',
      title: 'იპოვე შეცდომა',
      subtitle:
        gameData.realBugCount > 0
          ? `Bug Hunter • ${gameData.realBugCount} შეცდომა ლექციიდან`
          : `Bug Hunter • ${gameData.domainLabel}`,
      bestLabel: progress.bests.bug > 0 ? `რეკორდი: ${progress.bests.bug}` : 'კოდი & ქეისები',
      icon: Bug,
      tint: '#F59E0B',
      tintBg: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB',
    },
    {
      key: 'quiz' as const,
      leaderboardType: 'blitz' as const,
      path: '/games/blitz',
      title: 'სწრაფი ბლიცი',
      subtitle:
        gameData.realQuizCount > 0
          ? `45 წმ • ${gameData.realQuizCount} კითხვა მასალიდან`
          : `45 წმ • ${gameData.difficultyLabel} დონე`,
      bestLabel: progress.bests.quiz > 0 ? `რეკორდი: ${progress.bests.quiz}` : '5 კითხვა • კომბო',
      icon: Zap,
      tint: '#7C3AED',
      tintBg: isDark ? 'rgba(124,58,237,0.22)' : '#F3E8FF',
    },
    {
      key: 'order' as const,
      leaderboardType: 'order' as const,
      path: '/games/order',
      title: 'ნაბიჯების დალაგება',
      subtitle:
        gameData.realOrderCount > 0
          ? `${gameData.realOrderCount} პროცესი შენი კურსიდან`
          : `პროცესები • ${gameData.domainLabel}`,
      bestLabel: progress.bests.order > 0 ? `რეკორდი: ${progress.bests.order}` : 'სწორი თანმიმდევრ.',
      icon: ListOrdered,
      tint: '#3B82F6',
      tintBg: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={gameData.isLoading}
          onRefresh={gameData.refetch}
          tintColor={palette.violet}
        />
      }
    >
      {/* Hero Personalization Summary */}
      <Pressable
        onPress={() => {
          playSound('tap');
          router.push('/games/duel' as never);
        }}
        style={{
          marginBottom: 14,
          borderRadius: 20,
          padding: 16,
          backgroundColor: '#7C3AED',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.2)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Swords size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900' }}>
              Blitz Duel • 1v1 შეჯიბრი
            </Text>
            <Text style={{ color: '#EDE9FE', fontSize: 12, marginTop: 2 }}>
              3 ან 5 წუთი · 400+ კითხვა · გამოიწვიე მეგობარი
            </Text>
          </View>
        </View>
        <ChevronRight size={20} color="#FFFFFF" />
      </Pressable>

      <LinearGradient
        colors={['#0B0719', '#1D1044', '#3B168A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Sparkles size={13} color="#6FFBBE" />
            <Text style={styles.heroBadgeText}>ჭკვიანი პრაქტიკა</Text>
          </View>
          <View style={styles.levelBadge}>
            <Trophy size={12} color="#FCD34D" />
            <Text style={styles.levelBadgeText}>
              {gameData.difficultyLabel} • Lvl {gameData.userLevelNumber}
            </Text>
          </View>
        </View>

        <Text style={styles.heroTitle} numberOfLines={2}>
          {gameData.activeCourse
            ? gameData.activeCourse.title
            : 'აირჩიე კურსი ან ითამაშე ზოგადზე'}
        </Text>
        <Text style={styles.heroSub}>
          {gameData.activeCourse
            ? `გავლილია ${gameData.completedLessonsCount}/${gameData.totalLessonsCount} ლექცია (${gameData.progressPercentage}%) • ${sourceBannerText}`
            : `მორგებულია შენს დონეზე • ${sourceBannerText}`}
        </Text>

        <View style={styles.heroStats}>
          <View style={styles.statPill}>
            <Zap size={13} color="#C4B5FD" />
            <Text style={styles.statPillText}>{progress.xp} პრაქტიკის XP</Text>
          </View>
          <View style={styles.statPill}>
            <Flame size={13} color="#FCD34D" />
            <Text style={styles.statPillText}>{progress.streak} დღე სერია</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>{progress.played} თამაში</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Leaderboards & Weekly Champions Entry Card */}
      <Pressable
        onPress={() => {
          playSound('tap');
          router.push('/games/leaderboard' as never);
        }}
        style={({ pressed }) => [
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: isDark ? 'rgba(245,158,11,0.14)' : '#FFFBEB',
            borderColor: isDark ? 'rgba(245,158,11,0.38)' : '#FDE68A',
            borderWidth: 1,
            borderRadius: 16,
            padding: 14,
          },
          pressed && { opacity: 0.88 },
        ]}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: isDark ? 'rgba(245,158,11,0.22)' : '#FEF3C7',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Trophy size={20} color="#F59E0B" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: palette.textPrimary, fontSize: 14, fontWeight: '800' }}>
            ლიდერბორდი · კვირის ჩემპიონები
          </Text>
          <Text style={{ color: palette.textSecondary, fontSize: 12, marginTop: 1 }}>
            ნახე თითოეული თამაშის ტოპ 10 და შენი პოზიცია
          </Text>
        </View>
        <ChevronRight size={18} color="#F59E0B" />
      </Pressable>

      {/* Course Switcher Pills */}
      {gameData.enrolledCourses.length > 1 && (
        <View style={styles.switcherBlock}>
          <Text style={styles.sectionLabel}>რომელ კურსზე ვივარჯიშოთ?</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.coursePillsRow}
          >
            {gameData.enrolledCourses.map((course) => {
              const active = gameData.activeCourseId === course.courseId;
              return (
                <Pressable
                  key={course.courseId}
                  onPress={() => {
                    playSound('tap');
                    setSelectedCourseId(course.courseId);
                  }}
                  style={[
                    styles.coursePill,
                    active && styles.coursePillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.coursePillText,
                      active && styles.coursePillTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {course.title}
                  </Text>
                  <Text
                    style={[
                      styles.coursePillPct,
                      active && { color: 'rgba(255,255,255,0.82)' },
                    ]}
                  >
                    {course.progressPercentage || 0}%
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Featured Daily Challenge Card */}
      <Pressable
        onPress={() => openGame('/games/daily')}
        style={({ pressed }) => [pressed && { opacity: 0.92 }]}
      >
        <LinearGradient
          colors={
            dailyDoneToday
              ? ['#064E3B', '#047857', '#059669']
              : ['#0F172A', '#1E1B4B', '#4C1D95']
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.dailyCard}
        >
          <View style={styles.dailyIconBox}>
            {dailyDoneToday ? (
              <CheckCircle2 size={24} color="#A7F3D0" />
            ) : (
              <CalendarCheck2 size={24} color="#FCD34D" />
            )}
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.dailyKicker}>
              {dailyDoneToday ? 'დღევანდელი შესრულებულია ✓' : 'დღის გამოწვევა • 5 რაუნდი'}
            </Text>
            <Text style={styles.dailyTitle}>
              {dailyDoneToday
                ? `შედეგი: ${progress.dailyScore}/${progress.dailyTotal} • ${progress.dailySeconds} წმ`
                : 'შერეული მიქსი შენს კურსზე'}
            </Text>
            <Text style={styles.dailySub}>
              {dailyDoneToday
                ? 'შეგიძლია თავიდან სცადო ან გაუზიარო მეგობრებს'
                : `${gameData.domainLabel} • ბლიცი + შეცდომა + ნაბიჯები`}
            </Text>
          </View>
          <ChevronRight size={20} color="rgba(255,255,255,0.85)" />
        </LinearGradient>
      </Pressable>

      {/* Loading Indicator while fetching course cached analyses */}
      {gameData.isLoading && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={palette.violet} />
          <Text style={styles.loadingText}>
            ვარგებთ სავარჯიშოებს შენს კურსსა და დონეზე...
          </Text>
        </View>
      )}

      {/* 4 Core Personalized Games */}
      <Text style={styles.sectionLabel}>ყველა სასწავლო თამაში</Text>
      <View style={styles.gamesList}>
        {games.map((g) => {
          const Icon = g.icon;
          return (
            <Pressable
              key={g.key}
              onPress={() => openGame(g.path)}
              style={({ pressed }) => [
                styles.gameCard,
                pressed && { opacity: 0.9 },
              ]}
            >
              <View style={[styles.gameIconBox, { backgroundColor: g.tintBg }]}>
                <Icon size={22} color={g.tint} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.gameTitle}>{g.title}</Text>
                <Text style={styles.gameSub} numberOfLines={1}>
                  {g.subtitle}
                </Text>
              </View>
              <View style={styles.gameRight}>
                <Text style={[styles.gameBest, { color: g.tint }]}>
                  {g.bestLabel}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable
                    hitSlop={8}
                    onPress={(e) => {
                      e.stopPropagation();
                      playSound('tap');
                      router.push(`/games/leaderboard?gameType=${g.leaderboardType}` as never);
                    }}
                    style={({ pressed }) => [
                      {
                        width: 28,
                        height: 28,
                        borderRadius: 9,
                        backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FEF3C7',
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                      pressed && { opacity: 0.75 },
                    ]}
                    accessibilityLabel={`${g.title} — ლიდერბორდი`}
                  >
                    <Trophy size={14} color="#F59E0B" />
                  </Pressable>
                  <ChevronRight size={16} color={palette.textMuted} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      {/* Link to SM-2 Flashcards */}
      <Pressable
        onPress={() => {
          playSound('tap');
          router.push('/flashcards-review' as never);
        }}
        style={({ pressed }) => [styles.flashcardsLink, pressed && { opacity: 0.88 }]}
      >
        <Layers size={18} color={palette.violet} />
        <Text style={styles.flashcardsLinkText}>
          ფლეშქარდების ჭკვიანი გამეორება (SM-2)
        </Text>
        <ChevronRight size={16} color={palette.violet} />
      </Pressable>
    </ScrollView>
  );
}

const createStyles = (palette: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 48, gap: 14 },
    hero: {
      borderRadius: 24,
      padding: 18,
      gap: 9,
      borderWidth: 1,
      borderColor: 'rgba(168,85,247,0.32)',
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroBadgeText: { color: staticColors.white, fontSize: 11, fontWeight: '700' },
    levelBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(245,158,11,0.2)',
      borderWidth: 1,
      borderColor: 'rgba(252,211,77,0.35)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    levelBadgeText: { color: '#FCD34D', fontSize: 11, fontWeight: '800' },
    heroTitle: { color: staticColors.white, fontSize: 19, fontWeight: '800', lineHeight: 25 },
    heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, lineHeight: 18 },
    heroStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
    statPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    statPillText: { color: staticColors.white, fontSize: 12, fontWeight: '700' },
    switcherBlock: { gap: 8 },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '800',
      color: palette.textSecondary,
      paddingHorizontal: 2,
    },
    coursePillsRow: { gap: 8, paddingRight: 8 },
    coursePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      maxWidth: 230,
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    coursePillActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    coursePillText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: palette.textPrimary,
      flexShrink: 1,
    },
    coursePillTextActive: { color: staticColors.white },
    coursePillPct: {
      fontSize: 11.5,
      fontWeight: '800',
      color: palette.textMuted,
    },
    dailyCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.12)',
    },
    dailyIconBox: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    dailyKicker: { color: '#FCD34D', fontSize: 11, fontWeight: '800' },
    dailyTitle: { color: staticColors.white, fontSize: 15.5, fontWeight: '800' },
    dailySub: { color: 'rgba(255,255,255,0.78)', fontSize: 12, lineHeight: 17 },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 4,
    },
    loadingText: { fontSize: 12.5, color: palette.textMuted, fontWeight: '600' },
    gamesList: { gap: 10 },
    gameCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: palette.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 14,
    },
    gameIconBox: {
      width: 46,
      height: 46,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gameTitle: { fontSize: 14.5, fontWeight: '800', color: palette.textPrimary },
    gameSub: { fontSize: 12, color: palette.textMuted, fontWeight: '600' },
    gameRight: { alignItems: 'flex-end', gap: 4 },
    gameBest: { fontSize: 11, fontWeight: '800' },
    flashcardsLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: isDark ? 'rgba(124,58,237,0.16)' : palette.violetLight,
      borderRadius: 16,
      paddingVertical: 13,
      paddingHorizontal: 14,
      marginTop: 2,
    },
    flashcardsLinkText: {
      flex: 1,
      color: palette.violet,
      fontSize: 13.5,
      fontWeight: '800',
    },
  });
