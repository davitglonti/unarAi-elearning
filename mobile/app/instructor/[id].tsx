import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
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
import * as WebBrowser from 'expo-web-browser';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  Mail,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  Users,
  Video,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';
import type { CourseItem, InstructorPublicProfile, InstructorReviewItem } from '@/src/types/api';

type ProfileTab = 'courses' | 'reviews' | 'bio' | 'experience';

const RATING_LABELS_KA: Record<number, string> = {
  1: 'ძალიან ცუდი',
  2: 'საშუალოზე დაბალი',
  3: 'კარგი',
  4: 'ძალიან კარგი',
  5: 'შესანიშნავი',
};

const DEFAULT_HEADLINE_KA = 'მთავარი ლექტორი და კურიკულუმის არქიტექტორი';
const DEFAULT_BIO_KA =
  'გამოცდილი ლექტორი და პრაქტიკოსი, რომელიც ორიენტირებულია შედეგიანი, სტრუქტურირებული და პრაქტიკული სასწავლო გამოცდილების შექმნაზე.';
const DEFAULT_EDUCATION_KA =
  'კომპიუტერული მეცნიერებებისა და გამოყენებითი ინფორმაციული სისტემების აკადემიური კვალიფიკაცია';
const DEFAULT_EXPERIENCE_KA =
  'მრავალწლიანი პრაქტიკული გამოცდილება ინდუსტრიაში, სტუდენტების მენტორინგსა და თანამედროვე სასწავლო პროგრამების შექმნაში.';

// Replace backend's generic English placeholder strings with clean Georgian copy while keeping custom text intact
function localizeDefaultField(value: string | null | undefined, fallbackKa: string, englishPrefix: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.startsWith(englishPrefix)) {
    return fallbackKa;
  }
  return trimmed;
}

function formatLevelKa(level?: string | null): string {
  const normalized = (level || '').trim().toLowerCase();
  if (normalized === 'beginner') return 'დამწყები';
  if (normalized === 'intermediate') return 'საშუალო';
  if (normalized === 'advanced') return 'მაღალი';
  return level || 'ყველა დონე';
}

