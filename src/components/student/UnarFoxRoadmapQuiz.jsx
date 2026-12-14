import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles, ArrowRight, ArrowLeft, CheckCircle2, Code2, Palette,
  Briefcase, TrendingUp, Clock, Rocket, Play, Star, X, Layers, BookOpen
} from 'lucide-react';
import { UnarFox } from '../UnarFox';
import { api, resolveBackendUrl } from '../../services/api';
import { matchRoadmapCourses, estimateWeeksForCourse } from '../../utils/roadmapMatcher';

function pickCategoryIcon(name = '') {
  const lower = String(name).toLowerCase();
  if (lower.includes('პროგრამ') || lower.includes('ტექნ') || lower.includes('dev') || lower.includes('ai') || lower.includes('it')) return Code2;
  if (lower.includes('დიზაინ') || lower.includes('design') || lower.includes('ui') || lower.includes('ux')) return Palette;
  if (lower.includes('ბიზნეს') || lower.includes('მენეჯ') || lower.includes('business')) return Briefcase;
  if (lower.includes('მარკეტ') || lower.includes('market') || lower.includes('seo')) return TrendingUp;
  return BookOpen;
}

const LEVEL_OPTIONS = [
  { key: 'Beginner', label: 'დამწყები (ნულიდან)', desc: 'ახლა ვიწყებ ამ სფეროს შესწავლას' },
  { key: 'Intermediate', label: 'საშუალო (მაქვს ბაზა)', desc: 'ვიცი საფუძვლები და მინდა პრაქტიკა' },
  { key: 'Advanced', label: 'გამოცდილი (გაღრმავება)', desc: 'მინდა რთული ქეისები და არქიტექტურა' },
];

const GOAL_OPTIONS = [
  { key: 'career-start', label: 'პირველი სამსახურის პოვნა' },
  { key: 'career-switch', label: 'პროფესიის შეცვლა' },
  { key: 'upskill', label: 'კვალიფიკაციის ამაღლება' },
  { key: 'project', label: 'საკუთარი პროექტის შექმნა' },
];

const HOURS_OPTIONS = [
  { hours: 3, label: '3 საათი / კვირა', hint: 'მშვიდი ტემპი' },
  { hours: 5, label: '5 საათი / კვირა', hint: 'ოპტიმალური ბალანსი' },
  { hours: 8, label: '8 საათი / კვირა', hint: 'სწრაფი პროგრესი' },
  { hours: 12, label: '12+ საათი / კვირა', hint: 'ინტენსიური' },
];

