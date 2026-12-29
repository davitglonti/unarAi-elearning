import React, { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  Bug,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Crown,
  ExternalLink,
  FileText,
  Gamepad2,
  Gift,
  Lightbulb,
  ListOrdered,
  Mic,
  Monitor,
  Newspaper,
  Play,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Zap,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useSecondScreenState } from '@/src/hooks/useSecondScreenState';
import { useTheme } from '@/src/context/ThemeContext';
import { BLOG_POSTS, type BlogPost } from '@/src/data/blogPosts';
import { StudyPartyJoinCard } from '@/src/components/StudyPartyJoinCard';
import { playSound } from '@/src/services/sounds';
import { colors } from '@/src/theme/colors';
import type { CareerTrackSummary, CourseItem, MyCourse } from '@/src/types/api';

interface DailyTipSlide {
  badge: string;
  title: string;
  body: string;
  gradient: [string, string, string];
  accent: string;
}

const DAILY_TIPS: DailyTipSlide[] = [
  {
    badge: 'დღის რჩევა',
    title: '20-წუთიანი ფოკუსის წესი',
    body: 'ყოველდღე თუნდაც 1 მოკლე ლექციის ყურება და 5 ფლეშქარდის გამეორება უფრო ეფექტურია, ვიდრე კვირაში ერთხელ 3 საათი.',
    gradient: ['#150D2E', '#0B0719', '#2A135E'],
    accent: '#FCD34D',
  },
  {
    badge: 'პროდუქტიულობა',
    title: 'ისწავლე გზაში ფონური აუდიოთი',
    body: 'ჩართე ფონური აუდიო რეჟიმი და მოუსმინე ლექციებს სეირნობის ან ტრანსპორტში მგზავრობისას.',
    gradient: ['#0B1726', '#0A0F1F', '#1B3A5C'],
    accent: '#6FFBBE',
  },
  {
    badge: 'მეხსიერება',
    title: 'გადახედე კონსპექტებს ძილის წინ',
    body: 'ტვინი ახალ ინფორმაციას საუკეთესოდ ძილის დროს ამაგრებს — 5-წუთიანი გამეორება შედეგს აორმაგებს.',
    gradient: ['#1B102E', '#0E071B', '#4C1D95'],
    accent: '#C4B5FD',
  },
  {
    badge: 'სწავლის მეთოდი',
    title: 'გამოიყენე აქტიური გახსენება',
    body: 'სანამ ლექციას ხელახლა ჩართავ, ეცადე 1 წინადადებით გაიხსენო მისი მთავარი იდეა და პრაქტიკული დასკვნა.',
    gradient: ['#0C1D1A', '#071412', '#134E4A'],
    accent: '#5EEAD4',
  },
  {
    badge: 'კარიერა',
    title: 'დაყავი დიდი მიზანი ნაბიჯებად',
    body: 'კარიერული ტრეკი გაჩვენებს ზუსტ თანმიმდევრობას — მიჰყევი ეტაპობრივად და აღნიშნე ყოველი დასრულებული მოდული.',
    gradient: ['#231120', '#120813', '#581C87'],
    accent: '#F9A8D4',
  },
];

