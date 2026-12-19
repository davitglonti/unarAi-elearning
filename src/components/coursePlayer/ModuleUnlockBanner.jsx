import React from 'react';
import { Award, ArrowRight, Sparkles } from 'lucide-react';

export function ModuleUnlockBanner({
  moduleUnlockNotice,
  setModuleUnlockNotice,
  successNotice,
  handleLessonSwitch,
}) {
  return (
    <>
      {/* Module Unlocked Banner */}
      {moduleUnlockNotice && (
        <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 animate-in zoom-in-95">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-[#0B0719] flex items-center gap-2">
                <span>🎉 გილოცავთ! თქვენ წარმატებით ჩააბარეთ მოდულის ფინალური გამოცდა ({moduleUnlockNotice.score}%)</span>
              </h4>
              <p className="text-xs text-emerald-800 mt-0.5">
                {moduleUnlockNotice.currentModuleTitle} დასრულებულია. შემდეგი მოდული (<strong>{moduleUnlockNotice.nextModuleTitle}</strong>) განბლოკილია!
              </p>
            </div>
          </div>
          {moduleUnlockNotice.nextLesson && (
            <button
              type="button"
              onClick={() => {
                handleLessonSwitch(moduleUnlockNotice.nextLesson);
                setModuleUnlockNotice(null);
              }}
              className="px-5 py-2.5 rounded-full bg-[#006C49] hover:bg-[#005236] text-white font-bold text-xs shadow-sm transition-all shrink-0 flex items-center gap-2 cursor-pointer"
            >
              <span>გადადით შემდეგ მოდულზე</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {successNotice && (() => {
        const isWarning = successNotice.startsWith('🔒')
          || successNotice.includes('მინიმუმ 80%')
          || successNotice.includes('ვერ მოხერხდა')
          || successNotice.includes('აუცილებელია');
        return (
          <div className={`p-3.5 text-xs font-semibold rounded-xl flex items-center gap-2 border animate-in fade-in ${
            isWarning
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}>
            <Sparkles className={`w-4 h-4 shrink-0 ${isWarning ? 'text-amber-600' : 'text-emerald-600'}`} />
            <span>{successNotice}</span>
          </div>
        );
      })()}
    </>
  );
}
