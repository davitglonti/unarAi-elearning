import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  BookOpen,
  Check,
  Clock,
  Compass,
  Flame,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Users,
  X,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';
import type { CareerTrackSummary, CourseItem } from '@/src/types/api';

const LEVEL_OPTIONS = [
  { value: '', label: 'ყველა დონე' },
  { value: 'Beginner', label: 'დამწყები' },
  { value: 'Intermediate', label: 'საშუალო' },
  { value: 'Advanced', label: 'გაღრმავებული' },
] as const;

const LEVEL_LABELS: Record<string, string> = {
  Beginner: 'დამწყები',
  Intermediate: 'საშუალო',
  Advanced: 'გაღრმავებული',
};

const PRICE_PRESETS = [
  { value: 'all', label: 'ყველა ფასი', min: null as number | null, max: null as number | null },
  { value: 'free', label: 'უფასო (0 ₾)', min: 0, max: 0 },
  { value: 'under200', label: '200 ₾-მდე', min: 0, max: 200 },
  { value: '200to400', label: '200 ₾ – 400 ₾', min: 200, max: 400 },
  { value: 'over400', label: '400 ₾ და მეტი', min: 400, max: null as number | null },
] as const;

const RATING_OPTIONS = [
  { value: 0, label: 'ყველა შეფასება' },
  { value: 4.5, label: '4.5 ★ და მეტი' },
  { value: 4.0, label: '4.0 ★ და მეტი' },
  { value: 3.5, label: '3.5 ★ და მეტი' },
] as const;

const DURATION_OPTIONS = [
  { value: '', label: 'ნებისმიერი' },
  { value: 'short', label: 'მოკლე (5 სთ-მდე)' },
  { value: 'medium', label: 'საშუალო (5–20 სთ)' },
  { value: 'long', label: 'ვრცელი (20+ სთ)' },
] as const;

const SORT_OPTIONS = [
  { value: 'popular', label: 'პოპულარობით' },
  { value: 'newest', label: 'უახლესი' },
  { value: 'rating', label: 'მაღალი რეიტინგით' },
  { value: 'price_asc', label: 'ფასი: დაბლიდან' },
  { value: 'price_desc', label: 'ფასი: მაღლიდან' },
  { value: 'duration_asc', label: 'ხანგრძლივობა: მოკლიდან' },
] as const;

type PricePresetKey = (typeof PRICE_PRESETS)[number]['value'] | 'custom';

