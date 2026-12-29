import React, { useState } from 'react';
import { Users, ArrowRight } from 'lucide-react';

/**
 * Compact Web & Desktop sidebar widget to join an active Study Party
 * (Watch Together) room by entering the room code.
 */
export function StudyPartyJoinWidget({ setActivePage }) {
  const [code, setCode] = useState('');
  const cleanCode = String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!cleanCode || !setActivePage) return;
    setCode('');
    setActivePage('study-party', cleanCode);
  };

  return (
    <div className="rounded-3xl bg-gradient-to-br from-[#120B2A] via-[#1B1040] to-[#0B0719] border border-[#8B5CF6]/30 p-5 text-white shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/20 border border-[#C4B5FD]/30 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5 text-[#C4B5FD]" />
        </div>
        <div className="min-w-0">
          <h4 className="font-bold text-sm leading-tight">Study Party • ერთად ყურება</h4>
          <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
            შეუერთდი მეგობრის ოთახს კოდით და ისწავლეთ სინქრონულად
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
          placeholder="მაგ. AB12CD"
          aria-label="Study Party ოთახის კოდი"
          className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-mono font-bold tracking-widest text-white placeholder:text-slate-400 outline-none focus:border-[#C4B5FD]"
        />
        <button
          type="submit"
          disabled={!cleanCode}
          className="h-10 px-3.5 rounded-xl bg-[#C4B5FD] hover:bg-[#DDD6FE] text-[#0B0719] text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>შესვლა</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}

export default StudyPartyJoinWidget;
