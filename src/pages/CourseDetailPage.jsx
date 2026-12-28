import React, { useState, useEffect, useMemo } from 'react';
import { api, resolveBackendUrl } from '../services/api';
import { useLessonRatingsLive, getLiveLessonRating, isGuidValue } from '../hooks/useLessonRatingsLive';
import { isCourseWishlisted, toggleWishlistCourse, subscribeWishlistChanges } from '../utils/wishlist';
import { buildPageSeoConfig, applyPageSeo } from '../utils/seo';
import { slugify } from '../utils/appRouting';
import { useSettings, getProPlanPricing } from '../context/SettingsContext';
import {
  LEVEL_LABELS_KA,
  DEFAULT_COURSE_FALLBACK,
  parseNumericPrice,
  formatDurationKa,
  buildLearningOutcomes,
} from '../components/courseDetail/courseDetailHelpers';
import CourseHeroSection from '../components/courseDetail/CourseHeroSection';
import CourseOutcomesSection from '../components/courseDetail/CourseOutcomesSection';
import CourseCurriculumSection from '../components/courseDetail/CourseCurriculumSection';
import CourseReviewsSection from '../components/courseDetail/CourseReviewsSection';
import CoursePurchaseSidebar from '../components/courseDetail/CoursePurchaseSidebar';
import CourseMobileStickyBar from '../components/courseDetail/CourseMobileStickyBar';

