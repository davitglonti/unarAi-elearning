import React from 'react';
import { Star, Clock, Flame } from 'lucide-react';
import {
  LEVEL_OPTIONS,
  PRICE_PRESETS,
  RATING_OPTIONS,
  DURATION_OPTIONS
} from './coursesConstants';

export default function CourseFilterSections({
  categories,
  activeCategory,
  onCategoryChange,
  selectedLevel,
  onLevelChange,
  pricePreset,
  customMinPrice,
  customMaxPrice,
  onPricePresetChange,
  onCustomMinPriceChange,
  onCustomMaxPriceChange,
  minRating,
  onMinRatingChange,
  duration,
  onDurationChange,
  popularOnly,
  onPopularOnlyChange
}) {
  return (
    <div className="space-y-6">
      {/* Category */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B0719]">კატეგორია</h4>
          {activeCategory !== 'All' && (
            <button
              type="button"
              onClick={() => onCategoryChange('All')}
              className="text-[11px] font-semibold text-[#7C3AED] hover:underline cursor-pointer"
            >
              ყველა
            </button>
          )}
        </div>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onCategoryChange('All')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeCategory === 'All'
                ? 'bg-[#F4F4F6] text-[#6D28D9] border border-[#7C3AED]/30'
                : 'text-[#464555] hover:bg-[#FAFAFB]'
            }`}
          >
            <span>ყველა კატეგორია</span>
          </button>
          {categories.map((cat) => {
            const isSelected = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onCategoryChange(cat.name)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#F4F4F6] text-[#6D28D9] border border-[#7C3AED]/30'
                    : 'text-[#464555] hover:bg-[#FAFAFB]'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                {cat.coursesCount !== null && cat.coursesCount !== undefined && (
                  <span className={`text-[11px] px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-white text-[#6D28D9]' : 'bg-[#F4F4F6] text-[#777587]'
                  }`}>
                    {cat.coursesCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-[#E2E8F0]" />

      {/* Difficulty Level */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B0719]">სირთულის დონე</h4>
        <div className="grid grid-cols-2 gap-1.5">
          {LEVEL_OPTIONS.map((lvl) => {
            const active = selectedLevel === lvl.value;
            return (
              <button
                key={lvl.value || 'all'}
                type="button"
                onClick={() => onLevelChange(lvl.value)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all text-center cursor-pointer ${
                  active
                    ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-xs'
                    : 'bg-white text-[#464555] border-[#E2E8F0] hover:border-[#7C3AED]/40'
                }`}
              >
                {lvl.label}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-[#E2E8F0]" />

      {/* Price Filter */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B0719]">ფასი</h4>
        <div className="space-y-1.5">
          {PRICE_PRESETS.map((p) => {
            const active = pricePreset === p.value;
            return (
              <label
                key={p.value}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  active ? 'bg-[#F4F4F6] text-[#6D28D9]' : 'text-[#464555] hover:bg-[#FAFAFB]'
                }`}
              >
                <input
                  type="radio"
                  name="price-preset"
                  checked={active}
                  onChange={() => onPricePresetChange(p.value)}
                  className="accent-[#7C3AED]"
                />
                <span>{p.label}</span>
              </label>
            );
          })}

          {/* Custom Min/Max Price Inputs */}
          <div className="pt-1.5 grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-semibold text-[#777587] block mb-1">მინ. (₾)</label>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={customMinPrice}
                onChange={(e) => onCustomMinPriceChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
            <div>
              <label className="text-[10px] font-semibold text-[#777587] block mb-1">მაქს. (₾)</label>
              <input
                type="number"
                min="0"
                placeholder="500"
                value={customMaxPrice}
                onChange={(e) => onCustomMaxPriceChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-[#FAFAFB] text-xs text-[#0B0719] focus:outline-none focus:border-[#7C3AED]"
              />
            </div>
          </div>
        </div>
      </div>

      <hr className="border-[#E2E8F0]" />

      {/* Minimum Rating */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B0719]">რეიტინგი</h4>
        <div className="space-y-1">
          {RATING_OPTIONS.map((r) => {
            const active = minRating === r.value;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => onMinRatingChange(r.value)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F4F4F6] text-[#6D28D9] border border-[#7C3AED]/30'
                    : 'text-[#464555] hover:bg-[#FAFAFB]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {r.value > 0 && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                  <span>{r.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-[#E2E8F0]" />

      {/* Duration */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0B0719]">ხანგრძლივობა</h4>
        <div className="space-y-1">
          {DURATION_OPTIONS.map((d) => {
            const active = duration === d.value;
            return (
              <button
                key={d.value || 'any'}
                type="button"
                onClick={() => onDurationChange(d.value)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#F4F4F6] text-[#6D28D9] border border-[#7C3AED]/30'
                    : 'text-[#464555] hover:bg-[#FAFAFB]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0 opacity-70" />
                <span>{d.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-[#E2E8F0]" />

      {/* Popular / Bestseller Toggle */}
      <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] cursor-pointer">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0B0719]">
          <Flame className="w-4 h-4 text-amber-500" />
          <span>მხოლოდ ბესტსელერები</span>
        </span>
        <input
          type="checkbox"
          checked={popularOnly}
          onChange={(e) => onPopularOnlyChange(e.target.checked)}
          className="w-4 h-4 rounded accent-[#7C3AED] cursor-pointer"
        />
      </label>
    </div>
  );
}
