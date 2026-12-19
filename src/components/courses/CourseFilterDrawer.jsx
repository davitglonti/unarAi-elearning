import React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import CourseFilterSections from './CourseFilterSections';

export function DesktopFilterSidebar({
  activeFilterCount,
  onResetAll,
  filterProps
}) {
  return (
    <aside className="hidden lg:block lg:col-span-3 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 sticky top-24 space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#7C3AED]" />
          <h3 className="font-bold text-sm text-[#0B0719]">დეტალური ფილტრი</h3>
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={onResetAll}
            className="text-xs font-bold text-[#7C3AED] hover:underline cursor-pointer"
          >
            გასუფთავება
          </button>
        )}
      </div>
      <CourseFilterSections {...filterProps} />
    </aside>
  );
}

export function MobileFilterDrawer({
  isOpen,
  onClose,
  activeFilterCount,
  onResetAll,
  resultCount,
  filterProps
}) {
  if (!isOpen) return null;

  return (
    <div className="lg:hidden fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Sticky Sheet Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#7C3AED]" />
            <h3 className="font-bold text-base text-[#0B0719]">ფილტრები</h3>
            {activeFilterCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#F4F4F6] text-[#6D28D9] text-xs font-extrabold">
                {activeFilterCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F4F4F6] text-[#0B0719] flex items-center justify-center cursor-pointer"
            aria-label="ფილტრის დახურვა"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5">
          <CourseFilterSections {...filterProps} />
        </div>

        {/* Sticky Bottom Actions */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-white flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onResetAll}
            className="px-4 py-3 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#464555] hover:bg-[#FAFAFB] cursor-pointer"
          >
            გასუფთავება
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
          >
            კურსების ჩვენება ({resultCount})
          </button>
        </div>
      </div>
    </div>
  );
}
