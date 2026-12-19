import { api } from '../../services/api';
import {
  readLocalExamSession,
  writeLocalExamSession,
  clearLocalExamSession,
  randomizeQuizOptions,
} from './coursePlayerHelpers';

export function restoreExamSessionState({
  resolvedQuiz,
  sessionLike,
  isFromServer = false,
  lessonId,
  userStorageKey,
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
}) {
  if (!sessionLike) return false;
  const expiresAtMs = sessionLike.expiresAt
    ? new Date(sessionLike.expiresAt).getTime()
    : (sessionLike.expiresAtMs || 0);
  const savedAnswers = sessionLike.answers || sessionLike.selectedAnswers || {};
  const strikes = Number(sessionLike.strikeCount || 0);
  const qIdx = Number(sessionLike.currentQuestionIndex || 0);

  if (strikes >= 3 || sessionLike.status === 'Terminated') {
    setExamStrikes(3);
    setExamTerminated(true);
    setIsExamStarted(false);
    isExamStartedRef.current = false;
    clearLocalExamSession(userStorageKey, lessonId);
    return false;
  }

  if (expiresAtMs > Date.now()) {
    const remaining = Math.max(1, Math.ceil((expiresAtMs - Date.now()) / 1000));
    setQuizData(resolvedQuiz);
    setSelectedAnswers(savedAnswers);
    setExamStrikes(strikes);
    setExamQuestionIdx(Math.min(Math.max(0, qIdx), Math.max(0, (resolvedQuiz?.questions?.length || 1) - 1)));
    setExamExpiresAtMs(expiresAtMs);
    setExamTimerSeconds(remaining);
    setIsExamStarted(true);
    isExamStartedRef.current = true;
    setActiveTab('quiz');
    writeLocalExamSession(userStorageKey, lessonId, {
      quizId: resolvedQuiz?.id || null,
      lessonId,
      expiresAtMs,
      selectedAnswers: savedAnswers,
      currentQuestionIndex: qIdx,
      strikeCount: strikes,
      questionOrderIds: (resolvedQuiz?.questions || []).map(q => q.id),
    });
    setSuccessNotice('🔄 გაგრძელებულია მიმდინარე გამოცდის სესია (დარჩენილი დრო და პასუხები აღდგენილია)');
    setTimeout(() => setSuccessNotice(''), 4500);
    return true;
  }

  // Expired while student closed or refreshed the page -> auto-submit saved answers
  if (isFromServer) {
    clearLocalExamSession(userStorageKey, lessonId);
    setQuizData(resolvedQuiz);
    api.quizzes.submit(resolvedQuiz.id, savedAnswers, { isTimedOut: true, strikeCount: strikes })
      .then((res) => {
        setQuizResult(res);
        setIsExamStarted(false);
        isExamStartedRef.current = false;
        setActiveTab('quiz');
        setSuccessNotice('⏱️ გამოცდის დრო ამოიწურა — შენახული პასუხები ავტომატურად გაიგზავნა');
        setTimeout(() => setSuccessNotice(''), 5000);
      })
      .catch(() => {});
    return true;
  }

  clearLocalExamSession(userStorageKey, lessonId);
  return false;
}

export async function fetchAndRestoreLessonQuiz({
  lessonId,
  lessonObj,
  activeCourse,
  userStorageKey,
  getCooldownStorageKey,
  setCooldownRemainingSeconds,
  fallbackQuiz,
  fallbackExamQuiz,
  restoreCtx,
}) {
  const cooldownKey = getCooldownStorageKey(lessonId);
  const savedCooldown = localStorage.getItem(cooldownKey);
  let localCooldownDiff = 0;
  if (savedCooldown) {
    localCooldownDiff = Math.max(0, Math.floor((parseInt(savedCooldown, 10) - Date.now()) / 1000));
  }

  const tryRestore = (resolvedQuiz, sessionLike, opts) =>
    restoreExamSessionState({
      ...restoreCtx,
      resolvedQuiz,
      sessionLike,
      isFromServer: Boolean(opts?.isFromServer),
      lessonId,
      userStorageKey,
    });

  try {
    const q = await api.quizzes.getByLesson(lessonId);
    if (q && q.questions && q.questions.length > 0) {
      const effectiveCooldown = Math.max(localCooldownDiff, Number(q.remainingCooldownSeconds || 0));
      setCooldownRemainingSeconds(effectiveCooldown);

      if (effectiveCooldown <= 0 && q.activeSession) {
        if (tryRestore(q, q.activeSession, { isFromServer: true })) {
          return;
        }
      }

      const localBackup = readLocalExamSession(userStorageKey, lessonId);
      if (effectiveCooldown <= 0 && localBackup && localBackup.quizId === q.id && localBackup.expiresAtMs > Date.now()) {
        if (tryRestore(q, localBackup)) {
          return;
        }
      }

      restoreCtx.setQuizData(randomizeQuizOptions(q));
      return;
    }
  } catch (e) {
    console.warn('API quiz fetch note:', e.message);
  }

  setCooldownRemainingSeconds(localCooldownDiff);

  if (lessonObj?.quiz && lessonObj.quiz.questions && lessonObj.quiz.questions.length > 0) {
    const localBackup = readLocalExamSession(userStorageKey, lessonId);
    if (localCooldownDiff <= 0 && tryRestore(lessonObj.quiz, localBackup)) return;
    restoreCtx.setQuizData(randomizeQuizOptions(lessonObj.quiz));
    return;
  }

  const isExam = lessonObj?.title?.toLowerCase().includes('exam') || lessonId === 'les-exam-1';
  if (isExam) {
    const localBackup = readLocalExamSession(userStorageKey, lessonId);
    if (localCooldownDiff <= 0 && tryRestore(fallbackExamQuiz, localBackup)) return;
    restoreCtx.setQuizData(randomizeQuizOptions(fallbackExamQuiz));
  } else if (lessonId === 'les-1' || !activeCourse?.id || activeCourse?.id === 'demo') {
    const localBackup = readLocalExamSession(userStorageKey, lessonId);
    if (localCooldownDiff <= 0 && tryRestore(fallbackQuiz, localBackup)) return;
    restoreCtx.setQuizData(randomizeQuizOptions(fallbackQuiz));
  } else {
    restoreCtx.setQuizData(null);
  }
}
