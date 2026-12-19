import React from 'react';
import { Loader2, Volume2 } from 'lucide-react';
import UnarFox from '../../UnarFox';
import TranscriptPanel from './TranscriptPanel';
import CallControls from './CallControls';

export default function LiveCallView({
  focusWarning,
  tabSwitchCount,
  onDismissFocusWarning,
  aiSpeaking,
  aiThinking,
  muted,
  turnMode,
  onChangeTurnMode,
  micLevel,
  transcript,
  interimText,
  onInterruptAi,
  onToggleMute,
  onFinishTurn,
  onFinalize,
}) {
  return (
    <div className="space-y-5">
      {focusWarning && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 px-4 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2">
          <span>
            ყურადღება: ინტერვიუს დროს სხვა ფანჯარაზე გადართვა ფიქსირდება ({tabSwitchCount}) და აისახება ანგარიშში.
          </span>
          <button
            type="button"
            onClick={onDismissFocusWarning}
            className="text-amber-300 hover:text-white font-bold shrink-0 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      <div className="flex flex-col items-center justify-center py-4">
        <div className="relative flex items-center justify-center">
          <div
            className={`absolute inset-0 rounded-full transition-transform duration-150 ${
              aiSpeaking
                ? 'bg-violet-500/25 scale-125 animate-pulse'
                : 'bg-emerald-500/15'
            }`}
            style={{
              transform: aiSpeaking
                ? 'scale(1.22)'
                : `scale(${1 + Math.min(0.28, micLevel * 0.35)})`,
            }}
          />
          <div className="relative z-10 p-2">
            <UnarFox variant={aiSpeaking && !aiThinking ? 'mentor' : 'thinking'} size={125} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 text-sm font-semibold">
          {aiThinking ? (
            <span className="text-violet-200 flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-violet-300 animate-spin" />
              AI ინტერვიუერი იაზრებს პასუხს...
            </span>
          ) : aiSpeaking ? (
            <>
              <Volume2 className="w-4 h-4 text-violet-300 animate-pulse" />
              <span className="text-violet-200">AI ინტერვიუერი საუბრობს...</span>
              <button
                type="button"
                onClick={onInterruptAi}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer transition"
              >
                შეწყვეტინება / საუბარი
              </button>
            </>
          ) : muted ? (
            <span className="text-amber-300">მიკროფონი გათიშულია</span>
          ) : (
            <span className="text-emerald-300">გისმენთ — ისაუბრე თავისუფლად</span>
          )}
        </div>
      </div>

      {/* Live Subtitles */}
      <TranscriptPanel transcript={transcript} interimText={interimText} />

      {/* Controls */}
      <CallControls
        muted={muted}
        turnMode={turnMode}
        onChangeTurnMode={onChangeTurnMode}
        aiSpeaking={aiSpeaking}
        aiThinking={aiThinking}
        interimText={interimText}
        onToggleMute={onToggleMute}
        onFinishTurn={onFinishTurn}
        onFinalize={onFinalize}
      />
    </div>
  );
}
