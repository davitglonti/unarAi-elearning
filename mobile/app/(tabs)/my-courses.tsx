import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Flame,
  Play,
  Sparkles,
  Trophy,
  WifiOff,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { isOfflineError, resolveBackendUrl } from '@/src/api/httpClient';
import { DailyGoalBento } from '@/src/components/DailyGoalBento';
import { WatchTimeModal } from '@/src/components/WatchTimeModal';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';
import { formatBytes } from '@/src/services/offlineDownloads';
import { playSound } from '@/src/services/sounds';
import { colors } from '@/src/theme/colors';
import type { MyCourse } from '@/src/types/api';

type LibraryFilter = 'all' | 'in-progress' | 'completed' | 'offline';

function formatMinutes(totalSeconds?: number): string {
  const mins = Math.floor((totalSeconds || 0) / 60);
  if (mins < 60) return `${mins} წთ`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} სთ ${rem} წთ` : `${hrs} სთ`;
}

export default function MyCoursesLibraryScreen() {
  const router = useRouter();
  const { downloads, totalBytes } = useDownloads();
  const { isDark, palette } = useTheme();
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [watchTimeModalOpen, setWatchTimeModalOpen] = useState(false);

  const coursesQuery = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api.enrollments.getMyCourses(),
  });

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const dueFlashcardsQuery = useQuery({
    queryKey: ['daily-flashcards-summary'],
    queryFn: () => api.ai.getDueFlashcards(10),
    retry: 0,
  });

  useFocusEffect(
    useCallback(() => {
      statsQuery.refetch();
      dueFlashcardsQuery.refetch();
    }, [statsQuery.refetch, dueFlashcardsQuery.refetch])
  );

  const courses = coursesQuery.data || [];
  const stats = statsQuery.data;
  const level = stats?.levelNumber ?? 1;
  const dueFlashcardsCount = dueFlashcardsQuery.data?.dueTodayCount ?? 0;

  const continueCourse = useMemo(() => {
    const inProgress = courses.find(
      (c) => !c.isCompleted && (c.progressPercentage || 0) > 0
    );
    return inProgress || courses.find((c) => !c.isCompleted) || courses[0] || null;
  }, [courses]);

  const offlineCourseIds = useMemo(() => {
    const set = new Set<string>();
    for (const dl of downloads) {
      if (dl.courseId) set.add(dl.courseId);
    }
    return set;
  }, [downloads]);

  const completedCoursesCount = useMemo(
    () => courses.filter((c) => c.isCompleted).length,
    [courses]
  );

  const offlineCoursesCount = useMemo(
    () => courses.filter((c) => offlineCourseIds.has(c.courseId)).length,
    [courses, offlineCourseIds]
  );

  const filteredCourses = useMemo(() => {
    if (filter === 'in-progress') return courses.filter((c) => !c.isCompleted);
    if (filter === 'completed') return courses.filter((c) => c.isCompleted);
    if (filter === 'offline') return courses.filter((c) => offlineCourseIds.has(c.courseId));
    return courses;
  }, [courses, filter, offlineCourseIds]);

  const onRefresh = () => {
    coursesQuery.refetch();
    statsQuery.refetch();
    dueFlashcardsQuery.refetch();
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

  const renderCourse = ({ item }: { item: MyCourse }) => {
    const thumb = resolveBackendUrl(item.thumbnailUrl);
    const pct = Math.min(100, Math.max(0, item.progressPercentage || 0));

    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: palette.card, borderColor: palette.border },
          pressed && { opacity: 0.94 },
        ]}
        onPress={() => openPlayer(item)}
      >
        <View style={styles.thumbWrap}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <LinearGradient
              colors={['#1A0E3D', '#6C2BFF']}
              style={[styles.thumb, styles.thumbPlaceholder]}
            >
              <Play size={28} color={colors.white} />
            </LinearGradient>
          )}

          {item.isProAccess && (
            <View style={styles.proTag}>
              <Crown size={11} color="#FCD34D" />
              <Text style={styles.proTagText}>PRO</Text>
            </View>
          )}

          <View style={styles.pctPill}>
            <Text style={styles.pctPillText}>{pct}%</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <Text
            style={[styles.courseTitle, { color: palette.textPrimary }]}
            numberOfLines={2}
          >
            {item.title}
          </Text>
          <Text
            style={[styles.instructor, { color: palette.textSecondary }]}
            numberOfLines={1}
          >
            ინსტრუქტორი: {item.instructorName || 'UnarAi მენტორი'}
          </Text>

          <View style={[styles.progressTrack, { backgroundColor: palette.mutedBg }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.max(pct, 3)}%`,
                  backgroundColor: item.isCompleted ? palette.emerald : palette.violet,
                },
              ]}
            />
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.lessonsCount, { color: palette.textMuted }]}>
              {item.completedLessonsCount}/{item.totalLessonsCount} ლექცია
            </Text>
            <View
              style={[
                styles.continueChip,
                {
                  backgroundColor: item.isCompleted
                    ? palette.emeraldBg
                    : palette.violetLight,
                },
              ]}
            >
              {item.isCompleted ? (
                <>
                  <CheckCircle2 size={13} color={palette.emerald} />
                  <Text style={[styles.continueChipText, { color: palette.emerald }]}>
                    დასრულებული
                  </Text>
                </>
              ) : (
                <>
                  <Play size={12} color={palette.violet} fill={palette.violet} />
                  <Text style={[styles.continueChipText, { color: palette.violet }]}>
                    გაგრძელება
                  </Text>
                </>
              )}
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      <FlatList
        data={filteredCourses}
        keyExtractor={(item) => item.courseId}
        renderItem={renderCourse}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching}
            onRefresh={onRefresh}
            tintColor={colors.violet}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Text style={[styles.kicker, { color: palette.violet }]}>
              სტუდენტის კაბინეტი
            </Text>
            <Text style={[styles.pageTitle, { color: palette.textPrimary }]}>
              ჩემი კურსები
            </Text>

            {/* Signature Continue Learning Hero Banner */}
            {continueCourse && (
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
            )}

            {/* 3 Personal Stat Cards */}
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
                  <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                    სტრიქი
                  </Text>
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
                  setFilter('completed');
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

            {/* Quick Library Shortcuts */}
            <View style={styles.shortcutsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.shortcutCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  pressed && { opacity: 0.88 },
                ]}
                onPress={() => {
                  playSound('tap');
                  router.push('/downloads' as never);
                }}
              >
                <Download size={15} color={palette.emerald} />
                <Text
                  style={[styles.shortcutText, { color: palette.textPrimary }]}
                  numberOfLines={1}
                >
                  ოფლაინი ({downloads.length})
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.shortcutCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  pressed && { opacity: 0.88 },
                ]}
                onPress={() => {
                  playSound('tap');
                  router.push('/certificates' as never);
                }}
              >
                <Award size={15} color={palette.violet} />
                <Text
                  style={[styles.shortcutText, { color: palette.textPrimary }]}
                  numberOfLines={1}
                >
                  სერტიფ.
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.shortcutCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  pressed && { opacity: 0.88 },
                ]}
                onPress={() => {
                  playSound('tap');
                  router.push('/achievements' as never);
                }}
              >
                <Trophy size={15} color={palette.amber} />
                <Text
                  style={[styles.shortcutText, { color: palette.textPrimary }]}
                  numberOfLines={1}
                >
                  Lvl {level}
                </Text>
              </Pressable>
            </View>

            {/* Filter Pills */}
            {courses.length > 0 && (
              <View style={styles.filterRow}>
                {(
                  [
                    { key: 'all', label: `ყველა (${courses.length})` },
                    {
                      key: 'in-progress',
                      label: `მიმდინარე (${courses.length - completedCoursesCount})`,
                    },
                    { key: 'completed', label: `დასრულ. (${completedCoursesCount})` },
                    { key: 'offline', label: `ოფლაინ (${offlineCoursesCount})` },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.key;
                  return (
                    <Pressable
                      key={tab.key}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active
                            ? isDark
                              ? palette.violet
                              : colors.obsidian
                            : palette.card,
                          borderColor: active
                            ? isDark
                              ? palette.violet
                              : colors.obsidian
                            : palette.border,
                        },
                      ]}
                      onPress={() => {
                        playSound('tap');
                        setFilter(tab.key);
                      }}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          { color: active ? colors.white : palette.textSecondary },
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          coursesQuery.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator size="large" color={colors.violet} />
            </View>
          ) : coursesQuery.isError ? (
            <View style={{ gap: 14 }}>
              <View
                style={[
                  styles.offlineCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={[styles.offlineIcon, { backgroundColor: palette.violetLight }]}>
                  <WifiOff size={26} color={palette.violet} />
                </View>
                <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
                  {isOfflineError(coursesQuery.error)
                    ? 'ინტერნეტთან კავშირი არ არის'
                    : 'კურსების ჩატვირთვა ვერ მოხერხდა'}
                </Text>
                <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
                  {isOfflineError(coursesQuery.error)
                    ? 'შეამოწმე Wi-Fi ან მობილური ინტერნეტი. ჩამოტვირთული ლექციების ყურება უინტერნეტოდაც შეგიძლია.'
                    : (coursesQuery.error as Error)?.message || 'სცადე თავიდან.'}
                </Text>
                <Pressable style={styles.retryBtn} onPress={onRefresh}>
                  <Text style={styles.retryText}>თავიდან ცდა</Text>
                </Pressable>
              </View>

              {downloads.length > 0 && (
                <View
                  style={[
                    styles.offlineDownloadsCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}
                >
                  <View style={styles.offlineDlHeader}>
                    <Download size={16} color={palette.emerald} />
                    <Text
                      style={[styles.offlineDlTitle, { color: palette.textPrimary }]}
                    >
                      ჩამოტვირთული ვიდეოები ({downloads.length} • {formatBytes(totalBytes)})
                    </Text>
                  </View>
                  {downloads.slice(0, 5).map((dl) => (
                    <Pressable
                      key={dl.lessonId}
                      style={[
                        styles.offlineDlRow,
                        { backgroundColor: palette.surface, borderColor: palette.border },
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: '/player/[courseId]',
                          params: {
                            courseId: dl.courseId,
                            title: dl.courseTitle,
                            lessonId: dl.lessonId,
                          },
                        } as never)
                      }
                    >
                      <View
                        style={[
                          styles.offlinePlayIcon,
                          { backgroundColor: palette.emeraldBg },
                        ]}
                      >
                        <Play size={14} color={palette.emerald} fill={palette.emerald} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.offlineLessonName, { color: palette.textPrimary }]}
                          numberOfLines={1}
                        >
                          {dl.lessonTitle}
                        </Text>
                        <Text
                          style={[styles.offlineCourseName, { color: palette.textMuted }]}
                          numberOfLines={1}
                        >
                          {dl.courseTitle} • {formatBytes(dl.sizeBytes)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                  {downloads.length > 5 && (
                    <Pressable
                      style={[styles.viewAllDlBtn, { backgroundColor: palette.violetLight }]}
                      onPress={() => router.push('/downloads' as never)}
                    >
                      <Text style={[styles.viewAllDlText, { color: palette.violet }]}>
                        ყველა ჩამოტვირთვის ნახვა ({downloads.length})
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <View style={[styles.emptyIcon, { backgroundColor: palette.violetLight }]}>
                <BookOpen size={28} color={palette.violet} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
                {filter === 'all'
                  ? 'ჯერ კურსზე არ ხარ ჩაწერილი'
                  : filter === 'offline'
                    ? 'ოფლაინ კურსები ჯერ არ გაქვს'
                    : 'ამ კატეგორიაში კურსი არ არის'}
              </Text>
              <Text style={[styles.emptySub, { color: palette.textSecondary }]}>
                {filter === 'offline'
                  ? 'ჩამოტვირთე ლექციები კურსის ფლეერიდან უინტერნეტოდ საყურებლად.'
                  : 'გადადი კატალოგში და შეარჩიე შენთვის სასურველი კურსი.'}
              </Text>
              <Pressable
                style={styles.retryBtn}
                onPress={() => {
                  playSound('tap');
                  router.push(
                    (filter === 'offline' ? '/downloads' : '/(tabs)/explore') as never
                  );
                }}
              >
                <Text style={styles.retryText}>
                  {filter === 'offline' ? 'ჩამოტვირთვების ნახვა' : 'კატალოგის ნახვა'}
                </Text>
              </Pressable>
            </View>
          )
        }
      />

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
  listContent: { padding: 16, paddingBottom: 152 },
  headerBlock: { marginBottom: 14 },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pageTitle: {
    fontSize: 23,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: 14,
  },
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
  shortcutsRow: { flexDirection: 'row', gap: 8, marginTop: 2, marginBottom: 14 },
  shortcutCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  shortcutText: { fontSize: 12, fontWeight: '700' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterText: { fontSize: 12, fontWeight: '700' },
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 14,
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  thumbWrap: { position: 'relative' },
  thumb: { width: '100%', height: 158, backgroundColor: colors.violetLight },
  thumbPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  proTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(11,7,25,0.82)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  proTagText: { color: '#FCD34D', fontSize: 10, fontWeight: '800' },
  pctPill: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(11,7,25,0.82)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pctPillText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  cardBody: { padding: 15 },
  courseTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
    lineHeight: 22,
  },
  instructor: { fontSize: 12.5, marginBottom: 12 },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: { height: '100%', borderRadius: 99 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lessonsCount: { fontSize: 12, fontWeight: '600' },
  continueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  continueChipText: { fontSize: 12.5, fontWeight: '700' },
  offlineCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 6,
  },
  offlineIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  offlineDownloadsCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  offlineDlHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineDlTitle: { fontSize: 14, fontWeight: '800', flex: 1 },
  offlineDlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  offlinePlayIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineLessonName: { fontSize: 13.5, fontWeight: '700' },
  offlineCourseName: { fontSize: 11.5, marginTop: 2 },
  viewAllDlBtn: {
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  viewAllDlText: { fontSize: 13, fontWeight: '800' },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 42,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: colors.violet,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 14,
  },
  retryText: { color: colors.white, fontWeight: '700', fontSize: 14 },
});
