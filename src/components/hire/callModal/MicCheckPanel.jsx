import React from 'react';
import { Mic, Volume2 } from 'lucide-react';

export default function MicCheckPanel({
  micTesting,
  micTestLevel,
  micTestDetected,
  micTestError,
  onPlaySpeakerTest,
  onToggleMicTest,
}) {
  return (
    <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-white/85 flex items-center gap-2">
          <Mic className="w-3.5 h-3.5 text-violet-300" />
          <span>მიკროფონისა და ხმის შემოწმება ზარამდე</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPlaySpeakerTest}
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/85 flex items-center gap-1.5 transition cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-violet-300" />
            <span>ხმის ტესტი</span>
          </button>
          <button
            type="button"
            onClick={onToggleMicTest}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              micTesting
                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                : 'bg-violet-600/30 hover:bg-violet-600/45 border border-violet-400/30 text-violet-100'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{micTesting ? 'ტესტის გაჩერება' : 'შეამოწმე მიკროფონი'}</span>
          </button>
        </div>
      </div>

      {micTesting && (
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-black/40 overflow-hidden border border-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-violet-400 transition-all duration-75"
              style={{ width: `${Math.max(4, micTestLevel)}%` }}
            />
          </div>
          <div className="text-[11px] flex items-center justify-between">
            <span className={micTestDetected ? 'text-emerald-300 font-semibold' : 'text-white/60'}>
              {micTestDetected
                ? 'მიკროფონი იჭერს ხმას იდეალურად!'
                : 'თქვი 1-2 სიტყვა მიკროფონის შესამოწმებლად...'}
            </span>
            <span className="text-white/50 font-mono">{micTestLevel}%</span>
          </div>
        </div>
      )}

      {micTestError && (
        <div className="text-xs text-rose-300 font-medium">{micTestError}</div>
      )}
    </div>
  );
}
