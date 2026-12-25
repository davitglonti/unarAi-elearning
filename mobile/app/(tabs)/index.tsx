import React, { useMemo } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  Lightbulb,
  Newspaper,
  Play,
  Sparkles,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { BLOG_POSTS, type BlogPost } from '@/src/data/blogPosts';
import { playSound } from '@/src/services/sounds';
import { colors } from '@/src/theme/colors';
import type { CareerTrackSummary, CourseItem, MyCourse } from '@/src/types/api';

const DAILY_TIPS: { title: string; body: string }[] = [
  {
    title: '20-წუთიანი ფოკუსის წესი',
    body: 'ყოველდღე თუნდაც 1 მოკლე ლექციის ყურება და 5 ფლეშქარდის გამეორება უფრო ეფექტურია, ვიდრე კვირაში ერთხელ 3 საათი.',
  },
  {
    title: 'ისწავლე გზაში ფონური აუდიოთი',
    body: 'ჩართე ფონური აუდიო რეჟიმი და მოუსმინე ლექციებს სეირნობის ან ტრანსპორტში მგზავრობისას.',
  },
  {
    title: 'გადახედე კონსპექტებს ძილის წინ',
    body: 'ტვინი ახალ ინფორმაციას საუკეთესოდ ძილის დროს ამაგრებს — 5 წუთიანი გამეორება მეხსიერებას აორმაგებს.',
  },
  {
    title: 'გამოიყენე აქტიური გახსენება',
    body: 'სანამ ლექციას ხელახლა ჩართავ, ეცადე 1 წინადადებით გაიხსენო მისი მთავარი იდეა.',
  },
  {
    title: 'დაყავი დიდი მიზანი პატარა ნაბიჯებად',
    body: 'კარიერული ტრეკი გაჩვენებს ზუსტ თანმიმდევრობას — მიჰყევი ეტაპობრივად და არ გადახტე.',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useTheme();

  const coursesQuery = useQuery({
    queryKey: ['my-courses'],
    queryFn: () => api.enrollments.getMyCourses(),
  });

  const recommendedQuery = useQuery({
    queryKey: ['home-recommended-courses'],
    queryFn: () => api.courses.getAll({ sortBy: 'popular' }),
    staleTime: 5 * 60_000,
  });

  const tracksQuery = useQuery({
    queryKey: ['home-career-tracks'],
    queryFn: () => api.tracks.getAll(),
    staleTime: 5 * 60_000,
  });

  const courses = coursesQuery.data || [];
  const tracks = (tracksQuery.data || []).slice(0, 4);
  const hasProAccess = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);

  const continueCourse = useMemo(() => {
    const inProgress = courses.find(
      (c) => !c.isCompleted && (c.progressPercentage || 0) > 0
    );
    return inProgress || courses.find((c) => !c.isCompleted) || null;
  }, [courses]);

  const recommendedCourses = useMemo(() => {
    const enrolledIds = new Set(courses.map((c) => c.courseId));
    const list = recommendedQuery.data || [];
    const filtered = list.filter((c) => !enrolledIds.has(c.id));
    return (filtered.length > 0 ? filtered : list).slice(0, 6);
  }, [courses, recommendedQuery.data]);

  const dailyTip = useMemo(() => {
    const day = new Date().getDate();
    return DAILY_TIPS[day % DAILY_TIPS.length];
  }, []);

  const featuredPosts = useMemo(() => BLOG_POSTS.slice(0, 4), []);

  const onRefresh = () => {
    coursesQuery.refetch();
    recommendedQuery.refetch();
    tracksQuery.refetch();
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

  const openTrack = (track: CareerTrackSummary) => {
    playSound('tap');
    router.push({
      pathname: '/track/[slug]',
      params: { slug: track.slug },
    } as never);
  };

  const openBlogPost = (post: BlogPost) => {
    playSound('tap');
    router.push({
      pathname: '/blog/[slug]',
      params: { slug: post.slug, title: post.title },
    } as never);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={
              recommendedQuery.isRefetching || tracksQuery.isRefetching
            }
            onRefresh={onRefresh}
            tintColor={colors.violet}
          />
        }
      >
        {/* Greeting Row */}
        <View style={styles.greetingRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetingSub, { color: palette.violet }]}>
              მოგესალმებით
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

        {/* Compact 1-Row Quick Resume Chip */}
        {continueCourse && (
          <Pressable
            style={({ pressed }) => [
              styles.quickResume,
              { backgroundColor: palette.card, borderColor: palette.border },
              pressed && { opacity: 0.9 },
            ]}
            onPress={() => openPlayer(continueCourse)}
          >
            <LinearGradient
              colors={['#6C2BFF', '#3E1599']}
              style={styles.quickResumeIcon}
            >
              <Play size={14} color={colors.white} fill={colors.white} />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.quickResumeLabel, { color: palette.violet }]}>
                გააგრძელე სწავლა • {continueCourse.progressPercentage || 0}%
              </Text>
              <Text
                style={[styles.quickResumeTitle, { color: palette.textPrimary }]}
                numberOfLines={1}
              >
                {continueCourse.title}
              </Text>
            </View>
            <ChevronRight size={18} color={palette.textMuted} />
          </Pressable>
        )}

        {/* Daily Learning Tip Card */}
        <LinearGradient
          colors={['#150D2E', '#0B0719', '#2A135E']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tipCard}
        >
          <View style={styles.tipTop}>
            <View style={styles.tipBadge}>
              <Lightbulb size={13} color="#FCD34D" />
              <Text style={styles.tipBadgeText}>დღის რჩევა</Text>
            </View>
            <Sparkles size={15} color="#6FFBBE" />
          </View>
          <Text style={styles.tipTitle}>{dailyTip.title}</Text>
          <Text style={styles.tipBody}>{dailyTip.body}</Text>
        </LinearGradient>

        {/* Recommended Courses (Reader App safe — no prices) */}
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

        {/* Career Tracks Rail */}
        {tracks.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                კარიერული ტრეკები
              </Text>
              <Pressable
                style={styles.sectionLink}
                onPress={() => {
                  playSound('tap');
                  router.push('/(tabs)/explore' as never);
                }}
              >
                <Compass size={13} color={palette.violet} />
                <Text style={[styles.sectionLinkText, { color: palette.violet }]}>
                  კატალოგი
                </Text>
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRail}
            >
              {tracks.map((track) => (
                <Pressable
                  key={track.id}
                  style={({ pressed }) => [
                    styles.trackCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                    pressed && { opacity: 0.9 },
                  ]}
                  onPress={() => openTrack(track)}
                >
                  <View style={[styles.trackLevelPill, { backgroundColor: palette.violetLight }]}>
                    <Text style={[styles.trackLevelText, { color: palette.violet }]}>
                      {track.level || 'ტრეკი'}
                    </Text>
                  </View>
                  <Text
                    style={[styles.trackTitle, { color: palette.textPrimary }]}
                    numberOfLines={2}
                  >
                    {track.title}
                  </Text>
                  <Text
                    style={[styles.trackMeta, { color: palette.textMuted }]}
                    numberOfLines={1}
                  >
                    {track.coursesCount} კურსი • {track.estimatedHours} სთ
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Blog & Study Tips Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.blogHeaderLeft}>
              <Newspaper size={17} color={palette.violet} />
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                ბლოგი და სტატიები
              </Text>
            </View>
            <Pressable
              style={styles.sectionLink}
              onPress={() => {
                playSound('tap');
                router.push('/blog' as never);
              }}
            >
              <Text style={[styles.sectionLinkText, { color: palette.violet }]}>
                ყველა
              </Text>
              <ChevronRight size={14} color={palette.violet} />
            </Pressable>
          </View>

          <View style={styles.blogList}>
            {featuredPosts.map((post) => {
              const imgUrl = resolveBackendUrl(post.image);
              return (
                <Pressable
                  key={post.id}
                  style={({ pressed }) => [
                    styles.blogCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                    pressed && { opacity: 0.92 },
                  ]}
                  onPress={() => openBlogPost(post)}
                >
                  {imgUrl ? (
                    <Image
                      source={{ uri: imgUrl }}
                      style={styles.blogThumb}
                      resizeMode="cover"
                    />
                  ) : (
                    <LinearGradient
                      colors={['#1A0E3D', '#6C2BFF']}
                      style={[styles.blogThumb, styles.thumbPlaceholder]}
                    >
                      <Newspaper size={18} color={colors.white} />
                    </LinearGradient>
                  )}
                  <View style={styles.blogBody}>
                    <View style={styles.blogMetaRow}>
                      <Text
                        style={[styles.blogCategory, { color: palette.violet }]}
                        numberOfLines={1}
                      >
                        {post.category}
                      </Text>
                      <View style={styles.blogReadRow}>
                        <Clock size={11} color={palette.textMuted} />
                        <Text style={[styles.blogReadText, { color: palette.textMuted }]}>
                          {post.readTime}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[styles.blogTitle, { color: palette.textPrimary }]}
                      numberOfLines={2}
                    >
                      {post.title}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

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
      </ScrollView>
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
  quickResume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  quickResumeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickResumeLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 1,
  },
  quickResumeTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tipCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.28)',
    gap: 6,
  },
  tipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  tipBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245,158,11,0.18)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tipBadgeText: {
    color: '#FCD34D',
    fontSize: 11,
    fontWeight: '800',
  },
  tipTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '800',
  },
  tipBody: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13,
    lineHeight: 19,
  },
  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  blogHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: { fontSize: 16.5, fontWeight: '800' },
  sectionLink: { flexDirection: 'row', alignItems: 'center', gap: 3 },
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
  miniBody: { padding: 12, gap: 5 },
  miniTitle: { fontSize: 13.5, fontWeight: '800', lineHeight: 18, minHeight: 36 },
  miniMeta: { fontSize: 11.5, fontWeight: '600' },
  trackCard: {
    width: 220,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  trackLevelPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  trackLevelText: { fontSize: 11, fontWeight: '800' },
  trackTitle: { fontSize: 14.5, fontWeight: '800', lineHeight: 20, minHeight: 40 },
  trackMeta: { fontSize: 12, fontWeight: '600' },
  blogList: { gap: 10 },
  blogCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  blogThumb: {
    width: 78,
    height: 78,
    borderRadius: 12,
    backgroundColor: colors.violetLight,
  },
  blogBody: { flex: 1, gap: 5 },
  blogMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  blogCategory: { fontSize: 11, fontWeight: '800', flex: 1 },
  blogReadRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  blogReadText: { fontSize: 11, fontWeight: '600' },
  blogTitle: { fontSize: 13.5, fontWeight: '800', lineHeight: 18 },
  proBenefitsCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 8,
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
  proBenefitsList: { gap: 7 },
  proBenefitRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