interface InstructorPreview {
  id: string;
  name: string;
  avatar?: string | null;
  coursesCount: number;
  specialty: string;
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { palette, isDark, reducedMotion } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  const slideWidth = Math.max(280, windowWidth - 32);
  const carouselRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [activeTipIndex, setActiveTipIndex] = useState(0);
  const userInteractingRef = useRef(false);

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
  const allCatalogCourses = recommendedQuery.data || [];
  const tracks = (tracksQuery.data || []).slice(0, 4);
  const hasProAccess = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);
  const { remoteState: secondScreenState, isRemoteWebActive } = useSecondScreenState({
    enabled: Boolean(user?.id),
  });

  const continueCourse = useMemo(() => {
    const inProgress = courses.find(
      (c) => !c.isCompleted && (c.progressPercentage || 0) > 0
    );
    return inProgress || courses.find((c) => !c.isCompleted) || null;
  }, [courses]);

  const quickCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of allCatalogCourses) {
      const name = (c.categoryName || '').trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        list.push(name);
      }
      if (list.length >= 6) break;
    }
    return list;
  }, [allCatalogCourses]);

  const recommendedCourses = useMemo(() => {
    const enrolledIds = new Set(courses.map((c) => c.courseId));
    const filtered = allCatalogCourses.filter((c) => !enrolledIds.has(c.id));
    return (filtered.length > 0 ? filtered : allCatalogCourses).slice(0, 6);
  }, [courses, allCatalogCourses]);

  const freeCourses = useMemo(
    () => allCatalogCourses.filter((c) => c.price === 0).slice(0, 6),
    [allCatalogCourses]
  );

  const topInstructors = useMemo<InstructorPreview[]>(() => {
    const map = new Map<string, InstructorPreview>();
    for (const c of allCatalogCourses) {
      if (!c.instructorId || !c.instructorName) continue;
      const existing = map.get(c.instructorId);
      if (existing) {
        existing.coursesCount += 1;
      } else {
        map.set(c.instructorId, {
          id: c.instructorId,
          name: c.instructorName,
          avatar: c.instructorAvatar,
          coursesCount: 1,
          specialty: c.categoryName || 'ინსტრუქტორი',
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.coursesCount - a.coursesCount)
      .slice(0, 6);
  }, [allCatalogCourses]);

  const featuredPosts = useMemo(() => BLOG_POSTS.slice(0, 4), []);

  // Gentle auto-advance for the Daily Tips carousel (paused during drag or reducedMotion)
  useEffect(() => {
    if (reducedMotion || DAILY_TIPS.length <= 1) return;
    const timer = setInterval(() => {
      if (userInteractingRef.current) return;
      setActiveTipIndex((prev) => {
        const next = (prev + 1) % DAILY_TIPS.length;
        carouselRef.current?.scrollTo({
          x: next * slideWidth,
          animated: true,
        });
        return next;
      });
    }, 6000);
    return () => clearInterval(timer);
  }, [reducedMotion, slideWidth]);

  const handleTipScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const nextIdx = Math.round(offsetX / slideWidth);
    if (nextIdx >= 0 && nextIdx < DAILY_TIPS.length) {
      setActiveTipIndex(nextIdx);
    }
    userInteractingRef.current = false;
  };

  const goToTip = (index: number) => {
    playSound('tap');
    setActiveTipIndex(index);
    carouselRef.current?.scrollTo({
      x: index * slideWidth,
      animated: !reducedMotion,
    });
  };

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

  const openInstructor = (instructor: InstructorPreview) => {
    playSound('tap');
    router.push({
      pathname: '/instructor/[id]',
      params: { id: instructor.id, name: instructor.name },
    } as never);
  };

  const openBlogPost = (post: BlogPost) => {
    playSound('tap');
    router.push({
      pathname: '/blog/[slug]',
      params: { slug: post.slug, title: post.title },
    } as never);
  };

  const openExploreCategory = (params?: { category?: string; free?: string }) => {
    playSound('tap');
    router.push({
      pathname: '/(tabs)/explore',
      ...(params ? { params } : {}),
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

        {/* Live Second Screen / Spotify Connect Banner when watching on Web/TV */}
        {isRemoteWebActive && secondScreenState && (
          <Pressable
            style={({ pressed }) => [
              styles.quickResume,
              {
                backgroundColor: isDark ? '#2A1E4D' : palette.violetLight,
                borderColor: isDark ? 'rgba(167, 139, 250, 0.45)' : palette.violet,
              },
              pressed && { opacity: 0.9 },
            ]}
            onPress={() => router.push('/second-screen' as never)}
          >
            <LinearGradient
              colors={['#00C896', '#6C2BFF']}
              style={styles.quickResumeIcon}
            >
              <Monitor size={18} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{ fontSize: 11, fontWeight: '800', color: isDark ? '#6EE7B7' : palette.emerald }}
                numberOfLines={1}
              >
                LIVE • კომპიუტერზე ირთვება
              </Text>
              <Text
                style={{ fontSize: 13.5, fontWeight: '700', color: palette.textPrimary }}
                numberOfLines={1}
              >
                {secondScreenState.lessonTitle || 'მეორე ეკრანის გახსნა'}
              </Text>
            </View>
            <ChevronRight size={18} color={isDark ? '#C4B5FD' : palette.violet} />
          </Pressable>
        )}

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

        {/* Quick Category Chips */}
        {(quickCategories.length > 0 || freeCourses.length > 0) && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRail}
          >
            <Pressable
              style={({ pressed }) => [
                styles.catChip,
                { backgroundColor: palette.emeraldBg, borderColor: 'rgba(16,185,129,0.28)' },
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => openExploreCategory({ free: '1' })}
            >
              <Gift size={13} color={palette.emerald} />
              <Text style={[styles.catChipText, { color: palette.emerald }]}>
                უფასო
              </Text>
            </Pressable>
            {quickCategories.map((cat) => (
              <Pressable
                key={cat}
                style={({ pressed }) => [
                  styles.catChip,
                  { backgroundColor: palette.card, borderColor: palette.border },
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => openExploreCategory({ category: cat })}
              >
                <Text style={[styles.catChipText, { color: palette.textPrimary }]}>
                  {cat}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Swipeable Daily Learning Tips Carousel */}
        <View style={styles.carouselWrap}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={slideWidth}
            snapToAlignment="center"
            onScrollBeginDrag={() => {
              userInteractingRef.current = true;
            }}
            onMomentumScrollEnd={handleTipScrollEnd}
            onScrollEndDrag={handleTipScrollEnd}
          >
            {DAILY_TIPS.map((tip, idx) => (
              <LinearGradient
                key={tip.title}
                colors={tip.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.tipCard, { width: slideWidth }]}
              >
                <View style={styles.tipTop}>
                  <View style={styles.tipBadge}>
                    <Lightbulb size={13} color={tip.accent} />
                    <Text style={[styles.tipBadgeText, { color: tip.accent }]}>
                      {tip.badge}
                    </Text>
                  </View>
                  <Text style={styles.tipCounter}>
                    {idx + 1} / {DAILY_TIPS.length}
                  </Text>
                </View>
                <Text style={styles.tipTitle}>{tip.title}</Text>
                <Text style={styles.tipBody}>{tip.body}</Text>
              </LinearGradient>
            ))}
          </ScrollView>

          <View style={styles.dotsRow}>
            {DAILY_TIPS.map((tip, idx) => {
              const active = idx === activeTipIndex;
              return (
                <Pressable
                  key={tip.title}
                  onPress={() => goToTip(idx)}
                  hitSlop={8}
                  style={[
                    styles.dot,
                    active
                      ? [styles.dotActive, { backgroundColor: palette.violet }]
                      : { backgroundColor: palette.border },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Smart Practice — Personalized Mini-Games (5 modes) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderLeft}>
              <Gamepad2 size={17} color={palette.emerald} />
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                ჭკვიანი პრაქტიკა
              </Text>
            </View>
            <Pressable
              style={styles.sectionLink}
              onPress={() => {
                playSound('tap');
                router.push({
                  pathname: '/games' as never,
                  params: continueCourse ? { courseId: continueCourse.courseId } : undefined,
                } as never);
              }}
            >
              <Text style={[styles.sectionLinkText, { color: palette.violet }]}>
                ყველა (5)
              </Text>
              <ChevronRight size={14} color={palette.violet} />
            </Pressable>
          </View>

          <Pressable
            style={({ pressed }) => [pressed && { opacity: 0.92 }]}
            onPress={() => {
              playSound('tap');
              router.push({
                pathname: '/games/daily' as never,
                params: continueCourse ? { courseId: continueCourse.courseId } : undefined,
              } as never);
            }}
          >
            <LinearGradient
              colors={['#064E3B', '#0B3B3A', '#1E1B4B']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dailyMiniBanner}
            >
              <View style={styles.dailyMiniIcon}>
                <CalendarCheck2 size={20} color="#FCD34D" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.dailyMiniKicker}>
                  დღის გამოწვევა • 5 რაუნდი • უფასო
                </Text>
                <Text style={styles.dailyMiniTitle} numberOfLines={1}>
                  {continueCourse
                    ? `მორგებული: ${continueCourse.title}`
                    : 'შერეული სასწავლო თავსატეხი'}
                </Text>
              </View>
              <View style={styles.dailyMiniCta}>
                <Text style={styles.dailyMiniCtaText}>დაწყება</Text>
              </View>
            </LinearGradient>
          </Pressable>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.gameChipsRail}
          >
            {[
              { path: '/match-game', label: 'დაწყვილება', sub: '60 წმ', color: '#10B981', icon: Gamepad2 },
              { path: '/games/bug-hunter', label: 'შეცდომის პოვნა', sub: 'Bug Hunter', color: '#F59E0B', icon: Bug },
              { path: '/games/blitz', label: 'სწრაფი ბლიცი', sub: '45 წმ', color: '#7C3AED', icon: Zap },
              { path: '/games/order', label: 'ნაბიჯები', sub: 'რიგი', color: '#3B82F6', icon: ListOrdered },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.path}
                  style={({ pressed }) => [
                    styles.gameQuickCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                    pressed && { opacity: 0.88 },
                  ]}
                  onPress={() => {
                    playSound('tap');
                    router.push({
                      pathname: item.path as never,
                      params: continueCourse ? { courseId: continueCourse.courseId } : undefined,
                    } as never);
                  }}
                >
                  <Icon size={16} color={item.color} />
                  <View>
                    <Text style={[styles.gameQuickTitle, { color: palette.textPrimary }]}>
                      {item.label}
                    </Text>
                    <Text style={[styles.gameQuickSub, { color: palette.textMuted }]}>
                      {item.sub}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Recommended Courses (Reader App safe — no prices) */}
        {recommendedCourses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                რეკომენდებული კურსები
              </Text>
              <Pressable
                style={styles.sectionLink}
                onPress={() => openExploreCategory()}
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

        {/* Free Courses Rail (great for onboarding & non-Pro users) */}
        {freeCourses.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <Gift size={16} color={palette.emerald} />
                <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                  უფასო კურსები
                </Text>
              </View>
              <Pressable
                style={styles.sectionLink}
                onPress={() => openExploreCategory({ free: '1' })}
              >
                <Text style={[styles.sectionLinkText, { color: palette.emerald }]}>
                  ყველა
                </Text>
                <ChevronRight size={14} color={palette.emerald} />
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRail}
            >
              {freeCourses.map((course) => {
                const thumb = resolveBackendUrl(course.thumbnailUrl);
                return (
                  <Pressable
                    key={`free-${course.id}`}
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
                          colors={['#064E3B', '#10B981']}
                          style={[styles.miniThumb, styles.thumbPlaceholder]}
                        >
                          <Gift size={20} color={colors.white} />
                        </LinearGradient>
                      )}
                      <View style={styles.freeTag}>
                        <Text style={styles.freeTagText}>უფასო</Text>
                      </View>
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
                        {course.instructorName || course.level || 'UnarAi'}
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
                onPress={() => openExploreCategory()}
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
                  <View
                    style={[
                      styles.trackLevelPill,
                      { backgroundColor: palette.violetLight },
                    ]}
                  >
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

        {/* Study Party (Watch Together) Join Card */}
        <StudyPartyJoinCard />

        {/* UnarHire Career AI Studio Showcase */}
        <LinearGradient
          colors={['#0B0719', '#141033', '#0D2E2A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.unarHireCard}
        >
          <View style={styles.unarHireHeader}>
            <View style={styles.unarHireBadge}>
              <Briefcase size={12} color="#C4B5FD" />
              <Text style={styles.unarHireBadgeText}>UNARHIRE • AI სტუდია</Text>
            </View>
            <View style={styles.unarHireWebPill}>
              <Text style={styles.unarHireWebPillText}>ვებზე</Text>
            </View>
          </View>

          <Text style={styles.unarHireTitle}>
            სწავლიდან რეალურ დასაქმებამდე
          </Text>
          <Text style={styles.unarHireSub}>
            ატვირთე CV, გაიარე ცოცხალი ხმოვანი ტექნიკური გასაუბრება AI ინტერვიუერთან და მიიღე ვერიფიცირებული UnarPass პროფილი.
          </Text>

          <View style={styles.unarHireFeatures}>
            <View style={styles.unarHireFeatureRow}>
              <View style={styles.unarHireIconBox}>
                <Mic size={14} color="#C4B5FD" />
              </View>
              <Text style={styles.unarHireFeatureText}>
                ცოცხალი AI ხმოვანი გასაუბრება (ქართ. / ინგ.)
              </Text>
            </View>
            <View style={styles.unarHireFeatureRow}>
              <View style={styles.unarHireIconBox}>
                <ShieldCheck size={14} color="#6FFBBE" />
              </View>
              <Text style={styles.unarHireFeatureText}>
                Readiness Scorecard & ვერიფიცირებული UnarPass
              </Text>
            </View>
            <View style={styles.unarHireFeatureRow}>
              <View style={styles.unarHireIconBox}>
                <FileText size={14} color="#FCD34D" />
              </View>
              <Text style={styles.unarHireFeatureText}>
                AI CV ანალიზი და პარტნიორი ვაკანსიები
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.unarHireBtn,
              pressed && { opacity: 0.9 },
            ]}
            onPress={() => {
              playSound('tap');
              router.push('/unarhire' as never);
            }}
          >
            <Text style={styles.unarHireBtnText}>გახსენი UnarHire სტუდია</Text>
            <ChevronRight size={15} color={colors.white} />
          </Pressable>
        </LinearGradient>

        {/* Top Instructors Rail */}
        {topInstructors.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
                ინსტრუქტორები
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRail}
            >
              {topInstructors.map((inst) => {
                const avatarUri = resolveBackendUrl(inst.avatar);
                return (
                  <Pressable
                    key={inst.id}
                    style={({ pressed }) => [
                      styles.instructorCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() => openInstructor(inst)}
                  >
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={styles.instructorAvatar}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.instructorAvatar,
                          styles.instructorAvatarFallback,
                          { backgroundColor: palette.violetLight },
                        ]}
                      >
                        <UserIcon size={22} color={palette.violet} />
                      </View>
                    )}
                    <Text
                      style={[styles.instructorName, { color: palette.textPrimary }]}
                      numberOfLines={1}
                    >
                      {inst.name}
                    </Text>
                    <Text
                      style={[styles.instructorMeta, { color: palette.textMuted }]}
                      numberOfLines={1}
                    >
                      {inst.coursesCount} კურსი
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Blog & Study Tips Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderLeft}>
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
              onPress={() => openExploreCategory()}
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
    marginBottom: 12,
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
    marginBottom: 12,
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
  chipsRail: { gap: 8, paddingBottom: 14, paddingRight: 6 },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  carouselWrap: { marginBottom: 18 },
  tipCard: {
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.28)',
    gap: 6,
    minHeight: 138,
    justifyContent: 'center',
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
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tipBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  tipCounter: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 11.5,
    fontWeight: '700',
  },
  tipTitle: {
    color: colors.white,
    fontSize: 16.5,
    fontWeight: '800',
  },
  tipBody: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    lineHeight: 19,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  dotActive: {
    width: 20,
    height: 6,
    borderRadius: 999,
  },
  section: { marginBottom: 20 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionHeaderLeft: {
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
  instructorCard: {
    width: 124,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  instructorAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 2,
  },
  instructorAvatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructorName: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  instructorMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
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
  unarHireCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(111,251,190,0.22)',
    gap: 10,
  },
  unarHireHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  unarHireBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(124,58,237,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(196,181,253,0.35)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  unarHireBadgeText: {
    color: '#DDD6FE',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  unarHireWebPill: {
    backgroundColor: 'rgba(111,251,190,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(111,251,190,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  unarHireWebPillText: {
    color: '#6FFBBE',
    fontSize: 10.5,
    fontWeight: '800',
  },
  unarHireTitle: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '800',
  },
  unarHireSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12.5,
    lineHeight: 18,
  },
  unarHireFeatures: { gap: 8, marginTop: 2 },
  unarHireFeatureRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  unarHireIconBox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unarHireFeatureText: {
    flex: 1,
    color: 'rgba(255,255,255,0.9)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  unarHireBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#6C2BFF',
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 4,
  },
  unarHireBtnText: {
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '800',
  },
  dailyMiniBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(111,251,190,0.28)',
    marginBottom: 10,
  },
  dailyMiniIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyMiniKicker: {
    color: '#6FFBBE',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 2,
  },
  dailyMiniTitle: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  dailyMiniCta: {
    backgroundColor: '#6FFBBE',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
  },
  dailyMiniCtaText: {
    color: colors.obsidian,
    fontSize: 12,
    fontWeight: '800',
  },
  gameChipsRail: {
    gap: 8,
    paddingRight: 6,
  },
  gameQuickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  gameQuickTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  gameQuickSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
