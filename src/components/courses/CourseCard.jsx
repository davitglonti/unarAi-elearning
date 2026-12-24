import React from 'react';
import {
  Star,
  Clock,
  CheckCircle,
  Play,
  Sparkles,
  Layers,
  Heart
} from 'lucide-react';
import { LEVEL_LABELS } from './coursesConstants';

export default function CourseCard({
  course: c,
  isSubscribed,
  hasOrgAccess,
  isStarted,
  isWishlisted,
  onCourseClick,
  onToggleWishlist
}) {
  const hasAccess = Boolean(c.hasAccess || isSubscribed || isStarted);
  const isFree = Boolean(c.isFree || Number(c.numericPrice) === 0 || c.price === 'უფასო');

  return (
    <div
      onClick={() => onCourseClick(c)}
      className="unar-course-card bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-[#7C3AED]/50 transition-all duration-300 flex flex-col group border border-[#E2E8F0] cursor-pointer"
    >
      <div className="relative h-48 w-full overflow-hidden bg-[#EEEEF2]">
        <img
          src={c.image}
          alt={c.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pr-11">
          <span className="px-2.5 py-1 rounded-full bg-[#006C49] text-white text-[11px] font-semibold shadow-sm">
            {c.badge || c.category}
          </span>
          {c.level && (
            <span className="px-2.5 py-1 rounded-full bg-white/95 text-[#0B0719] text-[10px] font-bold shadow-sm">
              {LEVEL_LABELS[c.level] || c.level}
            </span>
          )}
          {c._isPersonalizedMatch && (
            <span className="px-2.5 py-1 rounded-full bg-[#6D28D9] text-white text-[10px] font-bold shadow-sm inline-flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              შენთვის
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(c);
          }}
          title={isWishlisted ? 'სურვილების სიიდან ამოშლა' : 'სურვილების სიაში შენახვა'}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white shadow-sm flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted
                ? 'fill-rose-500 text-rose-500'
                : 'text-[#464555]'
            }`}
          />
        </button>
        <div className="absolute bottom-3 right-3 bg-white/95 px-2 py-1 rounded-lg text-[#0B0719] text-[11px] flex items-center gap-1 font-semibold shadow-xs">
          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
          <span>{c.rating} ({c.reviews})</span>
        </div>
      </div>

      <div className="p-6 flex flex-col flex-1 justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-[#EEEEF2] text-[#464555] font-semibold">
              {c.category}
            </span>
            <span className="text-[#777587] inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {c.hours}
            </span>
          </div>
          <h3 className="text-lg font-bold text-[#0B0719] group-hover:text-[#6D28D9] transition-colors line-clamp-2">
            {c.title}
          </h3>
          <p className="text-sm text-[#464555] mt-2 line-clamp-2">
            {c.description || 'პრაქტიკული ვიდეო ლექციები, დავალებები და ვერიფიცირებული სერტიფიკატი.'}
          </p>
        </div>

        <div>
          <div className="flex items-center gap-3 pt-2">
            <div className="w-9 h-9 rounded-full bg-[#F1F0F5] text-[#6D28D9] flex items-center justify-center font-bold text-xs shrink-0">
              {(c.instructor || 'TC').slice(0, 2).toUpperCase()}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] text-[#0B0719] font-semibold truncate">
                {c.instructor}
              </span>
              <span className="text-[11px] text-[#777587]">
                {c.students} სტუდენტი
              </span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
            <div>
              {isStarted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#006C49] text-xs font-bold">
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>ჩემს კურსებშია</span>
                </span>
              ) : hasAccess ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {isSubscribed ? 'Pro წვდომა' : hasOrgAccess ? 'B2B წვდომა' : 'წვდომა გახსნილია'}
                  </span>
                </span>
              ) : isFree ? (
                <>
                  <span className="text-[11px] text-[#006C49] font-semibold block">ყველა რეგისტრირებულისთვის</span>
                  <span className="text-lg font-bold text-[#006C49]">უფასო</span>
                </>
              ) : (
                <>
                  <span className="text-[11px] text-[#006C49] font-semibold block">გამოწერით უფასო</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold text-[#0B0719]">{c.price}</span>
                    {c.oldPrice && (
                      <span className="text-xs text-[#777587] line-through">{c.oldPrice}</span>
                    )}
                  </div>
                </>
              )}
            </div>

            <span className="px-4 py-2 rounded-lg bg-[#F4F4F6] group-hover:bg-[#6D28D9] group-hover:text-white text-[#6D28D9] text-[13px] font-semibold transition-all duration-300 inline-flex items-center gap-1.5 shrink-0">
              {isStarted ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>გაგრძელება</span>
                </>
              ) : hasAccess ? (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  <span>დეტალურად</span>
                </>
              ) : (
                <span>დეტალურად</span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
