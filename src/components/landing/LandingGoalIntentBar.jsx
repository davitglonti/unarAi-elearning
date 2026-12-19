import React, { useState, useRef } from 'react';
import { ChevronDown, ArrowRight, X, Star } from 'lucide-react';
import {
  buildIntentGoals,
  getRecommendedCoursesForIntent,
  getCleanThumb,
} from './landingData';

export function LandingGoalIntentBar({
  showPricingSection,
  liveCourses,
  onSelectCategory,
  onOpenCourse,
  onApplyIntentGoal,
  onScrollToSection,
  onNavigatePage,
}) {
  const [selectedIntentKey, setSelectedIntentKey] = useState(null);
  const intentPanelRef = useRef(null);

  const intentGoals = buildIntentGoals(showPricingSection);
  const activeIntentGoal = intentGoals.find((g) => g.key === selectedIntentKey) || null;
  const intentCourses = activeIntentGoal
    ? getRecommendedCoursesForIntent(activeIntentGoal.key, liveCourses)
    : [];

  const handleToggleIntentGoal = (goalKey) => {
    const matchedGoal = intentGoals.find((g) => g.key === goalKey);
    setSelectedIntentKey((prev) => {
      const next = prev === goalKey ? null : goalKey;
      if (next && matchedGoal?.filterCategory) {
        onSelectCategory(matchedGoal.filterCategory);
      } else if (!next) {
        onSelectCategory('ყველა');
      }
      if (next) {
        requestAnimationFrame(() => {
          intentPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
      return next;
    });
  };

  return (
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
                    onScrollToSection(activeIntentGoal.secondaryScrollTo);
                  } else if (activeIntentGoal.secondaryPage) {
                    onNavigatePage(activeIntentGoal.secondaryPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className="px-3.5 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#EEEEF2] text-[#6D28D9] text-xs font-bold transition-colors cursor-pointer"
              >
                {activeIntentGoal.secondaryLabel}
              </button>
              <button
                type="button"
                onClick={() => onApplyIntentGoal(activeIntentGoal.preset)}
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
                onClick={() => onOpenCourse(course)}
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
  );
}