function formatDurationShort(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '';
  if (totalMinutes < 60) return `${totalMinutes} წთ`;
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hrs} სთ ${mins} წთ` : `${hrs} სთ`;
}

export default function ExploreScreen() {
  const router = useRouter();
  const { palette: colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  // Search & Filter states (matching website catalog)
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLevel, setSelectedLevel] = useState('');
  const [pricePreset, setPricePreset] = useState<PricePresetKey>('all');
  const [customMinPrice, setCustomMinPrice] = useState('');
  const [customMaxPrice, setCustomMaxPrice] = useState('');
  const [debouncedMinPrice, setDebouncedMinPrice] = useState<number | null>(null);
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number>(0);
  const [duration, setDuration] = useState('');
  const [popularOnly, setPopularOnly] = useState(false);
  const [sortBy, setSortBy] = useState('popular');

  // Modals
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [sortModalOpen, setSortModalOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const computeBounds = () => {
      if (pricePreset === 'custom') {
        const minVal =
          customMinPrice.trim() !== '' && !Number.isNaN(Number(customMinPrice))
            ? Number(customMinPrice)
            : null;
        const maxVal =
          customMaxPrice.trim() !== '' && !Number.isNaN(Number(customMaxPrice))
            ? Number(customMaxPrice)
            : null;
        setDebouncedMinPrice(minVal);
        setDebouncedMaxPrice(maxVal);
      } else {
        const preset = PRICE_PRESETS.find((p) => p.value === pricePreset) || PRICE_PRESETS[0];
        setDebouncedMinPrice(preset.min);
        setDebouncedMaxPrice(preset.max);
      }
    };

    if (pricePreset === 'custom') {
      const timer = setTimeout(computeBounds, 300);
      return () => clearTimeout(timer);
    }
    computeBounds();
  }, [pricePreset, customMinPrice, customMaxPrice]);

  const categoriesQuery = useQuery({
    queryKey: ['catalog-categories'],
    queryFn: () => api.courses.getCategories(),
    staleTime: 5 * 60 * 1000,
  });

  const coursesQuery = useQuery({
    queryKey: [
      'courses',
      debouncedSearch,
      selectedCategory,
      selectedLevel,
      debouncedMinPrice,
      debouncedMaxPrice,
      minRating,
      duration,
      popularOnly,
      sortBy,
    ],
    queryFn: () =>
      api.courses.getAll({
        search: debouncedSearch || undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        level: selectedLevel || undefined,
        minPrice: debouncedMinPrice,
        maxPrice: debouncedMaxPrice,
        minRating: minRating > 0 ? minRating : undefined,
        duration: duration || undefined,
        popularOnly: popularOnly || undefined,
        sortBy,
        pageSize: 60,
      }),
  });

  const tracksQuery = useQuery({
    queryKey: ['career-tracks'],
    queryFn: () => api.tracks.getAll(),
  });

  const courses = coursesQuery.data || [];
  const tracks = tracksQuery.data || [];

  const categories = useMemo(() => {
    const apiCats = categoriesQuery.data || [];
    if (apiCats.length > 0) {
      return apiCats;
    }
    const unique = new Set<string>();
    courses.forEach((c) => {
      if (c.categoryName) unique.add(c.categoryName);
    });
    return Array.from(unique).map((name) => ({ id: name, name, coursesCount: null }));
  }, [categoriesQuery.data, courses]);

  const handlePricePresetChange = (next: PricePresetKey) => {
    setPricePreset(next);
    if (next !== 'custom') {
      setCustomMinPrice('');
      setCustomMaxPrice('');
    }
  };

  const handleCustomMinChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setCustomMinPrice(cleaned);
    setPricePreset(cleaned || customMaxPrice ? 'custom' : 'all');
  };

  const handleCustomMaxChange = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '');
    setCustomMaxPrice(cleaned);
    setPricePreset(customMinPrice || cleaned ? 'custom' : 'all');
  };

  const handleResetAllFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedCategory('All');
    setSelectedLevel('');
    setPricePreset('all');
    setCustomMinPrice('');
    setCustomMaxPrice('');
    setMinRating(0);
    setDuration('');
    setPopularOnly(false);
    setSortBy('popular');
  };

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (selectedCategory !== 'All') {
      chips.push({
        key: 'category',
        label: selectedCategory,
        onRemove: () => setSelectedCategory('All'),
      });
    }
    if (selectedLevel) {
      chips.push({
        key: 'level',
        label: LEVEL_LABELS[selectedLevel] || selectedLevel,
        onRemove: () => setSelectedLevel(''),
      });
    }
    if (pricePreset !== 'all') {
      const presetObj = PRICE_PRESETS.find((p) => p.value === pricePreset);
      const priceLabel =
        pricePreset === 'custom'
          ? `${customMinPrice || '0'}₾ – ${customMaxPrice || '∞'}₾`
          : presetObj?.label || '';
      chips.push({
        key: 'price',
        label: priceLabel,
        onRemove: () => handlePricePresetChange('all'),
      });
    }
    if (minRating > 0) {
      chips.push({
        key: 'rating',
        label: `${minRating}★+`,
        onRemove: () => setMinRating(0),
      });
    }
    if (duration) {
      const durObj = DURATION_OPTIONS.find((d) => d.value === duration);
      chips.push({
        key: 'duration',
        label: durObj?.label || duration,
        onRemove: () => setDuration(''),
      });
    }
    if (popularOnly) {
      chips.push({
        key: 'popular',
        label: 'ბესტსელერები',
        onRemove: () => setPopularOnly(false),
      });
    }
    return chips;
  }, [
    selectedCategory,
    selectedLevel,
    pricePreset,
    customMinPrice,
    customMaxPrice,
    minRating,
    duration,
    popularOnly,
  ]);

  const activeFilterCount = activeFilterChips.length;
  const currentSortLabel =
    SORT_OPTIONS.find((o) => o.value === sortBy)?.label || 'პოპულარობით';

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
    const durationLabel = formatDurationShort(item.totalDurationMinutes);

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }]}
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
              <BookOpen size={24} color="#FFFFFF" />
            </LinearGradient>
          )}
          {item.isPopular && (
            <View style={styles.popularBadge}>
              <Text style={styles.popularText}>ბესტსელერი</Text>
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

          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.instructor} numberOfLines={1}>
            {item.instructorName}
          </Text>

          <View style={styles.metaStats}>
            {durationLabel ? (
              <View style={styles.metaItem}>
                <Clock size={11} color={colors.textMuted} />
                <Text style={styles.metaText}>{durationLabel}</Text>
              </View>
            ) : null}
            {item.studentsCount > 0 && (
              <View style={styles.metaItem}>
                <Users size={11} color={colors.textMuted} />
                <Text style={styles.metaText}>{item.studentsCount}</Text>
              </View>
            )}
          </View>

          <View style={styles.bottomRow}>
            <Text style={styles.level}>
              {LEVEL_LABELS[item.level] || item.level}
            </Text>
            <View
              style={[
                styles.actionPill,
                item.hasAccess && { backgroundColor: colors.emeraldBg },
                !item.hasAccess && isFree && { backgroundColor: colors.emeraldBg },
              ]}
            >
              <Text
                style={[
                  styles.actionPillText,
                  (item.hasAccess || isFree) && { color: colors.emerald },
                ]}
              >
                {item.hasAccess ? 'გახსნა' : isFree ? 'უფასო' : `₾${item.price}`}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchWrap}>
          <Search size={18} color={colors.violet} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="მოძებნე კურსი, ლექტორი ან ტექნოლოგია..."
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={8}
              style={styles.clearSearchBtn}
            >
              <X size={15} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Filter & Sort Controls Bar */}
      <View style={styles.controlsBar}>
        <Pressable
          style={({ pressed }) => [
            styles.controlBtn,
            activeFilterCount > 0 && styles.controlBtnActive,
            pressed && { opacity: 0.85 },
          ]}
          onPress={() => setFilterModalOpen(true)}
        >
          <SlidersHorizontal
            size={14}
            color={activeFilterCount > 0 ? colors.white : colors.violet}
          />
          <Text
            style={[
              styles.controlBtnText,
              activeFilterCount > 0 && styles.controlBtnTextActive,
            ]}
          >
            ფილტრები
          </Text>
          {activeFilterCount > 0 && (
            <View style={styles.filterCountBadge}>
              <Text style={styles.filterCountText}>{activeFilterCount}</Text>
            </View>
          )}
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.sortBtn, pressed && { opacity: 0.85 }]}
          onPress={() => setSortModalOpen(true)}
        >
          <ArrowUpDown size={13} color={colors.violet} />
          <Text style={styles.sortBtnText} numberOfLines={1}>
            {currentSortLabel}
          </Text>
        </Pressable>

        <Text style={styles.resultCountText}>
          {coursesQuery.isLoading ? '...' : `${courses.length} კურსი`}
        </Text>
      </View>

      <FlatList
        data={courses}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={coursesQuery.isRefetching}
            onRefresh={() => {
              void coursesQuery.refetch();
              void tracksQuery.refetch();
              void categoriesQuery.refetch();
            }}
            tintColor={colors.violet}
            colors={[colors.violet]}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Active Filter Chips */}
            {activeFilterChips.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.activeChipsScroll}
              >
                {activeFilterChips.map((chip) => (
                  <Pressable
                    key={chip.key}
                    style={styles.activeChip}
                    onPress={chip.onRemove}
                  >
                    <Text style={styles.activeChipText}>{chip.label}</Text>
                    <X size={12} color={colors.violet} />
                  </Pressable>
                ))}
                <Pressable
                  style={styles.resetChip}
                  onPress={handleResetAllFilters}
                >
                  <RotateCcw size={11} color={colors.textSecondary} />
                  <Text style={styles.resetChipText}>გასუფთავება</Text>
                </Pressable>
              </ScrollView>
            )}

            {/* Career Tracks Horizontal Rail (shown when no search/filters active) */}
            {tracks.length > 0 && !search.trim() && activeFilterCount === 0 && (
              <View style={styles.tracksBlock}>
                <View style={styles.tracksHeader}>
                  <Compass size={16} color={colors.violet} />
                  <Text style={styles.tracksTitle}>კარიერული ტრეკები</Text>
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

            {/* Category Quick Filter Pills */}
            {categories.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.catsScroll}
              >
                <Pressable
                  style={[
                    styles.catChip,
                    selectedCategory === 'All' && styles.catChipActive,
                  ]}
                  onPress={() => setSelectedCategory('All')}
                >
                  <Text
                    style={[
                      styles.catText,
                      selectedCategory === 'All' && styles.catTextActive,
                    ]}
                  >
                    ყველა
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = selectedCategory === cat.name;
                  return (
                    <Pressable
                      key={cat.id || cat.name}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setSelectedCategory(cat.name)}
                    >
                      <Text style={[styles.catText, active && styles.catTextActive]}>
                        {cat.name}
                      </Text>
                      {cat.coursesCount !== null && cat.coursesCount !== undefined && (
                        <View
                          style={[
                            styles.catCountPill,
                            active && styles.catCountPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.catCountText,
                              active && styles.catCountTextActive,
                            ]}
                          >
                            {cat.coursesCount}
                          </Text>
                        </View>
                      )}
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
              style={{ marginTop: 44 }}
            />
          ) : (
            <View style={styles.emptyBox}>
              <BookOpen size={30} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>კურსები ვერ მოიძებნა</Text>
              <Text style={styles.emptySub}>
                სცადეთ ფილტრების შეცვლა ან ძიების გასუფთავება.
              </Text>
              {(activeFilterCount > 0 || search.trim().length > 0) && (
                <Pressable
                  style={styles.emptyResetBtn}
                  onPress={handleResetAllFilters}
                >
                  <RotateCcw size={14} color="#FFFFFF" />
                  <Text style={styles.emptyResetBtnText}>
                    ფილტრების გასუფთავება
                  </Text>
                </Pressable>
              )}
            </View>
          )
        }
      />

      {/* Full Filter Bottom Sheet Modal */}
      <Modal
        visible={filterModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setFilterModalOpen(false)}
          />
          <View style={styles.sheetContainer}>
            <View style={styles.sheetHandle} />

            {/* Sheet Header */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <SlidersHorizontal size={18} color={colors.violet} />
                <Text style={styles.sheetTitle}>ფილტრები</Text>
                {activeFilterCount > 0 && (
                  <View style={styles.sheetCountBadge}>
                    <Text style={styles.sheetCountText}>{activeFilterCount}</Text>
                  </View>
                )}
              </View>
              <View style={styles.sheetHeaderActions}>
                {activeFilterCount > 0 && (
                  <Pressable
                    style={styles.sheetResetLink}
                    onPress={handleResetAllFilters}
                  >
                    <Text style={styles.sheetResetLinkText}>გასუფთავება</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.sheetCloseBtn}
                  onPress={() => setFilterModalOpen(false)}
                >
                  <X size={18} color={colors.textPrimary} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScroll}
            >
              {/* 1. Category */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>კატეგორია</Text>
                <View style={styles.pillWrapGrid}>
                  <Pressable
                    style={[
                      styles.sheetOptionChip,
                      selectedCategory === 'All' && styles.sheetOptionChipActive,
                    ]}
                    onPress={() => setSelectedCategory('All')}
                  >
                    <Text
                      style={[
                        styles.sheetOptionText,
                        selectedCategory === 'All' && styles.sheetOptionTextActive,
                      ]}
                    >
                      ყველა კატეგორია
                    </Text>
                  </Pressable>
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.name;
                    return (
                      <Pressable
                        key={cat.id || cat.name}
                        style={[
                          styles.sheetOptionChip,
                          active && styles.sheetOptionChipActive,
                        ]}
                        onPress={() => setSelectedCategory(cat.name)}
                      >
                        <Text
                          style={[
                            styles.sheetOptionText,
                            active && styles.sheetOptionTextActive,
                          ]}
                        >
                          {cat.name}
                          {cat.coursesCount !== null && cat.coursesCount !== undefined
                            ? ` (${cat.coursesCount})`
                            : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 2. Difficulty Level */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>სირთულის დონე</Text>
                <View style={styles.twoColGrid}>
                  {LEVEL_OPTIONS.map((lvl) => {
                    const active = selectedLevel === lvl.value;
                    return (
                      <Pressable
                        key={lvl.value || 'all'}
                        style={[
                          styles.gridOptionBtn,
                          active && styles.gridOptionBtnActive,
                        ]}
                        onPress={() => setSelectedLevel(lvl.value)}
                      >
                        <Text
                          style={[
                            styles.gridOptionText,
                            active && styles.gridOptionTextActive,
                          ]}
                        >
                          {lvl.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 3. Price Presets + Custom Min/Max */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>ფასი</Text>
                <View style={styles.pillWrapGrid}>
                  {PRICE_PRESETS.map((p) => {
                    const active = pricePreset === p.value;
                    return (
                      <Pressable
                        key={p.value}
                        style={[
                          styles.sheetOptionChip,
                          active && styles.sheetOptionChipActive,
                        ]}
                        onPress={() => handlePricePresetChange(p.value)}
                      >
                        <Text
                          style={[
                            styles.sheetOptionText,
                            active && styles.sheetOptionTextActive,
                          ]}
                        >
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.customPriceRow}>
                  <View style={styles.priceInputBox}>
                    <Text style={styles.priceInputLabel}>მინ. (₾)</Text>
                    <TextInput
                      style={styles.priceInput}
                      value={customMinPrice}
                      onChangeText={handleCustomMinChange}
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.priceInputBox}>
                    <Text style={styles.priceInputLabel}>მაქს. (₾)</Text>
                    <TextInput
                      style={styles.priceInput}
                      value={customMaxPrice}
                      onChangeText={handleCustomMaxChange}
                      placeholder="500"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                    />
                  </View>
                </View>
              </View>

              {/* 4. Minimum Rating */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>რეიტინგი</Text>
                <View style={styles.twoColGrid}>
                  {RATING_OPTIONS.map((r) => {
                    const active = minRating === r.value;
                    return (
                      <Pressable
                        key={String(r.value)}
                        style={[
                          styles.gridOptionBtn,
                          active && styles.gridOptionBtnActive,
                        ]}
                        onPress={() => setMinRating(r.value)}
                      >
                        <View style={styles.inlineOptionRow}>
                          {r.value > 0 && (
                            <Star
                              size={12}
                              color={active ? '#FFFFFF' : colors.amber}
                              fill={active ? '#FFFFFF' : colors.amber}
                            />
                          )}
                          <Text
                            style={[
                              styles.gridOptionText,
                              active && styles.gridOptionTextActive,
                            ]}
                          >
                            {r.label}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 5. Duration */}
              <View style={styles.filterSection}>
                <Text style={styles.filterSectionTitle}>ხანგრძლივობა</Text>
                <View style={styles.twoColGrid}>
                  {DURATION_OPTIONS.map((d) => {
                    const active = duration === d.value;
                    return (
                      <Pressable
                        key={d.value || 'any'}
                        style={[
                          styles.gridOptionBtn,
                          active && styles.gridOptionBtnActive,
                        ]}
                        onPress={() => setDuration(d.value)}
                      >
                        <Text
                          style={[
                            styles.gridOptionText,
                            active && styles.gridOptionTextActive,
                          ]}
                        >
                          {d.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* 6. Bestsellers Toggle */}
              <View style={styles.toggleRowCard}>
                <View style={styles.toggleRowLeft}>
                  <Flame size={18} color={colors.amber} />
                  <View>
                    <Text style={styles.toggleRowTitle}>მხოლოდ ბესტსელერები</Text>
                    <Text style={styles.toggleRowSub}>
                      მხოლოდ ყველაზე პოპულარული კურსები
                    </Text>
                  </View>
                </View>
                <Switch
                  value={popularOnly}
                  onValueChange={setPopularOnly}
                  trackColor={{ false: colors.border, true: colors.violet }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </ScrollView>

            {/* Sticky Sheet Footer */}
            <View style={styles.sheetFooter}>
              <Pressable
                style={({ pressed }) => [
                  styles.applyBtn,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => setFilterModalOpen(false)}
              >
                <Text style={styles.applyBtnText}>
                  {coursesQuery.isFetching
                    ? 'იტვირთება...'
                    : `შედეგების ნახვა (${courses.length})`}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Sort Bottom Sheet Modal */}
      <Modal
        visible={sortModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSortModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setSortModalOpen(false)}
          />
          <View style={styles.sortSheetContainer}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <ArrowUpDown size={17} color={colors.violet} />
                <Text style={styles.sheetTitle}>დალაგება</Text>
              </View>
              <Pressable
                style={styles.sheetCloseBtn}
                onPress={() => setSortModalOpen(false)}
              >
                <X size={18} color={colors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.sortList}>
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    style={[styles.sortOptionRow, active && styles.sortOptionRowActive]}
                    onPress={() => {
                      setSortBy(opt.value);
                      setSortModalOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.sortOptionText,
                        active && styles.sortOptionTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {active && <Check size={17} color={colors.violet} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (colors: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    searchRow: {
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 8,
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.card,
      paddingHorizontal: 14,
      height: 46,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: { flex: 1, fontSize: 14, color: colors.textPrimary },
    clearSearchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.mutedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    controlsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    controlBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
    },
    controlBtnActive: {
      backgroundColor: colors.violet,
      borderColor: colors.violet,
    },
    controlBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    controlBtnTextActive: {
      color: '#FFFFFF',
    },
    filterCountBadge: {
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: 'rgba(255,255,255,0.25)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 5,
    },
    filterCountText: {
      color: '#FFFFFF',
      fontSize: 10.5,
      fontWeight: '900',
    },
    sortBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 12,
      maxWidth: 165,
    },
    sortBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    resultCountText: {
      marginLeft: 'auto',
      fontSize: 12,
      fontWeight: '700',
      color: colors.textMuted,
    },
    activeChipsScroll: {
      gap: 8,
      paddingBottom: 10,
    },
    activeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.violetLight,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(139, 92, 246, 0.35)' : 'rgba(108, 43, 255, 0.2)',
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
    },
    activeChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.violet,
    },
    resetChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.mutedBg,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
    },
    resetChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    list: { paddingHorizontal: 16, paddingBottom: 112 },
    tracksBlock: { marginBottom: 14, marginTop: 2 },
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
      color: '#FFFFFF',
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
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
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
    catTextActive: { color: '#FFFFFF' },
    catCountPill: {
      backgroundColor: colors.mutedBg,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: 999,
    },
    catCountPillActive: {
      backgroundColor: 'rgba(255,255,255,0.22)',
    },
    catCountText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: colors.textMuted,
    },
    catCountTextActive: {
      color: '#FFFFFF',
    },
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
      shadowOpacity: isDark ? 0.25 : 0.04,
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
    actionPillText: { fontSize: 12, fontWeight: '800', color: colors.violet },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      paddingHorizontal: 24,
      gap: 8,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textPrimary,
      marginTop: 4,
    },
    emptySub: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 19,
    },
    emptyResetBtn: {
      marginTop: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: colors.violet,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 999,
    },
    emptyResetBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    // Bottom Sheets
    modalOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(11, 7, 25, 0.55)',
    },
    modalBackdrop: {
      flex: 1,
    },
    sheetContainer: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      maxHeight: '86%',
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    sortSheetContainer: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingBottom: 28,
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    sheetHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: 'center',
      marginTop: 10,
      marginBottom: 6,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderColor: colors.border,
    },
    sheetTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sheetTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    sheetCountBadge: {
      backgroundColor: colors.violet,
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    sheetCountText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '800',
    },
    sheetHeaderActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    sheetResetLink: {
      paddingVertical: 4,
      paddingHorizontal: 8,
    },
    sheetResetLinkText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.violet,
    },
    sheetCloseBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.mutedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetScroll: {
      padding: 18,
      gap: 22,
      paddingBottom: 24,
    },
    filterSection: {
      gap: 10,
    },
    filterSectionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: 0.2,
    },
    pillWrapGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    sheetOptionChip: {
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: 12,
      backgroundColor: colors.mutedBg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sheetOptionChipActive: {
      backgroundColor: colors.violet,
      borderColor: colors.violet,
    },
    sheetOptionText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    sheetOptionTextActive: {
      color: '#FFFFFF',
    },
    twoColGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    gridOptionBtn: {
      width: '48.6%',
      flexGrow: 1,
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.mutedBg,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gridOptionBtnActive: {
      backgroundColor: colors.violet,
      borderColor: colors.violet,
    },
    gridOptionText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.textSecondary,
      textAlign: 'center',
    },
    gridOptionTextActive: {
      color: '#FFFFFF',
    },
    inlineOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    customPriceRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    priceInputBox: {
      flex: 1,
      gap: 4,
    },
    priceInputLabel: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.textMuted,
    },
    priceInput: {
      height: 42,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.mutedBg,
      paddingHorizontal: 12,
      fontSize: 14,
      color: colors.textPrimary,
      fontWeight: '600',
    },
    toggleRowCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      backgroundColor: colors.mutedBg,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    toggleRowLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flex: 1,
    },
    toggleRowTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    toggleRowSub: {
      fontSize: 11.5,
      color: colors.textMuted,
      marginTop: 1,
    },
    sheetFooter: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 24,
      borderTopWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    applyBtn: {
      backgroundColor: colors.violet,
      borderRadius: 15,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    applyBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
    },
    sortList: {
      paddingHorizontal: 14,
      paddingTop: 10,
      gap: 4,
    },
    sortOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderRadius: 12,
    },
    sortOptionRowActive: {
      backgroundColor: colors.violetLight,
    },
    sortOptionText: {
      fontSize: 14.5,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    sortOptionTextActive: {
      fontWeight: '800',
      color: colors.violet,
    },
  });
