import React from 'react';
import {
  SlidersHorizontal,
  X,
  RotateCcw,
  TrendingUp,
  Heart
} from 'lucide-react';
import { SORT_OPTIONS } from './coursesConstants';

export default function CourseControlsBar({
  categories,
  activeCategory,
  onCategoryChange,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  onOpenMobileFilters,
  activeFilterCount,
  activeFilterChips,
  onResetAllFilters,
  resultCount,
  wishlistOnly,
  onToggleWishlistOnly,
  wishlistCount,
  sortBy,
  onSortChange
}) {
  return (
    <div className="space-y-3.5">
      {/* Single-Row Scrollable Category Pills on Mobile, Clean Wrap on Desktop */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 lg:flex-wrap">
        <button
          type="button"
          onClick={() => onCategoryChange('All')}
          className={`px-4 py-2 rounded-full text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
            activeCategory === 'All'
              ? 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm'
              : 'bg-white text-[#464555] border-[#E2E8F0] hover:border-[#7C3AED]/40 hover:text-[#0B0719]'
          }`}
        >
          ყველა
        </button>
        {categories.map((cat) => {
          const active = activeCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => onCategoryChange(cat.name)}
              className={`px-4 py-2 rounded-full text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#6D28D9] text-white border-[#6D28D9] shadow-sm'
                  : 'bg-white text-[#464555] border-[#E2E8F0] hover:border-[#7C3AED]/40 hover:text-[#0B0719]'
              }`}
            >
              <span>{cat.name}</span>
              {cat.coursesCount !== null && cat.coursesCount !== undefined && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  active ? 'bg-white/20 text-white' : 'bg-[#F4F4F6] text-[#777587]'
                }`}>
                  {cat.coursesCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter Trigger, Result Count & Sort Dropdown */}
      <div className="bg-white rounded-2xl p-3 sm:p-3.5 border border-[#E2E8F0] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Mobile Filter Sheet Trigger */}
          <button
            type="button"
            onClick={onOpenMobileFilters}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F4F6] text-[#6D28D9] border border-[#7C3AED]/20 text-xs font-bold cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>ფილტრები</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#6D28D9] text-white text-[10px] font-extrabold leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Desktop Sidebar Toggle */}
          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            className={`hidden lg:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
              desktopSidebarOpen
                ? 'bg-[#F4F4F6] text-[#6D28D9] border-[#7C3AED]/25'
                : 'bg-white text-[#0B0719] border-[#E2E8F0] hover:bg-[#FAFAFB]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{desktopSidebarOpen ? 'ფილტრების დამალვა' : 'ფილტრების ჩვენება'}</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#6D28D9] text-white text-[10px] font-extrabold leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>

          <span className="text-xs font-semibold text-[#464555] whitespace-nowrap">
            ნაპოვნია <strong className="text-[#0B0719]">{resultCount}</strong> კურსი
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {/* Wishlist Quick Filter Pill */}
          <button
            type="button"
            onClick={onToggleWishlistOnly}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              wishlistOnly
                ? 'bg-rose-50 text-rose-600 border-rose-300 shadow-2xs'
                : 'bg-[#FAFAFB] text-[#464555] border-[#E2E8F0] hover:border-rose-300 hover:text-rose-600'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${wishlistOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span>შენახული ({wishlistCount})</span>
          </button>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 bg-[#FAFAFB] px-3 py-1.5 rounded-xl border border-[#E2E8F0]">
            <TrendingUp className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
            <span className="text-[#464555] font-medium text-xs hidden sm:inline">დალაგება:</span>
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="კურსების დალაგება"
              className="bg-transparent font-semibold text-[#0B0719] focus:outline-none cursor-pointer text-xs sm:text-sm"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeFilterChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E2E8F0] hover:border-[#7C3AED] text-xs font-semibold text-[#0B0719] shadow-2xs transition-colors cursor-pointer"
            >
              <span>{chip.label}</span>
              <X className="w-3.5 h-3.5 text-[#777587]" />
            </button>
          ))}
          <button
            type="button"
            onClick={onResetAllFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F4F4F6] text-[#6D28D9] hover:bg-[#E4E4E9] text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>ყველას გასუფთავება</span>
          </button>
        </div>
      )}
    </div>
  );
}
