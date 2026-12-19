import React from 'react';
import {
  RotateCcw,
  Sparkles,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { UnarFox } from '../UnarFox';
import CourseCard from './CourseCard';

function UnlimitedPassCard({ formattedStarting, onSubscribeClick }) {
  return (
    <div className="bg-gradient-to-br from-[#6D28D9] via-[#7C3AED] to-[#3323CC] rounded-2xl p-6 text-white flex flex-col justify-between shadow-md relative overflow-hidden">
      <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-[#006C49]/20 rounded-full blur-2xl" />
      <div className="relative z-10">
        <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur text-[11px] text-white font-semibold">
          UNARAI UNLIMITED PASS
        </span>
        <h3 className="text-2xl font-bold mt-4 leading-tight">
          მიიღე წვდომა ყველა კურსზე ერთი გამოწერით
        </h3>
        <p className="text-sm text-white/80 mt-3 leading-relaxed">
          პრემიუმ მასალები, სერტიფიკატები და სასწავლო სტუდია შეუზღუდავად.
        </p>
      </div>
      <div className="mt-8 flex flex-col gap-3 relative z-10">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold">{formattedStarting}</span>
          <span className="text-sm text-white/75">/ თვეში</span>
        </div>
        <button
          type="button"
          onClick={onSubscribeClick}
          className="w-full py-3.5 rounded-lg bg-white text-[#6D28D9] text-[13px] font-bold text-center hover:bg-[#6FFBBE] hover:text-[#002113] transition-colors shadow-md cursor-pointer"
        >
          გამოიწერე UnarAi PRO
        </button>
      </div>
    </div>
  );
}

export default function CourseGrid({
  loading,
  displayedCourses,
  desktopSidebarOpen,
  activeFilterCount,
  onResetAllFilters,
  hasPersonalizedProfile,
  sortBy,
  wishlistOnly,
  currentUser,
  enrolledCourseIds,
  wishlistIds,
  onCourseClick,
  onToggleWishlist,
  proPricing,
  onSubscribeClick,
  isFallbackMode,
  page,
  totalPages,
  onPageChange
}) {
  const gridColsClass = `grid grid-cols-1 md:grid-cols-2 ${desktopSidebarOpen ? 'xl:grid-cols-3' : 'lg:grid-cols-3'} gap-6`;
  const isSubscribed = Boolean(currentUser?.isSubscribed);
  const hasOrgAccess = Boolean(currentUser?.hasActiveOrganizationAccess);

  if (loading && displayedCourses.length === 0) {
    return (
      <div className={gridColsClass}>
        {[1, 2, 3, 4, 5, 6].map((sk) => (
          <div
            key={sk}
            className="bg-white rounded-2xl overflow-hidden border border-[#E2E8F0] shadow-sm animate-pulse flex flex-col justify-between"
          >
            <div>
              <div className="h-48 bg-[#EEEEF2]" />
              <div className="p-6 space-y-4">
                <div className="h-4 bg-[#F4F4F6] rounded-md w-1/3" />
                <div className="h-6 bg-[#F4F4F6] rounded-md w-4/5" />
                <div className="flex items-center gap-3 pt-2">
                  <div className="w-9 h-9 rounded-full bg-[#F4F4F6] shrink-0" />
                  <div className="h-4 bg-[#F4F4F6] rounded-md w-1/2" />
                </div>
              </div>
            </div>
            <div className="p-6 pt-0 border-t border-[#E2E8F0] mt-4 flex items-center justify-between">
              <div className="h-6 bg-[#F4F4F6] rounded-md w-20" />
              <div className="h-9 bg-[#F4F4F6] rounded-lg w-24" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (displayedCourses.length === 0) {
    return (
      <div className="py-12 sm:py-16 text-center space-y-4 bg-white rounded-2xl border border-[#E2E8F0] p-8 shadow-xs">
        <UnarFox
          variant="404"
          size={176}
          className="mx-auto max-sm:!w-[130px] max-sm:!h-[130px]"
        />
        <div className="space-y-1.5">
          <h4 className="font-bold text-lg text-[#0B0719]">კურსები ვერ მოიძებნა</h4>
          <p className="text-xs sm:text-sm text-[#464555] max-w-md mx-auto">
            მითითებული ფილტრით ან საძიებო სიტყვით კურსები არ მოიძებნა. სცადეთ ფილტრის შეცვლა ან გასუფთავება.
          </p>
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetAllFilters}
            className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ფილტრების გასუფთავება</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {hasPersonalizedProfile && sortBy === 'popular' && !wishlistOnly && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-[#F4F4F6] border border-[#7C3AED]/20 flex items-center justify-between gap-3 text-xs font-semibold text-[#0B0719]">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#6D28D9] shrink-0" />
            <span>კურსები დალაგებულია შენი ინტერესებისა და დონის მიხედვით</span>
          </span>
        </div>
      )}

      <div className={gridColsClass}>
        {displayedCourses.map((c) => {
          const isStarted = Boolean(
            enrolledCourseIds && enrolledCourseIds.has(String(c.id).toLowerCase())
          );
          const isWishlisted = wishlistIds.has(String(c.id).toLowerCase());

          return (
            <CourseCard
              key={c.id}
              course={c}
              isSubscribed={isSubscribed}
              hasOrgAccess={hasOrgAccess}
              isStarted={isStarted}
              isWishlisted={isWishlisted}
              onCourseClick={onCourseClick}
              onToggleWishlist={onToggleWishlist}
            />
          );
        })}

        {/* UNARAI UNLIMITED PASS Promo Card */}
        {!isSubscribed && !hasOrgAccess && (
          <UnlimitedPassCard
            formattedStarting={proPricing.formattedStarting}
            onSubscribeClick={onSubscribeClick}
          />
        )}
      </div>

      {/* Pagination */}
      {!isFallbackMode && totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0B0719] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>წინა</span>
          </button>
          <span className="px-3 py-2 text-xs font-bold text-[#464555]">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0B0719] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>შემდეგი</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
