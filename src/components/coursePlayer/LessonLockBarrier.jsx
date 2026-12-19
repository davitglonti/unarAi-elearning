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
      <div className="rounded-[24px] overflow-hidden bg-slate-900 shadow-2xl p-8 lg:p-12 flex items-center justify-center border border-slate-800 text-center animate-in fade-in">
        <div className="space-y-4 max-w-lg">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center justify-center mx-auto shadow-xl animate-pulse">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold uppercase tracking-wider inline-block">
              🔒 მოდული ჩაკეტილია (Module Locked)
            </span>
            <h3 className="font-bold text-xl text-white">
              {courseContent?.sections?.[activeSecIdx]?.title || 'Module Locked'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
              შემდეგ მოდულზე წვდომის მისაღებად აუცილებელია წინა მოდულის ("{prevSection?.title || 'Preceding Module'}") ყველა გაკვეთილის გავლა და ფინალური გამოცდის ჩაბარება (მინიმუმ 70%).
            </p>
          </div>
          {prevSectionExam && (
            <button
              onClick={() => handleLessonSwitch(prevSectionExam)}
              className="px-6 py-3 rounded-full bg-unar-teal text-white hover:bg-unar-teal-dark font-bold text-xs shadow-lg transition-all inline-flex items-center gap-2 mt-2"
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
    <div className="rounded-[24px] overflow-hidden bg-slate-900 shadow-2xl p-8 lg:p-12 flex items-center justify-center border border-slate-800 text-center animate-in fade-in">
      <div className="space-y-4 max-w-md">
        <div className="w-16 h-16 rounded-2xl bg-slate-800 text-slate-400 border border-slate-700 flex items-center justify-center mx-auto shadow-lg">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-1">
          <h3 className="font-bold text-xl text-white">ლექცია დაბლოკილია</h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            თქვენ ჯერ არ გაგივლიათ წინა ლექცია. წინა მასალების (ვიდეო, ქვიზი) გავლის შემდეგ ეს გაკვეთილი გაიხსნება.
          </p>
        </div>
        {allLessons.findIndex(l => l.id === activeLesson?.id) > 0 && (
          <button
            onClick={() => {
              const idx = allLessons.findIndex(l => l.id === activeLesson?.id);
              handleLessonSwitch(allLessons[idx - 1]);
            }}
            className="px-5 py-2.5 rounded-full bg-unar-teal text-white hover:bg-unar-teal-dark font-bold text-xs shadow-md transition-all inline-flex items-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>გადასვლა წინა ლექციაზე</span>
          </button>
        )}
      </div>
    </div>
  );
}
