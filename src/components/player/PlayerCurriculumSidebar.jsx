import React, { useState } from 'react';
import {
  Lock, Award, CheckCircle, HelpCircle, Code, Play, Search,
  ChevronDown, ChevronUp, BookOpen, Check, Upload, Star,
  BookmarkPlus, Clock, Download, X, Trash2
} from 'lucide-react';
import { getLiveLessonRating } from '../../hooks/useLessonRatingsLive';
import { api } from '../../services/api';
import { useDesktopOfflineVideos, canDownloadLessonVideo } from '../../hooks/useDesktopOfflineVideos';

export function PlayerCurriculumSidebar({
  courseContent,
  allLessons,
  isCourseFullyCompleted,
  loadEarnedCertificate,
  setShowCompletionCelebration,
  isSectionUnlocked,
  isLessonUnlocked,
  activeLesson,
  completedLessonIds,
  liveRatingsByLesson = {},
  handleLessonSwitch,
  isExamFocusActive = false,
  currentVideoTime = 0,
  onQuickBookmark,
  onSaveChapterNote,
  lessonChapters = [],
  onSeekToTime,
}) {
  const [syllabusQuery, setSyllabusQuery] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'incomplete'
  const [collapsedSections, setCollapsedSections] = useState({});
  const [chaptersOpen, setChaptersOpen] = useState(true);
  const [savedChapterMap, setSavedChapterMap] = useState({});
  const [quickNoteText, setQuickNoteText] = useState('');
  const [savingQuickNote, setSavingQuickNote] = useState(false);
  const [quickNoteSaved, setQuickNoteSaved] = useState(false);
  const offline = useDesktopOfflineVideos(api.auth.getCurrentUser());

  const formatTimestampClock = (secs) => {
    const t = Math.max(0, Math.floor(Number(secs || 0)));
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleQuickSaveSubmit = async (e) => {
    e.preventDefault();
    if (!onQuickBookmark || savingQuickNote) return;
    setSavingQuickNote(true);
    try {
      await onQuickBookmark(quickNoteText);
      setQuickNoteText('');
      setQuickNoteSaved(true);
      setTimeout(() => setQuickNoteSaved(false), 2200);
    } finally {
      setSavingQuickNote(false);
    }
  };

  const completedCount = allLessons.filter(l => completedLessonIds.has(l.id)).length;
  const incompleteCount = Math.max(0, allLessons.length - completedCount);
  const remainingCount = incompleteCount;

  const toggleSection = (key) => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Determine which video chapter is currently active based on currentVideoTime
  const activeChapterIdx = (() => {
    if (!Array.isArray(lessonChapters) || lessonChapters.length === 0) return -1;
    let found = -1;
    for (let i = 0; i < lessonChapters.length; i += 1) {
      const sec = Number(lessonChapters[i]?.seconds ?? 0);
      if (currentVideoTime >= sec) found = i;
    }
    return found;
  })();

  const handleSaveChapterBookmark = async (e, chapter, idx) => {
    e.stopPropagation();
    const saveFn = onSaveChapterNote || onQuickBookmark;
    const key = `${activeLesson?.id || 'lesson'}-${idx}`;
    if (!saveFn || savedChapterMap[key]) return;
    const text = `⏱️ ${chapter.title}${chapter.note ? `: ${chapter.note}` : ''}`;
    try {
      await saveFn(text, chapter.seconds);
      setSavedChapterMap((prev) => ({ ...prev, [key]: true }));
    } catch {
      // ignore bookmark error
    }
  };

  return (
    <aside id="course-syllabus" className="lg:col-span-4 flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
      {/* 1-to-1 Syllabus Container */}
      <div className="w-full bg-white rounded-2xl shadow-sm p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4 border border-[#E2E8F0]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#6D28D9] shrink-0" />
            <h2 className="text-lg sm:text-xl text-[#0B0719] font-bold truncate">კურსის სილაბუსი</h2>
          </div>
          <span className="text-[11px] text-[#464555] font-semibold shrink-0">
            {completedCount} / {allLessons.length} ლექცია
          </span>
        </div>

        {isExamFocusActive && (
          <div className="px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold leading-snug flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span>გამოცდის მიმდინარეობისას სხვა ლექციაზე გადასვლა დაბლოკილია.</span>
          </div>
        )}

        {/* Search & Filter Controls */}
        <div className="flex flex-col gap-2">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-[#777587] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={syllabusQuery}
              onChange={(e) => setSyllabusQuery(e.target.value)}
              placeholder="მოძებნე თემა ან ლექცია..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F4F4F6] text-[#0B0719] text-sm placeholder:text-[#777587] outline-none focus:ring-2 focus:ring-[#7C3AED]/20"
            />
          </div>
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-[#E4E4E9] text-[#464555] hover:bg-[#E4E4E7]'
              }`}
            >
              ყველა ({allLessons.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('incomplete')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                filterMode === 'incomplete'
                  ? 'bg-[#7C3AED] text-white'
                  : 'bg-[#E4E4E9] text-[#464555] hover:bg-[#E4E4E7]'
              }`}
            >
              დაუსრულებელი ({incompleteCount})
            </button>
          </div>
        </div>

        {/* Modules Accordion List */}
        <div className="flex flex-col gap-3 mt-1 overflow-y-auto max-h-[420px] lg:max-h-[calc(100vh-21rem)] pr-1">
          {courseContent?.sections?.map((section, sIdx) => {
            const isSecUnlocked = isSectionUnlocked(sIdx);
            const lessonsInSec = section.lessons || [];
            const secCompletedCount = lessonsInSec.filter(l => completedLessonIds.has(l.id)).length;
            const isSecCompleted = lessonsInSec.length > 0 && secCompletedCount === lessonsInSec.length;
            const hasActiveLesson = lessonsInSec.some(l => l.id === activeLesson?.id);

            const filteredLessons = lessonsInSec.filter(l => {
              if (filterMode === 'incomplete' && completedLessonIds.has(l.id)) return false;
              if (syllabusQuery.trim()) {
                const q = syllabusQuery.trim().toLowerCase();
                return (l.title || '').toLowerCase().includes(q) || (section.title || '').toLowerCase().includes(q);
              }
              return true;
            });

            if (syllabusQuery.trim() && filteredLessons.length === 0) return null;

            const secKey = section.id || sIdx;
            const defaultExpanded = hasActiveLesson || Boolean(syllabusQuery.trim());
            const isExpanded = collapsedSections[secKey] !== undefined ? !collapsedSections[secKey] : defaultExpanded;
            const totalMinutes = lessonsInSec.reduce((sum, l) => sum + (l.durationMinutes || 15), 0);

            return (
              <div
                key={secKey}
                className={`flex flex-col rounded-xl overflow-hidden transition-all ${
                  !isSecUnlocked
                    ? 'bg-[#F4F4F6] opacity-80'
                    : hasActiveLesson
                    ? 'bg-[#E4E4E9]/60'
                    : 'bg-[#F4F4F6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSection(secKey)}
                  className={`w-full p-3.5 flex items-center justify-between text-left transition-colors cursor-pointer ${
                    hasActiveLesson ? 'bg-[#E4E4E9]' : 'hover:bg-[#EEEEF2]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    {!isSecUnlocked ? (
                      <Lock className="w-4 h-4 text-[#777587] shrink-0" />
                    ) : isSecCompleted ? (
                      <span className="w-6 h-6 rounded-full bg-[#006C49]/15 text-[#006C49] flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 font-bold" />
                      </span>
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#7C3AED] text-white flex items-center justify-center text-xs font-bold shrink-0">
                        {sIdx + 1}
                      </span>
                    )}
                    <span className={`text-[13px] font-bold truncate ${
                      hasActiveLesson ? 'text-[#6D28D9]' : !isSecUnlocked ? 'text-[#464555]' : 'text-[#0B0719]'
                    }`}>
                      {section.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSecCompleted ? (
                      <span className="text-[11px] text-[#006C49] font-semibold">
                        {secCompletedCount}/{lessonsInSec.length} • {totalMinutes} წთ
                      </span>
                    ) : !isSecUnlocked ? (
                      <span className="text-[11px] text-[#777587]">
                        {lessonsInSec.length} ლექცია • {totalMinutes} წთ
                      </span>
                    ) : isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#6D28D9]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#464555]" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="flex flex-col p-2 gap-1.5">
                    {filteredLessons.map((lesson, lIdx) => {
                      const isCurrent = activeLesson?.id === lesson.id;
                      const isDone = completedLessonIds.has(lesson.id);
                      const isUnlocked = isLessonUnlocked(lesson.id);
                      const type = lesson.lessonType || 'Video';
                      const { averageRating, ratingsCount } = getLiveLessonRating(lesson, liveRatingsByLesson);

                      const isLockedByExam = isExamFocusActive && !isCurrent;
                      const showNestedChapters =
                        isCurrent &&
                        !isExamFocusActive &&
                        Array.isArray(lessonChapters) &&
                        lessonChapters.length > 0;
                      const lessonKey = String(lesson.id || '');
                      const canDownloadThis =
                        offline.isSupported &&
                        isUnlocked &&
                        !isLockedByExam &&
                        canDownloadLessonVideo(lesson.videoUrl);
                      const isDownloadedThis = Boolean(offline.downloadedById[lessonKey]);
                      const downloadProg = offline.progressMap[lessonKey];

                      return (
                        <div key={lesson.id || lIdx} className="flex flex-col gap-1">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => handleLessonSwitch(lesson)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleLessonSwitch(lesson);
                              }
                            }}
                            className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left transition-colors ${
                              !isUnlocked || isLockedByExam
                                ? 'text-[#777587] opacity-65 cursor-not-allowed'
                                : isCurrent
                                ? 'bg-[#7C3AED] text-white shadow-sm cursor-pointer'
                                : 'bg-white/70 hover:bg-white text-[#0B0719] cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 pr-2">
                              {isCurrent ? (
                                <Play className="w-4 h-4 text-white fill-white shrink-0 animate-pulse" />
                              ) : isLockedByExam ? (
                                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                              ) : isDone ? (
                                <CheckCircle className="w-4 h-4 text-[#006C49] shrink-0" />
                              ) : !isUnlocked ? (
                                <Lock className="w-4 h-4 text-[#777587] shrink-0" />
                              ) : type === 'Quiz' ? (
                                <HelpCircle className="w-4 h-4 text-[#6D28D9] shrink-0" />
                              ) : type === 'Assignment' ? (
                                <Upload className="w-4 h-4 text-amber-600 shrink-0" />
                              ) : (
                                <Play className="w-4 h-4 text-[#464555] shrink-0" />
                              )}
                              <span className={`text-xs truncate ${isCurrent ? 'font-semibold' : ''}`}>
                                {lesson.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {canDownloadThis && (
                                downloadProg ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      offline.cancelDownload(lesson.id);
                                    }}
                                    title="ჩამოტვირთვის გაუქმება"
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold cursor-pointer ${
                                      isCurrent
                                        ? 'bg-white/20 text-white hover:bg-white/30'
                                        : 'bg-[#F5F2FF] text-[#6D28D9] hover:bg-rose-50 hover:text-rose-600'
                                    }`}
                                  >
                                    <span>{downloadProg.percent || 0}%</span>
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                ) : isDownloadedThis ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      offline.deleteLesson(lesson.id);
                                    }}
                                    title="შენახულია ოფლაინ (დააჭირე წასაშლელად)"
                                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                                      isCurrent
                                        ? 'text-emerald-300 hover:bg-white/15'
                                        : 'text-emerald-600 hover:bg-rose-50 hover:text-rose-600'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      offline.downloadLesson({ lesson, course: courseContent });
                                    }}
                                    title="ოფლაინ შენახვა"
                                    className={`p-1 rounded-md transition-colors cursor-pointer ${
                                      isCurrent
                                        ? 'text-white/80 hover:text-white hover:bg-white/15'
                                        : 'text-[#777587] hover:text-[#6D28D9] hover:bg-[#F5F2FF]'
                                    }`}
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                              {ratingsCount > 0 && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                    isCurrent
                                      ? 'bg-white/15 text-[#FDE68A]'
                                      : 'bg-[#FFFBEB] text-[#B45309] border border-[#F59E0B]/25'
                                  }`}
                                  title={`ლექციის შეფასება: ${averageRating.toFixed(1)} (${ratingsCount})`}
                                >
                                  <Star className={`w-2.5 h-2.5 ${isCurrent ? 'text-[#FBBF24] fill-[#FBBF24]' : 'text-[#F59E0B] fill-[#F59E0B]'}`} />
                                  <span>{averageRating.toFixed(1)}</span>
                                  <span className={isCurrent ? 'text-[#E0E7FF]' : 'text-[#92400E]'}>({ratingsCount})</span>
                                </span>
                              )}
                              {isCurrent && (
                                <span className="w-2 h-2 rounded-full bg-[#6FFBBF] animate-ping" />
                              )}
                              <span className={`font-mono text-xs ${
                                isCurrent ? 'font-bold text-[#DAD7FF]' : 'text-[#464555]'
                              }`}>
                                {lesson.durationMinutes ? `${lesson.durationMinutes}:00` : '15:00'}
                              </span>
                            </div>
                          </div>

                          {/* Nested Collapsible Video Key Moments directly under the active lesson */}
                          {showNestedChapters && (
                            <div className="ml-3 pl-3 border-l-2 border-[#7C3AED]/40 mt-0.5 mb-1 space-y-1.5">
                              <button
                                type="button"
                                onClick={() => setChaptersOpen((v) => !v)}
                                className="w-full flex items-center justify-between px-2 py-1 rounded-lg text-[11px] font-bold text-[#6D28D9] hover:bg-[#F4F4F6] transition-colors cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>მთავარი მომენტები ({lessonChapters.length})</span>
                                </span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform duration-200 ${chaptersOpen ? 'rotate-180' : ''}`}
                                />
                              </button>

                              {chaptersOpen && (
                                <div className="space-y-1 max-h-[260px] overflow-y-auto pr-0.5">
                                  {lessonChapters.map((ch, chIdx) => {
                                    const isChapterActive = chIdx === activeChapterIdx;
                                    const chapterSaveKey = `${activeLesson?.id || 'lesson'}-${chIdx}`;
                                    const isSaved = Boolean(savedChapterMap[chapterSaveKey]);
                                    return (
                                      <div
                                        key={`${ch.seconds}-${chIdx}`}
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => onSeekToTime?.(ch.seconds)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            onSeekToTime?.(ch.seconds);
                                          }
                                        }}
                                        className={`group/ch w-full flex items-start justify-between gap-2 p-2 rounded-lg border text-left transition-all cursor-pointer ${
                                          isChapterActive
                                            ? 'bg-[#F5F2FF] border-[#7C3AED]/50 shadow-xs'
                                            : 'bg-white/70 hover:bg-white border-[#E2E8F0]'
                                        }`}
                                      >
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                          <div className="flex items-center gap-1.5">
                                            <span
                                              className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                                                isChapterActive
                                                  ? 'bg-[#7C3AED] text-white'
                                                  : 'bg-[#F4F4F6] text-[#6D28D9]'
                                              }`}
                                            >
                                              {ch.timestamp || formatTimestampClock(ch.seconds)}
                                            </span>
                                            <span className="text-[11px] font-bold text-[#0B0719] truncate">
                                              {ch.title}
                                            </span>
                                          </div>
                                          {ch.note && (
                                            <p className="text-[10px] text-[#777587] line-clamp-2 leading-snug">
                                              {ch.note}
                                            </p>
                                          )}
                                        </div>

                                        {(onSaveChapterNote || onQuickBookmark) && (
                                          <button
                                            type="button"
                                            onClick={(e) => handleSaveChapterBookmark(e, ch, chIdx)}
                                            disabled={isSaved}
                                            title={isSaved ? 'შენახულია ჩანაწერებში' : 'ჩანაწერად შენახვა'}
                                            className={`p-1 rounded-md shrink-0 transition-opacity cursor-pointer ${
                                              isSaved
                                                ? 'text-emerald-500 opacity-100'
                                                : 'text-[#777587] hover:text-[#7C3AED] opacity-60 group-hover/ch:opacity-100'
                                            }`}
                                          >
                                            {isSaved ? (
                                              <Check className="w-3.5 h-3.5" />
                                            ) : (
                                              <BookmarkPlus className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Gamification Milestone Box */}
        <div className="mt-2 p-4 rounded-xl bg-[#F4F4F6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#006C49]/15 text-[#006C49] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-bold text-[#0B0719]">
                {isCourseFullyCompleted ? 'კურსი დასრულებულია!' : 'სერტიფიკატის მიღებამდე'}
              </span>
              <span className="text-xs text-[#006C49] font-semibold truncate">
                {isCourseFullyCompleted
                  ? 'სერტიფიკატი მზადაა ჩამოსატვირთად'
                  : `დარჩენილია მხოლოდ ${remainingCount} ლექცია`}
              </span>
            </div>
          </div>
          {isCourseFullyCompleted && (
            <button
              type="button"
              onClick={() => {
                if (loadEarnedCertificate) loadEarnedCertificate();
                if (setShowCompletionCelebration) setShowCompletionCelebration(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#006C49] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              ნახვა
            </button>
          )}
        </div>
      </div>

      {/* Quick Bookmark at Current Video Timestamp */}
      {!isExamFocusActive && activeLesson?.videoUrl && onQuickBookmark && (
        <form
          onSubmit={handleQuickSaveSubmit}
          className="w-full bg-white rounded-2xl shadow-sm p-4 border border-[#E2E8F0] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B0719] flex items-center gap-1.5">
              <BookmarkPlus className="w-4 h-4 text-[#6D28D9]" />
              <span>სწრაფი ჩანიშვნა</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#F4F4F6] text-[#6D28D9] font-mono text-[11px] font-bold">
              {formatTimestampClock(currentVideoTime)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={quickNoteText}
              onChange={(e) => setQuickNoteText(e.target.value)}
              placeholder="კომენტარი ამ წამზე (არასავალდებულო)..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAFAFB] border border-[#E2E8F0] focus:border-[#7C3AED] focus:bg-white text-xs text-[#0B0719] outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={savingQuickNote}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer disabled:opacity-50 ${
                quickNoteSaved
                  ? 'bg-[#006C49] text-white'
                  : 'bg-[#6D28D9] hover:bg-[#7C3AED] text-white'
              }`}
            >
              {savingQuickNote ? '...' : quickNoteSaved ? '✓ შენახულია' : 'ჩანიშვნა'}
            </button>
          </div>
        </form>
      )}
    </aside>
  );
}
export default PlayerCurriculumSidebar;
