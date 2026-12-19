import React from 'react';
import { Globe, Mic, ShieldCheck } from 'lucide-react';
import UnarFox from '../../UnarFox';
import MicCheckPanel from './MicCheckPanel';

export default function PrecallView({
  language,
  onSelectLanguage,
  micTest,
  onStartCall,
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-center gap-5 bg-white/[0.04] border border-white/10 rounded-2xl p-5">
        <div className="shrink-0">
          <UnarFox variant="mentor" size={115} />
        </div>
        <div className="space-y-2 text-center sm:text-left">
          <h3 className="text-lg font-bold text-white">
            მოემზადე რეალური ხმოვანი ტექ-ინტერვიუსთვის
          </h3>
          <p className="text-sm text-white/75 leading-relaxed">
            AI ინტერვიუერი პირველ წუთზე გაეცნობა შენს გამოცდილებას, ავტომატურად განსაზღვრავს შენს
            დონეს (Starter-დან Middle-მდე) და დაგისვამს კითხვებს კურსის პრაქტიკული მასალიდან.
          </p>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              ტრანსკრიპტი და ქულა სერვერზე ვერიფიცირდება (Anti-Cheat)
            </div>
            <div className="text-[11px] text-white/60">
              უკეთესი ხმის ამოცნობისთვის სასურველია ყურსასმენის გამოყენება
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-2.5">
          აირჩიე გასაუბრების ენა
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSelectLanguage('ka')}
            className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition ${
              language === 'ka'
                ? 'bg-violet-600/25 border-violet-400 text-white shadow-lg shadow-violet-900/30'
                : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
            }`}
          >
            <Globe className="w-5 h-5 text-violet-300 shrink-0" />
            <div>
              <div className="font-bold text-sm">ქართული</div>
              <div className="text-xs text-white/55">ქართულ-ინგლისური IT ტერმინებით</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectLanguage('en')}
            className={`flex items-center gap-3 p-3.5 rounded-2xl border text-left transition ${
              language === 'en'
                ? 'bg-violet-600/25 border-violet-400 text-white shadow-lg shadow-violet-900/30'
                : 'bg-white/[0.03] border-white/10 text-white/70 hover:bg-white/[0.06]'
            }`}
          >
            <Globe className="w-5 h-5 text-violet-300 shrink-0" />
            <div>
              <div className="font-bold text-sm">English</div>
              <div className="text-xs text-white/55">International Tech Interview</div>
            </div>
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="text-xs text-white/60">
          საუბარი გრძელდება ~5–8 წუთი · შეგიძლია შეაწყვეტინო საუბარი ნებისმიერ მომენტში
        </div>
        <button
          type="button"
          onClick={onStartCall}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-violet-900/40 flex items-center justify-center gap-2 transition"
        >
          <Mic className="w-4 h-4" />
          ზარის დაწყება
        </button>
      </div>
    </div>
  );
}
