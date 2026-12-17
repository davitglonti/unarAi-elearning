import React, { useState, useEffect, useRef } from 'react';
import {
  Search, ArrowRight, GraduationCap, Briefcase, ShieldCheck, Star,
  Play, Award, Users, Headphones, CheckCircle, Calendar, Download,
  Check, X, ChevronDown, ChevronLeft, ChevronRight, BookOpen, Sparkles, LayoutDashboard,
  Rocket, Shuffle, TrendingUp, Compass, QrCode, Bot
} from 'lucide-react';
import { api, resolveBackendUrl } from '../services/api';
import { useSettings, defaultMembershipContent, defaultHomeContent, getProPlanPricing } from '../context/SettingsContext';
import {
  LandingMentorsSection,
  LandingFaqSection,
} from '../components/landing/LandingShowcaseSections';
import { LandingAiStudioSection } from '../components/landing/LandingAiStudioSection';
import { UnarFox } from '../components/UnarFox';

export default function LandingPage({
  currentUser,
  openAuthModal,
  openVideoModal,
  openAssessmentModal,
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
  const showSalesSections = !isPremiumStudent && !isInstructor && !isAdmin;
  const showPricingSection = !isPremiumStudent && !isInstructor && !isAdmin;
  const { settings } = useSettings();
  const proPricing = getProPlanPricing(settings);
  const membershipContent = settings?.membershipContent || defaultMembershipContent;
  const cmsPlans = (membershipContent.plans && membershipContent.plans.length > 0
    ? membershipContent.plans
    : defaultMembershipContent.plans
  ).filter((p) => p.isEnabled !== false);

  const [activeCategory, setActiveCategory] = useState('ყველა');
  const [billingCycle, setBillingCycle] = useState('annual'); // 'monthly' | 'annual'
  const [emailInput, setEmailInput] = useState('');
  const [liveCourses, setLiveCourses] = useState([]);
  const [liveCategories, setLiveCategories] = useState([]);
  const [featuredMentors, setFeaturedMentors] = useState([]);
  const [myCourses, setMyCourses] = useState([]);
  const [selectedIntentKey, setSelectedIntentKey] = useState(null);
  const [heroFoxIdx, setHeroFoxIdx] = useState(0);
  const [heroFoxPaused, setHeroFoxPaused] = useState(false);

  const HERO_FOX_SLIDES = [
    {
      variant: 'welcome',
      badge: 'AI მენტორი 24/7',
      title: 'პერსონალური AI მენტორი',
      speech: 'გამარჯობა! დააპაუზე ლექცია ნებისმიერ წამზე და მკითხე — ეკრანის კადრით აგიხსნი ყველაფერს ქართულად.',
      tags: ['კადრის ანალიზი', 'ქართული განმარტება'],
      targetSection: 'ai-studio',
    },
    {
      variant: 'thinking',
      badge: 'AI ძებნა & თავები',
      title: 'ჭკვიანი კონსპექტი და ძიება',
      speech: 'ყველა ვიდეო იშლება თავებად — ჩაწერე საჭირო სიტყვა და პირდაპირ იმ წამზე გადაგახვევ.',
      tags: ['სრული ტრანსკრიპტი', 'წამებში ძიება'],
      targetSection: 'ai-studio',
    },
    {
      variant: 'mentor',
      badge: 'პრაქტიკული სწავლა',
      title: 'პროექტები და AI ფლეშბარათები',
      speech: 'შექმენი შენი პროექტი ეტაპობრივად და გაიმყარე ცოდნა შენს შეცდომებზე აწყობილი ფლეშბარათებით.',
      tags: ['რეალური პროექტი', 'სმარტ ფლეშბარათები'],
      targetSection: 'ai-studio',
    },
    {
      variant: 'celebrate',
      badge: 'ოფიციალური სერტიფიკატი',
      title: 'QR-ვერიფიცირებული სერტიფიკატი',
      speech: 'ჩააბარე სასერტიფიკაციო ტესტი და მიიღე უნიკალური ID-ით დაცული სერტიფიკატი LinkedIn-ისთვის!',
      tags: ['QR ვერიფიკაცია', 'LinkedIn ბმული'],
      targetSection: 'courses',
    },
  ];

  useEffect(() => {
    if (heroFoxPaused) return undefined;
    const timer = setInterval(() => {
      setHeroFoxIdx((prev) => (prev + 1) % HERO_FOX_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroFoxPaused, HERO_FOX_SLIDES.length]);

  const activeHeroSlide = HERO_FOX_SLIDES[heroFoxIdx] || HERO_FOX_SLIDES[0];
  const pricingSliderRef = useRef(null);
  const testimonialsSliderRef = useRef(null);
  const intentPanelRef = useRef(null);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);

  const testimonialItems = (
    Array.isArray(settings?.homeContent?.testimonials?.items) &&
    settings.homeContent.testimonials.items.length > 0
      ? settings.homeContent.testimonials.items
      : defaultHomeContent.testimonials.items
  ).slice(0, 10);

  const scrollTestimonials = (direction) => {
    const slider = testimonialsSliderRef.current;
    if (!slider) return;
    const firstCard = slider.firstElementChild;
    const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : slider.clientWidth * 0.85;
    if (direction === 'prev' && slider.scrollLeft <= 10) {
      slider.scrollTo({ left: slider.scrollWidth, behavior: 'smooth' });
    } else if (direction === 'next' && slider.scrollLeft + slider.clientWidth >= slider.scrollWidth - 10) {
      slider.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      slider.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
    }
  };

  const scrollToTestimonialIndex = (idx) => {
    const slider = testimonialsSliderRef.current;
    if (!slider) return;
    const card = slider.children[idx];
    if (card) {
      slider.scrollTo({ left: card.offsetLeft, behavior: 'smooth' });
      setActiveTestimonialIdx(idx);
    }
  };

  useEffect(() => {
    if (!showPricingSection) return;
    const slider = pricingSliderRef.current;
    if (!slider || typeof window === 'undefined' || window.innerWidth >= 1024) return;

    const proIndex = cmsPlans.findIndex(
      (p) => p.isPopular || String(p.planId || p.id || '').toLowerCase().includes('pro')
    );
    const targetIdx = proIndex >= 0 ? proIndex : Math.min(1, cmsPlans.length - 1);
    const targetCard = slider.children[targetIdx];
    if (targetCard) {
      const left = Math.max(0, targetCard.offsetLeft - (slider.clientWidth - targetCard.clientWidth) / 2);
      slider.scrollTo({ left, behavior: 'auto' });
    }
  }, [showPricingSection, cmsPlans.length]);

  const modernThumbnails = [
    'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
  ];

  const getCleanThumb = (url, idx) => {
    if (!url || url.includes('explore_row_')) return modernThumbnails[idx % modernThumbnails.length];
    return resolveBackendUrl(url);
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.courses.getAll({ pageSize: 24 }).catch(() => null),
      api.categories.getAll().catch(() => []),
    ]).then(async ([coursesRes, categoriesRes]) => {
      if (!mounted) return;
      if (Array.isArray(categoriesRes) && categoriesRes.length > 0) {
        setLiveCategories(categoriesRes);
      }

      const rawList = Array.isArray(coursesRes) ? coursesRes : coursesRes?.items;
      const published = Array.isArray(rawList)
        ? rawList.filter((c) => c.isPublished !== false)
        : [];
      if (published.length > 0) {
        setLiveCourses(published.slice(0, 24));

        // Aggregate unique instructors from published courses and enrich with public profile metadata
        const map = new Map();
        for (const c of published) {
          const key = c.instructorId || c.instructorName;
          if (!key) continue;
          const prev = map.get(key) || {
            id: c.instructorId || c.instructorName,
            fullName: c.instructorName || 'ინსტრუქტორი',
            avatarUrl: c.instructorAvatar || null,
            specialty: c.categoryName || 'პრაქტიკული განათლება',
            coursesCount: 0,
            studentsCount: 0,
            ratingSum: 0,
            ratingItems: 0,
          };
          prev.coursesCount += 1;
          prev.studentsCount += Number(c.studentsCount || 0);
          prev.ratingSum += Number(c.averageRating || 5);
          prev.ratingItems += 1;
          if (!prev.avatarUrl && c.instructorAvatar) prev.avatarUrl = c.instructorAvatar;
          map.set(key, prev);
        }

        const baseMentors = Array.from(map.values())
          .sort((a, b) => b.studentsCount - a.studentsCount || b.coursesCount - a.coursesCount)
          .slice(0, 4)
          .map((m) => ({
            ...m,
            averageRating: m.ratingItems > 0 ? m.ratingSum / m.ratingItems : 5,
          }));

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

  const intentGoals = [
    {
      key: 'career-start',
      label: 'კარიერის დაწყება',
      icon: Rocket,
      foxVariant: 'celebrate',
      foxSpeech: 'შესანიშნავი დასაწყისია! ნაბიჯ-ნაბიჯ გაგატარებ ნულიდან პირველ პროექტამდე.',
      filterCategory: 'ტექნოლოგიები',
      badge: 'დამწყებთათვის • ნულიდან',
      title: 'პირველი ნაბიჯები ახალ პროფესიაში',
      description: 'ნულიდან აგებული პრაქტიკული კურსები, მენტორის უკუკავშირი და სერტიფიკატი პირველი სამსახურისთვის.',
      ctaLabel: 'ყველა დამწყები კურსი',
      secondaryLabel: 'კურსების სექცია',
      secondaryScrollTo: 'courses',
      preset: { level: 'Beginner' },
    },
    {
      key: 'career-switch',
      label: 'პროფესიის შეცვლა',
      icon: Shuffle,
      foxVariant: 'celebrate',
      foxSpeech: 'ახალი პროფესია რეალური პორტფოლიოთი — ერთად გავივლით ყველა პრაქტიკულ ეტაპს!',
      filterCategory: 'დიზაინი',
      badge: 'ბესტსელერები • პორტფოლიო',
      title: 'სრული გარდაქმნა და დასაქმებისთვის მომზადება',
      description: 'ყველაზე მოთხოვნადი პროგრამები რეალური პროექტებით, რათა სწრაფად გადახვიდე ახალ სფეროში.',
      ctaLabel: 'ყველა ბესტსელერის ნახვა',
      secondaryLabel: 'კურსების სექცია',
      secondaryScrollTo: 'courses',
      preset: { popularOnly: true },
    },
    {
      key: 'upskill',
      label: 'კვალიფიკაციის ამაღლება',
      icon: TrendingUp,
      foxVariant: 'mentor',
      foxSpeech: 'კვალიფიკაციის ასამაღლებლად პრაქტიკული ქეისები, AI ტესტები და სმარტ ფლეშბარათები გელოდება.',
      filterCategory: 'ტექნოლოგიები',
      badge: 'Intermediate & Pro',
      title: 'გააღრმავე პრაქტიკული ცოდნა და უნარები',
      description: 'საშუალო და მაღალი დონის კურსები თანამედროვე არქიტექტურაში, ანალიტიკასა და მენეჯმენტში.',
      ctaLabel: 'კვალიფიკაციის კურსები',
      secondaryLabel: showPricingSection ? 'UnarAi Pro გამოწერა' : 'კურსების კატალოგი',
      secondaryPage: showPricingSection ? 'membership' : 'courses',
      preset: { level: 'Intermediate' },
    },
    {
      key: 'discover',
      label: 'ახალი თემების აღმოჩენა',
      icon: Compass,
      foxVariant: 'mentor',
      foxSpeech: 'დაათვალიერე ყველა მიმართულება — AI-დან დაწყებული, დიზაინითა და ბიზნესით დამთავრებული!',
      filterCategory: 'ყველა',
      badge: 'ტრენდული • ყველა სფერო',
      title: 'აღმოაჩინე ახალი მიმართულებები და ტექნოლოგიები',
      description: 'შეარჩიე საინტერესო კურსი AI-ის, დიზაინის, მარკეტინგისა და ბიზნესის მიმართულებით.',
      ctaLabel: 'სრული კატალოგის გახსნა',
      secondaryLabel: 'პოპულარული კურსები',
      secondaryScrollTo: 'courses',
      preset: {},
    },
  ];

  const getRecommendedCoursesForIntent = (goalKey) => {
    const pool = liveCourses.length > 0 ? liveCourses : fallbackCourses;
    const scoreOf = (c) => (Number(c.studentsCount || 0) * 2) + (Number(c.averageRating || 4.8) * 10);

    if (goalKey === 'career-start') {
      const matched = pool.filter((c) => {
        const lvl = String(c.level || '').toLowerCase();
        return lvl.includes('beginner') || lvl.includes('დამწყები') || lvl.includes('ყველა') || Number(c.price || 0) === 0;
      });
      const rest = pool.filter((c) => !matched.includes(c));
      return [...matched, ...rest].slice(0, 3);
    }

    if (goalKey === 'career-switch') {
      return [...pool]
        .sort((a, b) => scoreOf(b) - scoreOf(a))
        .slice(0, 3);
    }

    if (goalKey === 'upskill') {
      const matched = pool.filter((c) => {
        const lvl = String(c.level || '').toLowerCase();
        return lvl.includes('intermediate') || lvl.includes('advanced') || lvl.includes('საშუალო') || lvl.includes('პრაქტიკული');
      });
      const rest = pool.filter((c) => !matched.includes(c));
      return [...matched, ...rest].slice(0, 3);
    }

    // 'discover' — prefer distinct categories so the user sees breadth
    const picked = [];
    const seenCategories = new Set();
    for (const c of pool) {
      const cat = String(c.categoryName || c.category || '').toLowerCase();
      if (!seenCategories.has(cat)) {
        seenCategories.add(cat);
        picked.push(c);
      }
      if (picked.length === 3) break;
    }
    if (picked.length < 3) {
      for (const c of pool) {
        if (!picked.includes(c)) picked.push(c);
        if (picked.length === 3) break;
      }
    }
    return picked;
  };

  const activeIntentGoal = intentGoals.find((g) => g.key === selectedIntentKey) || null;
  const intentCourses = activeIntentGoal ? getRecommendedCoursesForIntent(activeIntentGoal.key) : [];

  const handleToggleIntentGoal = (goalKey) => {
    const matchedGoal = intentGoals.find((g) => g.key === goalKey);
    setSelectedIntentKey((prev) => {
      const next = prev === goalKey ? null : goalKey;
      if (next && matchedGoal?.filterCategory) {
        setActiveCategory(matchedGoal.filterCategory);
      } else if (!next) {
        setActiveCategory('ყველა');
      }
      if (next) {
        requestAnimationFrame(() => {
          intentPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
      return next;
    });
  };

  const handleOpenCourse = (course) => {
    if (course?.id) {
      setActivePage('course-detail', course);
    } else {
      setActivePage('courses');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fallbackCourses = [
    {
      id: null,
      title: 'პროდუქტის UI/UX დიზაინი და დიზაინ სისტემები',
      description: 'შეისწავლეთ მომხმარებლის კვლევა, Wireframing, Figma-ს კომპონენტები, Auto-layout და შექმენით 3 რეალური პროექტი.',
      categoryName: 'დიზაინი',
      badge: 'ბესტსელერი',
      tag: 'Figma & Design Systems',
      level: 'დამწყები → PRO',
      duration: '42 საათი (24 ლექცია)',
      rating: '4.9 (1.4k)',
      instructorName: 'გიორგი ივანიძე',
      instructorRole: 'Lead Product Designer @ Silknet',
      price: 189,
      thumbnailUrl: 'https://images.unsplash.com/photo-1586717791821-3f44a563fa4c?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: null,
      title: 'Full-Stack დეველოპმენტი: React, Next.js & Node.js',
      description: 'სრულყოფილი ვებ აპლიკაციების აწყობა, API არქიტექტურა, PostgreSQL მონაცემთა ბაზები და AWS Cloud Deployment.',
      categoryName: 'ტექნოლოგიები',
      badge: 'ახალი კურსი',
      tag: 'Full-Stack',
      level: 'საშუალო დონე',
      duration: '56 საათი (32 ლექცია)',
      rating: '4.95 (890)',
      instructorName: 'დავით მაისურაძე',
      instructorRole: 'Senior Tech Lead @ EPAM',
      price: 249,
      thumbnailUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: null,
      title: 'Python მონაცემთა ანალიზისთვის და AI ინტეგრაცია',
      description: 'Pandas, NumPy, მონაცემთა ვიზუალიზაცია Tableau-ში და LLM API-ების გამოყენება ბიზნეს ამოცანებში.',
      categoryName: 'ტექნოლოგიები',
      badge: 'B2B რეკომენდებული',
      tag: 'AI & Analytics',
      level: 'ყველა დონე',
      duration: '38 საათი (20 ლექცია)',
      rating: '4.88 (620)',
      instructorName: 'თამარ გაჩეჩილაძე',
      instructorRole: 'Data Scientist @ TBC Bank',
      price: 210,
      thumbnailUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: null,
      title: 'IT პროექტების მართვა & Agile / Scrum პრაქტიკა',
      description: 'Jira, Confluence, სპრინტების დაგეგმვა, რისკების მართვა და გუნდური კომუნიკაციის საერთაშორისო სტანდარტები.',
      categoryName: 'ბიზნესი',
      badge: 'Agile / Scrum',
      tag: 'Management',
      level: 'დამწყები → PRO',
      duration: '30 საათი (16 ლექცია)',
      rating: '4.92 (510)',
      instructorName: 'ალექსანდრე ლორთქიფანიძე',
      instructorRole: 'Agile Coach & PMP Certified',
      price: 199,
      thumbnailUrl: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: null,
      title: 'ციფრული მარკეტინგის სრული კურსი: Meta, Google Ads & SEO',
      description: 'რეკლამების მართვა, გაყიდვების ძაბრები (Funnels), GA4 ანალიტიკა და კონვერტაციის ოპტიმიზაცია.',
      categoryName: 'მარკეტინგი',
      badge: 'Growth',
      tag: 'Marketing',
      level: 'პრაქტიკული',
      duration: '28 საათი (18 ლექცია)',
      rating: '4.85 (940)',
      instructorName: 'ნათია წიკლაური',
      instructorRole: 'Head of Growth @ Leavingstone',
      price: 179,
      thumbnailUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
    },
  ];

  const displayedCourses = (liveCourses.length > 0 ? liveCourses : fallbackCourses).filter((c) => {
    if (activeCategory === 'ყველა') return true;
    const cat = (c.categoryName || c.category || '').toLowerCase();
    return cat.includes(activeCategory.toLowerCase());
  });

  return (
    <div className="w-full pt-20 bg-[#FAFAFB] text-[#0B0719]">
      {/* SECTION 1: HERO SECTION (1-to-1 Stitch) */}
      <section className="relative w-full pt-10 pb-20 lg:pt-16 lg:pb-24 overflow-hidden bg-gradient-to-b from-[#FAFAFB] via-[#F4F4F6] to-[#FAFAFB]">
        <div className="absolute -top-32 -left-20 w-96 h-96 rounded-full bg-[#6D28D9]/5 blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 right-0 w-[500px] h-[500px] rounded-full bg-[#006C49]/5 blur-3xl pointer-events-none" />

        <div className="max-w-[1640px] mx-auto px-6 lg:px-12 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content Column */}
            <div className="lg:col-span-6 flex flex-col gap-6">
              <button
                type="button"
                onClick={() => scrollToSection('ai-studio')}
                className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-[#0B0719] text-[11px] font-semibold tracking-wide shadow-2xs transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#6C2BFF] shrink-0" />
                <span>
                  {isLoggedIn
                    ? hasB2B
                      ? `${effectiveUser.activeOrganizationName || 'B2B'} — კორპორატიული პრემიუმ წვდომა და AI სტუდია`
                      : hasPro
                      ? 'UnarAi Pro წვდომა აქტიურია — კურსები და AI მენტორი შეზღუდვების გარეშე'
                      : isInstructor
                      ? 'ლექტორის რეჟიმი — შექმენით და მართეთ კურსები AI ინსტრუმენტებით'
                      : isAdmin
                      ? 'ადმინისტრატორის რეჟიმი'
                      : `გამარჯობა, ${(effectiveUser.fullName || '').split(' ')[0] || 'სტუდენტო'} — სცადე AI სასწავლო სტუდია`
                    : 'პერსონალური AI მენტორი ყოველ ვიდეო ლექციაზე →'}
                </span>
              </button>

              <h1 className="text-3xl sm:text-5xl font-bold text-[#0B0719] leading-[1.2] tracking-tight">
                დაეუფლე მოთხოვნად{' '}
                <span className="text-[#6D28D9] underline decoration-[#7C3AED] decoration-wavy decoration-2">
                  პროფესიებს
                </span>{' '}
                პრაქტიკოსი მენტორებისგან
              </h1>

              <p className="text-base sm:text-lg text-[#464555] max-w-2xl leading-relaxed">
                ქართულენოვანი ონლაინ აკადემია B2C სტუდენტებისა და B2B კორპორატიული გუნდებისთვის — პრაქტიკული ვიდეო კურსები, ჩაშენებული AI სასწავლო სტუდია და ვერიფიცირებული სერტიფიკატები.
              </p>

              {/* CTA Buttons adapted by auth & subscription tier */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                {!isLoggedIn ? (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="px-8 py-3.5 rounded-xl bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-md shadow-[#6D28D9]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>დაიწყე სწავლა უფასოდ</span>
                    <GraduationCap className="w-4 h-4" />
                  </button>
                ) : isInstructor ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePage('instructor-dashboard')}
                      className="px-8 py-3.5 rounded-lg bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      <span>ლექტორის სტუდია</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCourses}
                      className="px-6 py-3.5 rounded-lg bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#0B0719] text-[13px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-[#6D28D9]" />
                      <span>კურსების კატალოგი</span>
                    </button>
                  </>
                ) : isAdmin ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePage('admin-dashboard')}
                      className="px-8 py-3.5 rounded-lg bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      <span>ადმინისტრირების პანელი</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCourses}
                      className="px-6 py-3.5 rounded-lg bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#0B0719] text-[13px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-[#6D28D9]" />
                      <span>კურსების კატალოგი</span>
                    </button>
                  </>
                ) : isPremiumStudent ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePage('dashboard')}
                      className="px-8 py-3.5 rounded-lg bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>ჩემს სწავლაზე გადასვლა</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCourses}
                      className="px-6 py-3.5 rounded-lg bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#0B0719] text-[13px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <GraduationCap className="w-4 h-4 text-[#6D28D9]" />
                      <span>ყველა კურსის ნახვა</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setActivePage('dashboard')}
                      className="px-8 py-3.5 rounded-lg bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>ჩემი სწავლა</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePage('membership')}
                      className="px-6 py-3.5 rounded-lg bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#6D28D9] text-[13px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Pro პაკეტზე გადასვლა</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Right Visual Showcase or Continue Learning Card for Students */}
            <div className="lg:col-span-6 relative">
              {isLoggedIn && userRole === 'Student' && continueCourse ? (
                <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xl border border-[#E2E8F0] space-y-5 max-w-2xl mx-auto">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-xs font-bold">
                      <Play className="w-3.5 h-3.5 fill-[#6D28D9]" />
                      <span>განაგრძე სწავლა</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePage('dashboard')}
                      className="text-xs font-bold text-[#464555] hover:text-[#6D28D9] transition-colors cursor-pointer"
                    >
                      ყველა ჩემი კურსი ({myCourses.length}) →
                    </button>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden aspect-[16/9] bg-[#EEEEF2] border border-[#E2E8F0]">
                    <img
                      src={getCleanThumb(continueCourse.thumbnailUrl, 0)}
                      alt={continueCourse.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0719]/85 via-[#0B0719]/20 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 text-white space-y-1.5">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#006C49] text-white text-[10px] font-bold">
                        {continueCourse.progressPercentage >= 100
                          ? 'დასრულებულია'
                          : `${Math.round(continueCourse.progressPercentage || 0)}% გავლილია`}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold leading-snug line-clamp-2">
                        {continueCourse.title}
                      </h3>
                      <p className="text-xs text-white/80">{continueCourse.instructorName || 'UnarAi მენტორი'}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="w-full h-2 rounded-full bg-[#EEEEF2] overflow-hidden">
                      <div
                        className="h-full bg-[#006C49] rounded-full transition-all"
                        style={{ width: `${Math.min(100, Math.max(4, Math.round(continueCourse.progressPercentage || 0)))}%` }}
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePage('course-player', continueCourse);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>ლექციის გაგრძელება</span>
                      </button>

                      {myCourses.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {myCourses.slice(1, 3).map((c) => (
                            <button
                              key={c.id || c.courseId}
                              type="button"
                              onClick={() => {
                                setActivePage('course-player', c);
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-[11px] font-semibold max-w-[170px] truncate transition-colors cursor-pointer"
                              title={c.title}
                            >
                              {c.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
              <div
                className="relative w-full max-w-xl mx-auto"
                onMouseEnter={() => setHeroFoxPaused(true)}
                onMouseLeave={() => setHeroFoxPaused(false)}
              >
                <div className="rounded-3xl bg-[#0B0719] text-white p-6 sm:p-8 shadow-2xl border border-white/10 relative overflow-hidden">
                  <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-[#7C3AED]/25 blur-3xl pointer-events-none" />
                  <div className="absolute -bottom-16 -left-16 w-52 h-52 rounded-full bg-[#00C896]/15 blur-3xl pointer-events-none" />

                  <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
                    <div className="shrink-0 flex flex-col items-center">
                      <UnarFox
                        variant={activeHeroSlide.variant}
                        size={164}
                        className="max-sm:!w-[124px] max-sm:!h-[124px]"
                      />
                    </div>

                    <div className="flex-1 space-y-3.5 text-center sm:text-left min-w-0">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-violet-200">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>{activeHeroSlide.badge}</span>
                      </div>

                      <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                        {activeHeroSlide.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                        „{activeHeroSlide.speech}“
                      </p>

                      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                        {activeHeroSlide.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-[11px] text-zinc-300 font-semibold"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Standalone Fox Slider Controls */}
                  <div className="relative z-10 mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      {HERO_FOX_SLIDES.map((s, idx) => (
                        <button
                          key={s.title}
                          type="button"
                          aria-label={`სლაიდი ${idx + 1}: ${s.title}`}
                          onClick={() => setHeroFoxIdx(idx)}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            heroFoxIdx === idx
                              ? 'w-7 bg-[#7C3AED]'
                              : 'w-2 bg-white/25 hover:bg-white/45'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => scrollToSection(activeHeroSlide.targetSection)}
                        className="text-[11px] font-semibold text-violet-200 hover:text-white mr-1 cursor-pointer"
                      >
                        დეტალურად →
                      </button>
                      <button
                        type="button"
                        aria-label="წინა სლაიდი"
                        onClick={() =>
                          setHeroFoxIdx((prev) => (prev - 1 + HERO_FOX_SLIDES.length) % HERO_FOX_SLIDES.length)
                        }
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="შემდეგი სლაიდი"
                        onClick={() => setHeroFoxIdx((prev) => (prev + 1) % HERO_FOX_SLIDES.length)}
                        className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>

          {/* Goal Intent Bar (Interactive quick discovery + inline personalized preview) */}
          <div className="mt-12 flex flex-col gap-4">
            <div className="bg-[#F4F4F6]/90 border border-[#E2E8F0] rounded-2xl p-4 sm:px-6 sm:py-5 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
              <div className="flex flex-col">
                <span className="text-sm sm:text-base font-bold text-[#0B0719] whitespace-nowrap">
                  რა მიზნით ეწვიეთ UnarAi-ს დღეს?
                </span>
                <span className="text-[11px] text-[#464555] font-medium mt-0.5">
                  აირჩიე მიზანი და იხილე შენზე მორგებული კურსები
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                {intentGoals.map((item) => {
                  const Icon = item.icon;
                  const isActive = selectedIntentKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-expanded={isActive}
                      onClick={() => handleToggleIntentGoal(item.key)}
                      className={`rounded-xl p-2 pr-3 flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer group border ${
                        isActive
                          ? 'bg-[#6D28D9] border-[#6D28D9] text-white shadow-md shadow-[#6D28D9]/20 -translate-y-0.5'
                          : 'bg-white hover:border-[#7C3AED] hover:shadow-md border-[#E2E8F0] text-[#0B0719]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F4F4F6] group-hover:bg-[#6C2BFF] text-[#0B0719] group-hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <span
                          className={`text-xs sm:text-[13px] font-bold leading-snug ${
                            isActive ? 'text-white' : 'text-[#0B0719]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          isActive
                            ? 'rotate-180 text-white/90'
                            : 'text-[#777587] group-hover:text-[#6D28D9]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expanded Personalized Recommendation Drawer */}
            {activeIntentGoal && (
              <div
                ref={intentPanelRef}
                className="bg-white border border-[#E4E4E7] rounded-2xl p-5 sm:p-7 shadow-lg shadow-[#6D28D9]/5 animate-in fade-in slide-in-from-top-2 duration-200"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#F4F4F6] text-[#6D28D9] flex items-center justify-center shrink-0 mt-0.5">
                      {React.createElement(activeIntentGoal.icon, { className: 'w-5 h-5' })}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-[10px] font-bold uppercase tracking-wider">
                          {activeIntentGoal.badge}
                        </span>
                        <span className="text-[11px] font-semibold text-[#006C49]">
                          • {intentCourses.length} შერჩეული რეკომენდაცია
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-bold text-[#0B0719] mt-1">
                        {activeIntentGoal.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#464555] mt-0.5">
                        {activeIntentGoal.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeIntentGoal.secondaryScrollTo) {
                          scrollToSection(activeIntentGoal.secondaryScrollTo);
                        } else if (activeIntentGoal.secondaryPage) {
                          setActivePage(activeIntentGoal.secondaryPage);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#6D28D9] text-xs font-bold transition-colors cursor-pointer"
                    >
                      {activeIntentGoal.secondaryLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIntentGoal(activeIntentGoal.preset)}
                      className="px-4 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#7C3AED] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                    >
                      <span>{activeIntentGoal.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIntentKey(null)}
                      aria-label="დახურვა"
                      className="w-9 h-9 rounded-xl border border-[#E2E8F0] hover:bg-slate-50 text-[#777587] hover:text-[#0B0719] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Recommended Course Mini-Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
                  {intentCourses.map((course, idx) => (
                    <button
                      key={course.id || `${activeIntentGoal.key}-${idx}`}
                      type="button"
                      onClick={() => handleOpenCourse(course)}
                      className="group w-full text-left rounded-xl border border-[#E2E8F0] hover:border-[#7C3AED] bg-[#FAFAFB] hover:bg-white p-3.5 flex gap-3.5 items-center transition-all cursor-pointer hover:shadow-md"
                    >
                      <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-[#EEEEF2] shrink-0 relative">
                        <img
                          src={getCleanThumb(course.thumbnailUrl, idx)}
                          alt={course.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-[#F4F4F6] text-[#6D28D9] font-bold truncate">
                            {course.categoryName || course.level || 'კურსი'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#0B0719] shrink-0">
                            <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                            {course.rating || (course.averageRating ? Number(course.averageRating).toFixed(1) : '4.9')}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-[#0B0719] group-hover:text-[#6D28D9] transition-colors line-clamp-2 leading-snug">
                          {course.title}
                        </h4>
                        <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                          <span className="font-bold text-[#006C49]">
                            {Number(course.price || 0) === 0 ? 'უფასო' : `${course.price} ₾`}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#6D28D9] group-hover:translate-x-0.5 transition-transform">
                            <span>ნახვა</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Trust Strip: Monochrome Partner Logos + 3 Real Platform Advantages */}
          <div className="mt-10 bg-white/90 backdrop-blur rounded-2xl p-6 sm:p-7 shadow-sm border border-[#E2E8F0] space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
              <div className="flex items-center gap-3.5 pt-2 md:pt-0 md:pr-4">
                <div className="w-11 h-11 rounded-xl bg-[#F4F4F6] text-[#6D28D9] flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0B0719]">24/7 AI მენტორი</div>
                  <p className="text-xs text-[#464555] mt-0.5">მყისიერი ახსნა ვიდეოს ნებისმიერ წამზე</p>
                </div>
              </div>
              <div className="flex items-center gap-3.5 pt-4 md:pt-0 md:px-6">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#006C49] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0B0719]">100% ქართულენოვანი პრაქტიკა</div>
                  <p className="text-xs text-[#464555] mt-0.5">რეალური ქეისები, ტესტები და ფლეშბარათები</p>
                </div>
              </div>
              <div className="flex items-center gap-3.5 pt-4 md:pt-0 md:pl-6">
                <div className="w-11 h-11 rounded-xl bg-[#F4F4F6] text-[#6D28D9] flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#0B0719]">QR-ვერიფიცირებული სერტიფიკატი</div>
                  <p className="text-xs text-[#464555] mt-0.5">უნიკალური ID კოდი და LinkedIn ინტეგრაცია</p>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[#E2E8F0] flex flex-col md:flex-row items-center justify-between gap-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777587] whitespace-nowrap">
                პარტნიორი ორგანიზაციები:
              </span>
              <div className="flex flex-wrap items-center justify-center gap-6 md:gap-10 opacity-65 grayscale">
                {['საქართველოს ბანკი', 'TBC BANK', 'SILKNET', 'EPAM Systems', 'TEGETA MOTORS'].map((brand) => (
                  <span key={brand} className="text-sm sm:text-base font-bold tracking-tight text-[#0B0719]">
                    {brand}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: POPULAR COURSES GRID */}
      <section className="w-full py-16 lg:py-24 bg-[#F4F4F6]" id="courses">
        <div className="max-w-[1640px] mx-auto px-6 lg:px-12 flex flex-col gap-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-[#6D28D9] uppercase font-bold tracking-widest">
                  პრაქტიკული განათლება
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#0B0719]">
                  <Sparkles className="w-3 h-3 text-[#6D28D9]" />
                  <span>Unar AI მენტორით</span>
                </span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-semibold text-[#0B0719] mt-1">
                პოპულარული კურსები &amp; სერტიფიკატები
              </h2>
              <p className="text-base text-[#464555] mt-2 max-w-xl">
                ისწავლე ინდუსტრიის ტოპ ექსპერტებთან ერთად. ყველა კურსი მოიცავს პრაქტიკულ პროექტებს, AI მხარდაჭერასა და სერტიფიკატს.
              </p>
            </div>

            <div className="w-full lg:w-auto flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EEEEF2] rounded-xl">
              {['ყველა', 'ტექნოლოგიები', 'დიზაინი', 'ბიზნესი', 'მარკეტინგი'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 py-2 rounded-lg text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeCategory === cat
                      ? 'bg-white text-[#6D28D9] shadow-sm'
                      : 'text-[#464555] hover:text-[#0B0719]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Course Cards Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(displayedCourses.length > 0 ? displayedCourses : fallbackCourses).slice(0, showPricingSection ? 5 : 6).map((course, idx) => {
              const rawBadge = String(course.badge || course.categoryName || 'პოპულარული').trim();
              const cleanBadge = rawBadge.toLowerCase().includes('ui/ux')
                ? 'UI/UX დიზაინი'
                : rawBadge;
              const cleanDescription =
                course.description && String(course.description).trim().length > 10
                  ? course.description
                  : 'პრაქტიკაზე დაფუძნებული ვიდეო კურსი ჩაშენებული AI მენტორით, ტესტებითა და ვერიფიცირებული სერტიფიკატით.';

              return (
              <div
                key={course.id || idx}
                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col group border border-[#E2E8F0]"
              >
                <div className="relative h-48 w-full overflow-hidden bg-[#EEEEF2]">
                  <img
                    src={getCleanThumb(course.thumbnailUrl, idx)}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-[#006C49] text-white text-[11px] font-semibold shadow-sm">
                      {cleanBadge}
                    </span>
                  </div>
                  <div className="absolute bottom-3 right-3 bg-white/90 px-2 py-1 rounded text-[#0B0719] text-[11px] flex items-center gap-1 font-semibold">
                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    <span>{course.rating || '4.9'}</span>
                  </div>
                </div>

                <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#EEEEF2] text-[#464555] font-semibold">
                        {course.level || 'ყველა დონე'}
                      </span>
                      <span className="text-[#777587]">• {course.duration || 'პრაქტიკული კურსი'}</span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0B0719] group-hover:text-[#6D28D9] transition-colors line-clamp-2">
                      {course.title}
                    </h3>
                    <p className="text-sm text-[#464555] mt-2 line-clamp-2">{cleanDescription}</p>
                  </div>

                  <div>
                    <div className="flex items-center gap-3 pt-3">
                      <div className="w-9 h-9 rounded-full bg-[#F1F0F5] text-[#6D28D9] flex items-center justify-center font-bold text-xs shrink-0">
                        {(course.instructorName || 'UnarAi')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w.charAt(0).toUpperCase())
                          .join('')}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-[13px] text-[#0B0719] font-semibold truncate">
                          {course.instructorName || 'UnarAi მენტორი'}
                        </span>
                        <span className="text-[11px] text-[#777587] truncate">
                          {course.instructorRole || 'Senior Instructor'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-[#006C49] font-semibold block">
                          {hasB2B ? 'B2B წვდომით უფასო' : hasPro ? 'PRO წვდომით უფასო' : 'გამოწერით უფასო'}
                        </span>
                        <span className="text-lg font-bold text-[#0B0719]">
                          {Number(course.price || 0) === 0 ? 'უფასო' : `${course.price} ₾`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenCourse(course)}
                        className="px-4 py-2 rounded-lg bg-[#F4F4F6] hover:bg-[#6D28D9] hover:text-white text-[#6D28D9] text-[13px] font-semibold transition-colors cursor-pointer"
                      >
                        დეტალურად
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}

            {/* Course 6: UNARAI UNLIMITED PASS Promo Card (hidden for B2B, Pro, Instructor, Admin) */}
            {showPricingSection && (
            <div className="bg-[#0B0719] rounded-2xl p-6 text-white flex flex-col justify-between shadow-xl border border-white/10 relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-44 h-44 bg-[#6C2BFF]/25 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -left-8 -bottom-8 w-36 h-36 bg-emerald-500/15 rounded-full blur-2xl pointer-events-none" />
              <div className="relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-violet-200 font-semibold">
                  <Sparkles className="w-3 h-3 text-violet-300" />
                  UNARAI PRO PASS
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold mt-4 leading-tight text-white">
                  მიიღე წვდომა ყველა პრემიუმ კურსზე ერთი გამოწერით
                </h3>
                <p className="text-sm text-zinc-300 mt-3 leading-relaxed">
                  სრული კატალოგი, ყოველთვიური ახალი კურსები, ვერიფიცირებული სერტიფიკატები და AI სასწავლო სტუდია შეუზღუდავად.
                </p>
              </div>
              <div className="mt-8 flex flex-col gap-3 relative z-10">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">{proPricing.formattedStarting}</span>
                  <span className="text-sm text-zinc-400">/ თვეში</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('membership')}
                  className="w-full py-3.5 rounded-xl bg-white text-[#0B0719] text-[13px] font-bold text-center hover:bg-zinc-100 transition-colors shadow-md cursor-pointer"
                >
                  გამოიწერე UnarAi PRO
                </button>
              </div>
            </div>
            )}
          </div>

          <div className="flex justify-center mt-2">
            <button
              type="button"
              onClick={handleOpenCourses}
              className="px-8 py-3.5 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-[#0B0719] text-[13px] font-semibold transition-colors flex items-center gap-2 shadow-2xs cursor-pointer"
            >
              <span>კატალოგის სრულად ნახვა</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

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

          <div className="pt-12 border-t border-[#E2E8F0] flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <span className="text-[11px] text-[#006C49] font-bold uppercase tracking-widest">
                {settings?.homeContent?.testimonials?.badge || 'ისტორიები & წარმატება'}
              </span>
              <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B0719] mt-1 break-words">
                {settings?.homeContent?.testimonials?.title || 'რას ამბობენ UnarAi-ს კურსდამთავრებულები'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-between md:justify-end gap-4">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <div className="flex items-center text-amber-400">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star key={n} className="w-5 h-5 fill-amber-400" />
                  ))}
                </div>
                <span className="text-base sm:text-lg font-bold text-[#0B0719] whitespace-nowrap">4.9 / 5.0</span>
                <span className="text-xs sm:text-sm text-[#777587] whitespace-nowrap">ვერიფიცირებული შეფასებები</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="წინა შეფასება"
                  onClick={() => scrollTestimonials('prev')}
                  className="w-10 h-10 rounded-full bg-white hover:bg-[#0B0719] text-[#0B0719] hover:text-white border border-[#E2E8F0] hover:border-[#0B0719] shadow-xs flex items-center justify-center transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-xs font-bold text-[#464555] min-w-[44px] text-center tabular-nums">
                  {activeTestimonialIdx + 1} / {testimonialItems.length}
                </span>
                <button
                  type="button"
                  aria-label="შემდეგი შეფასება"
                  onClick={() => scrollTestimonials('next')}
                  className="w-10 h-10 rounded-full bg-white hover:bg-[#0B0719] text-[#0B0719] hover:text-white border border-[#E2E8F0] hover:border-[#0B0719] shadow-xs flex items-center justify-center transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          <div
            ref={testimonialsSliderRef}
            onScroll={() => {
              const slider = testimonialsSliderRef.current;
              if (!slider) return;
              const firstCard = slider.firstElementChild;
              const step = firstCard ? firstCard.getBoundingClientRect().width + 20 : 320;
              const idx = Math.min(
                testimonialItems.length - 1,
                Math.max(0, Math.round(slider.scrollLeft / step))
              );
              setActiveTestimonialIdx(idx);
            }}
            className="flex gap-4 md:gap-6 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth -mx-6 px-6 md:mx-0 md:px-0 pb-2"
          >
            {testimonialItems.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="w-[85vw] max-w-[340px] md:w-[calc((100%-3rem)/3)] md:max-w-none shrink-0 snap-start bg-[#FAFAFB] p-6 sm:p-8 rounded-2xl shadow-2xs border border-[#E2E8F0] flex flex-col justify-between gap-6"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex text-amber-400 gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="w-4 h-4 fill-amber-400" />
                      ))}
                    </div>
                    <span className="text-[11px] px-2.5 py-0.5 rounded bg-emerald-50 text-[#00714D] border border-emerald-200/80 font-semibold whitespace-nowrap">
                      {item.badge || 'ვერიფიცირებული'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-[#0B0719] leading-relaxed">{item.quote}</p>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <div className="w-11 h-11 rounded-full bg-white border border-zinc-200 text-[#0B0719] flex items-center justify-center font-bold text-sm shrink-0">
                    {item.initials || (item.name || 'S').slice(0, 2)}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] text-[#0B0719] font-semibold truncate">{item.name}</span>
                    <span className="text-xs text-[#777587] truncate">{item.role}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Dot Navigation */}
          <div className="flex items-center justify-center gap-2">
            {testimonialItems.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`შეფასება ${idx + 1}`}
                onClick={() => scrollToTestimonialIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  activeTestimonialIdx === idx
                    ? 'w-7 bg-[#0B0719]'
                    : 'w-2 bg-[#CBD5E1] hover:bg-[#94A3B8]'
                }`}
              />
            ))}
          </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: COMPACT PRO & B2B DUO BANNER */}
      {showPricingSection && (
      <section className="w-full py-16 lg:py-20 bg-[#F4F4F6]" id="pricing">
        <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Pro Card with UnarFox Celebrate */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#6D28D9]/25 shadow-lg flex flex-col justify-between gap-6 relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-3 flex-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-[11px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-3.5 h-3.5" />
                    UnarAi Pro
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0719] leading-tight">
                    სრული წვდომა ყველა კურსსა და AI სტუდიაზე
                  </h2>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl sm:text-4xl font-extrabold text-[#6D28D9]">
                      {proPricing.formattedStarting}
                    </span>
                    <span className="text-sm text-[#464555]">/ თვეში</span>
                  </div>
                </div>
                <UnarFox
                  variant="celebrate"
                  size={130}
                  className="shrink-0 max-sm:!w-[96px] max-sm:!h-[96px]"
                />
              </div>

              <div className="space-y-2.5 text-sm text-[#0B0719]">
                {[
                  'კატალოგის ყველა პრემიუმ კურსი და სერტიფიკატი',
                  '24/7 AI მენტორი, კონსპექტები და ფლეშბარათები',
                  'გამოწერის გაუქმება ნებისმიერ დროს 1 კლიკით',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-[#006C49] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setActivePage('membership')}
                  className="w-full py-3.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B1DF0] text-white text-[13px] font-bold shadow-md transition-colors cursor-pointer"
                >
                  UnarAi Pro პაკეტების ნახვა →
                </button>
              </div>
            </div>

            {/* B2B Corporate Card */}
            <div className="bg-[#0B0719] text-white rounded-3xl p-6 sm:p-8 border border-white/10 shadow-xl flex flex-col justify-between gap-6 relative overflow-hidden" id="b2b">
              <div className="absolute -top-20 -right-20 w-64 h-64 bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
              <div className="space-y-3 relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                  <Briefcase className="w-3.5 h-3.5" />
                  UnarAi Business (B2B)
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                  გააძლიერე შენი გუნდი კორპორატიული ლიცენზიებით
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  ცენტრალიზებული სასწავლო სივრცე კომპანიებისთვის — ადგილების მართვა, HR პროგრეს-რეპორტები და ინვოისით ანგარიშსწორება.
                </p>
              </div>

              <div className="space-y-2.5 text-sm text-zinc-100 relative z-10">
                {[
                  'მოქნილი Seats და გუნდის წევრების როტაცია',
                  'HR ანალიტიკა და დასრულების სტატისტიკა',
                  'ინდივიდუალური B2B პირობები და დემო',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2 relative z-10 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActivePage('corporate-inquiry')}
                  className="flex-1 py-3.5 px-5 rounded-xl bg-white hover:bg-zinc-100 text-[#0B0719] text-[13px] font-bold shadow-md transition-colors cursor-pointer"
                >
                  მოითხოვე B2B შეთავაზება
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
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
      <section className="w-full py-16 lg:py-24 bg-white border-t border-[#E2E8F0]/70">
        <div className="max-w-[1640px] mx-auto px-6 lg:px-12">
          {!isLoggedIn ? (
            <div className="bg-[#0B0719] text-white rounded-3xl p-10 lg:p-16 shadow-2xl border border-white/10 relative overflow-hidden text-center flex flex-col items-center gap-6">
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
              <UnarFox
                variant="welcome"
                size={136}
                className="relative z-10 max-sm:!w-[96px] max-sm:!h-[96px]"
              />
              <span className="relative z-10 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-emerald-300 uppercase tracking-wider font-semibold">
                კარიერული წინსვლა იწყება აქ
              </span>
              <h2 className="relative z-10 text-3xl sm:text-5xl font-bold text-white max-w-3xl leading-tight">
                მზად ხარ დაიწყო შენი კარიერული ტრანსფორმაცია?
              </h2>
              <p className="relative z-10 text-base sm:text-lg text-zinc-300 max-w-2xl">
                გაიარე რეგისტრაცია 30 წამში და გამოსცადე UnarAi-ს პრაქტიკული კურსები და AI სასწავლო სტუდია.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  openAuthModal('register');
                }}
                className="relative z-10 w-full max-w-md bg-white rounded-xl p-1.5 shadow-lg flex flex-col sm:flex-row items-center gap-2 mt-2"
              >
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="შეიყვანე ელ-ფოსტის მისამართი..."
                  className="w-full px-4 py-3 bg-transparent border-0 outline-none text-sm text-[#0B0719] placeholder:text-[#777587]"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto px-6 py-3 rounded-lg bg-[#6C2BFF] text-white text-[13px] font-semibold hover:bg-[#5B1DF0] whitespace-nowrap transition-colors shadow-sm cursor-pointer"
                >
                  რეგისტრაცია
                </button>
              </form>
              <span className="relative z-10 text-xs text-zinc-400">
                ✓ უფასო შესავალი გაკვეთილები • საბანკო ბარათი არ არის საჭირო
              </span>
            </div>
          ) : (
            <div className="bg-[#0B0719] text-white rounded-3xl p-10 lg:p-16 shadow-2xl border border-white/10 relative overflow-hidden text-center flex flex-col items-center gap-6">
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] bg-[#6C2BFF]/20 rounded-full blur-3xl pointer-events-none" />
              <span className="relative z-10 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] text-emerald-300 uppercase tracking-wider font-semibold">
                {isInstructor
                  ? 'ლექტორის სამუშაო სივრცე'
                  : isAdmin
                  ? 'ადმინისტრატორის პანელი'
                  : hasB2B
                  ? `${effectiveUser.activeOrganizationName || 'B2B'} • კორპორატიული წვდომა`
                  : hasPro
                  ? 'UnarAi Pro • აქტიური გამოწერა'
                  : 'გახსენი ყველა პრემიუმ კურსი და AI სტუდია შეუზღუდავად'}
              </span>
              <h2 className="relative z-10 text-3xl sm:text-5xl font-bold text-white max-w-3xl leading-tight">
                {isInstructor
                  ? 'მართეთ თქვენი კურსები და სტუდენტების პროგრესი'
                  : isAdmin
                  ? 'მართეთ პლატფორმა და ანალიტიკა ერთ სივრცეში'
                  : isPremiumStudent
                  ? 'განაგრძე სწავლა — ყველა კურსი უკვე გახსნილია'
                  : 'გადადი Pro წვდომაზე და აიღე სერტიფიკატები'}
              </h2>
              <p className="relative z-10 text-base sm:text-lg text-zinc-300 max-w-2xl">
                {isInstructor
                  ? 'შექმენით ახალი ლექციები, ატვირთეთ ვიდეოები და უპასუხეთ სტუდენტების კითხვებს სტუდიიდან.'
                  : isAdmin
                  ? 'გამოაქვეყნეთ კურსები, აკონტროლეთ B2B ორგანიზაციები და პლატფორმის ფინანსები.'
                  : isPremiumStudent
                  ? 'გადადი შენს კაბინეტში დაწყებული ლექციების გასაგრძელებლად ან შეარჩიე ახალი კურსი კატალოგიდან.'
                  : 'მიიღე შეუზღუდავი წვდომა ყველა პრაქტიკულ კურსზე, AI სასწავლო ასისტენტზე და სერტიფიკატებზე.'}
              </p>
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setActivePage(
                      isInstructor ? 'instructor-dashboard' : isAdmin ? 'admin-dashboard' : 'dashboard'
                    )
                  }
                  className="px-7 py-3.5 rounded-xl bg-white text-[#0B0719] hover:bg-zinc-100 text-[13px] font-bold shadow-lg transition-colors cursor-pointer"
                >
                  {isInstructor
                    ? 'ლექტორის სტუდია'
                    : isAdmin
                    ? 'ადმინ-პანელი'
                    : 'ჩემს სწავლაზე გადასვლა'}
                </button>
                {!isPremiumStudent && !isInstructor && !isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setActivePage('membership')}
                    className="px-7 py-3.5 rounded-xl bg-[#6C2BFF] hover:bg-[#5B1DF0] text-white text-[13px] font-bold shadow-lg transition-colors cursor-pointer"
                  >
                    Pro პაკეტზე გადასვლა
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenCourses}
                    className="px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[13px] font-bold transition-colors cursor-pointer"
                  >
                    კურსების კატალოგი
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
