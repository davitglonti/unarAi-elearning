import React, { useState, useRef } from 'react';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react';

export function LandingTestimonialsSection({ cmsConfig, items }) {
  const testimonialsSliderRef = useRef(null);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);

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

  return (
    <div className="pt-12 border-t border-[#E2E8F0] flex flex-col gap-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <span className="text-[11px] text-[#006C49] font-bold uppercase tracking-widest">
            {cmsConfig?.badge || 'ისტორიები & წარმატება'}
          </span>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#0B0719] mt-1 break-words">
            {cmsConfig?.title || 'რას ამბობენ UnarAi-ს კურსდამთავრებულები'}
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
              {activeTestimonialIdx + 1} / {items.length}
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
            items.length - 1,
            Math.max(0, Math.round(slider.scrollLeft / step))
          );
          setActiveTestimonialIdx(idx);
        }}
        className="flex gap-4 md:gap-6 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth -mx-6 px-6 md:mx-0 md:px-0 pb-2"
      >
        {items.map((item, idx) => (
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
        {items.map((_, idx) => (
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
  );
}