function formatDurationKa(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '0 წთ';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} წთ`;
  if (mins === 0) return `${hours} სთ`;
  return `${hours} სთ ${mins} წთ`;
}

function formatMemberYear(createdAt?: string): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return String(date.getFullYear());
}

function isValidHttpUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

async function fetchInstructorWithFallback(
  id: string,
  fallbackName?: string,
  fallbackAvatar?: string
): Promise<InstructorPublicProfile> {
  try {
    return await api.users.getInstructorPublicProfile(id);
  } catch (primaryErr) {
    // Secondary attempt by instructor name if id failed
    if (fallbackName && fallbackName.trim() && fallbackName.trim() !== id) {
      try {
        return await api.users.getInstructorPublicProfile(fallbackName.trim());
      } catch {
        // continue to catalog fallback
      }
    }

    // Resilient catalog fallback (covers admin-authored courses before backend redeploy or transient 404)
    try {
      const allCourses = await api.courses.getAll({ pageSize: 100 });
      const normalizedId = id.trim().toLowerCase();
      const normalizedName = (fallbackName || '').trim().toLowerCase();

      const authoredCourses = allCourses.filter((course) => {
        const matchId = course.instructorId && course.instructorId.toLowerCase() === normalizedId;
        const matchName =
          normalizedName.length > 0 &&
          course.instructorName &&
          course.instructorName.trim().toLowerCase() === normalizedName;
        return Boolean(matchId || matchName);
      });

      if (authoredCourses.length > 0 || fallbackName) {
        const firstCourse = authoredCourses[0];
        const totalStudents = authoredCourses.reduce((sum, c) => sum + (c.studentsCount || 0), 0);
        const totalReviews = authoredCourses.reduce((sum, c) => sum + (c.reviewsCount || 0), 0);
        const ratedCourses = authoredCourses.filter((c) => (c.averageRating || 0) > 0);
        const averageRating =
          ratedCourses.length > 0
            ? Number(
                (
                  ratedCourses.reduce((sum, c) => sum + c.averageRating, 0) / ratedCourses.length
                ).toFixed(1)
              )
            : 5.0;

        return {
          id: firstCourse?.instructorId || id,
          fullName: firstCourse?.instructorName || fallbackName || 'ინსტრუქტორი',
          email: null,
          role: 'Instructor',
          avatarUrl: firstCourse?.instructorAvatar || fallbackAvatar || null,
          headline: DEFAULT_HEADLINE_KA,
          bio: DEFAULT_BIO_KA,
          education: DEFAULT_EDUCATION_KA,
          experience: DEFAULT_EXPERIENCE_KA,
          website: null,
          createdAt: new Date().toISOString(),
          coursesCount: authoredCourses.length,
          studentsCount: totalStudents,
          averageRating,
          reviewsCount: totalReviews,
          authoredCourses,
          canReview: false,
          hasCompletedCourse: false,
          myReview: null,
          reviews: [],
        };
      }
    } catch {
      // ignore catalog fallback error and throw primary error
    }

    throw primaryErr;
  }
}

function formatReviewDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ka-GE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function InstructorProfileScreen() {
  const { id, name, avatar } = useLocalSearchParams<{
    id: string;
    name?: string;
    avatar?: string;
  }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette: colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [activeTab, setActiveTab] = useState<ProfileTab>('courses');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');

  const profileQuery = useQuery({
    queryKey: ['instructor-profile', id, name],
    queryFn: () => fetchInstructorWithFallback(id, name, avatar),
    enabled: Boolean(id),
    retry: 1,
  });

  const instructor = profileQuery.data;
  const avatarUri = resolveBackendUrl(instructor?.avatarUrl || avatar || null);

  useEffect(() => {
    if (instructor?.myReview) {
      setRating(instructor.myReview.rating);
      setComment(instructor.myReview.comment);
    }
  }, [instructor?.myReview?.id, instructor?.myReview?.rating, instructor?.myReview?.comment]);

  const submitReviewMutation = useMutation({
    mutationFn: () =>
      api.users.addInstructorReview(instructor?.id || id, rating, comment.trim()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['instructor-profile', id, name] });
      appAlert(
        'მადლობა შეფასებისთვის!',
        instructor?.myReview
          ? 'თქვენი შეფასება წარმატებით განახლდა.'
          : 'თქვენი შეფასება წარმატებით გამოქვეყნდა.'
      );
    },
    onError: (err: unknown) => {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'შეფასების გაგზავნა ვერ მოხერხდა.';
      appAlert('შეფასება ვერ გაიგზავნა', msg);
    },
  });

  const directReviews: InstructorReviewItem[] = useMemo(
    () => instructor?.reviews || [],
    [instructor?.reviews]
  );

  const authoredCourses = useMemo(
    () => instructor?.authoredCourses || [],
    [instructor?.authoredCourses]
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(
        authoredCourses
          .map((c) => (c.categoryName || '').trim())
          .filter((cat) => cat.length > 0)
      )
    );
    return unique;
  }, [authoredCourses]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'ALL') return authoredCourses;
    return authoredCourses.filter(
      (c) => (c.categoryName || '').trim() === selectedCategory
    );
  }, [authoredCourses, selectedCategory]);

  const featuredCourse: CourseItem | undefined = useMemo(() => {
    if (authoredCourses.length === 0) return undefined;
    return [...authoredCourses].sort(
      (a, b) =>
        (b.studentsCount || 0) - (a.studentsCount || 0) ||
        (b.averageRating || 0) - (a.averageRating || 0)
    )[0];
  }, [authoredCourses]);

  const totalDurationMinutes = useMemo(
    () => authoredCourses.reduce((sum, c) => sum + (c.totalDurationMinutes || 0), 0),
    [authoredCourses]
  );

  const headlineText = localizeDefaultField(
    instructor?.headline,
    DEFAULT_HEADLINE_KA,
    'Principal EdTech Instructor'
  );
  const bioText = localizeDefaultField(
    instructor?.bio,
    DEFAULT_BIO_KA,
    'Passionate educator with years of industry'
  );
  const educationText = localizeDefaultField(
    instructor?.education,
    DEFAULT_EDUCATION_KA,
    'M.S. in Computer Science & Applied Information Systems'
  );
  const experienceText = localizeDefaultField(
    instructor?.experience,
    DEFAULT_EXPERIENCE_KA,
    '10+ years leading cross-functional engineering teams'
  );

  const memberYear = formatMemberYear(instructor?.createdAt);
  const hasWebsite = isValidHttpUrl(instructor?.website);

  const handleOpenCourse = (course: CourseItem) => {
    router.push({
      pathname: '/course/[id]',
      params: { id: course.id, title: course.title },
    } as never);
  };

  const handleContact = () => {
    const fullName = instructor?.fullName || name || 'ინსტრუქტორი';
    const subject = encodeURIComponent(`შეკითხვა UnarAi ინსტრუქტორთან: ${fullName}`);
    const targetMail = instructor?.email || 'support@unarai.ge';
    Linking.openURL(`mailto:${targetMail}?subject=${subject}`).catch(() => {});
  };

  const handleOpenWebsite = () => {
    if (!hasWebsite || !instructor?.website) return;
    WebBrowser.openBrowserAsync(instructor.website.trim()).catch(() => {
      Linking.openURL(instructor.website!.trim()).catch(() => {});
    });
  };

  const handleShare = () => {
    const fullName = instructor?.fullName || name || 'ინსტრუქტორი';
    const coursesCount = instructor?.coursesCount || authoredCourses.length;
    Share.share({
      title: `${fullName} — UnarAi ინსტრუქტორი`,
      message: `${fullName} • ვერიფიცირებული ინსტრუქტორი UnarAi-ზე (${coursesCount} კურსი). ნახე კურსები: https://unarai.ge`,
    }).catch(() => {});
  };

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: instructor?.fullName || name || 'ინსტრუქტორი',
          headerShadowVisible: false,
        }}
      />

      {profileQuery.isLoading ? (
        <View style={styles.center}>
          <View style={styles.loadingOrb}>
            <ActivityIndicator size="large" color={colors.violet} />
          </View>
          <Text style={styles.loadingTitle}>იტვირთება პროფილი...</Text>
          <Text style={styles.loadingSub}>
            ვამზადებთ ინსტრუქტორის კურსებსა და სტატისტიკას
          </Text>
        </View>
      ) : profileQuery.isError || !instructor ? (
        <View style={styles.center}>
          <View style={styles.errorIconWrap}>
            <User size={30} color={colors.danger} />
          </View>
          <Text style={styles.errorTitle}>პროფილი ვერ ჩაიტვირთა</Text>
          <Text style={styles.errorText}>
            ინსტრუქტორის მონაცემების მიღება ამ წუთას ვერ მოხერხდა. სცადეთ თავიდან.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.85 }]}
            onPress={() => profileQuery.refetch()}
          >
            <RefreshCw size={15} color="#FFFFFF" />
            <Text style={styles.retryBtnText}>თავიდან ცდა</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={profileQuery.isRefetching}
              onRefresh={() => {
                void profileQuery.refetch();
              }}
              tintColor={colors.violet}
              colors={[colors.violet]}
            />
          }
        >
          {/* 1. Immersive Obsidian-Violet Hero Header */}
          <LinearGradient
            colors={['#0B0719', '#1D1147', '#3B1685']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            {/* Subtle ambient glow blobs */}
            <View pointerEvents="none" style={styles.glowTopRight} />
            <View pointerEvents="none" style={styles.glowBottomLeft} />

            {/* Top utility row */}
            <View style={styles.heroTopRow}>
              <View style={styles.verifiedBadge}>
                <ShieldCheck size={13} color="#34D399" />
                <Text style={styles.verifiedBadgeText}>ვერიფიცირებული ინსტრუქტორი</Text>
              </View>
              <Pressable
                style={({ pressed }) => [styles.shareIconBtn, pressed && { opacity: 0.75 }]}
                onPress={handleShare}
                accessibilityLabel="პროფილის გაზიარება"
              >
                <Share2 size={16} color="#E2E8F0" />
              </Pressable>
            </View>

            {/* Avatar with Gradient Ring & Active Check */}
            <View style={styles.avatarContainer}>
              <LinearGradient
                colors={['#34D399', '#8B5CF6', '#6C2BFF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.avatarRing}
              >
                <View style={styles.avatarInnerBorder}>
                  {avatarUri ? (
                    <Image source={{ uri: avatarUri }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatarFallback}>
                      <User size={38} color="#34D399" />
                    </View>
                  )}
                </View>
              </LinearGradient>
              <View style={styles.activeCheckBadge}>
                <CheckCircle2 size={18} color="#FFFFFF" fill="#10B981" />
              </View>
            </View>

            {/* Identity */}
            <Text style={styles.name}>{instructor.fullName}</Text>
            <Text style={styles.headline}>{headlineText}</Text>

            {/* Meta Chips (Member Year + Website) */}
            <View style={styles.metaChipsRow}>
              <View style={styles.metaChip}>
                <Calendar size={12} color="#A78BFA" />
                <Text style={styles.metaChipText}>
                  {memberYear ? `UnarAi • ${memberYear}-დან` : 'UnarAi მენტორი'}
                </Text>
              </View>
              {hasWebsite && (
                <Pressable
                  style={({ pressed }) => [styles.metaChipLink, pressed && { opacity: 0.8 }]}
                  onPress={handleOpenWebsite}
                >
                  <Globe size={12} color="#34D399" />
                  <Text style={styles.metaChipLinkText}>ვებსაიტი</Text>
                  <ExternalLink size={11} color="#34D399" />
                </Pressable>
              )}
            </View>

            {/* Hero Primary & Secondary Actions */}
            <View style={styles.heroActionsRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.primaryCtaWrap,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
                ]}
                onPress={() => {
                  if (featuredCourse) {
                    handleOpenCourse(featuredCourse);
                  } else {
                    setActiveTab('courses');
                  }
                }}
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.primaryCta}
                >
                  <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>
                    {featuredCourse ? 'რჩეული კურსი' : 'კურსების ნახვა'}
                  </Text>
                </LinearGradient>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.secondaryCta,
                  pressed && { opacity: 0.8 },
                ]}
                onPress={handleContact}
              >
                <Mail size={15} color="#E2E8F0" />
                <Text style={styles.secondaryCtaText}>დაკავშირება</Text>
              </Pressable>
            </View>
          </LinearGradient>

          {/* 2. Overlapping 2x2 Bento Stats Grid */}
          <View style={styles.contentWrap}>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: colors.violetLight }]}>
                  <BookOpen size={16} color={colors.violet} />
                </View>
                <Text style={styles.statValue}>
                  {instructor.coursesCount || authoredCourses.length}
                </Text>
                <Text style={styles.statLabel}>სულ კურსი</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: colors.emeraldBg }]}>
                  <Users size={16} color={colors.emerald} />
                </View>
                <Text style={styles.statValue}>
                  {(instructor.studentsCount || 0).toLocaleString()}
                </Text>
                <Text style={styles.statLabel}>სტუდენტი</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.statIconBox, { backgroundColor: colors.amberBg }]}>
                  <Star size={16} color={colors.amber} fill={colors.amber} />
                </View>
                <Text style={styles.statValue}>
                  {instructor.averageRating > 0
                    ? instructor.averageRating.toFixed(1)
                    : '5.0'}
                </Text>
                <Text style={styles.statLabel}>რეიტინგი</Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.statCard, pressed && { opacity: 0.85 }]}
                onPress={() => setActiveTab('reviews')}
              >
                <View
                  style={[
                    styles.statIconBox,
                    {
                      backgroundColor: isDark
                        ? 'rgba(192, 132, 252, 0.16)'
                        : '#F3E8FF',
                    },
                  ]}
                >
                  <Award size={16} color={colors.lavender} />
                </View>
                <Text style={styles.statValue}>{instructor.reviewsCount || 0}</Text>
                <Text style={styles.statLabel}>შეფასება</Text>
              </Pressable>
            </View>

            {/* Derived content duration summary strip */}
            {totalDurationMinutes > 0 && (
              <View style={styles.summaryStrip}>
                <View style={styles.summaryItem}>
                  <Clock size={14} color={colors.violet} />
                  <Text style={styles.summaryText}>
                    სულ {formatDurationKa(totalDurationMinutes)} სასწავლო მასალა
                  </Text>
                </View>
                {categories.length > 0 && (
                  <View style={styles.summaryItem}>
                    <Layers size={14} color={colors.emerald} />
                    <Text style={styles.summaryText}>
                      {categories.length} მიმართულება
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* 3. Native Segmented Pill Tabs */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsScrollContent}
              style={styles.tabsScroll}
            >
              {(
                [
                  {
                    key: 'courses' as ProfileTab,
                    label: `კურსები (${authoredCourses.length})`,
                  },
                  {
                    key: 'reviews' as ProfileTab,
                    label: `შეფასებები (${directReviews.length})`,
                  },
                  { key: 'bio' as ProfileTab, label: 'ბიოგრაფია' },
                  { key: 'experience' as ProfileTab, label: 'გამოცდილება' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    style={[styles.tabPill, isActive && styles.tabPillActive]}
                    onPress={() => setActiveTab(tab.key)}
                  >
                    <Text
                      style={[styles.tabText, isActive && styles.tabTextActive]}
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* 4. TAB: COURSES */}
            {activeTab === 'courses' && (
              <View style={styles.sectionStack}>
                {/* Category Filter Pills (shown when instructor teaches in 2+ categories) */}
                {categories.length > 1 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterRow}
                  >
                    <Pressable
                      style={[
                        styles.filterChip,
                        selectedCategory === 'ALL' && styles.filterChipActive,
                      ]}
                      onPress={() => setSelectedCategory('ALL')}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          selectedCategory === 'ALL' && styles.filterChipTextActive,
                        ]}
                      >
                        ყველა ({authoredCourses.length})
                      </Text>
                    </Pressable>
                    {categories.map((cat) => {
                      const active = selectedCategory === cat;
                      return (
                        <Pressable
                          key={cat}
                          style={[styles.filterChip, active && styles.filterChipActive]}
                          onPress={() => setSelectedCategory(cat)}
                        >
                          <Text
                            style={[
                              styles.filterChipText,
                              active && styles.filterChipTextActive,
                            ]}
                          >
                            {cat}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                {filteredCourses.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <View style={styles.emptyIconBox}>
                      <BookOpen size={26} color={colors.violet} />
                    </View>
                    <Text style={styles.emptyTitle}>
                      გამოქვეყნებული კურსები ჯერ არ არის
                    </Text>
                    <Text style={styles.emptySub}>
                      ინსტრუქტორი ამჟამად მუშაობს ახალ სასწავლო პროგრამასა და ვიდეო
                      ლექციებზე. ეწვიეთ მოგვიანებით!
                    </Text>
                  </View>
                ) : (
                  filteredCourses.map((course) => {
                    const thumb = resolveBackendUrl(course.thumbnailUrl);
                    const isFree = !course.price || course.price <= 0;
                    return (
                      <Pressable
                        key={course.id}
                        style={({ pressed }) => [
                          styles.courseCard,
                          pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] },
                        ]}
                        onPress={() => handleOpenCourse(course)}
                      >
                        {/* Course Visual Cover */}
                        <View style={styles.courseThumbWrap}>
                          {thumb ? (
                            <Image source={{ uri: thumb }} style={styles.courseThumb} />
                          ) : (
                            <LinearGradient
                              colors={['#1E1148', '#4C1D95']}
                              style={styles.courseThumbFallback}
                            >
                              <BookOpen size={34} color="#C4B5FD" />
                            </LinearGradient>
                          )}
                          <LinearGradient
                            colors={['rgba(11,7,25,0.2)', 'rgba(11,7,25,0.75)']}
                            style={StyleSheet.absoluteFill}
                          />

                          {/* Top Badges */}
                          <View style={styles.thumbTopRow}>
                            <View style={styles.thumbBadgesLeft}>
                              <View style={styles.categoryBadge}>
                                <Text style={styles.categoryBadgeText} numberOfLines={1}>
                                  {course.categoryName || 'კურსი'}
                                </Text>
                              </View>
                              <View style={styles.levelBadge}>
                                <Text style={styles.levelBadgeText}>
                                  {formatLevelKa(course.level)}
                                </Text>
                              </View>
                            </View>

                            <View
                              style={[
                                styles.priceBadge,
                                isFree && styles.priceBadgeFree,
                              ]}
                            >
                              <Text style={styles.priceBadgeText}>
                                {isFree ? 'უფასო' : 'ნახვა'}
                              </Text>
                            </View>
                          </View>

                          {/* Bottom Duration Pill */}
                          {course.totalDurationMinutes > 0 && (
                            <View style={styles.durationBadge}>
                              <Clock size={11} color="#34D399" />
                              <Text style={styles.durationBadgeText}>
                                {formatDurationKa(course.totalDurationMinutes)}
                              </Text>
                            </View>
                          )}
                        </View>

                        {/* Course Body */}
                        <View style={styles.courseBody}>
                          <Text style={styles.courseTitle} numberOfLines={2}>
                            {course.title}
                          </Text>
                          {course.description ? (
                            <Text style={styles.courseDesc} numberOfLines={2}>
                              {course.description}
                            </Text>
                          ) : null}

                          <View style={styles.courseFooter}>
                            <View style={styles.courseStatsInline}>
                              <View style={styles.courseStatChip}>
                                <Star size={13} color={colors.amber} fill={colors.amber} />
                                <Text style={styles.courseStatValue}>
                                  {course.averageRating > 0
                                    ? course.averageRating.toFixed(1)
                                    : '5.0'}
                                </Text>
                                <Text style={styles.courseStatMuted}>
                                  ({course.reviewsCount || 0})
                                </Text>
                              </View>
                              <View style={styles.courseStatChip}>
                                <Users size={13} color={colors.emerald} />
                                <Text style={styles.courseStatMuted}>
                                  {course.studentsCount || 0}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.viewCoursePill}>
                              <Text style={styles.viewCourseText}>ნახვა</Text>
                              <ChevronRight size={14} color={colors.violet} />
                            </View>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            )}

            {/* 4.5 TAB: INSTRUCTOR REVIEWS (GATED BY COMPLETED COURSE) */}
            {activeTab === 'reviews' && (
              <View style={styles.sectionStack}>
                {/* Rating Overview Card */}
                <View style={styles.reviewSummaryCard}>
                  <View style={styles.reviewScoreBox}>
                    <Text style={styles.reviewBigScore}>
                      {instructor.averageRating > 0
                        ? instructor.averageRating.toFixed(1)
                        : '5.0'}
                    </Text>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={14}
                          color={colors.amber}
                          fill={
                            n <= Math.round(instructor.averageRating || 5)
                              ? colors.amber
                              : 'transparent'
                          }
                        />
                      ))}
                    </View>
                    <Text style={styles.reviewTotalSub}>
                      {directReviews.length > 0
                        ? `${directReviews.length} პირდაპირი შეფასება`
                        : 'ჯერ შეფასებები არ არის'}
                    </Text>
                  </View>

                  <View style={styles.reviewSummaryDivider} />

                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={styles.reviewSummaryTitle}>
                      ვერიფიცირებული შეფასებები
                    </Text>
                    <Text style={styles.reviewSummaryDesc}>
                      ლექტორის შეფასება შეუძლიათ მხოლოდ იმ სტუდენტებს, რომლებმაც მისი
                      ერთ-ერთი კურსი სრულად დაასრულეს.
                    </Text>
                  </View>
                </View>

                {/* Conditional Review Composer or Locked Banner */}
                {instructor.canReview ? (
                  <View style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                      <View
                        style={[
                          styles.cardHeaderIcon,
                          { backgroundColor: colors.amberBg },
                        ]}
                      >
                        <Star size={18} color={colors.amber} fill={colors.amber} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardHeaderTitle}>
                          {instructor.myReview
                            ? 'თქვენი შეფასების რედაქტირება'
                            : 'შეაფასე ინსტრუქტორი'}
                        </Text>
                        <Text style={styles.cardHeaderSub}>
                          კურსი დასრულებული გაქვთ — გაგვიზიარეთ თქვენი გამოცდილება
                        </Text>
                      </View>
                    </View>

                    {/* Interactive 5-Star Picker */}
                    <View style={styles.starPickerWrap}>
                      <View style={styles.starPickerRow}>
                        {[1, 2, 3, 4, 5].map((starNum) => {
                          const active = starNum <= rating;
                          return (
                            <Pressable
                              key={starNum}
                              style={styles.starTapBtn}
                              onPress={() => setRating(starNum)}
                            >
                              <Star
                                size={30}
                                color={active ? colors.amber : colors.textMuted}
                                fill={active ? colors.amber : 'transparent'}
                              />
                            </Pressable>
                          );
                        })}
                      </View>
                      <Text style={styles.ratingLabelText}>
                        {rating}/5 • {RATING_LABELS_KA[rating]}
                      </Text>
                    </View>

                    {/* Comment Input */}
                    <TextInput
                      style={styles.reviewInput}
                      value={comment}
                      onChangeText={setComment}
                      placeholder="დაწერეთ თქვენი შთაბეჭდილება ლექტორის ახსნის სტილზე, მასალაზე და მხარდაჭერაზე..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      maxLength={1500}
                      textAlignVertical="top"
                    />

                    <Pressable
                      style={({ pressed }) => [
                        styles.submitReviewBtn,
                        (submitReviewMutation.isPending || comment.trim().length < 3) &&
                          styles.submitReviewBtnDisabled,
                        pressed && { opacity: 0.9 },
                      ]}
                      disabled={
                        submitReviewMutation.isPending || comment.trim().length < 3
                      }
                      onPress={() => submitReviewMutation.mutate()}
                    >
                      {submitReviewMutation.isPending ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Send size={15} color="#FFFFFF" />
                      )}
                      <Text style={styles.submitReviewBtnText}>
                        {instructor.myReview
                          ? 'შეფასების განახლება'
                          : 'შეფასების გაგზავნა'}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.lockedReviewCard}>
                    <View style={styles.lockedIconBox}>
                      <Lock size={20} color={colors.violet} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.lockedTitle}>
                        შეფასება ხელმისაწვდომია კურსის დასრულების შემდეგ
                      </Text>
                      <Text style={styles.lockedDesc}>
                        ამ ლექტორის შესაფასებლად ჯერ სრულად უნდა დაასრულოთ მისი
                        ერთ-ერთი კურსი.
                      </Text>
                      <Pressable
                        style={({ pressed }) => [
                          styles.lockedActionBtn,
                          pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => setActiveTab('courses')}
                      >
                        <BookOpen size={13} color={colors.violet} />
                        <Text style={styles.lockedActionText}>
                          იხილეთ ლექტორის კურსები
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* Reviews List */}
                {directReviews.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <View style={styles.emptyIconBox}>
                      <MessageSquare size={24} color={colors.violet} />
                    </View>
                    <Text style={styles.emptyTitle}>შეფასებები ჯერ არ არის</Text>
                    <Text style={styles.emptySub}>
                      იყავით პირველი, ვინც კურსის დასრულების შემდეგ შეაფასებს ამ
                      ინსტრუქტორს.
                    </Text>
                  </View>
                ) : (
                  directReviews.map((rev) => {
                    const studentAvatar = resolveBackendUrl(rev.studentAvatar);
                    return (
                      <View key={rev.id} style={styles.reviewItemCard}>
                        <View style={styles.reviewItemHeader}>
                          {studentAvatar ? (
                            <Image
                              source={{ uri: studentAvatar }}
                              style={styles.reviewerAvatar}
                            />
                          ) : (
                            <View style={styles.reviewerAvatarFallback}>
                              <User size={16} color={colors.violet} />
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.reviewerName} numberOfLines={1}>
                              {rev.studentName}
                            </Text>
                            <View style={styles.reviewerMetaRow}>
                              <View style={styles.gradPill}>
                                <GraduationCap size={11} color={colors.emerald} />
                                <Text style={styles.gradPillText}>კურსდამთავრებული</Text>
                              </View>
                              {rev.createdAt ? (
                                <Text style={styles.reviewDateText}>
                                  {formatReviewDate(rev.updatedAt || rev.createdAt)}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                          <View style={styles.reviewStarPill}>
                            <Star size={12} color={colors.amber} fill={colors.amber} />
                            <Text style={styles.reviewStarPillText}>{rev.rating}.0</Text>
                          </View>
                        </View>
                        <Text style={styles.reviewCommentText}>{rev.comment}</Text>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* 5. TAB: BIO & TEACHING PHILOSOPHY */}
            {activeTab === 'bio' && (
              <View style={styles.sectionStack}>
                {/* Bio Card */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View
                      style={[
                        styles.cardHeaderIcon,
                        { backgroundColor: colors.violetLight },
                      ]}
                    >
                      <User size={18} color={colors.violet} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardHeaderTitle}>ბიოგრაფია</Text>
                      <Text style={styles.cardHeaderSub}>
                        პროფესიული გზა და სწავლების ფილოსოფია
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.bodyText}>{bioText}</Text>

                  <View style={styles.quoteBox}>
                    <Text style={styles.quoteText}>
                      „ჩემი მისიაა UnarAi-ზე რთული კონცეფციების დაშლა სტრუქტურირებულ,
                      პრაქტიკულ და გასაგებ მასტერკლასებად.“
                    </Text>
                  </View>
                </View>

                {/* Methodology Card */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View
                      style={[
                        styles.cardHeaderIcon,
                        { backgroundColor: colors.emeraldBg },
                      ]}
                    >
                      <Sparkles size={18} color={colors.emerald} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardHeaderTitle}>სწავლების მიდგომა</Text>
                      <Text style={styles.cardHeaderSub}>
                        რას მიიღებთ ამ ინსტრუქტორის კურსებში
                      </Text>
                    </View>
                  </View>

                  <View style={styles.methodList}>
                    <View style={styles.methodItem}>
                      <CheckCircle2 size={16} color={colors.emerald} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.methodTitle}>პრაქტიკული ამოცანები</Text>
                        <Text style={styles.methodDesc}>
                          რეალური ქეისები, დავალებები და ცოდნის შესამოწმებელი ტესტები.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.methodItem}>
                      <CheckCircle2 size={16} color={colors.violet} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.methodTitle}>თანმიმდევრული სწავლება</Text>
                        <Text style={styles.methodDesc}>
                          პროგრამა აგებულია ეტაპობრივად, მყარი საფუძვლიდან პრაქტიკამდე.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.methodItem}>
                      <CheckCircle2 size={16} color={colors.amber} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.methodTitle}>ლექტორის მხარდაჭერა</Text>
                        <Text style={styles.methodDesc}>
                          სტუდენტები იღებენ პასუხებსა და რჩევებს სწავლის პროცესში.
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Instructor Qualification Checklist */}
                <View style={styles.card}>
                  <Text style={styles.cardHeaderTitle}>ინსტრუქტორის კვალიფიკაცია</Text>
                  <View style={styles.qualList}>
                    <View style={styles.qualRow}>
                      <View style={styles.qualLeft}>
                        <ShieldCheck size={16} color={colors.emerald} />
                        <Text style={styles.qualLabel}>პირადობის ვერიფიკაცია</Text>
                      </View>
                      <Text style={[styles.qualValue, { color: colors.emerald }]}>
                        დადასტურებულია
                      </Text>
                    </View>

                    <View style={styles.qualRow}>
                      <View style={styles.qualLeft}>
                        <Video size={16} color={colors.violet} />
                        <Text style={styles.qualLabel}>ვიდეო ხარისხი</Text>
                      </View>
                      <Text style={styles.qualValue}>1080p Ultra HD</Text>
                    </View>

                    <View style={styles.qualRow}>
                      <View style={styles.qualLeft}>
                        <Award size={16} color={colors.lavender} />
                        <Text style={styles.qualLabel}>ტესტები და პრაქტიკა</Text>
                      </View>
                      <Text style={styles.qualValue}>ჩართულია</Text>
                    </View>

                    <View style={[styles.qualRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                      <View style={styles.qualLeft}>
                        <Star size={16} color={colors.amber} fill={colors.amber} />
                        <Text style={styles.qualLabel}>საშუალო შეფასება</Text>
                      </View>
                      <Text style={styles.qualValue}>
                        {instructor.averageRating > 0
                          ? `${instructor.averageRating.toFixed(1)} / 5.0`
                          : '5.0 / 5.0'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* 6. TAB: EDUCATION & EXPERIENCE */}
            {activeTab === 'experience' && (
              <View style={styles.sectionStack}>
                {/* Education Card */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View
                      style={[
                        styles.cardHeaderIcon,
                        { backgroundColor: colors.violetLight },
                      ]}
                    >
                      <GraduationCap size={19} color={colors.violet} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardHeaderTitle}>
                        განათლება და აკადემიური ხარისხი
                      </Text>
                      <Text style={styles.cardHeaderSub}>
                        დიპლომები, უნივერსიტეტები და კვალიფიკაცია
                      </Text>
                    </View>
                  </View>

                  <View style={styles.highlightBoxViolet}>
                    <Text style={styles.highlightTitle}>{educationText}</Text>
                    <Text style={styles.highlightSub}>
                      მყარი აკადემიური ბაზა თანამედროვე ტექნოლოგიებისა და ეფექტური
                      სწავლების მეთოდების მიმართულებით.
                    </Text>
                  </View>
                </View>

                {/* Experience Card */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View
                      style={[
                        styles.cardHeaderIcon,
                        { backgroundColor: colors.emeraldBg },
                      ]}
                    >
                      <Briefcase size={18} color={colors.emerald} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardHeaderTitle}>
                        პროფესიული გამოცდილება
                      </Text>
                      <Text style={styles.cardHeaderSub}>
                        ინდუსტრიული როლები, ლიდერობა და მენტორინგი
                      </Text>
                    </View>
                  </View>

                  <View style={styles.highlightBoxEmerald}>
                    <Text style={styles.highlightTitle}>{experienceText}</Text>
                    <Text style={styles.highlightSub}>
                      მასშტაბური ციფრული პროდუქტების შექმნისა და სტუდენტების კარიერული
                      განვითარების პრაქტიკული გამოცდილება.
                    </Text>
                  </View>
                </View>

                {/* UnarAi Quality Guarantee Banner */}
                <LinearGradient
                  colors={['#0B0719', '#1D1147']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.guaranteeBanner}
                >
                  <View style={styles.guaranteeIconWrap}>
                    <Sparkles size={18} color="#FBBF24" />
                  </View>
                  <Text style={styles.guaranteeTitle}>
                    UnarAi-ს ოფიციალური ინსტრუქტორი
                  </Text>
                  <Text style={styles.guaranteeDesc}>
                    ვერიფიცირებული ინსტრუქტორების ყველა ლექცია აკმაყოფილებს UnarAi-ს
                    ხარისხის სტანდარტებს, მაღალი გარჩევადობის სტრიმინგსა და სასწავლო
                    პროგრამის შემოწმებას.
                  </Text>
                </LinearGradient>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 28,
      gap: 10,
    },
    loadingOrb: {
      width: 68,
      height: 68,
      borderRadius: 34,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    loadingTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    loadingSub: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
    },
    errorIconWrap: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.dangerBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    errorTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    errorText: {
      color: colors.textSecondary,
      fontSize: 13.5,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 300,
    },
    retryBtn: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.violet,
      paddingHorizontal: 20,
      paddingVertical: 11,
      borderRadius: 999,
    },
    retryBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    scroll: {
      paddingBottom: 48,
    },
    hero: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 42,
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
    },
    glowTopRight: {
      position: 'absolute',
      top: -60,
      right: -60,
      width: 210,
      height: 210,
      borderRadius: 105,
      backgroundColor: 'rgba(139, 92, 246, 0.28)',
    },
    glowBottomLeft: {
      position: 'absolute',
      bottom: -70,
      left: -50,
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
    },
    heroTopRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    verifiedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(52, 211, 153, 0.35)',
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
    },
    verifiedBadgeText: {
      color: '#A7F3D0',
      fontSize: 11.5,
      fontWeight: '700',
    },
    shareIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarContainer: {
      position: 'relative',
      marginBottom: 14,
    },
    avatarRing: {
      width: 104,
      height: 104,
      borderRadius: 52,
      padding: 3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarInnerBorder: {
      width: '100%',
      height: '100%',
      borderRadius: 49,
      backgroundColor: '#0B0719',
      padding: 3,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatar: {
      width: '100%',
      height: '100%',
      borderRadius: 46,
    },
    avatarFallback: {
      width: '100%',
      height: '100%',
      borderRadius: 46,
      backgroundColor: 'rgba(16, 185, 129, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    activeCheckBadge: {
      position: 'absolute',
      bottom: 2,
      right: 2,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: '#0B0719',
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: {
      color: '#FFFFFF',
      fontSize: 23,
      fontWeight: '900',
      textAlign: 'center',
      letterSpacing: -0.3,
    },
    headline: {
      color: '#CBD5E1',
      fontSize: 13.5,
      textAlign: 'center',
      lineHeight: 20,
      marginTop: 5,
      paddingHorizontal: 12,
    },
    metaChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
      marginTop: 12,
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.09)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    metaChipText: {
      color: '#CBD5E1',
      fontSize: 11.5,
      fontWeight: '600',
    },
    metaChipLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(16, 185, 129, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(52, 211, 153, 0.3)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    metaChipLinkText: {
      color: '#6EE7B7',
      fontSize: 11.5,
      fontWeight: '700',
    },
    heroActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 18,
      width: '100%',
    },
    primaryCtaWrap: {
      flex: 1,
      borderRadius: 14,
      overflow: 'hidden',
    },
    primaryCta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    primaryCtaText: {
      color: '#FFFFFF',
      fontSize: 13.5,
      fontWeight: '800',
    },
    secondaryCta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 14,
      backgroundColor: 'rgba(255,255,255,0.1)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.18)',
    },
    secondaryCtaText: {
      color: '#F8FAFC',
      fontSize: 13.5,
      fontWeight: '700',
    },
    contentWrap: {
      paddingHorizontal: 16,
      marginTop: -24,
      gap: 14,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    statCard: {
      width: '48.4%',
      flexGrow: 1,
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 6,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.25 : 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    statIconBox: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statValue: {
      fontSize: 22,
      fontWeight: '900',
      color: colors.textPrimary,
      letterSpacing: -0.4,
    },
    statLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    summaryStrip: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    summaryItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    summaryText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    tabsBar: {
      flexDirection: 'row',
      backgroundColor: colors.mutedBg,
      borderRadius: 14,
      padding: 4,
      gap: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tabPill: {
      flex: 1,
      paddingVertical: 9,
      paddingHorizontal: 6,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabPillActive: {
      backgroundColor: colors.card,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    tabText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textMuted,
    },
    tabTextActive: {
      color: colors.violet,
      fontWeight: '800',
    },
    sectionStack: {
      gap: 14,
    },
    filterRow: {
      gap: 8,
      paddingVertical: 2,
    },
    filterChip: {
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.violet,
      borderColor: colors.violet,
    },
    filterChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    filterChipTextActive: {
      color: '#FFFFFF',
    },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 28,
      alignItems: 'center',
      gap: 8,
    },
    emptyIconBox: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 15.5,
      fontWeight: '800',
      color: colors.textPrimary,
      textAlign: 'center',
    },
    emptySub: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 19,
    },
    courseCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.25 : 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    courseThumbWrap: {
      height: 168,
      position: 'relative',
      backgroundColor: '#151029',
    },
    courseThumb: {
      width: '100%',
      height: '100%',
      resizeMode: 'cover',
    },
    courseThumbFallback: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbTopRow: {
      position: 'absolute',
      top: 12,
      left: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    thumbBadgesLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 1,
    },
    categoryBadge: {
      backgroundColor: 'rgba(108, 43, 255, 0.92)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      maxWidth: 130,
    },
    categoryBadgeText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },
    levelBadge: {
      backgroundColor: 'rgba(15, 23, 42, 0.72)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.18)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    levelBadgeText: {
      color: '#F8FAFC',
      fontSize: 11,
      fontWeight: '700',
    },
    priceBadge: {
      backgroundColor: 'rgba(11, 7, 25, 0.85)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.2)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    priceBadgeFree: {
      backgroundColor: 'rgba(16, 185, 129, 0.92)',
      borderColor: 'rgba(167, 243, 208, 0.45)',
    },
    priceBadgeText: {
      color: '#FFFFFF',
      fontSize: 11.5,
      fontWeight: '900',
    },
    durationBadge: {
      position: 'absolute',
      bottom: 10,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(11, 7, 25, 0.78)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
    },
    durationBadgeText: {
      color: '#F8FAFC',
      fontSize: 11,
      fontWeight: '700',
    },
    courseBody: {
      padding: 15,
      gap: 6,
    },
    courseTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
      lineHeight: 22,
    },
    courseDesc: {
      fontSize: 12.5,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    courseFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    courseStatsInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    courseStatChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    courseStatValue: {
      fontSize: 12.5,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    courseStatMuted: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    viewCoursePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: colors.violetLight,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
    },
    viewCourseText: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.violet,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 14,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    cardHeaderIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardHeaderTitle: {
      fontSize: 15.5,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    cardHeaderSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 1,
    },
    bodyText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    quoteBox: {
      backgroundColor: colors.mutedBg,
      borderLeftWidth: 3.5,
      borderLeftColor: colors.violet,
      borderRadius: 12,
      padding: 14,
    },
    quoteText: {
      fontSize: 13,
      fontStyle: 'italic',
      color: colors.textPrimary,
      lineHeight: 20,
    },
    methodList: {
      gap: 12,
    },
    methodItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    methodTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: 2,
    },
    methodDesc: {
      fontSize: 12.5,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    qualList: {
      gap: 2,
    },
    qualRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    qualLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    qualLabel: {
      fontSize: 13,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    qualValue: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    highlightBoxViolet: {
      backgroundColor: colors.violetLight,
      borderRadius: 14,
      padding: 14,
      gap: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(139, 92, 246, 0.25)' : 'rgba(108, 43, 255, 0.14)',
    },
    highlightBoxEmerald: {
      backgroundColor: colors.emeraldBg,
      borderRadius: 14,
      padding: 14,
      gap: 6,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(52, 211, 153, 0.25)' : 'rgba(16, 185, 129, 0.16)',
    },
    highlightTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textPrimary,
      lineHeight: 20,
    },
    highlightSub: {
      fontSize: 12.5,
      color: colors.textSecondary,
      lineHeight: 19,
    },
    guaranteeBanner: {
      borderRadius: 20,
      padding: 18,
      gap: 8,
      borderWidth: 1,
      borderColor: 'rgba(139, 92, 246, 0.35)',
    },
    guaranteeIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: 'rgba(255,255,255,0.1)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    guaranteeTitle: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
    },
    guaranteeDesc: {
      color: '#CBD5E1',
      fontSize: 12.5,
      lineHeight: 19,
    },
    tabsScroll: {
      flexGrow: 0,
    },
    tabsScrollContent: {
      flexDirection: 'row',
      backgroundColor: colors.mutedBg,
      borderRadius: 14,
      padding: 4,
      gap: 4,
      borderWidth: 1,
      borderColor: colors.border,
      minWidth: '100%',
    },
    reviewSummaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    reviewScoreBox: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 88,
      gap: 4,
    },
    reviewBigScore: {
      fontSize: 32,
      fontWeight: '900',
      color: colors.textPrimary,
      letterSpacing: -0.6,
    },
    starsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    reviewTotalSub: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      textAlign: 'center',
    },
    reviewSummaryDivider: {
      width: 1,
      height: 62,
      backgroundColor: colors.border,
    },
    reviewSummaryTitle: {
      fontSize: 14.5,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    reviewSummaryDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    starPickerWrap: {
      alignItems: 'center',
      gap: 8,
      paddingVertical: 6,
      backgroundColor: colors.mutedBg,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    starPickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    starTapBtn: {
      padding: 4,
    },
    ratingLabelText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: colors.amber,
    },
    reviewInput: {
      minHeight: 96,
      backgroundColor: colors.mutedBg,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      fontSize: 13.5,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    submitReviewBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.violet,
      borderRadius: 14,
      paddingVertical: 13,
      paddingHorizontal: 16,
    },
    submitReviewBtnDisabled: {
      opacity: 0.45,
    },
    submitReviewBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
    lockedReviewCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(139, 92, 246, 0.35)' : 'rgba(108, 43, 255, 0.2)',
      padding: 16,
    },
    lockedIconBox: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockedTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textPrimary,
      lineHeight: 20,
    },
    lockedDesc: {
      fontSize: 12.5,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    lockedActionBtn: {
      alignSelf: 'flex-start',
      marginTop: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.violetLight,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
    },
    lockedActionText: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.violet,
    },
    reviewItemCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 10,
    },
    reviewItemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    reviewerAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
    },
    reviewerAvatarFallback: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reviewerName: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    reviewerMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 2,
    },
    gradPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.emeraldBg,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
    },
    gradPillText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: colors.emerald,
    },
    reviewDateText: {
      fontSize: 11,
      color: colors.textMuted,
    },
    reviewStarPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.amberBg,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    reviewStarPillText: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.amber,
    },
    reviewCommentText: {
      fontSize: 13.5,
      color: colors.textSecondary,
      lineHeight: 20,
    },
  });
