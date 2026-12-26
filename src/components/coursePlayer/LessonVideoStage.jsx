import React, { useState } from 'react';
import { Check, CheckCircle, Clock, Loader2, ShieldCheck, Star, Users } from 'lucide-react';
import BunnyPlayer from '../BunnyPlayer';
import { LessonRatingWidget } from '../player/LessonRatingWidget';
import { api } from '../../services/api';
import { resolveVideoUrl } from './coursePlayerHelpers';
import { formatRemainingWatchTime } from './useLessonWatchProgress';

export function LessonVideoStage({
  isExamFocusActive,
  examTimerSeconds,
  formatExamTime,
  examStrikes,
  videoSectionRef,
  activeLesson,
  courseContent,
  currentUser,
  courseId,
  seekRequest,
  hasAiAccess,
  lessonChapters,
  handleGenerateChapters,
  generatingChapters,
  setActivePage,
  setCurrentVideoTime,
  handleCompleteCurrentLesson,
  activeWatchState,
  handleVideoEnded,
  completedLessonIds,
  activeLessonLiveRating,
  hasRatedActiveLesson,
  ratingSseStatus,
  justFinishedLesson,
  setJustFinishedLesson,
  handleLessonSwitch,
  loadEarnedCertificate,
  setShowCompletionCelebration,
}) {
  const [creatingParty, setCreatingParty] = useState(false);

  const handleStartStudyParty = async () => {
    if (!courseId || !activeLesson?.id || creatingParty) return;
    setCreatingParty(true);
    try {
      const room = await api.studyParty.createRoom(courseId, activeLesson.id);
      if (room?.code) {
        const inviteUrl = `${window.location.origin}/party/${room.code}`;
        try {
          await navigator.clipboard.writeText(inviteUrl);
        } catch {
          // ignore clipboard errors
        }
        setActivePage('study-party', room.code);
      }
    } catch (err) {
      window.alert(err?.data?.message || err?.message || 'Study Party ოთახის შექმნა ვერ მოხერხდა.');
    } finally {
      setCreatingParty(false);
    }
  };

  return (
    <>
      {/* Video Container OR Exam Focus Mode Lock Banner */}
      {isExamFocusActive ? (
        <div className="rounded-2xl bg-gradient-to-r from-[#F4F4F6] via-white to-[#F4F4F6] border border-[#7C3AED]/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shrink-0 shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0B0719]">
                🔒 საგამოცდო ფოკუს-რეჟიმი აქტიურია
              </p>
              <p className="text-xs text-[#464555] leading-relaxed">
                გამოცდის მსვლელობისას ლექციის ვიდეო, AI სტუდია, კონსპექტი და კურსში ძებნა დროებით დაბლოკილია.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1.5 rounded-xl bg-[#E4E4E9] text-[#6D28D9] text-xs font-mono font-bold">
              ⏱️ {formatExamTime(examTimerSeconds)}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              {examStrikes}/3
            </span>
          </div>
        </div>
      ) : (
        <div ref={videoSectionRef} className="relative group">
          <div className="absolute -inset-1 rounded-[28px] bg-gradient-to-r from-unar-teal/20 via-cyan-500/10 to-indigo-500/20 blur-xl opacity-60 pointer-events-none" />
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-full rounded-2xl sm:rounded-[24px] overflow-hidden bg-black shadow-[0_24px_70px_-15px_rgba(0,0,0,0.85)] aspect-video flex items-center justify-center border border-white/10 ring-1 ring-white/5"
          >
            <BunnyPlayer
              key={activeLesson?.id || activeLesson?.videoUrl || 'no-lesson'}
              src={resolveVideoUrl(activeLesson?.videoUrl)}
              title={activeLesson?.title}
              moduleTitle={courseContent?.sections?.find(s => s.lessons?.some(l => l.id === activeLesson?.id))?.title}
              currentUser={currentUser}
              courseId={courseId}
              lessonId={activeLesson?.id}
              initialTime={activeLesson?.lastWatchedPositionSeconds || 0}
              seekTo={seekRequest}
              hasAiAccess={hasAiAccess}
              forcePause={isExamFocusActive}
              chapters={lessonChapters}
              onGenerateChapters={handleGenerateChapters}
              generatingChapters={generatingChapters}
              onPrevLesson={() => {
                const flat = (courseContent?.sections || []).flatMap((s) => s.lessons || []);
                const idx = flat.findIndex((l) => l.id === activeLesson?.id);
                if (idx > 0) handleLessonSwitch(flat[idx - 1]);
              }}
              onNextLesson={() => {
                const flat = (courseContent?.sections || []).flatMap((s) => s.lessons || []);
                const idx = flat.findIndex((l) => l.id === activeLesson?.id);
                if (idx >= 0 && idx < flat.length - 1) handleLessonSwitch(flat[idx + 1]);
              }}
              onRequireAiPro={() => {
                setActivePage('membership');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onTimeUpdate={(seconds) => {
                setCurrentVideoTime(seconds);
                if (activeLesson?.id) {
                  activeLesson.lastWatchedPositionSeconds = seconds;
                }
              }}
              onEnded={() => {
                if (handleVideoEnded) {
                  handleVideoEnded();
                } else if (activeLesson?.id) {
                  handleCompleteCurrentLesson({
                    autoAdvance: Boolean(currentUser?.autoPlayNextLesson),
                    showRatingPrompt: !currentUser?.autoPlayNextLesson,
                  });
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Active Lecture Info & Completion Bar (Hidden during Exam Focus Mode) */}
      {!isExamFocusActive && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-5 rounded-2xl border border-[#E2E8F0] shadow-unar-card">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#7C3AED] uppercase tracking-wider bg-[#F4F4F6] px-2.5 py-0.5 rounded-full border border-[#7C3AED]/25">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                აქტიური გაკვეთილი
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F4F4F6] border border-[#E2E8F0] text-[#464555] text-[10px] font-semibold">
                {activeLesson?.lessonType === 'Assignment' ? 'დავალება' : 'ვიდეო ლექცია'}
              </span>
              {activeLessonLiveRating.ratingsCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#F59E0B]/30 text-[#B45309] text-[10px] font-bold">
                  <Star className="w-3 h-3 text-[#F59E0B] fill-[#F59E0B]" />
                  <span>{activeLessonLiveRating.averageRating.toFixed(1)}</span>
                  <span>({activeLessonLiveRating.ratingsCount})</span>
                </span>
              )}
            </div>
            <h1 className="font-bold text-base sm:text-xl text-[#0B0719] tracking-tight leading-snug">
              {activeLesson?.title || 'ლექცია'}
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleStartStudyParty}
              disabled={creatingParty || !activeLesson?.id || !courseId}
              title="გახსენი საერთო ოთახი 1–3 მეგობართან ერთად"
              className="w-full sm:w-auto justify-center px-3.5 py-2 sm:py-2.5 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#6D28D9] border border-[#7C3AED]/25 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {creatingParty ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Users className="w-3.5 h-3.5" />
              )}
              <span>მეგობართან ერთად</span>
            </button>
            {completedLessonIds.has(activeLesson?.id) ? (
              <div className="w-full sm:w-auto justify-center px-4 py-2 sm:py-2.5 rounded-xl bg-[#ECFDF5] text-[#006C49] border border-[#10B981]/30 text-xs font-bold flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10B981]" />
                <span>დასრულებულია</span>
              </div>
            ) : activeWatchState?.requiredWatchSeconds > 0 && !activeWatchState.canCompleteByWatchTime ? (
              <div
                title="გაკვეთილის დასრულებისთვის საჭიროა ვიდეოს მინიმუმ 80%-ის ყურება — 80%-ზე გაკვეთილი ავტომატურად ჩაითვლება."
                className="w-full sm:w-auto min-w-[220px] px-3.5 py-2 rounded-xl bg-[#F4F4F6] border border-[#E2E8F0] text-[#464555] text-xs font-semibold flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[#0B0719] font-bold">
                    <Clock className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                    <span>
                      {activeWatchState.isSyncingCompletion
                        ? 'სინქრონიზაცია...'
                        : `უყურე ვიდეოს · ${activeWatchState.watchedPercent}% / 80%`}
                    </span>
                  </span>
                  {!activeWatchState.isSyncingCompletion && activeWatchState.remainingRequiredSeconds > 0 && (
                    <span className="text-[11px] text-[#6D28D9] font-semibold whitespace-nowrap">
                      დარჩა ~{formatRemainingWatchTime(activeWatchState.remainingRequiredSeconds)}
                    </span>
                  )}
                </div>
                <div className="w-full h-1.5 bg-[#E4E4E7] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#7C3AED] rounded-full transition-all duration-500"
                    style={{ width: `${activeWatchState.progressTowardTargetPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleCompleteCurrentLesson({ autoAdvance: false, showRatingPrompt: true })}
                className="w-full sm:w-auto justify-center px-4 sm:px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition-all shadow-unar-float flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>დასრულებულად მონიშვნა</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Completion-Gated Celebratory Prompt OR Persistent Interactive 5-Star Lesson Rating Card */}
      {justFinishedLesson && justFinishedLesson.lesson?.id === activeLesson?.id ? (
        <LessonRatingWidget
          lesson={justFinishedLesson.lesson}
          liveRating={activeLessonLiveRating}
          isCompleted={true}
          variant="celebration"
          sseStatus={ratingSseStatus}
          nextLesson={justFinishedLesson.nextLesson}
          isLastLesson={justFinishedLesson.isLastLesson}
          onNextLesson={() => {
            const next = justFinishedLesson.nextLesson;
            setJustFinishedLesson(null);
            if (next) handleLessonSwitch(next);
          }}
          onOpenCertificate={() => {
            setJustFinishedLesson(null);
            loadEarnedCertificate();
            setShowCompletionCelebration(true);
          }}
          onDismiss={() => setJustFinishedLesson(null)}
        />
      ) : activeLesson && completedLessonIds.has(activeLesson.id) && !hasRatedActiveLesson ? (
        <LessonRatingWidget
          lesson={activeLesson}
          liveRating={activeLessonLiveRating}
          isCompleted={true}
          variant="card"
          sseStatus={ratingSseStatus}
        />
      ) : null}
    </>
  );
}
