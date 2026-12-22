import React from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { formatDuration } from './audioUtils';

const STAGES = [
  { id: 'intro', label: '1. გაცნობა' },
  { id: 'practical', label: '2. პრაქტიკა' },
  { id: 'debugging', label: '3. დებაგინგი' },
  { id: 'closing', label: '4. დახურვა' },
];

export default function CallModalHeader({
  courseTitle,
  phase,
  stage = 'intro',
  isPracticeMode = false,
  elapsedSeconds,
  onClose,
}) {
  const activeStageIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.id === stage),
  );

  return (
    <div className="border-b border-white/10 bg-white/[0.02]">
      <div className="flex items-center justify-between px-6 py-4 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                UnarHire Studio · ტექნიკური გასაუბრება
              </span>
              {isPracticeMode && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold">
                  სავარჯიშო (Mock)
                </span>
              )}
            </div>
            <div className="text-sm font-bold truncate text-white">{courseTitle}</div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {phase === 'live' && (
            <div className="px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-mono font-semibold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
              {formatDuration(elapsedSeconds)} / 10:00
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 4-Stage Progress Stepper during Live Interview */}
      {phase === 'live' && (
        <div className="px-6 pb-3.5 pt-0.5">
          <div className="grid grid-cols-4 gap-2">
            {STAGES.map((st, idx) => {
              const isDone = idx < activeStageIdx;
              const isCurrent = idx === activeStageIdx;
              return (
                <div
                  key={st.id}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    isCurrent
                      ? 'bg-violet-600/25 border-violet-400/60 text-white shadow-sm shadow-violet-950/50'
                      : isDone
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                        : 'bg-white/[0.03] border-white/10 text-white/40'
                  }`}
                >
                  {isDone && <Check className="w-3 h-3 shrink-0" />}
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
