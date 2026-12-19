import React, { useState, useEffect, useMemo } from 'react';
import { toggleWishlistCourse } from '../utils/wishlist';
import { useSettings, getProPlanPricing } from '../context/SettingsContext';
import { parseLearningProfile, scoreCourseByProfile } from '../utils/roadmapMatcher';
import {
  resolvePriceBounds,
  filterFallbackCourses,
  buildActiveFilterChips
} from '../components/courses/coursesConstants';
import { useCoursesData } from '../components/courses/useCoursesData';
import CourseControlsBar from '../components/courses/CourseControlsBar';
import {
  DesktopFilterSidebar,
  MobileFilterDrawer
} from '../components/courses/CourseFilterDrawer';
import CourseGrid from '../components/courses/CourseGrid';

export default function CoursesPage({ setActivePage, setSelectedCourse, currentUser, enrolledCourseIds }) {
  const initialPreset = useMemo(() => {
    try {
      const rawFilter = sessionStorage.getItem('unarai_courses_initial_filter');
      if (rawFilter) {
        sessionStorage.removeItem('unarai_courses_initial_filter');
        return JSON.parse(rawFilter);
      }
    } catch {}
    return {};
  }, []);

  const { settings } = useSettings();
  const proPricing = useMemo(() => getProPlanPricing(settings), [settings]);
  const [searchTerm, setSearchTerm] = useState(() => {
    try {
      const initial = sessionStorage.getItem('unarai_courses_initial_search') || initialPreset.search || '';
      if (initial) sessionStorage.removeItem('unarai_courses_initial_search');
      return initial;
    } catch {
      return initialPreset.search || '';
    }
  });
  const [activeCategory, setActiveCategory] = useState(initialPreset.category || 'All');

  useEffect(() => {
    const handleExternalSearch = (e) => {
      const nextSearch = e?.detail?.search;
      if (typeof nextSearch === 'string') {
        setSearchTerm(nextSearch);
        setPage(1);
      }
    };
    window.addEventListener('unarai-courses-search', handleExternalSearch);
    return () => window.removeEventListener('unarai-courses-search', handleExternalSearch);
  }, []);

  const [selectedLevel, setSelectedLevel] = useState(initialPreset.level || '');
  const [pricePreset, setPricePreset] = useState('all');
  const [customMinPrice, setCustomMinPrice] = useState('');
  const [customMaxPrice, setCustomMaxPrice] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [duration, setDuration] = useState('');
  const [popularOnly, setPopularOnly] = useState(Boolean(initialPreset.popularOnly));
  const [sortBy, setSortBy] = useState('popular');
  const [page, setPage] = useState(1);

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [wishlistOnly, setWishlistOnly] = useState(false);

  // Lock body scroll when mobile filter drawer is open
  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileFiltersOpen]);

  // Resolve effective min/max price from preset or custom inputs
  const effectivePriceBounds = useMemo(
    () => resolvePriceBounds(pricePreset, customMinPrice, customMaxPrice),
    [pricePreset, customMinPrice, customMaxPrice]
  );

  const {
    categories,
    coursesList,
    totalCount,
    totalPages,
    loading,
    isFallbackMode,
    wishlistIds,
    wishlistItems
  } = useCoursesData({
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
  });

  const learningProfile = useMemo(
    () => parseLearningProfile(currentUser?.learningProfileJson),
    [currentUser?.learningProfileJson]
  );
  const hasPersonalizedProfile = Boolean(
    currentUser?.onboardingCompleted && learningProfile && !learningProfile.skipped
  );

  // Client-side filter fallback ONLY when offline fallback data is active
  const displayedCourses = useMemo(() => {
    if (wishlistOnly) {
      const matched = coursesList.filter((c) => wishlistIds.has(String(c.id).toLowerCase()));
      return matched.length > 0 ? matched : wishlistItems;
    }

    const baseList = !isFallbackMode
      ? coursesList
      : filterFallbackCourses(coursesList, {
          activeCategory,
          selectedLevel,
          minRating,
          popularOnly,
          effectivePriceBounds,
          duration,
          searchTerm
        });

    if (hasPersonalizedProfile && sortBy === 'popular') {
      return [...baseList]
        .map((c) => {
          const match = scoreCourseByProfile(c, learningProfile);
          return {
            ...c,
            _personalizedScore: match.score,
            _isPersonalizedMatch: match.categoryMatched
          };
        })
        .sort((a, b) => b._personalizedScore - a._personalizedScore);
    }

    return baseList;
  }, [
    isFallbackMode,
    coursesList,
    activeCategory,
    selectedLevel,
    minRating,
    popularOnly,
    effectivePriceBounds,
    duration,
    searchTerm,
    wishlistOnly,
    wishlistIds,
    wishlistItems,
    hasPersonalizedProfile,
    learningProfile,
    sortBy
  ]);

  const activeFilterChips = useMemo(
    () => buildActiveFilterChips(
      {
        searchTerm,
        activeCategory,
        selectedLevel,
        pricePreset,
        customMinPrice,
        customMaxPrice,
        minRating,
        duration,
        popularOnly
      },
      {
        onClearSearch: () => { setSearchTerm(''); setPage(1); },
        onClearCategory: () => { setActiveCategory('All'); setPage(1); },
        onClearLevel: () => { setSelectedLevel(''); setPage(1); },
        onClearPrice: () => {
          setPricePreset('all');
          setCustomMinPrice('');
          setCustomMaxPrice('');
          setPage(1);
        },
        onClearRating: () => { setMinRating(0); setPage(1); },
        onClearDuration: () => { setDuration(''); setPage(1); },
        onClearPopular: () => { setPopularOnly(false); setPage(1); }
      }
    ),
    [searchTerm, activeCategory, selectedLevel, pricePreset, customMinPrice, customMaxPrice, minRating, duration, popularOnly]
  );

  const activeFilterCount = activeFilterChips.length;

  const resetAllFilters = () => {
    setSearchTerm('');
    setActiveCategory('All');
    setSelectedLevel('');
    setPricePreset('all');
    setCustomMinPrice('');
    setCustomMaxPrice('');
    setMinRating(0);
    setDuration('');
    setPopularOnly(false);
    setSortBy('popular');
    setPage(1);
  };

  const handleCategoryChange = (catName) => {
    setActiveCategory(catName);
    setPage(1);
  };

  const handleCourseClick = (course) => {
    if (setSelectedCourse) setSelectedCourse(course);
    setActivePage('course-detail', course);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWishlist = (course) => {
    if (!currentUser?.id && !currentUser?.email) {
      setActivePage('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    toggleWishlistCourse(course, currentUser);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filterProps = {
    categories,
    activeCategory,
    onCategoryChange: handleCategoryChange,
    selectedLevel,
    onLevelChange: (val) => { setSelectedLevel(val); setPage(1); },
    pricePreset,
    customMinPrice,
    customMaxPrice,
    onPricePresetChange: (val) => {
      setPricePreset(val);
      if (val !== 'custom') {
        setCustomMinPrice('');
        setCustomMaxPrice('');
      }
      setPage(1);
    },
    onCustomMinPriceChange: (val) => {
      setPricePreset('custom');
      setCustomMinPrice(val);
      setPage(1);
    },
    onCustomMaxPriceChange: (val) => {
      setPricePreset('custom');
      setCustomMaxPrice(val);
      setPage(1);
    },
    minRating,
    onMinRatingChange: (val) => { setMinRating(val); setPage(1); },
    duration,
    onDurationChange: (val) => { setDuration(val); setPage(1); },
    popularOnly,
    onPopularOnlyChange: (checked) => { setPopularOnly(checked); setPage(1); }
  };

  return (
    <div className="pt-24 sm:pt-28 pb-24 bg-[#FAFAFB] min-h-screen">
      <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-12 flex flex-col gap-6 sm:gap-8">
        {/* Clean Header */}
        <div className="space-y-2">
          <span className="text-[11px] text-[#6D28D9] uppercase font-bold tracking-widest block">
            პრაქტიკული განათლება • კურსების კატალოგი
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#0B0719] tracking-tight">
            ყველა კურსი &amp; სერტიფიკაცია
          </h1>
          <p className="text-sm sm:text-base text-[#464555] max-w-2xl">
            ისწავლე ინდუსტრიის ტოპ ექსპერტებთან ერთად — პრაქტიკული პროექტებით, ტესტებით და ვერიფიცირებული სერტიფიკატებით.
          </p>
        </div>

        {/* Category Quick Strip + Filter/Sort Control Bar */}
        <CourseControlsBar
          categories={categories}
          activeCategory={activeCategory}
          onCategoryChange={handleCategoryChange}
          desktopSidebarOpen={desktopSidebarOpen}
          onToggleDesktopSidebar={() => setDesktopSidebarOpen((prev) => !prev)}
          onOpenMobileFilters={() => setMobileFiltersOpen(true)}
          activeFilterCount={activeFilterCount}
          activeFilterChips={activeFilterChips}
          onResetAllFilters={resetAllFilters}
          resultCount={(isFallbackMode || wishlistOnly) ? displayedCourses.length : totalCount}
          wishlistOnly={wishlistOnly}
          onToggleWishlistOnly={() => { setWishlistOnly((v) => !v); setPage(1); }}
          wishlistCount={wishlistIds.size}
          sortBy={sortBy}
          onSortChange={(val) => { setSortBy(val); setPage(1); }}
        />

        {/* Main Workspace: Desktop Filter Sidebar + Course Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {desktopSidebarOpen && (
            <DesktopFilterSidebar
              activeFilterCount={activeFilterCount}
              onResetAll={resetAllFilters}
              filterProps={filterProps}
            />
          )}

          <div className={desktopSidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'}>
            <CourseGrid
              loading={loading}
              displayedCourses={displayedCourses}
              desktopSidebarOpen={desktopSidebarOpen}
              activeFilterCount={activeFilterCount}
              onResetAllFilters={resetAllFilters}
              hasPersonalizedProfile={hasPersonalizedProfile}
              sortBy={sortBy}
              wishlistOnly={wishlistOnly}
              currentUser={currentUser}
              enrolledCourseIds={enrolledCourseIds}
              wishlistIds={wishlistIds}
              onCourseClick={handleCourseClick}
              onToggleWishlist={handleToggleWishlist}
              proPricing={proPricing}
              onSubscribeClick={() => setActivePage('membership')}
              isFallbackMode={isFallbackMode}
              page={page}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer / Bottom Sheet */}
      <MobileFilterDrawer
        isOpen={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        activeFilterCount={activeFilterCount}
        onResetAll={resetAllFilters}
        resultCount={isFallbackMode ? displayedCourses.length : totalCount}
        filterProps={filterProps}
      />
    </div>
  );
}
