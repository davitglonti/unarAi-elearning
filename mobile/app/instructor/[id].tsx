import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Briefcase,
  ChevronRight,
  GraduationCap,
  Star,
  User,
  Users,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';

export default function InstructorProfileScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const router = useRouter();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const profileQuery = useQuery({
    queryKey: ['instructor-profile', id],
    queryFn: () => api.users.getInstructorPublicProfile(id),
    enabled: Boolean(id),
  });

  const instructor = profileQuery.data;
  const avatarUri = resolveBackendUrl(instructor?.avatarUrl);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: instructor?.fullName || name || 'ინსტრუქტორი' }} />

      {profileQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.violet} />
        </View>
      ) : profileQuery.isError || !instructor ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {(profileQuery.error as Error)?.message || 'ინსტრუქტორი ვერ მოიძებნა.'}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {/* Obsidian Hero */}
          <LinearGradient
            colors={['#0B0719', '#1E1148', '#4C1D95']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarFallback}>
                <User size={34} color="#6FFBBE" />
              </View>
            )}
            <Text style={styles.name}>{instructor.fullName}</Text>
            {instructor.headline ? (
              <Text style={styles.headline}>{instructor.headline}</Text>
            ) : null}

            <View style={styles.statsRow}>
              <View style={styles.statPill}>
                <BookOpen size={13} color="#6FFBBE" />
                <Text style={styles.statText}>{instructor.coursesCount} კურსი</Text>
              </View>
              <View style={styles.statPill}>
                <Users size={13} color="#C4B5FD" />
                <Text style={styles.statText}>{instructor.studentsCount} სტუდ.</Text>
              </View>
              <View style={styles.statPill}>
                <Star size={13} color="#FCD34D" fill="#FCD34D" />
                <Text style={styles.statText}>
                  {instructor.averageRating > 0
                    ? instructor.averageRating.toFixed(1)
                    : 'ახალი'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {instructor.bio ? (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>ბიოგრაფია</Text>
              <Text style={styles.bodyText}>{instructor.bio}</Text>
            </View>
          ) : null}

          {(instructor.education || instructor.experience) && (
            <View style={styles.card}>
              {instructor.education ? (
                <View style={styles.infoRow}>
                  <GraduationCap size={17} color={colors.violet} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>განათლება</Text>
                    <Text style={styles.bodyText}>{instructor.education}</Text>
                  </View>
                </View>
              ) : null}
              {instructor.experience ? (
                <View style={styles.infoRow}>
                  <Briefcase size={17} color={colors.emerald} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>გამოცდილება</Text>
                    <Text style={styles.bodyText}>{instructor.experience}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {/* Authored Courses */}
          <View style={{ gap: 10 }}>
            <Text style={styles.blockTitle}>
              ინსტრუქტორის კურსები ({instructor.authoredCourses?.length || 0})
            </Text>
            {(instructor.authoredCourses || []).map((course) => {
              const thumb = resolveBackendUrl(course.thumbnailUrl);
              return (
                <Pressable
                  key={course.id}
                  style={styles.courseCard}
                  onPress={() =>
                    router.push({
                      pathname: '/course/[id]',
                      params: { id: course.id, title: course.title },
                    } as never)
                  }
                >
                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumb} />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <BookOpen size={18} color={colors.violet} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.courseTitle} numberOfLines={2}>
                      {course.title}
                    </Text>
                    <Text style={styles.courseMeta}>
                      {course.categoryName || 'კურსი'} • {course.level}
                    </Text>
                  </View>
                  <ChevronRight size={17} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.surface },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    errorText: { color: colors.danger, fontSize: 14, textAlign: 'center' },
    scroll: { padding: 16, gap: 14, paddingBottom: 40 },
    hero: { borderRadius: 24, padding: 22, alignItems: 'center', gap: 8 },
    avatar: {
      width: 78,
      height: 78,
      borderRadius: 39,
      borderWidth: 2.5,
      borderColor: '#6FFBBE',
    },
    avatarFallback: {
      width: 78,
      height: 78,
      borderRadius: 39,
      backgroundColor: 'rgba(111, 251, 190, 0.14)',
      borderWidth: 2,
      borderColor: '#6FFBBE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: { color: '#FFFFFF', fontSize: 20, fontWeight: '900', textAlign: 'center' },
    headline: { color: '#CBD5E1', fontSize: 13, textAlign: 'center', lineHeight: 19 },
    statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 6 },
    statPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.12)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    statText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    card: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      gap: 12,
    },
    sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
    infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    infoLabel: { fontSize: 12, fontWeight: '800', color: colors.textMuted, marginBottom: 2 },
    bodyText: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 },
    blockTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary, marginTop: 4 },
    courseCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
    },
    thumb: { width: 64, height: 48, borderRadius: 10 },
    thumbFallback: {
      width: 64,
      height: 48,
      borderRadius: 10,
      backgroundColor: colors.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    courseTitle: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
    courseMeta: { fontSize: 11.5, color: colors.textMuted, marginTop: 3 },
  });
