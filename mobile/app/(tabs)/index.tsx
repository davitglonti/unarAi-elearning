import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  Flame,
  Play,
  Sparkles,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { DailyGoalBento } from '@/src/components/DailyGoalBento';
import { WatchTimeModal } from '@/src/components/WatchTimeModal';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import { colors } from '@/src/theme/colors';
import type { CourseItem, MyCourse } from '@/src/types/api';

function formatMinutes(totalSeconds?: number): string {
  const mins = Math.floor((totalSeconds || 0) / 60);
  if (mins < 60) return `${mins} წთ`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} სთ ${rem} წთ` : `${hrs} სთ`;
}

export default function HomeDashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useTheme();
  const [watchTimeModalOpen, setWatchTimeModalOpen] = useState(false);

  const coursesQuery = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api.enrollments.getMyCourses(),
  });

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const recommendedQuery = useQuery({
    queryKey: ['home-recommended-courses'],
    queryFn: () => api.courses.getAll({ sortBy: 'popular' }),
    staleTime: 5 * 60_000,
  });

  useFocusEffect(
    useCallback(() => {
      statsQuery.refetch();
    }, [statsQuery.refetch])
  );

  const dueFlashcardsQuery = useQuery({
    queryKey: ['daily-flashcards-summary'],
    queryFn: () => api.ai.getDueFlashcards(10),
    retry: 0,
  });

  const courses = coursesQuery.data || [];
  const stats = statsQuery.data;
  const dueFlashcardsCount = dueFlashcardsQuery.data?.dueTodayCount ?? 0;
  const hasProAccess = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);

  const continueCourse = useMemo(() => {
    const inProgress = courses.find((c) => !c.isCompleted && (c.progressPercentage || 0) > 0);
    return inProgress || courses.find((c) => !c.isCompleted) || courses[0] || null;
  }, [courses]);

  const activeCourses = useMemo(
    () => courses.filter((c) => !c.isCompleted).slice(0, 4),
    [courses]
  );

  const completedCoursesCount = useMemo(
    () => courses.filter((c) => c.isCompleted).length,
    [courses]
  );

  const recommendedCourses = useMemo(() => {
    const enrolledIds = new Set(courses.map((c) => c.courseId));
    const list = recommendedQuery.data || [];
    const filtered = list.filter((c) => !enrolledIds.has(c.id));
    return (filtered.length > 0 ? filtered : list).slice(0, 5);
  }, [courses, recommendedQuery.data]);

  const onRefresh = () => {
    coursesQuery.refetch();
    statsQuery.refetch();
    dueFlashcardsQuery.refetch();
    recommendedQuery.refetch();
  };

  const openPlayer = (course: MyCourse) => {
    playSound('tap');
    router.push({
      pathname: '/player/[courseId]',
      params: {
        courseId: course.courseId,
        title: course.title,
        ...(course.thumbnailUrl ? { thumbnailUrl: course.thumbnailUrl } : {}),
      },
    } as never);
  };

  const openCourseDetails = (course: CourseItem) => {
    playSound('tap');
    router.push({
      pathname: '/course/[id]',
      params: { id: course.id },
    } as never);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching || recommendedQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.violet}
          />
        }
      >
        {/* Greeting Row */}
        <View style={styles.greetingRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetingSub, { color: palette.violet }]}>
              სტუდენტის კაბინეტი
            </Text>
            <Text style={[styles.greeting, { color: palette.textPrimary }]}>
              გამარჯობა, {user?.fullName?.split(' ')[0] || 'სტუდენტო'} 👋
            </Text>
          </View>
          {hasProAccess && (
            <View style={[styles.userProBadge, { backgroundColor: palette.amberBg }]}>
              <Crown size={13} color={palette.amber} />
              <Text style={[styles.userProText, { color: palette.amber }]}>
                {user?.hasActiveOrganizationAccess ? 'B2B PRO' : 'PRO'}
              </Text>
            </View>
          )}
        </View>

        {/* Signature UnarAi Obsidian Continue Learning Banner */}
        {continueCourse ? (
          <LinearGradient
            colors={['#0F172A', '#0B0719', '#25145B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.banner}
          >
            <View style={styles.bannerTop}>
              <View style={styles.bannerTag}>
                <Sparkles size={11} color="#6FFBBE" />
                <Text style={styles.bannerTagText}>სწავლის გაგრძელება</Text>
              </View>
              <Text style={styles.bannerPct}>
                {continueCourse.progressPercentage || 0}%
              </Text>
            </View>

            <Text style={styles.bannerTitle} numberOfLines={2}>
              {continueCourse.title}
            </Text>
            <Text style={styles.bannerSub} numberOfLines={1}>
              {continueCourse.instructorName} •{' '}
              {continueCourse.completedLessonsCount}/{continueCourse.totalLessonsCount}{' '}
              ლექცია
            </Text>

            <View style={styles.bannerBarTrack}>
              <LinearGradient
                colors={['#00C896', '#6C2BFF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.bannerBarFill,
                  {
                    width: `${Math.max(6, continueCourse.progressPercentage || 0)}%`,
                  },
                ]}
              />
            </View>

            <Pressable
              style={styles.bannerCta}
              onPress={() => openPlayer(continueCourse)}
            >
              <Play size={15} color={colors.obsidian} fill={colors.obsidian} />
              <Text style={styles.bannerCtaText}>ლექციის გაგრძელება</Text>
            </Pressable>
          </LinearGradient>
        ) : (
          <LinearGradient
            colors={['#0F172A', '#0B0719', '#25145B']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.banner}
          >
            <View style={styles.bannerTop}>
              <View style={styles.bannerTag}>
                <Sparkles size={11} color="#6FFBBE" />
                <Text style={styles.bannerTagText}>დაიწყე სწავლა</Text>
              </View>
            </View>
            <Text style={styles.bannerTitle}>
              აირჩიე შენი პირველი კურსი
            </Text>
            <Text style={styles.bannerSub}>
              აღმოაჩინე პრაქტიკული კურსები, AI მენტორი და ფლეშქარდები.
            </Text>
            <Pressable
              style={[styles.bannerCta, { marginTop: 14 }]}
              onPress={() => {
                playSound('tap');
                router.push('/(tabs)/explore' as never);
              }}
            >
              <Compass size={16} color={colors.obsidian} />
              <Text style={styles.bannerCtaText}>კატალოგის გახსნა</Text>
            </Pressable>
          </LinearGradient>
        )}

        {/* 3 Compact Stat Cards */}
        <View style={styles.statsRow}>
          <Pressable
            onPress={() => {
              playSound('tap');
              router.push('/achievements' as never);
            }}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={[styles.statIcon, { backgroundColor: palette.amberBg }]}>
              <Flame size={16} color={palette.amber} />
            </View>
            <Text style={[styles.statValue, { color: palette.textPrimary }]}>
              {stats?.currentStreakDays ?? 0} დღე
            </Text>
            <View style={styles.statLinkRow}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>სტრიქი</Text>
              <ChevronRight size={11} color={palette.amber} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              playSound('tap');
              setWatchTimeModalOpen(true);
            }}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={[styles.statIcon, { backgroundColor: palette.violetLight }]}>
              <Clock size={16} color={palette.violet} />
            </View>
            <Text style={[styles.statValue, { color: palette.textPrimary }]}>
              {formatMinutes(
                stats?.totalWatchSeconds ?? stats?.totalWatchedSeconds ?? 0
              )}
            </Text>
            <View style={styles.statLinkRow}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                ნანახი დრო
              </Text>
              <ChevronRight size={11} color={palette.violet} />
            </View>
          </Pressable>

          <Pressable
            onPress={() => {
              playSound('tap');
              router.push('/(tabs)/my-courses' as never);
            }}
            style={({ pressed }) => [
              styles.statCard,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View style={[styles.statIcon, { backgroundColor: palette.emeraldBg }]}>
              <Award size={16} color={palette.emerald} />
            </View>
            <Text style={[styles.statValue, { color: palette.textPrimary }]}>
              {completedCoursesCount}/{courses.length}
            </Text>
            <View style={styles.statLinkRow}>
              <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                დასრულ.
              </Text>
              <ChevronRight size={11} color={palette.emerald} />
            </View>
          </Pressable>
        </View>

        {/* Daily Goal Ring + UnarFox AI Flashcards Bento */}
        <DailyGoalBento
          stats={stats}
          dueFlashcardsCount={dueFlashcardsCount}
          onPressDailyGoal={() => {
            playSound('tap');
            setWatchTimeModalOpen(true);
          }}
          onPressFlashcards={() => {
            playSound('tap');
            router.push('/flashcards-review' as never);
          }}
        />

        {/* Quick Horizontal Preview of Active Courses */}
        {activeCourses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                მიმდინარე კურსები
              </Text>
              <Pressable
                style={styles.sectionLink}
                onPress={() => {
                  playSound('tap');
                  router.push('/(tabs)/my-courses' as never);
                }}
              >
                <Text style={[styles.sectionLinkText, { color: palette.violet }]}>
                  ყველა
                </Text>
                <ChevronRight size={14} color={palette.violet} />
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRail}
            >
              {activeCourses.map((course) => {
                const thumb = resolveBackendUrl(course.thumbnailUrl);
                const pct = Math.min(100, Math.max(0, course.progressPercentage || 0));
                return (
                  <Pressable
                    key={course.courseId}
                    style={({ pressed }) => [
                      styles.miniCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() => openPlayer(course)}
                  >
                    {thumb ? (
                      <Image
                        source={{ uri: thumb }}
                        style={styles.miniThumb}
                        resizeMode="cover"
                      />
                    ) : (
                      <LinearGradient
                        colors={['#1A0E3D', '#6C2BFF']}
                        style={[styles.miniThumb, styles.thumbPlaceholder]}
                      >
                        <Play size={22} color={colors.white} />
                      </LinearGradient>
                    )}
                    <View style={styles.miniBody}>
                      <Text
                        style={[styles.miniTitle, { color: palette.textPrimary }]}
                        numberOfLines={2}
                      >
                        {course.title}
                      </Text>
                      <View
                        style={[
                          styles.miniProgressTrack,
                          { backgroundColor: palette.mutedBg },
                        ]}
                      >
                        <View
                          style={[
                            styles.miniProgressFill,
                            {
                              width: `${Math.max(pct, 4)}%`,
                              backgroundColor: palette.violet,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.miniMeta, { color: palette.textMuted }]}>
                        {pct}% • {course.completedLessonsCount}/{course.totalLessonsCount} ლექცია
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Pro Benefits Card for non-Pro users (Reader App safe — no prices or checkout) */}
        {!hasProAccess && (
          <LinearGradient
            colors={['#0B0719', '#1D1044', '#3B168A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.proBenefitsCard}
          >
            <View style={styles.proBenefitsHeader}>
              <View style={styles.proBenefitsBadge}>
                <Crown size={13} color="#FCD34D" />
                <Text style={styles.proBenefitsBadgeText}>UNARAI PRO</Text>
              </View>
              <Sparkles size={16} color="#6FFBBE" />
            </View>
            <Text style={styles.proBenefitsTitle}>
              რა გელოდება UnarAi Pro-ში
            </Text>
            <View style={styles.proBenefitsList}>
              <View style={styles.proBenefitRow}>
                <CheckCircle2 size={14} color="#6FFBBE" />
                <Text style={styles.proBenefitText}>
                  ყველა პრაქტიკულ კურსსა და ტრეკზე სრული წვდომა
                </Text>
              </View>
              <View style={styles.proBenefitRow}>
                <CheckCircle2 size={14} color="#6FFBBE" />
                <Text style={styles.proBenefitText}>
                  AI მენტორი, სმარტ კონსპექტები და ფლეშქარდები
                </Text>
              </View>
              <View style={styles.proBenefitRow}>
                <CheckCircle2 size={14} color="#6FFBBE" />
                <Text style={styles.proBenefitText}>
                  ოფლაინ ჩამოტვირთვა და ფონური აუდიო რეჟიმი
                </Text>
              </View>
              <View style={styles.proBenefitRow}>
                <CheckCircle2 size={14} color="#6FFBBE" />
                <Text style={styles.proBenefitText}>
                  ოფიციალური სერტიფიკატები დასრულებისას
                </Text>
              </View>
            </View>
            <Pressable
              style={styles.proBenefitsBtn}
              onPress={() => {
                playSound('tap');
                router.push('/(tabs)/explore' as never);
              }}
            >
              <Text style={styles.proBenefitsBtnText}>
                საჩვენებელი ლექციების ნახვა
              </Text>
              <ChevronRight size={15} color={colors.obsidian} />
            </Pressable>
          </LinearGradient>
        )}

        {/* Recommended Courses Preview (Reader App safe — no prices) */}
        {recommendedCourses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                რეკომენდებული კურსები
              </Text>
              <Pressable
                style={styles.sectionLink}
                onPress={() => {
                  playSound('tap');
                  router.push('/(tabs)/explore' as never);
                }}
              >
                <Text style={[styles.sectionLinkText, { color: palette.violet }]}>
                  კატალოგი
                </Text>
                <ChevronRight size={14} color={palette.violet} />
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRail}
            >
              {recommendedCourses.map((course) => {
                const thumb = resolveBackendUrl(course.thumbnailUrl);
                const isFree = course.price === 0;
                return (
                  <Pressable
                    key={course.id}
                    style={({ pressed }) => [
                      styles.miniCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() => openCourseDetails(course)}
                  >
                    <View style={styles.miniThumbWrap}>
                      {thumb ? (
                        <Image
                          source={{ uri: thumb }}
                          style={styles.miniThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={['#1A0E3D', '#6C2BFF']}
                          style={[styles.miniThumb, styles.thumbPlaceholder]}
                        >
                          <Sparkles size={20} color={colors.white} />
                        </LinearGradient>
                      )}
                      {isFree ? (
                        <View style={styles.freeTag}>
                          <Text style={styles.freeTagText}>უფასო</Text>
                        </View>
                      ) : (
                        <View style={styles.miniProTag}>
                          <Crown size={10} color="#FCD34D" />
                          <Text style={styles.miniProTagText}>PRO</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.miniBody}>
                      <Text
                        style={[styles.miniTitle, { color: palette.textPrimary }]}
                        numberOfLines={2}
                      >
                        {course.title}
                      </Text>
                      <Text
                        style={[styles.miniMeta, { color: palette.textMuted }]}
                        numberOfLines={1}
                      >
                        {course.categoryName || course.level || 'კურსი'}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      <WatchTimeModal
        visible={watchTimeModalOpen}
        onClose={() => setWatchTimeModalOpen(false)}
        stats={stats}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 152 },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  greetingSub: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  userProBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  userProText: { fontSize: 11, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: { fontSize: 14, fontWeight: '800' },
  statLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 1 },
  statLabel: { fontSize: 11 },
  banner: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  bannerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  bannerTagText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  bannerPct: {
    color: '#6FFBBE',
    fontSize: 14,
    fontWeight: '800',
  },
  bannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.white,
    lineHeight: 24,
  },
  bannerSub: {
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 4,
  },
  bannerBarTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 14,
  },
  bannerBarFill: { height: '100%', borderRadius: 999 },
  bannerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6FFBBE',
    paddingVertical: 12,
    borderRadius: 14,
  },
  bannerCtaText: {
    color: colors.obsidian,
    fontSize: 14,
    fontWeight: '800',
  },
  section: { marginTop: 4, marginBottom: 18 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16.5, fontWeight: '800' },
  sectionLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sectionLinkText: { fontSize: 13, fontWeight: '700' },
  horizontalRail: { gap: 12, paddingRight: 6 },
  miniCard: {
    width: 210,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  miniThumbWrap: { position: 'relative' },
  miniThumb: { width: '100%', height: 112, backgroundColor: colors.violetLight },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  freeTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(16,185,129,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  freeTagText: { color: colors.white, fontSize: 10, fontWeight: '800' },
  miniProTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(11,7,25,0.82)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  miniProTagText: { color: '#FCD34D', fontSize: 10, fontWeight: '800' },
  miniBody: { padding: 12, gap: 6 },
  miniTitle: { fontSize: 13.5, fontWeight: '800', lineHeight: 18, minHeight: 36 },
  miniProgressTrack: { height: 5, borderRadius: 99, overflow: 'hidden' },
  miniProgressFill: { height: '100%', borderRadius: 99 },
  miniMeta: { fontSize: 11.5, fontWeight: '600' },
  proBenefitsCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.35)',
    gap: 10,
  },
  proBenefitsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  proBenefitsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245,158,11,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.4)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  proBenefitsBadgeText: {
    color: '#FCD34D',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  proBenefitsTitle: {
    color: colors.white,
    fontSize: 16.5,
    fontWeight: '800',
  },
  proBenefitsList: {
    gap: 7,
  },
  proBenefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  proBenefitText: {
    flex: 1,
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  proBenefitsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#6FFBBE',
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 2,
  },
  proBenefitsBtnText: {
    color: colors.obsidian,
    fontSize: 13.5,
    fontWeight: '800',
  },
});
