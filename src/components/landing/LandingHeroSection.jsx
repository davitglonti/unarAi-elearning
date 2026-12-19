import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  Play,
  ChevronLeft,
  ChevronRight,
  Bot,
  QrCode,
} from 'lucide-react';
import { UnarFox } from '../UnarFox';
import { LandingGoalIntentBar } from './LandingGoalIntentBar';
import { HERO_FOX_SLIDES, PARTNER_BRANDS, getCleanThumb } from './landingData';

export function LandingHeroSection({
  effectiveUser,
  isLoggedIn,
  userRole,
  isInstructor,
  isAdmin,
  hasPro,
  hasB2B,
  isPremiumStudent,
  showPricingSection,
  myCourses,
  continueCourse,
  liveCourses,
  openAuthModal,
  setActivePage,
  onOpenCourses,
  onOpenCourse,
  onSelectCategory,
  onApplyIntentGoal,
  onScrollToSection,
}) {
  const [heroFoxIdx, setHeroFoxIdx] = useState(0);
  const [heroFoxPaused, setHeroFoxPaused] = useState(false);

  useEffect(() => {
    if (heroFoxPaused) return undefined;
    const timer = setInterval(() => {
      setHeroFoxIdx((prev) => (prev + 1) % HERO_FOX_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [heroFoxPaused]);

  const activeHeroSlide = HERO_FOX_SLIDES[heroFoxIdx] || HERO_FOX_SLIDES[0];

  return (
    <section className="relative w-full pt-10 pb-20 lg:pt-16 lg:pb-24 overflow-hidden bg-gradient-to-b from-[#FAFAFB] via-[#F4F4F6] to-[#FAFAFB]">
      <div className="absolute -top-32 -left-20 w-96 h-96 rounded-full bg-[#6D28D9]/5 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 right-0 w-[500px] h-[500px] rounded-full bg-[#006C49]/5 blur-3xl pointer-events-none" />

      <div className="max-w-[1640px] mx-auto px-6 lg:px-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Content Column */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <button
              type="button"
              onClick={() => onScrollToSection('ai-studio')}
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
                <>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="px-8 py-3.5 rounded-xl bg-[#6D28D9] text-white text-[13px] font-semibold hover:bg-[#7C3AED] shadow-md shadow-[#6D28D9]/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>დაიწყე სწავლა უფასოდ</span>
                    <GraduationCap className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('ai-studio')}
                    className="px-6 py-3.5 rounded-xl bg-white hover:bg-[#F4F4F6] text-[#0B0719] border border-[#E2E8F0] hover:border-[#7C3AED]/40 text-[13px] font-semibold shadow-2xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#6C2BFF]" />
                    <span>ნახე AI დემო</span>
                  </button>
                </>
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
                    onClick={onOpenCourses}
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
                    onClick={onOpenCourses}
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
                    onClick={onOpenCourses}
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
                        onClick={() => onScrollToSection(activeHeroSlide.targetSection)}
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
        <LandingGoalIntentBar
          showPricingSection={showPricingSection}
          liveCourses={liveCourses}
          onSelectCategory={onSelectCategory}
          onOpenCourse={onOpenCourse}
          onApplyIntentGoal={onApplyIntentGoal}
          onScrollToSection={onScrollToSection}
          onNavigatePage={setActivePage}
        />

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
              {PARTNER_BRANDS.map((brand) => (
                <span key={brand} className="text-sm sm:text-base font-bold tracking-tight text-[#0B0719]">
                  {brand}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
