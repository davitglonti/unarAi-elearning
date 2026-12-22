import React, { useMemo } from 'react';
import { Code2, Loader2, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import UnarFox from '../../UnarFox';
import TranscriptPanel from './TranscriptPanel';
import CallControls from './CallControls';

const WAVE_BAR_WEIGHTS = [
  0.35, 0.55, 0.8, 0.65, 1.0, 0.85, 0.6, 0.95,
  0.75, 0.9, 0.6, 0.85, 0.95, 0.7, 0.5, 0.35,
];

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
  streamingAiText,
  caseCard,
  onInterruptAi,
  onRepeatQuestion,
  onToggleMute,
  onFinishTurn,
  onFinalize,
}) {
  const latestQuestion = useMemo(() => {
    if (streamingAiText) return streamingAiText;
    for (let i = transcript.length - 1; i >= 0; i -= 1) {
      if (transcript[i].speaker === 'interviewer') {
        return transcript[i].text;
      }
    }
    return '';
  }, [streamingAiText, transcript]);

  return (
    <div className="space-y-4">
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

      {/* 2-Column AI Interview Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Stage: AI Visualizer + Active Question Spotlight + Optional Debugging Case Card */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="rounded-3xl bg-gradient-to-b from-white/[0.05] to-white/[0.02] border border-white/10 p-5 flex flex-col items-center justify-center relative overflow-hidden">
            <div className="flex items-center gap-5">
              <div className="relative flex items-center justify-center shrink-0">
                <div
                  className={`absolute inset-0 rounded-full transition-transform duration-150 ${
                    aiSpeaking
                      ? 'bg-violet-500/30 animate-pulse'
                      : aiThinking
                        ? 'bg-fuchsia-500/20 animate-pulse'
                        : 'bg-emerald-500/20'
                  }`}
                  style={{
                    transform: aiSpeaking
                      ? 'scale(1.18)'
                      : `scale(${1 + Math.min(0.25, micLevel * 0.35)})`,
                  }}
                />
                <div className="relative z-10 p-1">
                  <UnarFox variant={aiSpeaking && !aiThinking ? 'mentor' : 'thinking'} size={86} />
                </div>
              </div>

              {/* Real-time 16-Bar Audio Waveform Visualizer */}
              <div className="flex items-center gap-1 h-14 px-2" aria-hidden="true">
                {WAVE_BAR_WEIGHTS.map((weight, idx) => {
                  let barHeightPct = 14;
                  if (aiSpeaking) {
                    barHeightPct = Math.round(28 + weight * 65);
                  } else if (aiThinking) {
                    barHeightPct = Math.round(20 + ((idx % 4) * 10));
                  } else if (!muted) {
                    barHeightPct = Math.round(14 + Math.min(1, micLevel * 1.4) * weight * 82);
                  }
                  return (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-full transition-all duration-100 ${
                        aiSpeaking
                          ? 'bg-gradient-to-t from-violet-500 to-fuchsia-400 animate-pulse'
                          : aiThinking
                            ? 'bg-violet-400/50 animate-pulse'
                            : muted
                              ? 'bg-amber-400/30'
                              : 'bg-gradient-to-t from-emerald-500 to-teal-300'
                      }`}
                      style={{
                        height: `${barHeightPct}%`,
                        animationDelay: `${idx * 45}ms`,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Live Status Pill */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-xs sm:text-sm font-semibold">
              {aiThinking ? (
                <span className="px-3 py-1 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-violet-300 animate-spin" />
                  AI უსმენს შენს აუდიოს და აანალიზებს პასუხს...
                </span>
              ) : aiSpeaking ? (
                <>
                  <span className="px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-100 flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5 text-violet-300 animate-pulse" />
                    AI ინტერვიუერი საუბრობს...
                  </span>
                  <button
                    type="button"
                    onClick={onInterruptAi}
                    className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer transition"
                  >
                    შეწყვეტინება (Space)
                  </button>
                </>
              ) : muted ? (
                <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-200">
                  მიკროფონი გათიშულია
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  {turnMode === 'manual'
                    ? 'გისმენთ (ფიქრის რეჟიმი) — დასასრულებლად დააჭირე Space-ს'
                    : 'გისმენთ — ისაუბრე თავისუფლად'}
                </span>
              )}
            </div>
          </div>

          {/* Active Question Spotlight Card */}
          <div className="rounded-2xl bg-violet-950/35 border border-violet-400/25 p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                <Sparkles className="w-3.5 h-3.5" />
                მიმდინარე კითხვა
              </span>
              {latestQuestion && !aiSpeaking && !aiThinking && (
                <button
                  type="button"
                  onClick={onRepeatQuestion}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/10 text-[11px] font-semibold text-white/80 hover:text-white transition cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  გამიმეორე
                </button>
              )}
            </div>
            <p className="text-sm sm:text-base font-medium text-white/95 leading-relaxed">
              {latestQuestion || 'ინტერვიუერი გესალმება და იწყებს გასაუბრებას...'}
            </p>
          </div>

          {/* Visual Debugging Case Card (shown automatically on Stage 3 Debugging) */}
          {caseCard && (
            <div className="rounded-2xl bg-amber-950/30 border border-amber-400/35 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Code2 className="w-4 h-4 shrink-0" />
                სამუშაო ქეისი · {caseCard.title}
              </div>
              <p className="text-xs sm:text-sm text-amber-50/90 leading-relaxed">
                {caseCard.scenario}
              </p>
              {caseCard.codeSnippet && (
                <pre className="rounded-xl bg-black/50 border border-white/10 p-3 text-xs font-mono text-emerald-200 overflow-x-auto whitespace-pre-wrap">
                  {caseCard.codeSnippet}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Right Panel: Full Scrollable Live Transcript */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/50 mb-2 px-1">
            საუბრის ტრანსკრიპტი (ავტომატური აუდიო კორექციით)
          </div>
          <TranscriptPanel
            transcript={transcript}
            interimText={interimText}
            streamingAiText={streamingAiText}
          />
        </div>
      </div>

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
