import React, { useState } from 'react';
import {
  Sparkles, FileText, BookmarkPlus, Video, Play, Clock, ChevronDown
} from 'lucide-react';
import LessonStudyMaterialsCard from '../LessonStudyMaterialsCard';

export function AiVideoAnalysisPanel({
  lessonId,
  hasVideo,
  isValidLessonId,
  analysis,
  analyzingVideo,
  handleAnalyzeVideo,
  currentVideoTime,
  formatSeconds,
  generatingInstantNote,
  handleCreateAiNoteAtCurrentTime,
  savedTimestampMap,
  handleSaveNoteAtTimestamp,
  cheatSheet,
  loadingCheatSheet,
  handleLoadCheatSheet,
  canRefreshMaterials,
  handleSeekToTime,
}) {
  const [openSections, setOpenSections] = useState({
    summary: true,
    cheatSheet: true,
    timestamps: false,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!hasVideo) {
    return (
      <div className="p-7 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0] text-center space-y-2.5">
        <div className="w-12 h-12 rounded-2xl bg-[#EEEEF2] border border-[#E2E8F0] text-[#464555] flex items-center justify-center mx-auto">
          <Video className="w-6 h-6" />
        </div>
        <h5 className="font-bold text-sm text-[#0B0719]">ამ გაკვეთილზე ვიდეო არ არის ატვირთული</h5>
        <p className="text-xs text-[#464555] max-w-md mx-auto leading-relaxed">
          ვიდეო-ანალიზი, შეჯამება და დროის ნიშნულები გამოჩნდება მას შემდეგ, რაც გაკვეთილს ვიდეო დაემატება.
        </p>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="p-7 rounded-2xl bg-[#F4F4F6] border border-[#E2E8F0] text-center space-y-3.5">
        <div className="w-12 h-12 rounded-2xl bg-[#F4F4F6] border border-[#7C3AED]/25 text-unar-cyan flex items-center justify-center mx-auto">
          <Video className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h5 className="font-bold text-sm text-[#0B0719]">ვიდეოს ანალიზი მზადდება / არ არის ჩატარებული</h5>
          <p className="text-xs text-[#464555] max-w-md mx-auto leading-relaxed">
            გააანალიზეთ ვიდეო ერთხელ — AI გამოყოფს შეჯამებას, დროის ნიშნულებს და კონსპექტს.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAnalyzeVideo}
          disabled={analyzingVideo || !isValidLessonId}
          className="px-6 py-2.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-cyan-500/20"
        >
          <Sparkles className="w-4 h-4" />
          <span>{analyzingVideo ? 'მიმდინარეობს ვიდეოს AI ანალიზი...' : 'ვიდეოს ანალიზის დაწყება'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 1. Summary & Key Points Card (Collapsible) */}
      <div className="rounded-2xl bg-white border border-[#E4E4E7] shadow-xs overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleSection('summary')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleSection('summary');
            }
          }}
          className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none hover:bg-[#FAFAFB] transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#F4F4F6] border border-[#E4E4E7] text-[11px] font-bold text-[#0B0719] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#6C2BFF]" />
              <span>{analysis.sourceType === 'GeminiVideoFile' ? 'მულტიმოდალური ვიდეო-ანალიზი' : 'გაკვეთილის ანალიზი'}</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={handleCreateAiNoteAtCurrentTime}
              disabled={generatingInstantNote}
              className="px-3 py-1.5 rounded-full bg-[#F4F4F6] hover:bg-[#ECECEF] border border-[#E4E4E7] text-[11px] font-bold text-[#0B0719] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              title="AI კონსპექტის ჩანიშვნა ვიდეოს მიმდინარე წამზე"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6C2BFF]" />
              <span>
                {generatingInstantNote
                  ? 'იქმნება...'
                  : `AI ჩანაწერი • ${formatSeconds ? formatSeconds(Math.floor(currentVideoTime || 0)) : '00:00'}`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveNoteAtTimestamp('summary', `🤖 ვიდეოს შეჯამება:\n${analysis.summary}`, 0)}
              disabled={savedTimestampMap['summary']}
              className="px-3.5 py-1.5 rounded-full bg-[#F4F4F6] hover:bg-[#ECECEF] border border-[#E4E4E7] text-[11px] font-bold text-[#0B0719] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-[#52525B]" />
              <span>{savedTimestampMap['summary'] ? 'შენახულია ჩანაწერებში ✓' : 'შეჯამების შენახვა'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleSection('summary')}
              className="p-1.5 rounded-full bg-[#F4F4F6] hover:bg-[#E4E4E9] border border-[#E4E4E7] text-[#464555] cursor-pointer transition-colors"
              title={openSections.summary ? 'ჩაკეცვა' : 'გაშლა'}
              aria-expanded={openSections.summary}
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${openSections.summary ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {openSections.summary && (
          <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[#E4E4E7] space-y-3.5">
            <p className="text-xs sm:text-[13px] text-[#0B0719] leading-relaxed whitespace-pre-wrap">
              {analysis.summary}
            </p>

            {analysis.topicsAndKeyPoints && (
              <div className="pt-3 border-t border-[#E4E4E7]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#52525B] mb-1.5">ძირითადი საკითხები</p>
                <p className="text-xs text-[#464555] whitespace-pre-wrap leading-relaxed">{analysis.topicsAndKeyPoints}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Cached Lecture Cheat Sheet (Collapsible) */}
      <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div
          role={cheatSheet ? 'button' : undefined}
          tabIndex={cheatSheet ? 0 : undefined}
          onClick={cheatSheet ? () => toggleSection('cheatSheet') : undefined}
          onKeyDown={
            cheatSheet
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleSection('cheatSheet');
                  }
                }
              : undefined
          }
          className={`p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2 ${
            cheatSheet ? 'cursor-pointer select-none hover:bg-[#FAFAFB] transition-colors' : ''
          }`}
        >
          <div>
            <h5 className="font-bold text-sm text-[#0B0719] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#52525B]" />
              <span>{cheatSheet?.title || 'ლექციის კონსპექტი / Cheat Sheet'}</span>
            </h5>
            <p className="text-[11px] text-[#464555] mt-0.5">
              მთავარი თეგები, ბრძანებები და მოკლე წესები ამ ლექციიდან (ქეშირებულია ყველასთვის).
            </p>
          </div>
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            {!cheatSheet ? (
              <button
                type="button"
                onClick={handleLoadCheatSheet}
                disabled={loadingCheatSheet}
                className="px-4 py-2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{loadingCheatSheet ? 'იქმნება კონსპექტი...' : 'კონსპექტის ნახვა'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => toggleSection('cheatSheet')}
                className="p-1.5 rounded-full bg-[#F4F4F6] hover:bg-[#E4E4E9] border border-[#E4E4E7] text-[#464555] cursor-pointer transition-colors"
                title={openSections.cheatSheet ? 'ჩაკეცვა' : 'გაშლა'}
                aria-expanded={openSections.cheatSheet}
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${openSections.cheatSheet ? 'rotate-180' : ''}`}
                />
              </button>
            )}
          </div>
        </div>

        {cheatSheet && openSections.cheatSheet && (
          <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[#E2E8F0] space-y-3">
            {Array.isArray(cheatSheet.keyItems) && cheatSheet.keyItems.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {cheatSheet.keyItems.map((item, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#F4F4F6] border border-[#E2E8F0] space-y-1">
                    {item.label && (
                      <code className="inline-block px-2 py-0.5 rounded-md bg-white border border-[#E4E4E7] text-[11px] font-mono font-bold text-[#0B0719]">
                        {item.label}
                      </code>
                    )}
                    <p className="text-xs text-[#0B0719] leading-relaxed">{item.description}</p>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(cheatSheet.quickRules) && cheatSheet.quickRules.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#ECFDF5]/60 border border-[#006C49]/20 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#006C49]">მოკლე წესები</p>
                <ul className="space-y-1">
                  {cheatSheet.quickRules.map((rule, idx) => (
                    <li key={idx} className="text-xs text-[#0B0719] flex items-start gap-2 leading-relaxed">
                      <span className="text-[#006C49] font-bold">•</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Cached Adaptive Study Materials & Practical Examples (Collapsible inside component) */}
      <LessonStudyMaterialsCard
        lessonId={lessonId}
        initialMaterials={analysis?.studyMaterials || null}
        canRefresh={canRefreshMaterials}
      />

      {/* 4. Collapsible Vertical Chapter Timeline for Key Timestamps */}
      {Array.isArray(analysis.keyTimestamps) && analysis.keyTimestamps.length > 0 && (
        <div className="rounded-2xl bg-[#FAFAFB] border border-[#E2E8F0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection('timestamps')}
            aria-expanded={openSections.timestamps}
            className="w-full p-4 text-xs font-bold text-[#0B0719] cursor-pointer select-none flex items-center justify-between gap-2 hover:bg-[#F4F4F6]/70 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#7C3AED]" />
              <span>ვიდეოს მთავარი მომენტები ({analysis.keyTimestamps.length})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#7C3AED] px-2.5 py-0.5 rounded-full bg-white border border-[#7C3AED]/20">
                {openSections.timestamps ? 'ჩაკეცვა' : 'გაშლა'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#464555] transition-transform duration-200 ${openSections.timestamps ? 'rotate-180' : ''}`}
              />
            </span>
          </button>

          {openSections.timestamps && (
            <div className="px-4 pb-4 pt-2 border-t border-[#E2E8F0]">
              <div className="space-y-2.5 relative before:absolute before:left-[17px] before:top-4 before:bottom-4 before:w-[1px] before:bg-[#E2E8F0]">
                {analysis.keyTimestamps.map((ts, idx) => (
                  <div key={idx} className="relative pl-10 group/ts">
                    <span className="absolute left-3 top-4 w-2.5 h-2.5 rounded-full bg-[#7C3AED] ring-4 ring-[#F4F4F6] group-hover/ts:scale-125 transition-transform" />
                    <div className="p-3.5 rounded-2xl bg-[#F4F4F6] hover:bg-white border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSeekToTime && handleSeekToTime(ts.seconds)}
                            className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 hover:bg-cyan-400 hover:text-[#0B0719] text-unar-cyan font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>{ts.timestamp}</span>
                          </button>
                          <span className="text-xs font-bold text-[#0B0719]">{ts.title}</span>
                        </div>
                        {ts.note && <p className="text-xs text-[#464555] leading-relaxed">{ts.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSaveNoteAtTimestamp(`ts_${idx}`, `⏱️ ${ts.title}: ${ts.note || ''}`, ts.seconds)}
                        disabled={savedTimestampMap[`ts_${idx}`]}
                        className="px-3.5 py-1.5 rounded-full bg-white hover:bg-[#F4F4F6] border border-[#E2E8F0] text-[11px] font-bold text-[#0B0719] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-unar-cyan" />
                        <span>{savedTimestampMap[`ts_${idx}`] ? 'ჩანაწერებშია ✓' : '+ ჩანაწერად შენახვა'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AiVideoAnalysisPanel;