export default function UnarFoxRoadmapQuiz({
  allCourses = [],
  initialProfile = null,
  isRetake = false,
  onCompleted,
  onStartCourse,
  onOpenCourses,
  onSkip,
  onClose,
}) {
  const [step, setStep] = useState(0); // 0..3 questions, 4 = result screen
  const [dbCategories, setDbCategories] = useState([]);
  const [interests, setInterests] = useState(
    Array.isArray(initialProfile?.interests) && initialProfile.interests.length > 0
      ? initialProfile.interests
      : []
  );
  const [level, setLevel] = useState(initialProfile?.level || 'Beginner');
  const [goal, setGoal] = useState(initialProfile?.goal || 'career-start');
  const [weeklyHours, setWeeklyHours] = useState(Number(initialProfile?.weeklyHours) || 5);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    api.categories.getAll()
      .then((cats) => {
        if (mounted && Array.isArray(cats)) {
          setDbCategories(cats.filter((c) => c && c.name));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const interestOptions = useMemo(() => {
    const baseList = dbCategories.length > 0
      ? dbCategories.map((cat) => ({
          key: cat.name,
          label: cat.name,
          desc: Number(cat.coursesCount) > 0 ? `${cat.coursesCount} კურსი` : 'კატეგორია',
          icon: pickCategoryIcon(cat.name),
        }))
      : Array.from(
          new Set(
            (Array.isArray(allCourses) ? allCourses : [])
              .map((c) => c?.categoryName || c?.category)
              .filter(Boolean)
          )
        ).map((name) => ({
          key: name,
          label: name,
          desc: 'კატეგორია',
          icon: pickCategoryIcon(name),
        }));

    return [
      ...baseList,
      {
        key: 'other',
        label: 'სხვა',
        desc: 'სხვა ნებისმიერი მიმართულება',
        icon: Layers,
      },
    ];
  }, [dbCategories, allCourses]);

  const matchedCourses = useMemo(
    () => matchRoadmapCourses(allCourses, { interests, level, goal, weeklyHours }),
    [allCourses, interests, level, goal, weeklyHours]
  );

  const firstCourse = matchedCourses[0] || null;
  const estimatedWeeks = estimateWeeksForCourse(firstCourse, weeklyHours);

  const toggleInterest = (key) => {
    setInterests((prev) =>
      prev.includes(key)
        ? prev.filter((k) => k !== key)
        : [...prev, key]
    );
  };

  const handleFinishQuiz = async () => {
    setSaving(true);
    try {
      const updatedUser = await api.users.saveOnboarding({
        interests,
        level,
        goal,
        weeklyHours,
        skipped: false,
      });
      setStep(4);
      onCompleted?.(updatedUser, { interests, level, goal, weeklyHours });
    } catch (err) {
      console.error('Failed to save onboarding:', err);
      setStep(4);
    } finally {
      setSaving(false);
    }
  };

  const handleSkipQuiz = async () => {
    if (isRetake) {
      onClose?.();
      return;
    }
    setSaving(true);
    try {
      const updatedUser = await api.users.saveOnboarding({
        interests,
        level,
        goal,
        weeklyHours,
        skipped: true,
      });
      onSkip?.(updatedUser);
    } catch {
      onSkip?.(null);
    } finally {
      setSaving(false);
    }
  };

  const foxVariantsByStep = ['welcome', 'thinking', 'mentor', 'mentor', 'celebrate'];
  const foxVariant = foxVariantsByStep[step] || 'welcome';

  return (
    <div className="bg-white rounded-3xl border border-[#7C3AED]/25 shadow-2xl overflow-hidden w-full max-w-4xl mx-auto">
      {/* Top Progress Bar */}
      <div className="h-1.5 w-full bg-[#F4F4F6]">
        <div
          className="h-full bg-gradient-to-r from-[#6D28D9] to-[#00C896] transition-all duration-300"
          style={{ width: `${step === 4 ? 100 : ((step + 1) / 4) * 100}%` }}
        />
      </div>

      <div className="p-6 sm:p-8">
        {step < 4 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            {/* Left Fox Guide */}
            <div className="lg:col-span-4 bg-[#0B0719] text-white rounded-2xl p-6 flex flex-col items-center text-center gap-3 relative overflow-hidden">
              <div className="absolute -top-16 -right-16 w-44 h-44 bg-[#7C3AED]/25 rounded-full blur-3xl pointer-events-none" />
              <UnarFox
                variant={foxVariant}
                size={132}
                className="relative z-10 max-sm:!w-[96px] max-sm:!h-[96px]"
              />
              <span className="relative z-10 px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-violet-200">
                ნაბიჯი {step + 1} / 4
              </span>
              <p className="relative z-10 text-xs sm:text-sm text-zinc-200 leading-relaxed">
                {step === 0 && 'მითხარი, რომელი სფერო გაინტერესებს და შეგირჩევ საუკეთესო კურსებს.'}
                {step === 1 && 'შენი დონის მიხედვით დავალაგებ კურსებს მარტივიდან რთულისკენ.'}
                {step === 2 && 'მთავარი მიზანი დაგვეხმარება სწორი პრაქტიკული ბილიკის აწყობაში.'}
                {step === 3 && 'კვირის დროის მიხედვით გამოვითვლით, რამდენ კვირაში აიღებ პირველ სერტიფიკატს!'}
              </p>
            </div>

            {/* Right Interactive Step */}
            <div className="lg:col-span-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                    <Sparkles className="w-3.5 h-3.5" />
                    UnarFox პერსონალური ბილიკი
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0B0719] mt-1">
                    {step === 0 && 'რა მიმართულებები გაინტერესებს?'}
                    {step === 1 && 'რა არის შენი მიმდინარე დონე?'}
                    {step === 2 && 'რა არის შენი მთავარი მიზანი?'}
                    {step === 3 && 'კვირაში რამდენ საათს დაუთმობ სწავლას?'}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSkipQuiz}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#777587] hover:text-[#0B0719] hover:bg-[#F4F4F6] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isRetake ? 'დახურვა' : 'გამოტოვება'}</span>
                </button>
              </div>

              {step === 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                  {interestOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = interests.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleInterest(opt.key)}
                        className={`p-4 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#6D28D9]/8 border-[#6D28D9] ring-2 ring-[#6D28D9]/15'
                            : 'bg-[#FAFAFB] border-[#E2E8F0] hover:border-[#7C3AED]/40'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          active ? 'bg-[#6D28D9] text-white' : 'bg-white text-[#6D28D9] border border-[#E2E8F0]'
                        }`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-[#0B0719]">{opt.label}</div>
                          <div className="text-xs text-[#777587]">{opt.desc}</div>
                        </div>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#6D28D9] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-3">
                  {LEVEL_OPTIONS.map((opt) => {
                    const active = level === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setLevel(opt.key)}
                        className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#6D28D9]/8 border-[#6D28D9] ring-2 ring-[#6D28D9]/15'
                            : 'bg-[#FAFAFB] border-[#E2E8F0] hover:border-[#7C3AED]/40'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-[#0B0719]">{opt.label}</div>
                          <div className="text-xs text-[#777587] mt-0.5">{opt.desc}</div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-[#6D28D9] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {GOAL_OPTIONS.map((opt) => {
                    const active = goal === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setGoal(opt.key)}
                        className={`p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#6D28D9]/8 border-[#6D28D9] ring-2 ring-[#6D28D9]/15'
                            : 'bg-[#FAFAFB] border-[#E2E8F0] hover:border-[#7C3AED]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Rocket className={`w-4 h-4 ${active ? 'text-[#6D28D9]' : 'text-[#777587]'}`} />
                          <span className="text-sm font-bold text-[#0B0719]">{opt.label}</span>
                        </div>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#6D28D9] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {HOURS_OPTIONS.map((opt) => {
                    const active = weeklyHours === opt.hours;
                    return (
                      <button
                        key={opt.hours}
                        type="button"
                        onClick={() => setWeeklyHours(opt.hours)}
                        className={`p-4 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#6D28D9]/8 border-[#6D28D9] ring-2 ring-[#6D28D9]/15'
                            : 'bg-[#FAFAFB] border-[#E2E8F0] hover:border-[#7C3AED]/40'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Clock className={`w-4 h-4 ${active ? 'text-[#6D28D9]' : 'text-[#777587]'}`} />
                          <div>
                            <div className="text-sm font-bold text-[#0B0719]">{opt.label}</div>
                            <div className="text-xs text-[#777587]">{opt.hint}</div>
                          </div>
                        </div>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#6D28D9] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={step === 0 || saving}
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="px-4 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#E4E4E9] text-[#0B0719] text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>უკან</span>
                </button>

                {step < 3 ? (
                  <button
                    type="button"
                    disabled={step === 0 && interests.length === 0}
                    onClick={() => setStep((s) => s + 1)}
                    className="px-6 py-2.5 rounded-xl bg-[#6D28D9] hover:bg-[#5B1DF0] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-45 cursor-pointer"
                  >
                    <span>შემდეგი</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleFinishQuiz}
                    className="px-6 py-2.5 rounded-xl bg-[#006C49] hover:bg-[#00553A] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{saving ? 'ინახება...' : 'ბილიკის აწყობა'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Result Screen */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-4">
                <UnarFox
                  variant="celebrate"
                  size={104}
                  className="shrink-0 max-sm:!w-[78px] max-sm:!h-[78px]"
                />
                <div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#006C49] text-[11px] font-bold">
                    <Sparkles className="w-3 h-3" />
                    შენი პერსონალური ბილიკი მზადაა!
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0B0719] mt-1">
                    კვირაში {weeklyHours} საათით პირველ კურსს {estimatedWeeks} კვირაში დაასრულებ
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {onOpenCourses && (
                  <button
                    type="button"
                    onClick={() => onOpenCourses()}
                    className="px-5 py-3 rounded-xl bg-[#6D28D9] hover:bg-[#5B1DF0] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <span>კურსების ნახვა</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                {firstCourse && (
                  <button
                    type="button"
                    onClick={() => onStartCourse?.(firstCourse)}
                    className="px-5 py-3 rounded-xl bg-[#F4F4F6] hover:bg-[#E2E8F0] text-[#0B0719] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-[#0B0719]" />
                    <span>დაიწყე 1-ლი გაკვეთილი</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {matchedCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => onStartCourse?.(course)}
                  className="text-left rounded-2xl border border-[#E2E8F0] hover:border-[#7C3AED] bg-[#FAFAFB] hover:bg-white p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer group"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#6D28D9] text-white text-[10px] font-bold">
                        ნაბიჯი {course.stepNumber}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B0719]">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        {Number(course.averageRating || 4.9).toFixed(1)}
                      </span>
                    </div>
                    {course.thumbnailUrl && (
                      <img
                        src={resolveBackendUrl(course.thumbnailUrl)}
                        alt={course.title}
                        className="w-full h-28 object-cover rounded-xl bg-[#EEEEF2]"
                      />
                    )}
                    <h3 className="text-sm font-bold text-[#0B0719] group-hover:text-[#6D28D9] line-clamp-2">
                      {course.title}
                    </h3>
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-bold text-[#6D28D9]">
                    <span>{course.categoryName || course.level || 'კურსი'}</span>
                    <span>გახსნა →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
