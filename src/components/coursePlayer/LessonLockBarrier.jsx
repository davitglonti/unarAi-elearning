import React from 'react';
import { ArrowLeft, HelpCircle, Lock } from 'lucide-react';

export function LessonLockBarrier({
  type,
  courseContent,
  activeSecIdx,
  prevSection,
  prevSectionExam,
  allLessons,
  activeLesson,
  handleLessonSwitch,
}) {
  if (type === 'section') {
    return (
      <div className="rounded-[24px] overflow-hidden bg-white shadow-unar-card p-8 lg:p-12 flex items-center justify-center border border-[#E2E8F0] text-center animate-in fade-in">
        <div className="space-y-4 max-w-lg">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center mx-auto shadow-sm">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold uppercase tracking-wider inline-block">
              🔒 მოდული ჩაკეტილია
            </span>
            <h3 className="font-bold text-xl text-[#0B0719]">
              {courseContent?.sections?.[activeSecIdx]?.title || 'ჩაკეტილი მოდული'}
            </h3>
            <p className="text-xs text-[#464555] leading-relaxed max-w-md mx-auto">
              შემდეგ მოდულზე წვდომის მისაღებად აუცილებელია წინა მოდულის („{prevSection?.title || 'წინა მოდული'}“) ყველა გაკვეთილის გავლა და ფინალური გამოცდის ჩაბარება (მინიმუმ 70%).
            </p>
          </div>
          {prevSectionExam && (
            <button
              type="button"
              onClick={() => handleLessonSwitch(prevSectionExam)}
              className="px-6 py-3 rounded-full bg-[#7C3AED] text-white hover:bg-[#6D28D9] font-bold text-xs shadow-md transition-all inline-flex items-center gap-2 mt-2 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>გადადით წინა მოდულის ფინალურ გამოცდაზე</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[24px] overflow-hidden bg-white shadow-unar-card p-8 lg:p-12 flex items-center justify-center border border-[#E2E8F0] text-center animate-in fade-in">
      <div className="space-y-4 max-w-md">
        <div className="w-16 h-16 rounded-2xl bg-[#F4F4F6] text-[#6D28D9] border border-[#E2E8F0] flex items-center justify-center mx-auto shadow-sm">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-xl text-[#0B0719]">ლექცია დაბლოკილია</h3>
          <p className="text-xs text-[#464555] leading-relaxed">
            თქვენ ჯერ არ გაგივლიათ წინა ლექცია. წინა მასალების (ვიდეო, ქვიზი) გავლის შემდეგ ეს გაკვეთილი გაიხსნება.
          </p>
        </div>
        {allLessons.findIndex(l => l.id === activeLesson?.id) > 0 && (
          <button
            type="button"
            onClick={() => {
              const idx = allLessons.findIndex(l => l.id === activeLesson?.id);
              handleLessonSwitch(allLessons[idx - 1]);
            }}
            className="px-5 py-2.5 rounded-full bg-[#7C3AED] text-white hover:bg-[#6D28D9] font-bold text-xs shadow-md transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>გადასვლა წინა ლექციაზე</span>
          </button>
        )}
      </div>
    </div>
  );
}
