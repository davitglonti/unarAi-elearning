export const LEVEL_OPTIONS = [
  { value: '', label: 'ყველა დონე' },
  { value: 'Beginner', label: 'დამწყები' },
  { value: 'Intermediate', label: 'საშუალო' },
  { value: 'Advanced', label: 'გაღრმავებული' }
];

export const PRICE_PRESETS = [
  { value: 'all', label: 'ყველა ფასი', min: null, max: null },
  { value: 'free', label: 'უფასო (0 ₾)', min: 0, max: 0 },
  { value: 'under200', label: '200 ₾-მდე', min: 0, max: 200 },
  { value: '200to400', label: '200 ₾ – 400 ₾', min: 200, max: 400 },
  { value: 'over400', label: '400 ₾ და მეტი', min: 400, max: null }
];

export const RATING_OPTIONS = [
  { value: 0, label: 'ყველა შეფასება' },
  { value: 4.5, label: '4.5 ★ და მეტი' },
  { value: 4.0, label: '4.0 ★ და მეტი' },
  { value: 3.5, label: '3.5 ★ და მეტი' }
];

export const DURATION_OPTIONS = [
  { value: '', label: 'ნებისმიერი' },
  { value: 'short', label: 'მოკლე (5 სთ-მდე)' },
  { value: 'medium', label: 'საშუალო (5–20 სთ)' },
  { value: 'long', label: 'ვრცელი (20+ სთ)' }
];

export const SORT_OPTIONS = [
  { value: 'popular', label: '⭐ პოპულარობით' },
  { value: 'newest', label: '🆕 უახლესი' },
  { value: 'rating', label: '🏆 მაღალი რეიტინგით' },
  { value: 'price_asc', label: '💲 ფასი: დაბლიდან' },
  { value: 'price_desc', label: '💎 ფასი: მაღლიდან' },
  { value: 'duration_asc', label: '⏱️ ხანგრძლივობა: მოკლიდან' }
];

export const LEVEL_LABELS = {
  Beginner: 'დამწყები',
  Intermediate: 'საშუალო',
  Advanced: 'გაღრმავებული'
};

export const DEFAULT_CATEGORIES = [
  { name: 'Development', coursesCount: null },
  { name: 'Design', coursesCount: null },
  { name: 'Photography', coursesCount: null },
  { name: 'Business', coursesCount: null },
  { name: 'Marketing', coursesCount: null }
];

export const INITIAL_FALLBACK_COURSES = [
  {
    id: '1',
    title: 'AWS Certified Solutions Architect & Cloud Operations',
    category: 'Development',
    level: 'Advanced',
    instructor: 'Lina Wilson',
    instructorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
    rating: 4.9,
    reviews: 1420,
    totalDurationMinutes: 1920,
    hours: '32 საათი',
    students: '12.5k',
    numericPrice: 450,
    price: '450 ₾',
    oldPrice: '600 ₾',
    image: '/assets/explore_row_1.webp',
    isPopular: true,
    badge: 'ბესტსელერი'
  },
  {
    id: '2',
    title: 'Full-Stack Modern Web Design & Interactive UI/UX Systems',
    category: 'Design',
    level: 'Intermediate',
    instructor: 'Marcus Chen',
    instructorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
    rating: 4.8,
    reviews: 980,
    totalDurationMinutes: 1680,
    hours: '28 საათი',
    students: '8.3k',
    numericPrice: 380,
    price: '380 ₾',
    oldPrice: '520 ₾',
    image: '/assets/explore_row_2.webp',
    isPopular: false,
    badge: 'პოპულარული'
  },
  {
    id: '3',
    title: 'Mastering Digital Photography, Lighting & Visual Storytelling',
    category: 'Photography',
    level: 'Beginner',
    instructor: 'Sophia Perez',
    instructorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&auto=format&fit=crop&q=80',
    rating: 5.0,
    reviews: 750,
    totalDurationMinutes: 1200,
    hours: '20 საათი',
    students: '6.1k',
    numericPrice: 290,
    price: '290 ₾',
    oldPrice: '400 ₾',
    image: '/assets/explore_row_3.webp',
    isPopular: false,
    badge: 'ტოპ რეიტინგი'
  }
];

import { resolveBackendUrl } from '../../services/api';

export const MODERN_THUMBS = [
  'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80'
];

export function formatDurationLabel(totalMinutes) {
  const mins = Number(totalMinutes || 0);
  if (mins <= 0) return '15 საათი';
  if (mins < 60) return `${mins} წუთი`;
  return `${Math.round(mins / 60)} საათი`;
}

export function resolveCourseThumbnail(thumbnailUrl, idx = 0) {
  if (!thumbnailUrl || String(thumbnailUrl).includes('explore_row_')) {
    return MODERN_THUMBS[Math.abs(Number(idx) || 0) % MODERN_THUMBS.length];
  }
  return resolveBackendUrl(thumbnailUrl);
}

