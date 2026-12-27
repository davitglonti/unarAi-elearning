import React, { useEffect, useState } from 'react';
import { Flame, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../../services/api';

function formatSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Instructor Dashboard widget highlighting the exact moments where students rewind,
 * pause thoughtfully, or ask the AI Mentor most frequently.
 */
export function CourseConfusionWidget({ courseId, onJumpToMoment }) {
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!courseId) return undefined;
    let active = true;
    setLoading(true);
    api.learning
      .getCourseConfusion(courseId)
      .then((res) => {
        if (active && Array.isArray(res)) setHotspots(res);
      })
      .catch(() => {
        if (active) setHotspots([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  if (!courseId) return null;

  return (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 space-y-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center">
            <Flame className="w-4 h-4 text-amber-600" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#0B0719]">
              სად იჭედებიან სტუდენტები
            </h3>
            <p className="text-[11px] text-[#64748B]">
              10-წამიანი სირთულის სითბური რუკა (გადახვევები, პაუზები, AI კითხვები)
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-6 flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-[#7C3AED] animate-spin" />
        </div>
      ) : hotspots.length === 0 ? (
        <p className="text-xs text-[#64748B] py-3">
          ჯერ საკმარისი მონაცემი არ დაგროვილა — როცა სტუდენტები უყურებენ ლექციებს, აქ გამოჩნდება ყველაზე რთული მონაკვეთები.
        </p>
      ) : (
        <div className="space-y-2">
          {hotspots.slice(0, 5).map((h, idx) => (
            <button
              key={`${h.lessonId}-${h.bucketStartSec}-${idx}`}
              type="button"
              onClick={() => onJumpToMoment?.(h)}
              className="w-full text-left p-3 rounded-xl bg-[#F8FAFC] hover:bg-[#F5F3FF] border border-[#E2E8F0] hover:border-[#7C3AED]/30 transition-all space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0B0719] truncate">
                  {h.lessonTitle}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-mono font-bold shrink-0">
                  {formatSec(h.bucketStartSec)}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#F59E0B] to-[#F43F5E]"
                  style={{ width: `${Math.max(12, h.normalizedScore)}%` }}
                />
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#475569] font-medium">
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="w-3 h-3 text-[#7C3AED]" />
                  {h.rewindCount} გადახვევა
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-600" />
                  {h.aiAskCount} AI კითხვა
                </span>
                <span className="text-[#94A3B8]">
                  {h.uniqueUsersCount} სტუდენტი
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
