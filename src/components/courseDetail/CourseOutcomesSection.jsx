import React from 'react';
import { CheckCircle } from 'lucide-react';

export default function CourseOutcomesSection({ learningOutcomes }) {
  return (
    <div className="space-y-4 sm:space-y-5 bg-white p-5 sm:p-8 rounded-2xl border border-[#E2E8F0] shadow-xs">
      <h3 className="font-bold text-lg sm:text-xl text-[#0B0719]">რას ისწავლით ამ კურსში</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {learningOutcomes.map((item, i) => (
          <div key={i} className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F4F4F6]">
            <CheckCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#006C49] shrink-0 mt-0.5" />
            <span className="text-[#0B0719] text-xs sm:text-sm leading-relaxed">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
