import React from 'react';
import { Award, Flame, Globe, GraduationCap, Mic, ShieldCheck, Sparkles } from 'lucide-react';
import UnarFox from '../../UnarFox';
import MicCheckPanel from './MicCheckPanel';

export default function PrecallView({
  language,
  onSelectLanguage,
  isPracticeMode,
  onSelectPracticeMode,
  interviewerStyle,
  onSelectInterviewerStyle,
  turnMode,
  onSelectTurnMode,
  micTest,
  onStartCall,
}) {
  return (
    <div className="space-y-5 max-h-[78vh] overflow-y-auto pr-1">
      <div className="flex flex-col sm:flex-row items-center gap-5 bg-white/[0.04] border border-white/10 rounded-2xl p-4 sm:p-5">
        <div className="shrink-0">
          <UnarFox variant="mentor" size={105} />
        </div>
        <div className="space-y-2 text-center sm:text-left">
          <h3 className="text-lg font-bold text-white">
            მოემზადე რეალური ხმოვანი ტექ-ინტერვიუსთვის
          </h3>
          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
            AI ინტერვიუერი უსმენს შენს რეალურ ხმას (მულტიმოდალური აუდიო ანალიზით), 4 ეტაპში ამოწმებს
            პრაქტიკულ ცოდნასა და დებაგინგს და გაძლევს დეტალურ Senior უკუკავშირს.
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              სერვერული ვერიფიკაცია · Anti-Cheat
            </div>
            <div className="text-[11px] text-white/60">
              სასურველია ყურსასმენის გამოყენება
            </div>
          </div>
        </div>
      </div>

      {/* Mode: Official vs Practice (Mock) */}
      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-2">
          ინტერვიუს ფორმატი
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectPracticeMode?.(false)}
            className={`flex items-start gap-3 p-3 rounded-2xl border text-left transition cursor-pointer ${
              !isPracticeMode
                ? 'bg-violet-600/25 border-violet-400 text-white shadow-lg shadow-violet-900/30'
                : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
            }`}
          >
            <Award className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm">ოფიციალური (UnarPass)</div>
              <div className="text-[11px] text-white/60">
                ქულა აისახება UnarPass პროფილსა და ვაკანსიების რეიტინგში
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectPracticeMode?.(true)}
            className={`flex items-start gap-3 p-3 rounded-2xl border text-left transition cursor-pointer ${
              isPracticeMode
                ? 'bg-emerald-600/25 border-emerald-400 text-white shadow-lg shadow-emerald-950/30'
                : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
            }`}
          >
            <GraduationCap className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm">სავარჯიშო (Mock)</div>
              <div className="text-[11px] text-white/60">
                უსაფრთხო ვარჯიში — არ ხარჯავს ცდას და არ ცვლის UnarPass ქულას
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Language + Interviewer Style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-2">
            გასაუბრების ენა
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectLanguage('ka')}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                language === 'ka'
                  ? 'bg-violet-600/25 border-violet-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
              }`}
            >
              <Globe className="w-4 h-4 text-violet-300 shrink-0" />
              <span className="font-bold text-xs">ქართული</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectLanguage('en')}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                language === 'en'
                  ? 'bg-violet-600/25 border-violet-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
              }`}
            >
              <Globe className="w-4 h-4 text-violet-300 shrink-0" />
              <span className="font-bold text-xs">English</span>
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/60 mb-2">
            ინტერვიუერის სტილი
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSelectInterviewerStyle?.('mentor')}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                interviewerStyle === 'mentor'
                  ? 'bg-violet-600/25 border-violet-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
              }`}
            >
              <Sparkles className="w-4 h-4 text-violet-300 shrink-0" />
              <span className="font-bold text-xs">მენტორი</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectInterviewerStyle?.('strict')}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                interviewerStyle === 'strict'
                  ? 'bg-amber-500/25 border-amber-400 text-white'
                  : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
              }`}
            >
              <Flame className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="font-bold text-xs">მკაცრი Senior</span>
            </button>
          </div>
        </div>
      </div>

      {/* Turn Mode Pre-Selection */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl bg-white/[0.03] border border-white/10 px-4 py-3">
        <div>
          <div className="text-xs font-bold text-white">საუბრის მართვის რეჟიმი</div>
          <div className="text-[11px] text-white/55">
            ფიქრის რეჟიმში AI არ გაგაწყვეტინებს პაუზაზე — პასუხს Space-ით აგზავნი
          </div>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/30 border border-white/10 text-[11px] font-semibold shrink-0">
          <button
            type="button"
            onClick={() => onSelectTurnMode?.('vad')}
            className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
              turnMode !== 'manual' ? 'bg-violet-600 text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            ავტომატური
          </button>
          <button
            type="button"
            onClick={() => onSelectTurnMode?.('manual')}
            className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
              turnMode === 'manual' ? 'bg-emerald-600 text-white' : 'text-white/60 hover:text-white'
            }`}
          >
            ფიქრის რეჟიმი
          </button>
        </div>
      </div>

      {/* Pre-Call Mic & Speaker Check */}
      <MicCheckPanel
        micTesting={micTest.micTesting}
        micTestLevel={micTest.micTestLevel}
        micTestDetected={micTest.micTestDetected}
        micTestError={micTest.micTestError}
        onPlaySpeakerTest={micTest.handlePlaySpeakerTest}
        onToggleMicTest={micTest.handleToggleMicTest}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="text-xs text-white/60">
          საუბარი გრძელდება ~6–9 წუთი · ნებისმიერ მომენტში შეგიძლია კითხვის გამეორება
        </div>
        <button
          type="button"
          onClick={onStartCall}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-violet-900/40 flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Mic className="w-4 h-4" />
          {isPracticeMode ? 'სავარჯიშო ზარის დაწყება' : 'ზარის დაწყება'}
        </button>
      </div>
    </div>
  );
}
