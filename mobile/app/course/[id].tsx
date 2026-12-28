import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Lock,
  Play,
  Send,
  Share2,
  Star,
  User,
  Users,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';

export default function CourseDetailScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const rawId = decodeURIComponent(String(id || '')).trim();
  const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawId);

  const detailQuery = useQuery({
    queryKey: ['course-detail', rawId],
    queryFn: async () => {
      if (isGuid) {
        return api.courses.getById(rawId);
      }
      const list = await api.courses.getAll({ pageSize: 100 });
      const lower = rawId.toLowerCase();
      const matched = list.find(
        (c) =>
          (c.id && c.id.toLowerCase() === lower) ||
          (c.slug && c.slug.toLowerCase() === lower)
      );
      if (matched) {
        return api.courses.getById(matched.id);
      }
      return api.courses.getById(rawId);
    },
    enabled: Boolean(rawId),
  });

  const course = detailQuery.data;
  const resolvedCourseId = course?.id || rawId;

  const reviewMutation = useMutation({
    mutationFn: () => api.courses.addReview(resolvedCourseId, reviewRating, reviewComment),
    onSuccess: () => {
      setReviewComment('');
      queryClient.invalidateQueries({ queryKey: ['course-reviews', resolvedCourseId] });
      queryClient.invalidateQueries({ queryKey: ['course-detail', rawId] });
      appAlert('მადლობა!', 'შენი შეფასება წარმატებით დაემატა.');
    },
    onError: (err) => {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'შეფასების გაგზავნა ვერ მოხერხდა.'
      );
    },
  });

  const reviewsQuery = useQuery({
    queryKey: ['course-reviews', resolvedCourseId],
    queryFn: () => api.courses.getReviews(resolvedCourseId),
    enabled: Boolean(resolvedCourseId) && (isGuid || Boolean(course?.id)),
  });

  const myCoursesQuery = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api.enrollments.getMyCourses(),
    enabled: Boolean(course?.hasAccess || course?.isEnrolled),
  });

  const myEnrollment = myCoursesQuery.data?.find(
    (c) => c.courseId?.toLowerCase() === resolvedCourseId.toLowerCase()
  );
  const isCourseCompleted = Boolean(
    myEnrollment && (myEnrollment.isCompleted || (myEnrollment.progressPercentage ?? 0) >= 100)
  );

  const enrollMutation = useMutation({
    mutationFn: () => api.enrollments.enroll(resolvedCourseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      queryClient.invalidateQueries({ queryKey: ['course-detail', rawId] });
      router.push({
        pathname: '/player/[courseId]',
        params: { courseId: resolvedCourseId, title: course?.title },
      } as never);
    },
    onError: (err) => {
      appAlert(
        'ჩაწერა ვერ მოხერხდა',
        err instanceof Error ? err.message : 'სცადე მოგვიანებით.'
      );
    },
  });

  const reviews = reviewsQuery.data?.length
    ? reviewsQuery.data
    : course?.recentReviews || [];

  const handleShareCourse = async () => {
    if (!course) return;
    const shareSlug = course.slug || course.id;
    const shareUrl = `https://unarai.com/courses/${encodeURIComponent(shareSlug)}`;
    try {
      await Share.share({
        title: course.title,
        message: `${course.title}\n${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // user cancelled or share unavailable
    }
  };

  const toggleSection = (secId: string) => {
    setOpenSections((prev) => ({ ...prev, [secId]: !prev[secId] }));
  };

  const handlePrimaryAction = () => {
    if (!course) return;
    if (course.hasAccess || course.isEnrolled) {
      router.push({
        pathname: '/player/[courseId]',
        params: { courseId: course.id, title: course.title },
      } as never);
      return;
    }
    if (course.price === 0 || course.isOpenAccess) {
      enrollMutation.mutate();
      return;
    }
    appAlert(
      course.title,
      'ამ კურსზე წვდომის გასახსნელად გააქტიურე კურსი ან UnarAi Pro გამოწერა ვებგვერდზე unarai.com — შემდეგ კურსი ავტომატურად გაიხსნება აპლიკაციაში.'
    );
  };

  const totalLessons = (course?.sections || []).reduce(
    (sum, s) => sum + (s.lessons?.length || 0),
    0
  );
  const thumb = resolveBackendUrl(course?.thumbnailUrl);
  const instructorAvatar = resolveBackendUrl(course?.instructorAvatar);

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: course?.title || title || 'კურსის დეტალები',
          headerRight: course
            ? () => (
                <Pressable
                  onPress={handleShareCourse}
                  hitSlop={10}
                  style={{ paddingHorizontal: 8, paddingVertical: 4 }}
                  accessibilityLabel="კურსის გაზიარება"
                >
                  <Share2 size={20} color={colors.white} />
                </Pressable>
              )
            : undefined,
        }}
      />

      {detailQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.violet} />
        </View>
      ) : detailQuery.isError || !course ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {(detailQuery.error as Error)?.message || 'კურსი ვერ ჩაიტვირთა.'}
          </Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scroll}>
            {/* Hero Cover */}
            <View style={styles.coverWrap}>
              {thumb ? (
                <Image source={{ uri: thumb }} style={styles.cover} resizeMode="cover" />
              ) : (
                <LinearGradient
                  colors={['#0B0719', '#3E1599']}
                  style={[styles.cover, styles.coverFallback]}
                >
                  <BookOpen size={42} color={colors.white} />
                </LinearGradient>
              )}
              <LinearGradient
                colors={['transparent', 'rgba(11,7,25,0.88)']}
                style={styles.coverOverlay}
              >
                <View style={styles.coverBadges}>
                  <View style={styles.catBadge}>
                    <Text style={styles.catBadgeText}>{course.categoryName}</Text>
                  </View>
                  <View style={styles.levelBadge}>
                    <Text style={styles.levelBadgeText}>{course.level}</Text>
                  </View>
                </View>
                <Text style={styles.title}>{course.title}</Text>
              </LinearGradient>
            </View>

            <View style={styles.content}>
              {/* Stats Strip */}
              <View style={styles.statsRow}>
                <View style={styles.statPill}>
                  <Star size={14} color={colors.amber} fill={colors.amber} />
                  <Text style={styles.statText}>
                    {course.averageRating > 0 ? course.averageRating.toFixed(1) : 'ახალი'}
                  </Text>
                </View>
                <View style={styles.statPill}>
                  <Clock size={14} color={colors.violet} />
                  <Text style={styles.statText}>{course.totalDurationMinutes} წთ</Text>
                </View>
                <View style={styles.statPill}>
                  <BookOpen size={14} color={colors.violet} />
                  <Text style={styles.statText}>{totalLessons} ლექცია</Text>
                </View>
                <View style={styles.statPill}>
                  <Users size={14} color={colors.emerald} />
                  <Text style={styles.statText}>{course.studentsCount}</Text>
                </View>
              </View>

              {/* Instructor Card (tappable to open public instructor profile) */}
              <Pressable
                style={styles.instructorCard}
                onPress={() =>
                  router.push({
                    pathname: '/instructor/[id]',
                    params: {
                      id: course.instructorId || course.instructorName,
                      name: course.instructorName,
                      avatar: course.instructorAvatar || '',
                    },
                  } as never)
                }
              >
                {instructorAvatar ? (
                  <Image
                    source={{ uri: instructorAvatar }}
                    style={styles.instAvatar}
                  />
                ) : (
                  <View style={styles.instAvatarFallback}>
                    <User size={18} color={colors.violet} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.instLabel}>ინსტრუქტორი • ნახე პროფილი</Text>
                  <Text style={styles.instName}>{course.instructorName}</Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </Pressable>

              {/* Description */}
              <View style={styles.block}>
                <Text style={styles.blockTitle}>კურსის შესახებ</Text>
                <Text style={styles.desc}>{course.description}</Text>
              </View>

              {/* Syllabus */}
              <View style={styles.block}>
                <Text style={styles.blockTitle}>
                  სილაბუსი ({course.sections?.length || 0} მოდული)
                </Text>
                {(course.sections || []).map((section, idx) => {
                  const isOpen = openSections[section.id] ?? idx === 0;
                  return (
                    <View key={section.id} style={styles.sectionCard}>
                      <Pressable
                        style={styles.sectionHeader}
                        onPress={() => toggleSection(section.id)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.sectionName}>
                            {idx + 1}. {section.title}
                          </Text>
                          <Text style={styles.sectionSub}>
                            {section.lessons?.length || 0} ლექცია
                          </Text>
                        </View>
                        {isOpen ? (
                          <ChevronUp size={18} color={colors.textSecondary} />
                        ) : (
                          <ChevronDown size={18} color={colors.textSecondary} />
                        )}
                      </Pressable>

                      {isOpen && (
                        <View style={styles.lessonsList}>
                          {(section.lessons || []).map((lesson) => {
                            const canPlay = Boolean(
                              course.hasAccess || course.isEnrolled || lesson.isFreePreview
                            );
                            return (
                              <Pressable
                                key={lesson.id}
                                style={({ pressed }) => [
                                  styles.lessonItem,
                                  canPlay && pressed && { opacity: 0.72 },
                                ]}
                                onPress={() => {
                                  if (!canPlay) return;
                                  router.push({
                                    pathname: '/player/[courseId]',
                                    params: {
                                      courseId: course.id,
                                      title: course.title,
                                      lessonId: lesson.id,
                                      ...(course.thumbnailUrl
                                        ? { thumbnailUrl: course.thumbnailUrl }
                                        : {}),
                                    },
                                  } as never);
                                }}
                                disabled={!canPlay}
                              >
                                {canPlay ? (
                                  <Play size={14} color={colors.violet} />
                                ) : (
                                  <Lock size={14} color={colors.textMuted} />
                                )}
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.lessonName} numberOfLines={2}>
                                    {lesson.title}
                                  </Text>
                                  {lesson.isFreePreview &&
                                    !course.hasAccess &&
                                    !course.isEnrolled && (
                                      <Text
                                        style={{
                                          fontSize: 11,
                                          fontWeight: '700',
                                          color: colors.emerald,
                                          marginTop: 2,
                                        }}
                                      >
                                        უფასო საჩვენებელი
                                      </Text>
                                    )}
                                </View>
                                {lesson.durationMinutes ? (
                                  <Text style={styles.lessonDur}>
                                    {lesson.durationMinutes} წთ
                                  </Text>
                                ) : null}
                              </Pressable>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Student Reviews */}
              <View style={styles.block}>
                <Text style={styles.blockTitle}>
                  სტუდენტების შეფასებები ({reviews.length})
                </Text>

                {isCourseCompleted && (
                  <View style={styles.writeReviewCard}>
                    <Text style={styles.writeReviewTitle}>დაწერე შენი შეფასება</Text>
                    <View style={styles.writeStarsRow}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Pressable
                          key={star}
                          onPress={() => setReviewRating(star)}
                          hitSlop={6}
                        >
                          <Star
                            size={24}
                            color={star <= reviewRating ? colors.amber : colors.border}
                            fill={star <= reviewRating ? colors.amber : 'transparent'}
                          />
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      style={styles.reviewInput}
                      value={reviewComment}
                      onChangeText={setReviewComment}
                      placeholder="გააზიარე შთაბეჭდილება კურსზე..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                    />
                    <Pressable
                      style={[
                        styles.reviewSubmitBtn,
                        reviewMutation.isPending && { opacity: 0.7 },
                      ]}
                      disabled={reviewMutation.isPending}
                      onPress={() => reviewMutation.mutate()}
                    >
                      {reviewMutation.isPending ? (
                        <ActivityIndicator size="small" color={colors.white} />
                      ) : (
                        <>
                          <Send size={14} color={colors.white} />
                          <Text style={styles.reviewSubmitText}>შეფასების გაგზავნა</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                )}
                {reviews.length === 0 ? (
                  <Text style={styles.emptyReviews}>
                    ჯერ შეფასებები არ არის დამატებული.
                  </Text>
                ) : (
                  reviews.slice(0, 6).map((rev) => (
                    <View key={rev.id} style={styles.reviewCard}>
                      <View style={styles.reviewTop}>
                        <Text style={styles.reviewAuthor}>
                          {rev.userName || rev.studentName || 'სტუდენტი'}
                        </Text>
                        <View style={styles.reviewStars}>
                          <Star size={12} color={colors.amber} fill={colors.amber} />
                          <Text style={styles.reviewRating}>{rev.rating}.0</Text>
                        </View>
                      </View>
                      {rev.comment ? (
                        <Text style={styles.reviewComment}>{rev.comment}</Text>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            </View>
          </ScrollView>

          {/* Bottom Sticky CTA */}
          <View style={styles.bottomBar}>
            <Pressable
              style={styles.ctaWrap}
              onPress={handlePrimaryAction}
              disabled={enrollMutation.isPending}
            >
              <LinearGradient
                colors={
                  course.hasAccess || course.isEnrolled
                    ? ['#059669', '#10B981']
                    : [colors.violet, colors.violetDeep]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ctaBtn}
              >
                {enrollMutation.isPending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <>
                    <Play size={16} color={colors.white} fill={colors.white} />
                    <Text style={styles.ctaText}>
                      {course.hasAccess || course.isEnrolled
                        ? 'კურსის გაგრძელება'
                        : course.price === 0 || course.isOpenAccess
                          ? 'უფასოდ ჩაწერა'
                          : 'წვდომის პირობები (unarai.com)'}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  scroll: { paddingBottom: 100 },
  coverWrap: { position: 'relative', width: '100%', height: 220 },
  cover: { width: '100%', height: '100%' },
  coverFallback: { alignItems: 'center', justifyContent: 'center' },
  coverOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingTop: 48,
  },
  coverBadges: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  catBadge: {
    backgroundColor: colors.violet,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  catBadgeText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  levelBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  levelBadgeText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  title: { color: colors.white, fontSize: 20, fontWeight: '800', lineHeight: 26 },
  content: { padding: 16, gap: 16 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.card,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statText: { fontSize: 12.5, fontWeight: '700', color: colors.textPrimary },
  instructorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  instAvatar: { width: 44, height: 44, borderRadius: 22 },
  instAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instLabel: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  instName: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  block: { gap: 10 },
  blockTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary },
  desc: { fontSize: 14, color: colors.textSecondary, lineHeight: 22 },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  sectionName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  sectionSub: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  lessonsList: {
    borderTopWidth: 1,
    borderTopColor: colors.mutedBg,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  lessonItem: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lessonName: { flex: 1, fontSize: 13, color: colors.textPrimary },
  lessonDur: { fontSize: 11.5, color: colors.textMuted, fontWeight: '600' },
  emptyReviews: { fontSize: 13, color: colors.textMuted },
  reviewCard: {
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  reviewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewAuthor: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  reviewStars: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reviewRating: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  reviewComment: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 14,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  ctaWrap: { borderRadius: 14, overflow: 'hidden' },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  ctaText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  writeReviewCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  writeReviewTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  writeStarsRow: { flexDirection: 'row', gap: 8 },
  reviewInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 72,
    fontSize: 13.5,
    color: colors.textPrimary,
    textAlignVertical: 'top',
  },
  reviewSubmitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.violet,
    paddingVertical: 11,
    borderRadius: 12,
  },
  reviewSubmitText: { color: colors.white, fontSize: 13, fontWeight: '800' },
});
