import React from 'react';
import { Mic, MicOff, PhoneOff } from 'lucide-react';

export default function CallControls({
  muted,
  aiSpeaking,
  aiThinking,
  interimText,
  onToggleMute,
  onFinishTurn,
  onFinalize,
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={onToggleMute}
          className={`px-4 py-3 rounded-2xl font-semibold text-sm flex items-center gap-2 border transition ${
            muted
              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
              : 'bg-white/[0.06] border-white/15 text-white hover:bg-white/10'
          }`}
        >
          {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {muted ? 'ჩართე მიკროფონი' : 'გათიშე მიკროფონი'}
        </button>

        {!aiSpeaking && !aiThinking && !muted && interimText && (
          <button
            type="button"
            onClick={onFinishTurn}
            className="px-4 py-3 rounded-2xl bg-emerald-600/80 hover:bg-emerald-500 text-white font-semibold text-sm border border-emerald-400/30 transition cursor-pointer"
          >
            პასუხის გაგზავნა
          </button>
        )}

        <button
          type="button"
          onClick={onFinalize}
          className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-rose-900/40 transition"
        >
          <PhoneOff className="w-4 h-4" />
          დასრულება და შეფასება
        </button>
      </div>
      <div className="text-center text-[11px] text-white/40">
        ხმა ავტომატურად იჭერს პაუზას · შეგიძლია <span className="text-white/60 font-mono">Space</span> ღილაკითაც ჩაერთო
      </div>
    </>
  );
}
