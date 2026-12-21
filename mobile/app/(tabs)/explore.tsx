import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  Clock,
  Compass,
  Search,
  Star,
  Users,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import { colors } from '@/src/theme/colors';
import type { CareerTrackSummary, CourseItem } from '@/src/types/api';

export default function ExploreScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const coursesQuery = useQuery({
    queryKey: ['courses', debouncedSearch],
    queryFn: () =>
      api.courses.getAll({
        search: debouncedSearch || undefined,
        pageSize: 40,
      }),
  });

  const tracksQuery = useQuery({
    queryKey: ['career-tracks'],
    queryFn: () => api.tracks.getAll(),
  });

  const allCourses = coursesQuery.data || [];
  const tracks = tracksQuery.data || [];

  const categories = useMemo(() => {
    const unique = new Set<string>();
    allCourses.forEach((c) => {
      if (c.categoryName) unique.add(c.categoryName);
    });
    return ['All', ...Array.from(unique)];
  }, [allCourses]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'All') return allCourses;
    return allCourses.filter((c) => c.categoryName === selectedCategory);
  }, [allCourses, selectedCategory]);

  const handleOpenCourse = (course: CourseItem) => {
    router.push({
      pathname: '/course/[id]',
      params: { id: course.id, title: course.title },
    } as never);
  };

  const handleOpenTrack = (track: CareerTrackSummary) => {
    router.push({
      pathname: '/track/[slug]',
      params: { slug: track.slug, title: track.title },
    } as never);
  };

  const renderItem = ({ item }: { item: CourseItem }) => {
    const thumb = resolveBackendUrl(item.thumbnailUrl);
    const isFree = item.price === 0 || item.isOpenAccess;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: palette.card, borderColor: palette.border },
          pressed && { opacity: 0.94 },
        ]}
        onPress={() => handleOpenCourse(item)}
      >
        <View style={styles.thumbWrap}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
          ) : (
            <LinearGradient
              colors={['#1A0E3D', '#6C2BFF']}
              style={[styles.thumb, styles.thumbFallback]}
            >
              <BookOpen size={24} color={colors.white} />
            </LinearGradient>
          )}
          {item.isPopular && (
            <View style={styles.popularBadge}>
              <Text style={styles.popularText}>პოპულარული</Text>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.topRow}>
            <Text style={styles.category} numberOfLines={1}>
              {item.categoryName || 'კურსი'}
            </Text>
            {item.averageRating > 0 && (
              <View style={styles.ratingRow}>
                <Star size={12} color={colors.amber} fill={colors.amber} />
                <Text style={styles.ratingText}>
                  {item.averageRating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>

          <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={[styles.instructor, { color: palette.textSecondary }]} numberOfLines={1}>
            {item.instructorName}
          </Text>

          <View style={styles.metaStats}>
            {item.totalDurationMinutes > 0 && (
              <View style={styles.metaItem}>
                <Clock size={11} color={colors.textMuted} />
                <Text style={styles.metaText}>{item.totalDurationMinutes} წთ</Text>
              </View>
            )}
            {item.studentsCount > 0 && (
              <View style={styles.metaItem}>
                <Users size={11} color={colors.textMuted} />
                <Text style={styles.metaText}>{item.studentsCount}</Text>
              </View>
            )}
          </View>

          <View style={styles.bottomRow}>
            <Text style={styles.level}>{item.level}</Text>
            <View
              style={[
                styles.actionPill,
                item.hasAccess && { backgroundColor: colors.emeraldBg },
              ]}
            >
              <Text
                style={[
                  styles.actionPillText,
                  item.hasAccess && { color: colors.emerald },
                ]}
              >
                {item.hasAccess ? 'გახსნა' : isFree ? 'უფასო' : 'დეტალები'}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      <View
        style={[
          styles.searchWrap,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <Search size={18} color={palette.violet} />
        <TextInput
          style={[styles.searchInput, { color: palette.textPrimary }]}
          value={search}
          onChangeText={setSearch}
          placeholder="მოძებნე კურსი ან ტექნოლოგია..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
        />
      </View>

      <FlatList
        data={filteredCourses}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching}
            onRefresh={() => {
              coursesQuery.refetch();
              tracksQuery.refetch();
            }}
            tintColor={colors.violet}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Career Tracks Horizontal Rail */}
            {tracks.length > 0 && !search.trim() && (
              <View style={styles.tracksBlock}>
                <View style={styles.tracksHeader}>
                  <Compass size={16} color={palette.violet} />
                  <Text style={[styles.tracksTitle, { color: palette.textPrimary }]}>
                    კარიერული ტრეკები
                  </Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.tracksScroll}
                >
                  {tracks.map((track) => (
                    <Pressable
                      key={track.id}
                      onPress={() => handleOpenTrack(track)}
                      style={({ pressed }) => [pressed && { opacity: 0.92 }]}
                    >
                      <LinearGradient
                        colors={['#0B0719', '#25145B']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.trackCard}
                      >
                        <Text style={styles.trackRole} numberOfLines={1}>
                          {track.targetRole || track.level}
                        </Text>
                        <Text style={styles.trackName} numberOfLines={2}>
                          {track.title}
                        </Text>
                        <Text style={styles.trackMeta}>
                          {track.coursesCount} კურსი • {track.estimatedHours} სთ
                        </Text>
                        {track.isEnrolled && (
                          <View style={styles.trackProgressBar}>
                            <View
                              style={[
                                styles.trackProgressFill,
                                { width: `${Math.max(8, track.progressPercentage)}%` },
                              ]}
                            />
                          </View>
                        )}
                      </LinearGradient>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Category Filter Chips */}
            {categories.length > 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catsScroll}
              >
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setSelectedCategory(cat)}
                    >
                      <Text style={[styles.catText, active && styles.catTextActive]}>
                        {cat === 'All' ? 'ყველა' : cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        }
        ListEmptyComponent={
          coursesQuery.isLoading ? (
            <ActivityIndicator
              size="large"
              color={colors.violet}
              style={{ marginTop: 40 }}
            />
          ) : (
            <Text style={styles.empty}>კურსები ვერ მოიძებნა.</Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: colors.textPrimary },
  list: { paddingHorizontal: 16, paddingBottom: 112 },
  tracksBlock: { marginBottom: 14, marginTop: 4 },
  tracksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  tracksTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  tracksScroll: { gap: 10, paddingRight: 8 },
  trackCard: {
    width: 224,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.3)',
  },
  trackRole: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#6FFBBE',
    textTransform: 'uppercase',
    marginBottom: 5,
  },
  trackName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.white,
    lineHeight: 20,
    minHeight: 40,
  },
  trackMeta: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 8,
  },
  trackProgressBar: {
    height: 5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
    marginTop: 10,
  },
  trackProgressFill: {
    height: '100%',
    backgroundColor: '#6FFBBE',
    borderRadius: 99,
  },
  catsScroll: { paddingBottom: 12, gap: 8 },
  catChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catChipActive: {
    backgroundColor: colors.violet,
    borderColor: colors.violet,
  },
  catText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  catTextActive: { color: colors.white },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  thumbWrap: { position: 'relative' },
  thumb: { width: 118, height: 132, backgroundColor: colors.violetLight },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  popularBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(11,7,25,0.82)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  popularText: { color: '#FCD34D', fontSize: 9.5, fontWeight: '800' },
  body: { flex: 1, padding: 12, justifyContent: 'space-between' },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  category: { fontSize: 11, fontWeight: '700', color: colors.violet, flex: 1 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 2,
    lineHeight: 19,
  },
  instructor: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  metaStats: { flexDirection: 'row', gap: 10, marginTop: 4 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  level: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  actionPill: {
    backgroundColor: colors.violetLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  actionPillText: { fontSize: 12, fontWeight: '700', color: colors.violet },
  empty: {
    textAlign: 'center',
    marginTop: 40,
    fontSize: 14,
    color: colors.textSecondary,
  },
});
