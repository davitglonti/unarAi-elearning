import { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api';
import { useExamProctoring } from '../player/useExamProctoring';
import { isGuidValue } from '../../hooks/useLessonRatingsLive';
import {
  writeLocalExamSession,
  clearLocalExamSession,
  randomizeQuizOptions,
  evaluateQuizLocally,
} from './coursePlayerHelpers';
import { fetchAndRestoreLessonQuiz } from './examSessionLoader';

export function useQuizExamEngine({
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
}) {
  // Quiz State
  const [quizData, setQuizData] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [isSubmittingQuiz, setIsSubmittingQuiz] = useState(false);
  const [isExamStarted, setIsExamStarted] = useState(false);
  const [examExpiresAtMs, setExamExpiresAtMs] = useState(null);
  const [examQuestionIdx, setExamQuestionIdx] = useState(0);
  const isSubmittingQuizRef = useRef(false);
  const isExamStartedRef = useRef(false);
  const progressSyncTimeoutRef = useRef(null);

  // Submit Quiz for evaluation
  const handleSubmitQuiz = async ({ isTimedOut = false, overrideAnswers = null, overrideStrikes = null } = {}) => {
    if (!quizData || isSubmittingQuizRef.current) return;
    isSubmittingQuizRef.current = true;
    setIsSubmittingQuiz(true);

    if (progressSyncTimeoutRef.current) {
      clearTimeout(progressSyncTimeoutRef.current);
      progressSyncTimeoutRef.current = null;
    }

    const answersToSubmit = overrideAnswers || selectedAnswers;
    const strikesToSubmit = overrideStrikes !== null ? overrideStrikes : examStrikes;

    try {
      let res = null;
      try {
        res = await api.quizzes.submit(quizData.id, answersToSubmit, {
          isTimedOut,
          strikeCount: strikesToSubmit,
        });
      } catch (e) {
        if (e?.status === 429 || e?.data?.error === 'CooldownActive') {
          const rem = Number(e?.data?.remainingSeconds || e?.data?.retryAfter || 3600);
          setCooldownRemainingSeconds(rem);
          setIsExamStarted(false);
          isExamStartedRef.current = false;
          setExamExpiresAtMs(null);
          clearLocalExamSession(userStorageKey, activeLesson?.id);
          return;
        }
        if (isGuidValue(String(quizData.id))) {
          triggerProctorToast(e?.message || 'გამოცდის გაგზავნა ვერ მოხერხდა. გთხოვთ შეამოწმოთ ინტერნეტი და სცადოთ თავიდან.');
          return;
        }
        // Local evaluation fallback (ONLY for demo/offline courses without GUID quiz)
        res = evaluateQuizLocally(quizData, answersToSubmit);
      }

      clearLocalExamSession(userStorageKey, activeLesson?.id);
      setExamExpiresAtMs(null);
      setIsExamStarted(false);
      isExamStartedRef.current = false;
      setQuizResult(res);

      if (res && res.passed) {
        setPassedQuizIds(prev => new Set(prev).add(activeLesson.id));
        const didCompleteLesson = typeof res.lessonCompleted === 'boolean' ? res.lessonCompleted : true;

        // Clear any previous cooldown
        if (activeLesson) {
          const cooldownKey = getCooldownStorageKey(activeLesson.id);
          localStorage.removeItem(cooldownKey);
          setCooldownRemainingSeconds(0);
        }

        if (didCompleteLesson) {
          setCompletedLessonIds(prev => new Set(prev).add(activeLesson.id));
          window.dispatchEvent(new CustomEvent('unarai-lesson-completed', { detail: { lessonId: activeLesson.id } }));

          const sections = courseContent?.sections || [];
          const currentSecIdx = sections.findIndex(s => s.lessons?.some(l => l.id === activeLesson.id));
          const nextSec = currentSecIdx >= 0 && currentSecIdx < sections.length - 1 ? sections[currentSecIdx + 1] : null;

          const isLastLessonOverall = allLessons.length > 0 && allLessons[allLessons.length - 1]?.id === activeLesson.id;
          const newCompletedCount = completedLessonIds.has(activeLesson.id) ? completedLessonIds.size : completedLessonIds.size + 1;
          const isAllLessonsCompleted = (allLessons.length > 0 && newCompletedCount >= allLessons.length) || isLastLessonOverall;

          if (nextSec && !isAllLessonsCompleted) {
            setModuleUnlockNotice({
              currentModuleTitle: sections[currentSecIdx]?.title || `Module ${currentSecIdx + 1}`,
              nextModuleTitle: nextSec.title,
              nextLesson: nextSec.lessons?.[0],
              score: res.scorePercentage
            });
          } else {
            setModuleUnlockNotice(null);
          }

          if (isAllLessonsCompleted) {
            loadEarnedCertificate();
            setShowCompletionCelebration(true);
          }

          setSuccessNotice(`🎉 გამოცდა წარმატებით ჩაბარებულია (${res.scorePercentage}%)! ${isAllLessonsCompleted ? 'კურსი წარმატებით დასრულდა! 🎉' : 'შემდეგი ეტაპი განბლოკილია!'}`);
          setTimeout(() => setSuccessNotice(''), 6000);
        } else {
          setModuleUnlockNotice(null);
          setSuccessNotice(
            res.feedbackMessage
            || `🎉 გამოცდა ჩაბარებულია (${res.scorePercentage}%)! გაკვეთილის დასასრულებლად დაასრულეთ ვიდეოს ყურება (მინიმუმ 80%).`,
          );
          setTimeout(() => setSuccessNotice(''), 6500);
        }
      } else {
        // Only apply cooldown lockout when server explicitly enforces 3-strike cooldown
        if (activeLesson) {
          const cooldownKey = getCooldownStorageKey(activeLesson.id);
          const serverCooldown = Number(res?.remainingCooldownSeconds || 0);
          if (res?.isInCooldown && serverCooldown > 0) {
            const unlockTimestamp = Date.now() + serverCooldown * 1000;
            localStorage.setItem(cooldownKey, unlockTimestamp.toString());
            setCooldownRemainingSeconds(serverCooldown);
          } else {
            localStorage.removeItem(cooldownKey);
            setCooldownRemainingSeconds(0);
          }
          clearLocalExamSession(userStorageKey, activeLesson.id);
        }
        setExamExpiresAtMs(null);
        setIsExamStarted(false);
        isExamStartedRef.current = false;
      }
    } finally {
      isSubmittingQuizRef.current = false;
      setIsSubmittingQuiz(false);
    }
  };

  const syncExamProgress = (nextAnswers, nextQuestionIdx, nextStrikes, { immediate = false } = {}) => {
    if (!activeLesson?.id || !isExamStartedRef.current) return;

    writeLocalExamSession(userStorageKey, activeLesson.id, {
      quizId: quizData?.id || null,
      lessonId: activeLesson.id,
      expiresAtMs: examExpiresAtMs,
      selectedAnswers: nextAnswers,
      currentQuestionIndex: nextQuestionIdx,
      strikeCount: nextStrikes,
      questionOrderIds: (quizData?.questions || []).map(q => q.id),
    });

    if (!quizData?.id || !isGuidValue(String(quizData.id))) return;

    const sendProgress = () => {
      api.quizzes.saveSessionProgress(quizData.id, {
        answers: nextAnswers,
        currentQuestionIndex: nextQuestionIdx,
        strikeCount: nextStrikes,
      }).catch(() => {});
    };

    if (progressSyncTimeoutRef.current) {
      clearTimeout(progressSyncTimeoutRef.current);
      progressSyncTimeoutRef.current = null;
    }

    if (immediate) {
      sendProgress();
    } else {
      progressSyncTimeoutRef.current = setTimeout(sendProgress, 350);
    }
  };

  // Exam Proctoring Hook
  const {
    examStrikes,
    setExamStrikes,
    examTerminated,
    setExamTerminated,
    strikeModal,
    setStrikeModal,
    examTimerSeconds,
    setExamTimerSeconds,
    proctorToast,
    triggerProctorToast,
    isFullscreenExam,
    toggleFullscreenExam,
    cooldownRemainingSeconds,
    setCooldownRemainingSeconds,
    getCooldownStorageKey,
    formatExamTime,
    formatCooldownTime,
  } = useExamProctoring({
    activeTab,
    isExamStarted,
    setIsExamStarted,
    quizResult,
    setQuizResult,
    quizData,
    activeLesson,
    currentUserId,
    userEmail,
    handleSubmitQuiz,
    examExpiresAtMs,
    onStrikeChange: (nextStrikes) => {
      if (nextStrikes >= 3 && activeLesson?.id) {
        clearLocalExamSession(userStorageKey, activeLesson.id);
        setExamExpiresAtMs(null);
        isExamStartedRef.current = false;
      } else {
        writeLocalExamSession(userStorageKey, activeLesson?.id, {
          quizId: quizData?.id || null,
          lessonId: activeLesson?.id,
          expiresAtMs: examExpiresAtMs,
          selectedAnswers,
          currentQuestionIndex: examQuestionIdx,
          strikeCount: nextStrikes,
          questionOrderIds: (quizData?.questions || []).map(q => q.id),
        });
      }
      if (quizData?.id && isGuidValue(String(quizData.id))) {
        api.quizzes.saveSessionProgress(quizData.id, {
          answers: selectedAnswers,
          currentQuestionIndex: examQuestionIdx,
          strikeCount: nextStrikes,
        }).catch(() => {});
      }
    },
    onExamTimeExpired: () => {
      handleSubmitQuiz({ isTimedOut: true });
    },
  });

  useEffect(() => {
    isExamStartedRef.current = isExamStarted;
  }, [isExamStarted]);

  // Load Quiz when lesson changes (resumes persisted active exam session on F5 if present)
  const loadQuizForLesson = async (lessonId, lessonObj = null) => {
    setSelectedAnswers({});
    setQuizResult(null);
    setIsExamStarted(false);
    isExamStartedRef.current = false;
    setExamExpiresAtMs(null);
    setExamQuestionIdx(0);
    setExamStrikes(0);
    setExamTerminated(false);
    setStrikeModal({ isOpen: false, strikes: 0, message: '' });
    setExamTimerSeconds((lessonObj?.durationMinutes || 20) * 60);

    await fetchAndRestoreLessonQuiz({
      lessonId,
      lessonObj,
      activeCourse,
      userStorageKey,
      getCooldownStorageKey,
      setCooldownRemainingSeconds,
      fallbackQuiz,
      fallbackExamQuiz,
      restoreCtx: {
        setExamStrikes,
        setExamTerminated,
        setIsExamStarted,
        isExamStartedRef,
        setQuizData,
        setSelectedAnswers,
        setExamQuestionIdx,
        setExamExpiresAtMs,
        setExamTimerSeconds,
        setActiveTab,
        setSuccessNotice,
        setQuizResult,
      },
    });
  };

  // Refresh quiz data when user switches to the Exam/Quiz tab if not yet loaded
  useEffect(() => {
    if (activeTab === 'quiz' && activeLesson?.id && !quizData) {
      loadQuizForLesson(activeLesson.id, activeLesson);
    }
  }, [activeTab, activeLesson?.id]);

  const handleStartExam = async () => {
    if (cooldownRemainingSeconds > 0 || !quizData) return;

    const durationMins = activeLesson?.durationMinutes || 20;
    let resolvedQuiz = quizData;
    let initialAnswers = {};
    let initialStrikes = 0;
    let initialQIdx = 0;
    let expiresAtMs = Date.now() + durationMins * 60 * 1000;
    let initialRemainingSeconds = durationMins * 60;

    if (isGuidValue(String(quizData.id))) {
      try {
        const session = await api.quizzes.startSession(quizData.id, durationMins);
        if (session) {
          if (Array.isArray(session.questions) && session.questions.length > 0) {
            resolvedQuiz = { ...quizData, questions: session.questions };
            setQuizData(resolvedQuiz);
          }
          if (session.expiresAt) {
            expiresAtMs = new Date(session.expiresAt).getTime();
            initialRemainingSeconds = Math.max(1, Number(session.remainingSeconds || Math.ceil((expiresAtMs - Date.now()) / 1000)));
          }
          initialAnswers = session.answers || {};
          initialStrikes = Number(session.strikeCount || 0);
          initialQIdx = Number(session.currentQuestionIndex || 0);
        }
      } catch (e) {
        if (e?.status === 429 || e?.data?.error === 'CooldownActive') {
          const rem = Number(e?.data?.remainingSeconds || e?.data?.retryAfter || 3600);
          setCooldownRemainingSeconds(rem);
          return;
        }
        triggerProctorToast(e?.message || 'გამოცდის სესიის დაწყება ვერ მოხერხდა. გთხოვთ სცადოთ თავიდან.');
        return;
      }
    } else {
      resolvedQuiz = randomizeQuizOptions(quizData);
      setQuizData(resolvedQuiz);
    }

    setIsPlaying(false);
    setSelectedAnswers(initialAnswers);
    setQuizResult(null);
    setExamStrikes(initialStrikes);
    setExamTerminated(false);
    setStrikeModal({ isOpen: false, strikes: 0, message: '' });
    setExamQuestionIdx(initialQIdx);
    setExamExpiresAtMs(expiresAtMs);
    setExamTimerSeconds(initialRemainingSeconds);
    setIsExamStarted(true);
    isExamStartedRef.current = true;
    setActiveTab('quiz');

    writeLocalExamSession(userStorageKey, activeLesson?.id, {
      quizId: resolvedQuiz.id || null,
      lessonId: activeLesson?.id,
      expiresAtMs,
      selectedAnswers: initialAnswers,
      currentQuestionIndex: initialQIdx,
      strikeCount: initialStrikes,
      questionOrderIds: (resolvedQuiz?.questions || []).map(q => q.id),
    });
  };

  const handleSelectOption = (questionId, optionId) => {
    if (quizResult || examTerminated) return;
    setSelectedAnswers(prev => {
      const next = {
        ...prev,
        [questionId]: optionId
      };
      syncExamProgress(next, examQuestionIdx, examStrikes);
      return next;
    });
  };

  const handleExamQuestionIdxChange = (updater) => {
    setExamQuestionIdx(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      syncExamProgress(selectedAnswers, next, examStrikes);
      return next;
    });
  };

  const handleRetakeQuiz = () => {
    if (cooldownRemainingSeconds > 0) {
      triggerProctorToast(`⏳ შემდეგი ცდა შესაძლებელი იქნება ${formatCooldownTime(cooldownRemainingSeconds)}-ში`);
      return;
    }
    clearLocalExamSession(userStorageKey, activeLesson?.id);
    setIsExamStarted(false);
    isExamStartedRef.current = false;
    setExamExpiresAtMs(null);
    setExamQuestionIdx(0);
    setSelectedAnswers({});
    setQuizResult(null);
    setExamStrikes(0);
    setExamTerminated(false);
    setStrikeModal({ isOpen: false, strikes: 0, message: '' });
    setExamTimerSeconds((activeLesson?.durationMinutes || 20) * 60);
    if (quizData) {
      setQuizData(randomizeQuizOptions(quizData));
    }
  };

  const resetExamForLessonSwitch = (lesson) => {
    setIsExamStarted(false);
    setExamStrikes(0);
    setExamTerminated(false);
    setStrikeModal({ isOpen: false, strikes: 0, message: '' });
    setExamTimerSeconds((lesson.durationMinutes || 20) * 60);
  };

  const isExamFocusActive = Boolean(
    activeTab === 'quiz' &&
    isExamStarted &&
    !quizResult &&
    !examTerminated &&
    cooldownRemainingSeconds <= 0
  );

  return {
    quizData,
    setQuizData,
    selectedAnswers,
    quizResult,
    isSubmittingQuiz,
    isExamStarted,
    examQuestionIdx,
    isExamStartedRef,
    examStrikes,
    examTerminated,
    strikeModal,
    setStrikeModal,
    examTimerSeconds,
    proctorToast,
    triggerProctorToast,
    isFullscreenExam,
    toggleFullscreenExam,
    cooldownRemainingSeconds,
    formatExamTime,
    formatCooldownTime,
    isExamFocusActive,
    loadQuizForLesson,
    handleStartExam,
    handleSubmitQuiz,
    handleSelectOption,
    handleExamQuestionIdxChange,
    handleRetakeQuiz,
    resetExamForLessonSwitch,
  };
}
