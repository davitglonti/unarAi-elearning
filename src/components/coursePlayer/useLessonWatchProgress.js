import { useState, useEffect, useRef, useMemo, useCallback } from 'react';

export function formatRemainingWatchTime(seconds) {
  const clean = Math.max(0, Math.ceil(Number(seconds || 0)));
  if (clean <= 0) return '0 წმ';
  if (clean < 60) return `${clean} წმ`;
  const mins = Math.floor(clean / 60);
  const secs = clean % 60;
  return secs > 0 ? `${mins} წთ ${secs} წმ` : `${mins} წთ`;
}

/**
 * Tracks real server-verified + live local watch time per lesson,
 * enforces the 80% video watch-time threshold in UI, flushes pending heartbeats
 * immediately upon reaching 80%, and auto-completes the lesson once server confirms >= 80%.
 */
export function useLessonWatchProgress({
  courseContent,
  activeLesson,
  currentUser,
  isAuthorOrAdmin,
  completedLessonIds,
  passedQuizIds,
  handleCompleteCurrentLesson,
  setSuccessNotice,
}) {
  const [serverWatchedByLesson, setServerWatchedByLesson] = useState({});
  const [pendingWatchedByLesson, setPendingWatchedByLesson] = useState({});
  const autoCompletedLessonIdsRef = useRef(new Set());
  const flushRequestedLessonIdsRef = useRef(new Set());
  const handleCompleteRef = useRef(handleCompleteCurrentLesson);
  handleCompleteRef.current = handleCompleteCurrentLesson;

  // Hydrate server-verified watched seconds whenever courseContent loads
  useEffect(() => {
    const sections = courseContent?.sections || [];
    if (sections.length === 0) return;

    setServerWatchedByLesson((prev) => {
      const next = { ...prev };
      sections.forEach((sec) => {
        sec.lessons?.forEach((les) => {
          const fromServer = Number(les.watchedSeconds || 0);
          next[les.id] = Math.max(Number(prev[les.id] || 0), fromServer);
        });
      });
      return next;
    });
  }, [courseContent]);

  // Listen to live 1s playback ticks and server heartbeat confirmations from useWatchTimeTracker
  useEffect(() => {
    const onWatchTick = (event) => {
      const { lessonId, pendingSeconds } = event?.detail || {};
      if (!lessonId) return;
      setPendingWatchedByLesson((prev) => ({
        ...prev,
        [lessonId]: Math.max(0, Number(pendingSeconds || 0)),
      }));
    };

    const onWatchFlushed = (event) => {
      const { lessonId, recordedSeconds, totalWatchedSeconds, pendingSeconds } = event?.detail || {};
      if (!lessonId) return;

      setPendingWatchedByLesson((prev) => ({
        ...prev,
        [lessonId]: Math.max(0, Number(pendingSeconds || 0)),
      }));

      setServerWatchedByLesson((prev) => {
        const current = Number(prev[lessonId] || 0);
        const incremented = current + Math.max(0, Number(recordedSeconds || 0));
        const nextTotal = Math.max(incremented, Number(totalWatchedSeconds || 0));
        return {
          ...prev,
          [lessonId]: nextTotal,
        };
      });

      // Allow another forced flush if server still hasn't reached threshold yet
      flushRequestedLessonIdsRef.current.delete(lessonId);
    };

    window.addEventListener('unarai-watch-tick', onWatchTick);
    window.addEventListener('unarai-watch-flushed', onWatchFlushed);
    return () => {
      window.removeEventListener('unarai-watch-tick', onWatchTick);
      window.removeEventListener('unarai-watch-flushed', onWatchFlushed);
    };
  }, []);

  const activeWatchState = useMemo(() => {
    if (!activeLesson) {
      return {
        requiredWatchSeconds: 0,
        serverWatchedSeconds: 0,
        pendingWatchedSeconds: 0,
        totalDisplayWatchedSeconds: 0,
        watchedPercent: 100,
        progressTowardTargetPercent: 100,
        remainingRequiredSeconds: 0,
        canCompleteByWatchTime: true,
        isSyncingCompletion: false,
      };
    }

    const requiredWatchSeconds = isAuthorOrAdmin
      ? 0
      : Math.max(0, Number(activeLesson.requiredWatchSeconds || 0));

    if (requiredWatchSeconds <= 0) {
      return {
        requiredWatchSeconds: 0,
        serverWatchedSeconds: 0,
        pendingWatchedSeconds: 0,
        totalDisplayWatchedSeconds: 0,
        watchedPercent: 100,
        progressTowardTargetPercent: 100,
        remainingRequiredSeconds: 0,
        canCompleteByWatchTime: true,
        isSyncingCompletion: false,
      };
    }

    const serverWatchedSeconds = Math.max(
      Number(activeLesson.watchedSeconds || 0),
      Number(serverWatchedByLesson[activeLesson.id] || 0),
    );
    const pendingWatchedSeconds = Number(pendingWatchedByLesson[activeLesson.id] || 0);
    const totalDisplayWatchedSeconds = Math.floor(serverWatchedSeconds + pendingWatchedSeconds);
    const totalDurationSeconds = activeLesson.durationMinutes > 0
      ? activeLesson.durationMinutes * 60
      : Math.ceil(requiredWatchSeconds / 0.8);

    const canCompleteByWatchTime = serverWatchedSeconds >= requiredWatchSeconds;
    const reachedLocally = totalDisplayWatchedSeconds >= requiredWatchSeconds;
    const rawPct = totalDurationSeconds > 0
      ? Math.floor((totalDisplayWatchedSeconds / totalDurationSeconds) * 100)
      : 0;
    const watchedPercent = canCompleteByWatchTime
      ? Math.min(100, Math.max(80, rawPct))
      : Math.min(reachedLocally ? 80 : 79, Math.max(0, rawPct));
    const progressTowardTargetPercent = Math.min(
      100,
      Math.max(0, Math.round((totalDisplayWatchedSeconds / requiredWatchSeconds) * 100)),
    );
    const remainingRequiredSeconds = Math.max(0, requiredWatchSeconds - totalDisplayWatchedSeconds);

    return {
      requiredWatchSeconds,
      serverWatchedSeconds,
      pendingWatchedSeconds,
      totalDisplayWatchedSeconds,
      watchedPercent,
      progressTowardTargetPercent,
      remainingRequiredSeconds,
      canCompleteByWatchTime,
      isSyncingCompletion: reachedLocally && !canCompleteByWatchTime,
    };
  }, [activeLesson, isAuthorOrAdmin, serverWatchedByLesson, pendingWatchedByLesson]);

  // Trigger an immediate watch-time flush when crossing 80% locally, then auto-complete once server confirms >= 80%
  useEffect(() => {
    if (!activeLesson?.id) return;
    if (completedLessonIds.has(activeLesson.id)) return;
    if (activeWatchState.requiredWatchSeconds <= 0) return;

    const requiresUnpassedQuiz =
      (activeLesson.lessonType === 'Quiz' || activeLesson.hasQuiz || activeLesson.quiz)
      && !passedQuizIds.has(activeLesson.id);

    if (
      activeWatchState.isSyncingCompletion
      && !flushRequestedLessonIdsRef.current.has(activeLesson.id)
    ) {
      flushRequestedLessonIdsRef.current.add(activeLesson.id);
      window.dispatchEvent(new CustomEvent('unarai-flush-watch-time', {
        detail: { lessonId: activeLesson.id },
      }));
      return;
    }

    if (
      activeWatchState.canCompleteByWatchTime
      && !requiresUnpassedQuiz
      && !autoCompletedLessonIdsRef.current.has(activeLesson.id)
    ) {
      autoCompletedLessonIdsRef.current.add(activeLesson.id);
      handleCompleteRef.current({
        autoAdvance: false,
        showRatingPrompt: false,
        isAutoComplete: true,
      });
    }
  }, [
    activeLesson,
    completedLessonIds,
    passedQuizIds,
    activeWatchState.requiredWatchSeconds,
    activeWatchState.isSyncingCompletion,
    activeWatchState.canCompleteByWatchTime,
  ]);

  const handleVideoEnded = useCallback(() => {
    if (!activeLesson?.id) return;

    // Always flush any remaining local seconds when video finishes
    window.dispatchEvent(new CustomEvent('unarai-flush-watch-time', {
      detail: { lessonId: activeLesson.id },
    }));

    const isAlreadyCompleted = completedLessonIds.has(activeLesson.id);
    if (isAlreadyCompleted) {
      if (currentUser?.autoPlayNextLesson) {
        handleCompleteRef.current({ autoAdvance: true, showRatingPrompt: false });
      }
      return;
    }

    if (activeWatchState.requiredWatchSeconds > 0 && !activeWatchState.canCompleteByWatchTime) {
      if (!activeWatchState.isSyncingCompletion) {
        setSuccessNotice(
          `ვიდეო დასრულდა, თუმცა გაკვეთილის ჩასათვლელად საჭიროა მინიმუმ 80%-ის ყურება (ამჟამად: ${activeWatchState.watchedPercent}% / 80%).`,
        );
        setTimeout(() => setSuccessNotice(''), 5500);
      }
      return;
    }

    handleCompleteRef.current({
      autoAdvance: Boolean(currentUser?.autoPlayNextLesson),
      showRatingPrompt: !currentUser?.autoPlayNextLesson,
    });
  }, [
    activeLesson,
    completedLessonIds,
    currentUser?.autoPlayNextLesson,
    activeWatchState.requiredWatchSeconds,
    activeWatchState.canCompleteByWatchTime,
    activeWatchState.isSyncingCompletion,
    activeWatchState.watchedPercent,
    setSuccessNotice,
  ]);

  return {
    activeWatchState,
    handleVideoEnded,
  };
}