export default function CourseDetailPage({
  selectedCourse,
  setActivePage,
  openVideoModal,
  currentUser,
  enrolledCourseIds,
  onCourseEnrolled,
  onSelectCourseToPlay,
}) {
  const { settings } = useSettings();
  const proPricing = useMemo(() => getProPlanPricing(settings), [settings]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [startingCourse, setStartingCourse] = useState(false);
  const [enrollError, setEnrollError] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [expandedSections, setExpandedSections] = useState({});

  const [courseData, setCourseData] = useState(() => {
    if (!selectedCourse) return DEFAULT_COURSE_FALLBACK;
    return {
      ...DEFAULT_COURSE_FALLBACK,
      ...selectedCourse,
      id: selectedCourse.id || selectedCourse.courseId,
      instructor: selectedCourse.instructor || selectedCourse.instructorName || DEFAULT_COURSE_FALLBACK.instructor,
      instructorEmail: selectedCourse.instructorEmail || '',
      instructorId: selectedCourse.instructorId || '',
      category: selectedCourse.category || selectedCourse.categoryName || DEFAULT_COURSE_FALLBACK.category,
      price: parseNumericPrice(selectedCourse.price),
    };
  });

  const [isWishlisted, setIsWishlisted] = useState(() =>
    isCourseWishlisted(courseData?.id || selectedCourse?.id || selectedCourse?.courseId, currentUser)
  );

  useEffect(() => {
    const cid = courseData?.id || selectedCourse?.id || selectedCourse?.courseId;
    setIsWishlisted(isCourseWishlisted(cid, currentUser));
    return subscribeWishlistChanges(() => {
      setIsWishlisted(isCourseWishlisted(cid, currentUser));
    });
  }, [courseData?.id, selectedCourse?.id, selectedCourse?.courseId, currentUser?.id, currentUser?.email]);

  useEffect(() => {
    if (!courseData?.title) return;
    applyPageSeo(buildPageSeoConfig({
      activePage: 'course-detail',
      selectedCourse: courseData,
    }));
  }, [courseData]);

  useEffect(() => {
    const targetCourseId = selectedCourse?.id || selectedCourse?.courseId;
    if (!targetCourseId) return;

    let isMounted = true;
    setLoadingDetails(true);

    api.courses
      .getById(targetCourseId)
      .then((data) => {
        if (isMounted && data) {
          setCourseData((prev) => ({
            ...prev,
            ...data,
            id: data.id,
            courseId: data.id,
            title: data.title || prev.title,
            description: data.description || prev.description,
            category: data.categoryName || prev.category,
            instructor: data.instructorName || prev.instructor,
            instructorEmail: data.instructorEmail || '',
            instructorAvatar: data.instructorAvatar || prev.instructorAvatar,
            instructorId: data.instructorId || '',
            rating: Number(data.averageRating ?? prev.rating ?? 0),
            reviews: Number(data.reviewsCount ?? prev.reviews ?? 0),
            students: Number(data.studentsCount ?? prev.students ?? 0),
            price: parseNumericPrice(data.price),
            isEnrolled: data.isEnrolled,
            sections: data.sections || [],
          }));
        }
      })
      .catch((err) => {
        console.warn('Could not fetch latest course details from backend:', err.message);
      })
      .finally(() => {
        if (isMounted) setLoadingDetails(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedCourse]);

  const courseId = courseData.id || courseData.courseId;
  const userEmail = (currentUser?.email || '').toLowerCase().trim();
  const authorEmail = (courseData.instructorEmail || '').toLowerCase().trim();
  const userFullName = (currentUser?.fullName || '').toLowerCase().trim();
  const authorName = (courseData.instructor || courseData.instructorName || '').toLowerCase().trim();
  const courseInstructorId = (courseData.instructorId || '').toString().toLowerCase().trim();
  const currentUserId = (currentUser?.id || '').toString().toLowerCase().trim();

  const isAuthor = Boolean(
    currentUser &&
      (currentUser.role === 'Instructor' || currentUser.role === 'Admin') &&
      ((courseInstructorId && currentUserId && courseInstructorId === currentUserId) ||
        (authorEmail && userEmail && authorEmail === userEmail) ||
        (!courseInstructorId && !authorEmail && authorName && userFullName && authorName === userFullName))
  );

  const isAdmin = currentUser?.role === 'Admin';
  const isSubscribed = Boolean(currentUser?.isSubscribed);
  const hasOrgAccess = Boolean(currentUser?.hasActiveOrganizationAccess);
  const isStartedInMyCourses = Boolean(
    courseId && enrolledCourseIds && enrolledCourseIds.has(String(courseId).toLowerCase())
  );
  const isEnrolled = Boolean(
    courseData.isEnrolled || isAuthor || isAdmin || isSubscribed || isStartedInMyCourses
  );

  const { ratingsByLesson: liveRatingsByLesson, sseStatus: ratingSseStatus } = useLessonRatingsLive({
    courseId,
    enabled: Boolean(courseId && isGuidValue(String(courseId)) && !isEnrolled),
  });

  const liveCourseLessonStats = useMemo(() => {
    const lessons = (courseData.sections || []).flatMap((s) => s.lessons || []);
    let weightedSum = 0;
    let totalCount = 0;
    lessons.forEach((lesson) => {
      const { averageRating, ratingsCount } = getLiveLessonRating(lesson, liveRatingsByLesson);
      if (ratingsCount > 0) {
        weightedSum += averageRating * ratingsCount;
        totalCount += ratingsCount;
      }
    });
    if (totalCount > 0) {
      return {
        averageRating: weightedSum / totalCount,
        ratingsCount: totalCount,
      };
    }
    return {
      averageRating: Number(courseData.lessonAverageRating) || 0,
      ratingsCount: Number(courseData.lessonRatingsCount) || 0,
    };
  }, [courseData.sections, courseData.lessonAverageRating, courseData.lessonRatingsCount, liveRatingsByLesson]);

  const sections = courseData.sections || [];
  const allCourseLessons = useMemo(() => sections.flatMap((s) => s.lessons || []), [sections]);
  const totalLessonsCount = allCourseLessons.length || Number(courseData.totalLessonsCount || 0);
  const totalMinutes = useMemo(() => {
    const lessonSum = allCourseLessons.reduce((acc, l) => acc + (Number(l.durationMinutes) || 0), 0);
    return lessonSum > 0 ? lessonSum : Number(courseData.totalDurationMinutes || 0);
  }, [allCourseLessons, courseData.totalDurationMinutes]);

  const formattedDuration = formatDurationKa(totalMinutes);
  const levelLabel = LEVEL_LABELS_KA[courseData.level] || courseData.level || 'ყველა დონე';
  const numericPrice = parseNumericPrice(courseData.price);
  const isFreeCourse = numericPrice <= 0;
  const numericOldPrice = courseData.oldPrice
    ? parseNumericPrice(courseData.oldPrice)
    : numericPrice > 0
      ? Math.round(numericPrice * 1.3)
      : 0;
  const discountPct =
    numericPrice > 0 && numericOldPrice > numericPrice
      ? Math.round(((numericOldPrice - numericPrice) / numericOldPrice) * 100)
      : 0;

  // Dynamic learning outcomes tailored to the actual course & syllabus
  const learningOutcomes = useMemo(
    () => buildLearningOutcomes(courseData, sections, allCourseLessons),
    [courseData.learningOutcomes, sections, allCourseLessons]
  );

  const handleStartClassroom = async (targetLesson = null) => {
    setEnrollError('');
    const effectiveUser = currentUser || api.auth.getCurrentUser();

    if (
      effectiveUser &&
      courseId &&
      isGuidValue(String(courseId)) &&
      !isStartedInMyCourses &&
      !isAuthor &&
      !isAdmin &&
      (isEnrolled || isFreeCourse)
    ) {
      setStartingCourse(true);
      try {
        await api.enrollments.enroll(courseId);
        onCourseEnrolled?.(courseId);
        window.dispatchEvent(new CustomEvent('unarai-course-enrolled', { detail: { courseId } }));
      } catch (err) {
        console.warn('Could not register course start:', err?.message);
        if (isFreeCourse && !isEnrolled) {
          setEnrollError(err?.message || 'უფასო კურსზე ჩარიცხვა ვერ მოხერხდა. გთხოვთ სცადოთ თავიდან.');
          setStartingCourse(false);
          return;
        }
      } finally {
        setStartingCourse(false);
      }
    }

    const courseObj = {
      courseId,
      id: courseId,
      title: courseData.title,
      instructorName: courseData.instructor || courseData.instructorName,
      targetLessonId: targetLesson?.id,
      isOpenAccess: courseData?.isOpenAccess,
    };

    if (onSelectCourseToPlay) {
      onSelectCourseToPlay(courseObj);
    }
    setActivePage('course-player', courseObj);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuyNow = () => {
    if (isFreeCourse) {
      const effectiveUser = currentUser || api.auth.getCurrentUser();
      if (!effectiveUser) {
        setActivePage('login');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      handleStartClassroom();
      return;
    }

    setActivePage('checkout', { ...courseData, price: numericPrice });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const firstVideoLesson =
    allCourseLessons.find((l) => Boolean(l.videoUrl && l.isFreePreview)) ||
    allCourseLessons.find((l) => Boolean(l.videoUrl));
  const firstVideoUrl = firstVideoLesson?.videoUrl || courseData.introVideoUrl || courseData.videoUrl;

  const handleHeroVideoClick = () => {
    if (isEnrolled) {
      handleStartClassroom();
      return;
    }

    if (openVideoModal) {
      openVideoModal({
        videoUrl: firstVideoUrl,
        title: firstVideoLesson?.title || 'კურსის შესავალი ვიდეო',
        courseTitle: courseData.title,
        poster: courseData.thumbnailUrl || '/assets/classroom_feature.webp',
      });
    }
  };

  const handleShareCourse = () => {
    const shareSlug = courseData?.slug || slugify(courseData?.title, courseData?.id);
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://unarai.com';
    const shareUrl = shareSlug
      ? `${origin}/courses/${encodeURIComponent(shareSlug)}`
      : window.location.href;

    const markCopied = () => {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2200);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl).then(markCopied).catch(() => {
        try {
          const el = document.createElement('textarea');
          el.value = shareUrl;
          el.setAttribute('readonly', '');
          el.style.position = 'fixed';
          el.style.opacity = '0';
          document.body.appendChild(el);
          el.select();
          document.execCommand('copy');
          document.body.removeChild(el);
          markCopied();
        } catch {
          // ignore
        }
      });
      return;
    }

    try {
      const el = document.createElement('textarea');
      el.value = shareUrl;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      markCopied();
    } catch {
      // ignore
    }
  };

  const handleToggleWishlist = () => {
    if (!currentUser?.id && !currentUser?.email) {
      setActivePage('login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    toggleWishlistCourse(courseData, currentUser);
  };

  const toggleSection = (idx) => {
    setExpandedSections((prev) => ({
      ...prev,
      [idx]: prev[idx] === false,
    }));
  };

  const previewThumbnail =
    !courseData.thumbnailUrl || courseData.thumbnailUrl.includes('explore_row_')
      ? 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80'
      : resolveBackendUrl(courseData.thumbnailUrl);

  const instructorAvatarSrc = courseData.instructorAvatar
    ? resolveBackendUrl(courseData.instructorAvatar)
    : '';

  return (
    <div className="pt-22 sm:pt-24 pb-28 lg:pb-24 bg-[#FAFAFB] min-h-screen overflow-x-clip">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Breadcrumb Navigation */}
        <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-[#464555] mb-5 sm:mb-6">
          <button onClick={() => setActivePage('home')} className="hover:text-[#6D28D9] cursor-pointer">
            მთავარი
          </button>
          <span>/</span>
          <button onClick={() => setActivePage('courses')} className="hover:text-[#6D28D9] cursor-pointer">
            კურსები
          </button>
          <span>/</span>
          <span className="text-[#464555]">{courseData.category}</span>
          <span>/</span>
          <span className="text-[#0B0719] font-semibold truncate max-w-[200px] sm:max-w-md">
            {courseData.title}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Main Details Left (8 cols) */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-8 min-w-0">
            <CourseHeroSection
              courseData={courseData}
              levelLabel={levelLabel}
              isAuthor={isAuthor}
              isEnrolled={isEnrolled}
              isWishlisted={isWishlisted}
              onToggleWishlist={handleToggleWishlist}
              copiedShare={copiedShare}
              onShareCourse={handleShareCourse}
              previewThumbnail={previewThumbnail}
              onHeroVideoClick={handleHeroVideoClick}
              liveCourseLessonStats={liveCourseLessonStats}
              ratingSseStatus={ratingSseStatus}
              formattedDuration={formattedDuration}
              totalLessonsCount={totalLessonsCount}
              instructorAvatarSrc={instructorAvatarSrc}
              setActivePage={setActivePage}
            />

            <CourseOutcomesSection learningOutcomes={learningOutcomes} />

            <CourseCurriculumSection
              sections={sections}
              totalLessonsCount={totalLessonsCount}
              formattedDuration={formattedDuration}
              isEnrolled={isEnrolled}
              loadingDetails={loadingDetails}
              expandedSections={expandedSections}
              onToggleSection={toggleSection}
              liveRatingsByLesson={liveRatingsByLesson}
              courseData={courseData}
              openVideoModal={openVideoModal}
              onStartClassroom={handleStartClassroom}
            />

            <CourseReviewsSection liveCourseLessonStats={liveCourseLessonStats} />
          </div>

          {/* Sticky Access / Purchase Card Right (4 cols) */}
          <CoursePurchaseSidebar
            courseData={courseData}
            previewThumbnail={previewThumbnail}
            onHeroVideoClick={handleHeroVideoClick}
            isAuthor={isAuthor}
            isAdmin={isAdmin}
            isEnrolled={isEnrolled}
            isSubscribed={isSubscribed}
            hasOrgAccess={hasOrgAccess}
            isStartedInMyCourses={isStartedInMyCourses}
            startingCourse={startingCourse}
            enrollError={enrollError}
            onStartClassroom={handleStartClassroom}
            currentUser={currentUser}
            numericPrice={numericPrice}
            numericOldPrice={numericOldPrice}
            discountPct={discountPct}
            onBuyNow={handleBuyNow}
            proPricing={proPricing}
            totalLessonsCount={totalLessonsCount}
            formattedDuration={formattedDuration}
            setActivePage={setActivePage}
          />
        </div>
      </div>

      <CourseMobileStickyBar
        courseData={courseData}
        isEnrolled={isEnrolled}
        startingCourse={startingCourse}
        isStartedInMyCourses={isStartedInMyCourses}
        numericPrice={numericPrice}
        numericOldPrice={numericOldPrice}
        discountPct={discountPct}
        onStartClassroom={handleStartClassroom}
        onBuyNow={handleBuyNow}
      />
    </div>
  );
}