export function mapApiCourseToCard(c, idx) {
  return {
    id: c.id,
    slug: c.slug,
    seoTitle: c.seoTitle,
    seoDescription: c.seoDescription,
    seoKeywords: c.seoKeywords,
    seoNoIndex: Boolean(c.seoNoIndex),
    title: c.title,
    description: c.description || 'პრაქტიკული ვიდეო ლექციები, დავალებები და ვერიფიცირებული სერტიფიკატი.',
    category: c.categoryName || 'General',
    level: c.level || 'Beginner',
    instructor: c.instructorName || 'UnarAi მენტორი',
    instructorAvatar: c.instructorAvatar || '',
    rating: c.averageRating || 5.0,
    reviews: c.reviewsCount || 0,
    totalDurationMinutes: c.totalDurationMinutes || 0,
    hours: formatDurationLabel(c.totalDurationMinutes),
    students: `${c.studentsCount || 0}`,
    numericPrice: Number(c.price || 0),
    price: Number(c.price || 0) === 0 ? 'უფასო' : `${c.price} ₾`,
    oldPrice: Number(c.price || 0) > 0 ? `${Math.round(c.price * 1.3)} ₾` : '',
    image: (!c.thumbnailUrl || c.thumbnailUrl.includes('explore_row_'))
      ? MODERN_THUMBS[idx % MODERN_THUMBS.length]
      : c.thumbnailUrl,
    isPopular: Boolean(c.isPopular),
    hasAccess: Boolean(c.hasAccess),
    isFree: Number(c.price || 0) === 0,
    badge: Number(c.price || 0) === 0 ? 'უფასო' : (c.isPopular ? 'ბესტსელერი' : (c.price > 400 ? 'ახალი კურსი' : 'რჩეული'))
  };
}

export function resolvePriceBounds(pricePreset, customMinPrice, customMaxPrice) {
  if (pricePreset === 'custom') {
    const minP = customMinPrice !== '' && !Number.isNaN(Number(customMinPrice)) ? Number(customMinPrice) : null;
    const maxP = customMaxPrice !== '' && !Number.isNaN(Number(customMaxPrice)) ? Number(customMaxPrice) : null;
    return { minPrice: minP, maxPrice: maxP };
  }
  const preset = PRICE_PRESETS.find((p) => p.value === pricePreset) || PRICE_PRESETS[0];
  return { minPrice: preset.min, maxPrice: preset.max };
}

export function filterFallbackCourses(courses, {
  activeCategory,
  selectedLevel,
  minRating,
  popularOnly,
  effectivePriceBounds,
  duration,
  searchTerm
}) {
  return courses.filter((c) => {
    if (activeCategory !== 'All' && c.category !== activeCategory) return false;
    if (selectedLevel && c.level !== selectedLevel) return false;
    if (minRating > 0 && Number(c.rating || 0) < minRating) return false;
    if (popularOnly && !c.isPopular) return false;
    if (effectivePriceBounds.minPrice !== null && c.numericPrice < effectivePriceBounds.minPrice) return false;
    if (effectivePriceBounds.maxPrice !== null && c.numericPrice > effectivePriceBounds.maxPrice) return false;
    if (duration === 'short' && c.totalDurationMinutes > 300) return false;
    if (duration === 'medium' && (c.totalDurationMinutes <= 300 || c.totalDurationMinutes > 1200)) return false;
    if (duration === 'long' && c.totalDurationMinutes <= 1200) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      if (!c.title.toLowerCase().includes(q) && !c.instructor.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

export function buildActiveFilterChips(filters, handlers) {
  const {
    searchTerm,
    activeCategory,
    selectedLevel,
    pricePreset,
    customMinPrice,
    customMaxPrice,
    minRating,
    duration,
    popularOnly
  } = filters;
  const {
    onClearSearch,
    onClearCategory,
    onClearLevel,
    onClearPrice,
    onClearRating,
    onClearDuration,
    onClearPopular
  } = handlers;

  const chips = [];
  if (searchTerm.trim()) {
    chips.push({
      key: 'search',
      label: `ძიება: "${searchTerm.trim()}"`,
      onRemove: onClearSearch
    });
  }
  if (activeCategory !== 'All') {
    chips.push({
      key: 'category',
      label: `კატეგორია: ${activeCategory}`,
      onRemove: onClearCategory
    });
  }
  if (selectedLevel) {
    chips.push({
      key: 'level',
      label: `დონე: ${LEVEL_LABELS[selectedLevel] || selectedLevel}`,
      onRemove: onClearLevel
    });
  }
  if (pricePreset !== 'all') {
    const presetObj = PRICE_PRESETS.find((p) => p.value === pricePreset);
    const priceLabel = pricePreset === 'custom'
      ? `ფასი: ${customMinPrice || 0}₾ – ${customMaxPrice || '∞'}₾`
      : `ფასი: ${presetObj?.label || ''}`;
    chips.push({
      key: 'price',
      label: priceLabel,
      onRemove: onClearPrice
    });
  }
  if (minRating > 0) {
    chips.push({
      key: 'rating',
      label: `რეიტინგი: ${minRating}★+`,
      onRemove: onClearRating
    });
  }
  if (duration) {
    const durObj = DURATION_OPTIONS.find((d) => d.value === duration);
    chips.push({
      key: 'duration',
      label: `ხანგრძლივობა: ${durObj?.label || duration}`,
      onRemove: onClearDuration
    });
  }
  if (popularOnly) {
    chips.push({
      key: 'popular',
      label: 'მხოლოდ ბესტსელერები',
      onRemove: onClearPopular
    });
  }
  return chips;
}
