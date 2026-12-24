import React from 'react';
import { Play, ArrowRight } from 'lucide-react';
import { formatGelPrice } from './courseDetailHelpers';

export default function CourseMobileStickyBar({
  courseData,
  isEnrolled,
  startingCourse,
  isStartedInMyCourses,
  numericPrice,
  numericOldPrice,
  discountPct,
  onStartClassroom,
  onBuyNow,
}) {
  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] flex items-center justify-between gap-3">
      {isEnrolled ? (
        <>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#006C49] truncate">წვდომა გახსნილია</p>
            <p className="text-xs font-bold text-[#0B0719] truncate">{courseData.title}</p>
          </div>
          <button
            type="button"
            disabled={startingCourse}
            onClick={() => onStartClassroom()}
            className="px-5 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>
              {startingCourse
                ? 'იხსნება...'
                : isStartedInMyCourses
                  ? 'გაგრძელება'
                  : 'დაწყება'}
            </span>
          </button>
        </>
      ) : (
        <>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className={`font-poppins font-bold text-lg ${numericPrice <= 0 ? 'text-[#006C49]' : 'text-[#7C3AED]'}`}>
                {formatGelPrice(numericPrice)}
              </span>
              {discountPct > 0 && (
                <span className="text-xs text-gray-400 line-through">
                  {formatGelPrice(numericOldPrice)}
                </span>
              )}
            </div>
            <p className="text-[10px] text-[#464555] truncate">
              {numericPrice <= 0 ? 'ყველა რეგისტრირებულისთვის' : '14-დღიანი დაბრუნების გარანტია'}
            </p>
          </div>
          <button
            type="button"
            disabled={startingCourse}
            onClick={onBuyNow}
            className={`px-5 py-2.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer disabled:opacity-60 ${
              numericPrice <= 0 ? 'bg-[#006C49] hover:bg-[#00553A]' : 'bg-[#7C3AED] hover:bg-[#6D28D9]'
            }`}
          >
            <span>
              {startingCourse
                ? 'იხსნება...'
                : numericPrice > 0
                  ? 'კურსის შეძენა'
                  : 'უფასოდ დაწყება'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
