import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { formatDuration } from './audioUtils';

export default function CallModalHeader({ courseTitle, phase, elapsedSeconds, onClose }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
            UnarHire Live · ტექნიკური გასაუბრება
          </div>
          <div className="text-sm font-bold truncate text-white">{courseTitle}</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {phase === 'live' && (
          <div className="px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-mono font-semibold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            {formatDuration(elapsedSeconds)} / 10:00
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
