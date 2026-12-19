import React from 'react';
import { Mic, MicOff, PhoneOff } from 'lucide-react';

export default function CallControls({
  muted,
  turnMode = 'vad',
  onChangeTurnMode,
  aiSpeaking,
  aiThinking,
  interimText,
  onToggleMute,
  onFinishTurn,
  onFinalize,
}) {
  const isManual = turnMode === 'manual';
  const showSendBtn = !aiSpeaking && !aiThinking && !muted && (isManual || Boolean(interimText));

  return (
    <div className="space-y-3 pt-1">
      {/* Turn Mode Toggle: Automatic VAD vs Thinking Mode (Space) */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/10 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onChangeTurnMode?.('vad')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
              !isManual
                ? 'bg-violet-600 text-white shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            ავტომატური (VAD)
          </button>
          <button
            type="button"
            onClick={() => onChangeTurnMode?.('manual')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
              isManual
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-white/60 hover:text-white'
            }`}
          >
            ფიქრის რეჟიმი · Space-ით დასრულება
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onToggleMute}
          className={`px-4 py-3 rounded-2xl font-semibold text-sm flex items-center gap-2 border transition cursor-pointer ${
            muted
              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
              : 'bg-white/[0.06] border-white/15 text-white hover:bg-white/10'
          }`}
        >
          {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {muted ? 'ჩართე მიკროფონი' : 'გათიშე მიკროფონი'}
        </button>

        {showSendBtn && (
          <button
            type="button"
            onClick={onFinishTurn}
            className="px-4 py-3 rounded-2xl bg-emerald-600/90 hover:bg-emerald-500 text-white font-semibold text-sm border border-emerald-400/30 transition cursor-pointer shadow-md shadow-emerald-950/30"
          >
            {isManual ? 'დავასრულე პასუხი (Space)' : 'პასუხის გაგზავნა'}
          </button>
        )}

        <button
          type="button"
          onClick={onFinalize}
          className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-rose-900/40 transition cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
          დასრულება და შეფასება
        </button>
      </div>
      <div className="text-center text-[11px] text-white/45">
        {isManual ? (
          <>
            ფიქრის რეჟიმი ჩართულია — AI არ გაგაწყვეტინებს · პასუხის დასასრულებლად დააჭირე{' '}
            <span className="text-emerald-300 font-mono font-bold">Space</span>-ს
          </>
        ) : (
          <>
            ხმა ავტომატურად იჭერს პაუზას · შეგიძლია <span className="text-white/70 font-mono">Space</span> ღილაკითაც ჩაერთო
          </>
        )}
      </div>
    </div>
  );
}
