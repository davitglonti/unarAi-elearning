import React, { useState, useRef } from 'react';
import { api } from '../services/api';
import { PlayerCurriculumSidebar } from '../components/player/PlayerCurriculumSidebar';
import { CourseCompletionModal } from '../components/player/CourseCompletionModal';
import PlayerStatusHeader from '../components/player/PlayerStatusHeader';
import {
  buildDefaultCourse,
  FALLBACK_QUIZ,
  FALLBACK_EXAM_QUIZ,
} from '../components/player/playerFallbackData';
import { useSettings } from '../context/SettingsContext';
import { useLessonRatingsLive, getLiveLessonRating, isGuidValue } from '../hooks/useLessonRatingsLive';
import {
  isPureQuizLesson,
  isExamLessonCheck,
  isSectionExamLesson,
} from '../components/coursePlayer/coursePlayerHelpers';
import {
  resolveCoursePermissions,
  isSectionUnlockedCheck,
  isLessonUnlockedCheck,
} from '../components/coursePlayer/coursePlayerProgression';
import { useCertificateManager } from '../components/coursePlayer/useCertificateManager';
import { useQuizExamEngine } from '../components/coursePlayer/useQuizExamEngine';
import { useCourseLoader } from '../components/coursePlayer/useCourseLoader';
import { useLessonChapters } from '../components/coursePlayer/useLessonChapters';
import { useLessonQaAndNotes } from '../components/coursePlayer/useLessonQaAndNotes';
import { useLessonWatchProgress } from '../components/coursePlayer/useLessonWatchProgress';
import { PlayerTopBar } from '../components/coursePlayer/PlayerTopBar';
import { CoursePlayerMainColumn } from '../components/coursePlayer/CoursePlayerMainColumn';

