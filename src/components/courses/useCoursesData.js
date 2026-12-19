import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  getWishlistIds,
  getWishlistCourses,
  subscribeWishlistChanges
} from '../../utils/wishlist';
import {
  DEFAULT_CATEGORIES,
  INITIAL_FALLBACK_COURSES,
  mapApiCourseToCard
} from './coursesConstants';

export function useCoursesData({
  currentUser,
  searchTerm,
  activeCategory,
  selectedLevel,
  effectivePriceBounds,
  customMinPrice,
  customMaxPrice,
  minRating,
  duration,
  popularOnly,
  sortBy,
  page
}) {
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [coursesList, setCoursesList] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isFallbackMode, setIsFallbackMode] = useState(false);

  const [wishlistIds, setWishlistIds] = useState(() => getWishlistIds(currentUser));
  const [wishlistItems, setWishlistItems] = useState(() => getWishlistCourses(currentUser));

  useEffect(() => {
    setWishlistIds(getWishlistIds(currentUser));
    setWishlistItems(getWishlistCourses(currentUser));
    return subscribeWishlistChanges(() => {
      setWishlistIds(getWishlistIds(currentUser));
      setWishlistItems(getWishlistCourses(currentUser));
    });
  }, [currentUser?.id, currentUser?.email]);

  // Fetch live categories with published course counts
  useEffect(() => {
    let mounted = true;
    async function loadCategories() {
      try {
        const cats = await api.categories.getAll();
        if (mounted && Array.isArray(cats) && cats.length > 0) {
          setCategories(cats.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            coursesCount: c.coursesCount
          })));
        }
      } catch (e) {
        console.warn('Using local categories:', e.message);
      }
    }
    loadCategories();
    return () => {
      mounted = false;
    };
  }, []);

  // Fetch live filtered courses from backend API
  useEffect(() => {
    let isMounted = true;

    async function loadCourses() {
      setLoading(true);
      try {
        const res = await api.courses.getAll({
          search: searchTerm.trim(),
          category: activeCategory,
          level: selectedLevel || undefined,
          minPrice: effectivePriceBounds.minPrice,
          maxPrice: effectivePriceBounds.maxPrice,
          minRating: minRating > 0 ? minRating : undefined,
          duration: duration || undefined,
          popularOnly: popularOnly || undefined,
          sortBy,
          page,
          pageSize: 12
        });

        if (!isMounted) return;

        if (res && Array.isArray(res.items)) {
          const mapped = res.items.map(mapApiCourseToCard);
          setIsFallbackMode(false);
          setCoursesList(mapped);
          setTotalCount(Number(res.totalCount ?? mapped.length));
          setTotalPages(Math.max(1, Number(res.totalPages ?? 1)));
        } else {
          setIsFallbackMode(false);
          setCoursesList([]);
          setTotalCount(0);
          setTotalPages(1);
        }
      } catch (err) {
        console.warn('Falling back to local course list:', err.message);
        if (isMounted) {
          setIsFallbackMode(true);
          setCoursesList(INITIAL_FALLBACK_COURSES);
          setTotalCount(INITIAL_FALLBACK_COURSES.length);
          setTotalPages(1);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (searchTerm || customMinPrice || customMaxPrice) {
      const timer = setTimeout(loadCourses, 250);
      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    }

    loadCourses();
    return () => {
      isMounted = false;
    };
  }, [
    searchTerm,
    activeCategory,
    selectedLevel,
    effectivePriceBounds.minPrice,
    effectivePriceBounds.maxPrice,
    minRating,
    duration,
    popularOnly,
    sortBy,
    page,
    currentUser?.id,
    currentUser?.isSubscribed,
    currentUser?.hasActiveOrganizationAccess
  ]);

  return {
    categories,
    coursesList,
    totalCount,
    totalPages,
    loading,
    isFallbackMode,
    wishlistIds,
    wishlistItems
  };
}
