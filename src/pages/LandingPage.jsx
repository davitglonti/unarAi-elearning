import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useSettings, defaultHomeContent, getProPlanPricing } from '../context/SettingsContext';
import {
  LandingMentorsSection,
  LandingFaqSection,
} from '../components/landing/LandingShowcaseSections';
import { LandingAiStudioSection } from '../components/landing/LandingAiStudioSection';
import LandingMiniGameSection from '../components/landing/LandingMiniGameSection';
import LandingUnarHireSection from '../components/landing/LandingUnarHireSection';
import LandingTracksAndCertSection from '../components/landing/LandingTracksAndCertSection';
import { LandingHeroSection } from '../components/landing/LandingHeroSection';
import { LandingCoursesSection } from '../components/landing/LandingCoursesSection';
import { LandingTestimonialsSection } from '../components/landing/LandingTestimonialsSection';
import { LandingPricingDuoSection } from '../components/landing/LandingPricingDuoSection';
import { LandingFinalCtaSection } from '../components/landing/LandingFinalCtaSection';
import { FALLBACK_COURSES, aggregateFeaturedMentors } from '../components/landing/landingData';

export default function LandingPage({
  currentUser,
  openAuthModal,
  openVideoModal, // eslint-disable-line no-unused-vars
  openAssessmentModal, // eslint-disable-line no-unused-vars
  setActivePage,
}) {
  const effectiveUser = currentUser || api.auth.getCurrentUser();
  const isLoggedIn = Boolean(effectiveUser);
  const userRole = effectiveUser?.role || 'Guest';
  const isInstructor = userRole === 'Instructor';
  const isAdmin = userRole === 'Admin';
  const hasPro = Boolean(effectiveUser?.isSubscribed);
  const hasB2B = Boolean(effectiveUser?.hasActiveOrganizationAccess);
  const isPremiumStudent = isLoggedIn && userRole === 'Student' && (hasPro || hasB2B);
  const showPricingSection = !isPremiumStudent && !isInstructor && !isAdmin;

  const { settings } = useSettings();
  const proPricing = getProPlanPricing(settings);

  const [activeCategory, setActiveCategory] = useState('ყველა');
  const [liveCourses, setLiveCourses] = useState([]);
  const [featuredMentors, setFeaturedMentors] = useState([]);
  const [myCourses, setMyCourses] = useState([]);

  const testimonialItems = (
    Array.isArray(settings?.homeContent?.testimonials?.items) &&
    settings.homeContent.testimonials.items.length > 0
      ? settings.homeContent.testimonials.items
      : defaultHomeContent.testimonials.items
  ).slice(0, 10);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.courses.getAll({ pageSize: 24 }).catch(() => null),
      api.categories.getAll().catch(() => []),
    ]).then(async ([coursesRes]) => {
      if (!mounted) return;

      const rawList = Array.isArray(coursesRes) ? coursesRes : coursesRes?.items;
      const published = Array.isArray(rawList)
        ? rawList.filter((c) => c.isPublished !== false)
        : [];
      if (published.length > 0) {
        setLiveCourses(published.slice(0, 24));

        // Aggregate unique instructors from published courses and enrich with public profile metadata
        const baseMentors = aggregateFeaturedMentors(published);
        setFeaturedMentors(baseMentors);

        // Best-effort enrich headline & total metrics from public instructor profile endpoint
        const enriched = await Promise.all(
          baseMentors.map(async (m) => {
            try {
              const prof = await api.users.getInstructorProfile(m.id || m.fullName);
              if (prof && prof.fullName) {
                return {
                  id: prof.id || m.id,
                  fullName: prof.fullName,
                  headline: prof.headline || m.specialty,
                  avatarUrl: prof.avatarUrl || m.avatarUrl,
                  coursesCount: prof.coursesCount ?? m.coursesCount,
                  studentsCount: prof.studentsCount ?? m.studentsCount,
                  averageRating: prof.averageRating || m.averageRating,
                  specialty: m.specialty,
                };
              }
            } catch {
              // ignore profile enrichment errors
            }
            return m;
          })
        );
        if (mounted) {
          setFeaturedMentors(enriched);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoggedIn || userRole !== 'Student') {
      setMyCourses([]);
      return;
    }
    let mounted = true;
    api.enrollments
      .getMyCourses()
      .then((list) => {
        if (mounted && Array.isArray(list)) {
          setMyCourses(list);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isLoggedIn, userRole]);

  const continueCourse =
    myCourses.find((c) => !c.isCompleted && (c.progressPercentage || 0) < 100) ||
    myCourses[0] ||
    null;

  const handleOpenCourses = (searchQuery = '') => {
    const clean = typeof searchQuery === 'string' ? searchQuery.trim() : '';
    try {
      sessionStorage.removeItem('unarai_courses_initial_filter');
      if (clean) sessionStorage.setItem('unarai_courses_initial_search', clean);
      else sessionStorage.removeItem('unarai_courses_initial_search');
    } catch {}
    window.dispatchEvent(new CustomEvent('unarai-courses-search', { detail: { search: clean } }));
    setActivePage('courses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleIntentGoal = (preset) => {
    try {
      sessionStorage.removeItem('unarai_courses_initial_search');
      sessionStorage.setItem('unarai_courses_initial_filter', JSON.stringify(preset || {}));
    } catch {}
    setActivePage('courses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenCourse = (course) => {
    if (course?.id) {
      setActivePage('course-detail', course);
    } else {
      setActivePage('courses');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const displayedCourses = (liveCourses.length > 0 ? liveCourses : FALLBACK_COURSES).filter((c) => {
    if (activeCategory === 'ყველა') return true;
    const cat = (c.categoryName || c.category || '').toLowerCase();
    return cat.includes(activeCategory.toLowerCase());
  });

  return (
    <div className="w-full pt-20 bg-[#FAFAFB] text-[#0B0719]">
      {/* SECTION 1: HERO SECTION (1-to-1 Stitch) */}
      <LandingHeroSection
        effectiveUser={effectiveUser}
        isLoggedIn={isLoggedIn}
        userRole={userRole}
        isInstructor={isInstructor}
        isAdmin={isAdmin}
        hasPro={hasPro}
        hasB2B={hasB2B}
        isPremiumStudent={isPremiumStudent}
        showPricingSection={showPricingSection}
        myCourses={myCourses}
        continueCourse={continueCourse}
        liveCourses={liveCourses}
        openAuthModal={openAuthModal}
        setActivePage={setActivePage}
        onOpenCourses={handleOpenCourses}
        onOpenCourse={handleOpenCourse}
        onSelectCategory={setActiveCategory}
        onApplyIntentGoal={handleIntentGoal}
        onScrollToSection={scrollToSection}
      />

      {/* SECTION 3: POPULAR COURSES GRID */}
      <LandingCoursesSection
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        displayedCourses={displayedCourses}
        showPricingSection={showPricingSection}
        hasB2B={hasB2B}
        hasPro={hasPro}
        proPricing={proPricing}
        onOpenCourse={handleOpenCourse}
        onOpenCourses={handleOpenCourses}
        onNavigateMembership={() => setActivePage('membership')}
      />

      {/* SECTION 4: INTERACTIVE AI STUDY STUDIO SHOWCASE */}
      <LandingAiStudioSection
        isLoggedIn={isLoggedIn}
        cmsConfig={settings?.homeContent?.aiStudio}
        onPrimaryAction={() => {
          if (isLoggedIn) {
            setActivePage(isInstructor ? 'instructor-dashboard' : isAdmin ? 'admin-dashboard' : 'dashboard');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            openAuthModal('register');
          }
        }}
        onExploreCourses={() => handleOpenCourses('')}
      />

      {/* SECTION 4A: NO-SIGNUP 30S INTERACTIVE MINI-GAMES */}
      <LandingMiniGameSection
        isLoggedIn={isLoggedIn}
        onOpenAuth={() => openAuthModal('register')}
        onOpenCourses={() => handleOpenCourses('')}
      />

      {/* SECTION 4B: UNARHIRE CAREER & AI VOICE INTERVIEW SHOWCASE */}
      <LandingUnarHireSection
        isLoggedIn={isLoggedIn}
        onOpenHire={() => {
          setActivePage('hire');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAuth={() => openAuthModal('register')}
      />

      {/* SECTION 4C: CAREER TRACKS & QR CERTIFICATE SHOWCASE */}
      <LandingTracksAndCertSection
        onOpenTracks={() => {
          setActivePage('tracks');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenTrack={(track) => {
          setActivePage('track-detail', track);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* SECTION 5: FEATURED MENTORS + STUDENT TESTIMONIALS (Merged) */}
      <section className="w-full py-16 lg:py-24 bg-white border-y border-[#E2E8F0]/70" id="mentors">
        <div className="max-w-[1640px] mx-auto px-6 lg:px-12 flex flex-col gap-16">
          <LandingMentorsSection
            embedded={true}
            mentors={featuredMentors}
            cmsConfig={settings?.homeContent?.mentors}
            onSelectMentor={(mentor) => {
              setActivePage('instructor-profile', mentor);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          <LandingTestimonialsSection
            cmsConfig={settings?.homeContent?.testimonials}
            items={testimonialItems}
          />
        </div>
      </section>

      {/* SECTION 6: COMPACT PRO & B2B DUO BANNER */}
      {showPricingSection && (
        <LandingPricingDuoSection
          proPricing={proPricing}
          onNavigateMembership={() => setActivePage('membership')}
          onNavigateCorporate={() => setActivePage('corporate-inquiry')}
        />
      )}

      {/* SECTION 8A: FAQ ACCORDION */}
      <LandingFaqSection
        cmsConfig={settings?.homeContent?.faq}
        onNavigateCourses={() => handleOpenCourses()}
        onNavigateMembership={() => {
          setActivePage('membership');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* SECTION 8B: FINAL CTA BANNER (Personalized by Auth & Subscription Tier) */}
      <LandingFinalCtaSection
        effectiveUser={effectiveUser}
        isLoggedIn={isLoggedIn}
        isInstructor={isInstructor}
        isAdmin={isAdmin}
        hasPro={hasPro}
        hasB2B={hasB2B}
        isPremiumStudent={isPremiumStudent}
        openAuthModal={openAuthModal}
        setActivePage={setActivePage}
        onOpenCourses={handleOpenCourses}
      />
    </div>
  );
}