export default function CoursePlayerPage({ activeCourse, setActivePage, currentUser, onLogout }) {
  const { settings } = useSettings();
  const [courseContent, setCourseContent] = useState(null);
  const [activeLesson, setActiveLesson] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentVideoTime, setCurrentVideoTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // 'ai', 'overview', 'quiz', 'resources', 'qa', 'notes'
  const videoSectionRef = useRef(null);
  const [courseSearchQuery, setCourseSearchQuery] = useState('');
  const [courseSearchResults, setCourseSearchResults] = useState([]);
  const [isSearchingCourse, setIsSearchingCourse] = useState(false);
  const [hasSearchedCourse, setHasSearchedCourse] = useState(false);
  const [loading, setLoading] = useState(true);
  const [completedLessonIds, setCompletedLessonIds] = useState(new Set());
  const [justFinishedLesson, setJustFinishedLesson] = useState(null);
  const [successNotice, setSuccessNotice] = useState('');

  // Module Progression Gating State
  const [passedQuizIds, setPassedQuizIds] = useState(new Set());
  const [moduleUnlockNotice, setModuleUnlockNotice] = useState(null);

  // Resolve current user & progression gating permissions
  const resolvedUser = currentUser || api.auth.getCurrentUser();
  const {
    userEmail,
    currentUserId,
    authorName,
    isAuthorOrAdmin,
    isOpenAccessCourse,
  } = resolveCoursePermissions({ resolvedUser, courseContent, activeCourse });

  const targetCourseId = activeCourse?.courseId || activeCourse?.id;
  const userStorageKey = currentUserId || userEmail || 'student';

  const liveStreamCourseId = courseContent?.id || targetCourseId || null;
  const { ratingsByLesson: liveRatingsByLesson, sseStatus: ratingSseStatus } = useLessonRatingsLive({
    courseId: liveStreamCourseId,
    enabled: Boolean(liveStreamCourseId && isGuidValue(String(liveStreamCourseId))),
  });
  const activeLessonLiveRating = getLiveLessonRating(activeLesson, liveRatingsByLesson);
  const hasRatedActiveLesson = Boolean(activeLessonLiveRating?.myRating || activeLesson?.myRating);

  // Fallback static course content if API fails
  const defaultCourse = buildDefaultCourse(activeCourse);
  const fallbackQuiz = FALLBACK_QUIZ;
  const fallbackExamQuiz = FALLBACK_EXAM_QUIZ;

  // All lessons in sequential order for progress & locking
  const allLessons = courseContent?.sections?.flatMap(s => s.lessons) || [];
  const completedCount = allLessons.filter(l => completedLessonIds.has(l.id)).length;
  const currentProgressPercent = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0;

  const isSectionUnlocked = (sectionIndex) => isSectionUnlockedCheck({
    sectionIndex,
    isAuthorOrAdmin,
    isOpenAccessCourse,
    courseContent,
    completedLessonIds,
    passedQuizIds,
  });

  const isLessonUnlocked = (lessonId) => isLessonUnlockedCheck({
    lessonId,
    isAuthorOrAdmin,
    isOpenAccessCourse,
    courseContent,
    allLessons,
    completedLessonIds,
    passedQuizIds,
  });

  const isCurrentLessonLocked = activeLesson ? !isLessonUnlocked(activeLesson.id) : false;
  const isCourseFullyCompleted = allLessons.length > 0 && completedCount === allLessons.length;

  // Course Completion & Certificate Manager
  const {
    showCompletionCelebration,
    setShowCompletionCelebration,
    earnedCertificate,
    copiedCertLink,
    loadEarnedCertificate,
    handleDownloadPdf,
    handleCopyCertLink,
  } = useCertificateManager({ activeCourse, courseContent, isCourseFullyCompleted });

  // Quiz, Exam & Proctoring Engine
  const quizEngine = useQuizExamEngine({
    activeTab,
    setActiveTab,
    activeCourse,
    courseContent,
    activeLesson,
    allLessons,
    completedLessonIds,
    setCompletedLessonIds,
    setPassedQuizIds,
    setModuleUnlockNotice,
    setSuccessNotice,
    setIsPlaying,
    loadEarnedCertificate,
    setShowCompletionCelebration,
    currentUserId,
    userEmail,
    userStorageKey,
    fallbackQuiz,
    fallbackExamQuiz,
  });

  // Course Content Loader, AI Access Check & Last-Lesson Persistence
  const { hasAiAccess, aiStatus } = useCourseLoader({
    activeCourse,
    targetCourseId,
    userStorageKey,
    defaultCourse,
    fallbackQuiz,
    courseContent,
    activeLesson,
    activeTab,
    isExamStartedRef: quizEngine.isExamStartedRef,
    setCourseContent,
    setActiveLesson,
    setActiveTab,
    setSeekRequest,
    setCompletedLessonIds,
    setPassedQuizIds,
    setQuizData: quizEngine.setQuizData,
    setLoading,
    loadQuizForLesson: quizEngine.loadQuizForLesson,
  });

  // AI Lesson Chapters & Timestamps
  const {
    lessonChapters,
    generatingChapters,
    handleGenerateChapters,
  } = useLessonChapters({
    activeLesson,
    hasAiAccess,
    setActiveTab,
    setCurrentVideoTime,
  });

  // Q&A Discussion & Personal Notes
  const qaAndNotes = useLessonQaAndNotes({
    activeLesson,
    currentUser,
    currentVideoTime,
  });

  const handleLessonSwitch = (lesson, { bypassLockCheck = false } = {}) => {
    if (quizEngine.isExamFocusActive && lesson?.id !== activeLesson?.id) {
      quizEngine.triggerProctorToast('🔒 გამოცდის მიმდინარეობისას სხვა ლექციაზე გადასვლა დაბლოკილია დასრულებამდე');
      return;
    }
    const sections = courseContent?.sections || [];
    const secIdx = sections.findIndex(s => s.lessons?.some(l => l.id === lesson.id));

    if (!bypassLockCheck && secIdx > 0 && !isSectionUnlocked(secIdx)) {
      const prevSec = sections[secIdx - 1];
      setSuccessNotice(`🔒 ეს მოდული ჩაკეტილია! შემდეგ მოდულზე გადასასვლელად ჯერ წარმატებით უნდა ჩააბაროთ წინა მოდულის ("${prevSec?.title || 'Module'}") ფინალური გამოცდა (მინიმუმ 70%).`);
      setTimeout(() => setSuccessNotice(''), 5500);
      return;
    }

    if (!bypassLockCheck && !isLessonUnlocked(lesson.id)) {
      const idx = allLessons.findIndex(l => l.id === lesson.id);
      const prevLesson = idx > 0 ? allLessons[idx - 1] : null;
      setSuccessNotice(`🔒 გთხოვთ გაიაროთ წინა გაკვეთილი ("${prevLesson?.title || 'Preceding lesson'}"), რათა გაიხსნას ეს მასალა.`);
      setTimeout(() => setSuccessNotice(''), 4500);
      return;
    }

    setActiveLesson(lesson);
    setJustFinishedLesson(null);
    setSeekRequest(null);
    setIsPlaying(false);
    setCurrentVideoTime(0);
    quizEngine.resetExamForLessonSwitch(lesson);

    if (isPureQuizLesson(lesson)) {
      setActiveTab('quiz');
    } else if (hasAiAccess) {
      setActiveTab('ai');
    } else {
      setActiveTab('overview');
    }

    quizEngine.loadQuizForLesson(lesson.id, lesson);
  };

  const handleCompleteCurrentLesson = async ({ autoAdvance = true, showRatingPrompt = false, isAutoComplete = false } = {}) => {
    if (!activeLesson) return;

    const alreadyCompleted = completedLessonIds.has(activeLesson.id);

    if (!alreadyCompleted) {
      if (activeLesson.lessonType === 'Quiz' || activeLesson.hasQuiz || activeLesson.quiz) {
        if (!passedQuizIds.has(activeLesson.id)) {
          if (!isAutoComplete) {
            setSuccessNotice('ამ ლექციის დასასრულებლად აუცილებელია თანდართული ტესტის წარმატებით ჩაბარება.');
            setTimeout(() => setSuccessNotice(''), 5500);
          }
          return;
        }
      }

      if (isGuidValue(String(activeLesson.id))) {
        try {
          await api.learning.completeLesson(activeLesson.id, currentVideoTime, true);
        } catch (e) {
          console.warn('Could not complete lesson on server:', e.message);
          if (!isAutoComplete) {
            setSuccessNotice(e.message || 'ლექციის დასრულება ვერ მოხერხდა.');
            setTimeout(() => setSuccessNotice(''), 5500);
          }
          return;
        }
      }

      setCompletedLessonIds(prev => new Set(prev).add(activeLesson.id));
      window.dispatchEvent(new CustomEvent('unarai-lesson-completed', { detail: { lessonId: activeLesson.id } }));
    }

    const allLessonsList = courseContent?.sections?.flatMap(s => s.lessons) || [];
    const currentIndex = allLessonsList.findIndex(l => l.id === activeLesson.id);
    const nextLesson = currentIndex >= 0 && currentIndex < allLessonsList.length - 1
      ? allLessonsList[currentIndex + 1]
      : null;
    const newCompletedCount = alreadyCompleted ? completedLessonIds.size : completedLessonIds.size + 1;
    const isAllComplete = (allLessonsList.length > 0 && newCompletedCount >= allLessonsList.length) || (currentIndex === allLessonsList.length - 1);

    if (showRatingPrompt) {
      setJustFinishedLesson({
        lesson: activeLesson,
        nextLesson,
        isLastLesson: isAllComplete,
      });
      if (isAllComplete) {
        loadEarnedCertificate();
      }
      if (!alreadyCompleted) {
        setSuccessNotice('ლექცია მონიშნულია როგორც დასრულებული! შეაფასეთ ეს ლექცია ★ 1–5 🎉');
        setTimeout(() => setSuccessNotice(''), 4000);
      }
      return;
    }

    if (!alreadyCompleted) {
      setSuccessNotice(
        isAutoComplete
          ? 'გაკვეთილი ავტომატურად დასრულდა (ვიდეოს 80%+ ნანახია) 🎉'
          : 'ლექცია მონიშნულია როგორც დასრულებული! 🎉',
      );
      setTimeout(() => setSuccessNotice(''), 4000);
    }

    if (isAllComplete) {
      loadEarnedCertificate();
      setShowCompletionCelebration(true);
    } else if (autoAdvance && nextLesson) {
      handleLessonSwitch(nextLesson, { bypassLockCheck: true });
    }
  };

  // Real watch-time progress (80% video rule + auto-complete once server confirms >= 80%)
  const { activeWatchState, handleVideoEnded } = useLessonWatchProgress({
    courseContent,
    activeLesson,
    currentUser: resolvedUser,
    isAuthorOrAdmin,
    completedLessonIds,
    passedQuizIds,
    handleCompleteCurrentLesson,
    setSuccessNotice,
  });

  const handleSeekToTime = (seconds) => {
    const cleanSeconds = Math.max(0, Number(seconds || 0));
    setCurrentVideoTime(cleanSeconds);
    setSeekRequest({ seconds: cleanSeconds, nonce: Date.now() });
    setIsPlaying(true);
    videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const activeSecIdx = courseContent?.sections?.findIndex(s => s.lessons?.some(l => l.id === activeLesson?.id)) ?? -1;
  const isCurrentSectionLocked = activeSecIdx > 0 && !isSectionUnlocked(activeSecIdx);
  const prevSection = activeSecIdx > 0 ? courseContent?.sections?.[activeSecIdx - 1] : null;
  const prevSectionExam = prevSection?.lessons?.slice().reverse().find(isSectionExamLesson);
  const isExamLesson = isExamLessonCheck(activeLesson);

  if (loading && !courseContent) {
    return (
      <div className="bg-[#FAFAFB] text-[#0B0719] min-h-screen font-sans antialiased">
        <PlayerTopBar
          settings={settings}
          resolvedUser={resolvedUser}
          setActivePage={setActivePage}
          onLogout={onLogout}
        />
        <main className="relative pt-20 w-full px-3 sm:px-6 lg:px-8 min-h-screen">
          <div className="flex flex-col w-full pb-14 sm:pb-16 gap-6 animate-pulse">
            <div className="h-20 bg-white rounded-2xl border border-[#E2E8F0]" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 flex flex-col gap-5">
                <div className="aspect-video w-full rounded-2xl bg-[#E4E4E9]" />
                <div className="h-24 bg-white rounded-2xl border border-[#E2E8F0]" />
                <div className="h-56 bg-white rounded-2xl border border-[#E2E8F0]" />
              </div>
              <div className="lg:col-span-4 h-[520px] bg-white rounded-2xl border border-[#E2E8F0]" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="bg-[#FAFAFB] text-[#0B0719] min-h-screen font-sans antialiased">
      {/* Main Content Shell (full width without left sidebar) */}
      <div>
        <PlayerTopBar
          settings={settings}
          resolvedUser={resolvedUser}
          setActivePage={setActivePage}
          onLogout={onLogout}
        />

        {/* Main Classroom Area */}
        <main className="relative pt-20 w-full px-3 sm:px-6 lg:px-8 bg-[#FAFAFB] min-h-screen overflow-x-clip">
          <div className="flex flex-col w-full pb-14 sm:pb-16">
            {/* Compact Classroom Status & Navigation Bar */}
            <PlayerStatusHeader
              isExamFocusActive={quizEngine.isExamFocusActive}
              triggerProctorToast={quizEngine.triggerProctorToast}
              setActivePage={setActivePage}
              activeSecIdx={activeSecIdx}
              courseContent={courseContent}
              activeCourse={activeCourse}
              activeLesson={activeLesson}
              authorName={authorName}
              currentProgressPercent={currentProgressPercent}
              completedCount={completedCount}
              allLessons={allLessons}
              completedLessonIds={completedLessonIds}
              isCourseFullyCompleted={isCourseFullyCompleted}
              handleLessonSwitch={handleLessonSwitch}
              loadEarnedCertificate={loadEarnedCertificate}
              setShowCompletionCelebration={setShowCompletionCelebration}
              handleCompleteCurrentLesson={handleCompleteCurrentLesson}
              activeWatchState={activeWatchState}
              isOpenAccessCourse={isOpenAccessCourse}
            />

            {/* Main Split Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Player & Interactive Tabs OR Dedicated Exam Environment (8 Cols) */}
              <CoursePlayerMainColumn
                isCurrentSectionLocked={isCurrentSectionLocked}
                isCurrentLessonLocked={isCurrentLessonLocked}
                isExamLesson={isExamLesson}
                courseContent={courseContent}
                activeCourse={activeCourse}
                activeSecIdx={activeSecIdx}
                prevSection={prevSection}
                prevSectionExam={prevSectionExam}
                activeLesson={activeLesson}
                allLessons={allLessons}
                completedLessonIds={completedLessonIds}
                handleLessonSwitch={handleLessonSwitch}
                moduleUnlockNotice={moduleUnlockNotice}
                setModuleUnlockNotice={setModuleUnlockNotice}
                successNotice={successNotice}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                quizEngine={quizEngine}
                qaAndNotes={qaAndNotes}
                hasAiAccess={hasAiAccess}
                aiStatus={aiStatus}
                lessonChapters={lessonChapters}
                generatingChapters={generatingChapters}
                handleGenerateChapters={handleGenerateChapters}
                currentUser={currentUser}
                targetCourseId={targetCourseId}
                seekRequest={seekRequest}
                videoSectionRef={videoSectionRef}
                setCurrentVideoTime={setCurrentVideoTime}
                currentVideoTime={currentVideoTime}
                handleCompleteCurrentLesson={handleCompleteCurrentLesson}
                activeWatchState={activeWatchState}
                handleVideoEnded={handleVideoEnded}
                handleSeekToTime={handleSeekToTime}
                activeLessonLiveRating={activeLessonLiveRating}
                hasRatedActiveLesson={hasRatedActiveLesson}
                ratingSseStatus={ratingSseStatus}
                justFinishedLesson={justFinishedLesson}
                setJustFinishedLesson={setJustFinishedLesson}
                loadEarnedCertificate={loadEarnedCertificate}
                setShowCompletionCelebration={setShowCompletionCelebration}
                setActivePage={setActivePage}
                courseSearchQuery={courseSearchQuery}
                setCourseSearchQuery={setCourseSearchQuery}
                courseSearchResults={courseSearchResults}
                setCourseSearchResults={setCourseSearchResults}
                isSearchingCourse={isSearchingCourse}
                setIsSearchingCourse={setIsSearchingCourse}
                hasSearchedCourse={hasSearchedCourse}
                setHasSearchedCourse={setHasSearchedCourse}
              />

              {/* Right Column: Player Curriculum Sidebar (4 Cols) */}
              <PlayerCurriculumSidebar
                courseContent={courseContent}
                allLessons={allLessons}
                isOpenAccessCourse={isOpenAccessCourse}
                isCourseFullyCompleted={isCourseFullyCompleted}
                loadEarnedCertificate={loadEarnedCertificate}
                setShowCompletionCelebration={setShowCompletionCelebration}
                isSectionUnlocked={isSectionUnlocked}
                isLessonUnlocked={isLessonUnlocked}
                activeLesson={activeLesson}
                completedLessonIds={completedLessonIds}
                liveRatingsByLesson={liveRatingsByLesson}
                handleLessonSwitch={handleLessonSwitch}
                isExamFocusActive={quizEngine.isExamFocusActive}
                currentVideoTime={currentVideoTime}
                onQuickBookmark={qaAndNotes.handleQuickBookmark}
                onSaveChapterNote={qaAndNotes.handleSaveSummaryToNotes}
                lessonChapters={lessonChapters}
                onSeekToTime={handleSeekToTime}
              />
            </div>
          </div>
        </main>
      </div>

      {/* Completion & Certificate Celebration Modal + Proctor Strike Modal */}
      <CourseCompletionModal
        strikeModal={quizEngine.strikeModal}
        setStrikeModal={quizEngine.setStrikeModal}
        handleRetakeQuiz={quizEngine.handleRetakeQuiz}
        showCompletionCelebration={showCompletionCelebration}
        setShowCompletionCelebration={setShowCompletionCelebration}
        earnedCertificate={earnedCertificate}
        resolvedUser={resolvedUser}
        courseContent={courseContent}
        activeCourse={activeCourse}
        copiedCertLink={copiedCertLink}
        handleCopyCertLink={handleCopyCertLink}
        handleDownloadPdf={handleDownloadPdf}
        setActivePage={setActivePage}
      />
    </div>
  );
}
