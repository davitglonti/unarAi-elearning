import { useRef, useEffect, useCallback } from 'react';
import { api } from '../../services/api';

const MIN_HEARTBEAT_GAP_MS = 2300;

/**
 * Watch time heartbeat tracking hook (TSK-WatchTime).
 * Accumulates active playback seconds (adjusted for playbackRate up to 2x) while tab is visible,
 * flushes every 15s media-equivalent seconds, on pause/seek, on forced completion flush,
 * on lesson switch, on pagehide, and on unmount.
 */
export function useWatchTimeTracker({ courseId, lessonId, initialTime, isPlaying, videoRef }) {
  const courseIdRef = useRef(courseId);
  const lessonIdRef = useRef(lessonId);
  const accumulatedSecondsRef = useRef(0);
  const currentPositionRef = useRef(initialTime > 0 ? Math.floor(initialTime) : 0);
  const lastSavedPositionRef = useRef(initialTime > 0 ? Math.floor(initialTime) : 0);
  const lastHeartbeatSentAtRef = useRef(0);
  const deferredFlushTimerRef = useRef(null);

  const emitWatchFlushed = useCallback((cId, lId, sentSeconds, res) => {
    window.dispatchEvent(new CustomEvent('unarai-watch-flushed', {
      detail: {
        courseId: cId,
        lessonId: lId,
        sentSeconds,
        recordedSeconds: Number(res?.recordedSeconds ?? 0),
        totalWatchedSeconds: Number(res?.totalWatchedSeconds ?? 0),
        pendingSeconds: accumulatedSecondsRef.current,
      },
    }));
  }, []);

  // Synchronize courseId / lessonId refs and flush on switch
  useEffect(() => {
    if (courseIdRef.current !== courseId || lessonIdRef.current !== lessonId) {
      if (deferredFlushTimerRef.current) {
        clearTimeout(deferredFlushTimerRef.current);
        deferredFlushTimerRef.current = null;
      }

      const prevPos = Math.floor(currentPositionRef.current || 0);
      const pendingInt = Math.min(30, Math.round(accumulatedSecondsRef.current));
      if (pendingInt >= 5 && courseIdRef.current && lessonIdRef.current) {
        const prevCId = courseIdRef.current;
        const prevLId = lessonIdRef.current;
        accumulatedSecondsRef.current = 0;
        lastSavedPositionRef.current = prevPos;
        lastHeartbeatSentAtRef.current = Date.now();
        api.learning.recordWatchTime(prevCId, prevLId, pendingInt, { keepalive: true }, prevPos)
          .then((res) => emitWatchFlushed(prevCId, prevLId, pendingInt, res))
          .catch((err) => {
            console.warn('Watch time flush error on lesson switch:', err?.message || err);
          });
      } else {
        if (lessonIdRef.current && prevPos > 0 && prevPos !== lastSavedPositionRef.current) {
          lastSavedPositionRef.current = prevPos;
          api.learning.completeLesson(lessonIdRef.current, prevPos, false).catch(() => {});
        }
        accumulatedSecondsRef.current = 0;
      }
      courseIdRef.current = courseId;
      lessonIdRef.current = lessonId;
      const nextInitial = initialTime > 0 ? Math.floor(initialTime) : 0;
      currentPositionRef.current = nextInitial;
      lastSavedPositionRef.current = nextInitial;
    }
  }, [courseId, lessonId, initialTime, emitWatchFlushed]);

  const flushPendingWatchTime = useCallback(({ force = false, keepalive = true } = {}) => {
    const cId = courseIdRef.current;
    const lId = lessonIdRef.current;
    const pos = Math.floor(videoRef.current?.currentTime ?? currentPositionRef.current ?? 0);
    const minSeconds = force ? 1 : 5;
    const pendingInt = Math.min(30, Math.round(accumulatedSecondsRef.current));

    if (pendingInt >= minSeconds && cId && lId) {
      const elapsedMs = Date.now() - lastHeartbeatSentAtRef.current;
      if (force && !keepalive && elapsedMs < MIN_HEARTBEAT_GAP_MS) {
        if (!deferredFlushTimerRef.current) {
          const waitMs = Math.max(250, MIN_HEARTBEAT_GAP_MS - elapsedMs + 100);
          deferredFlushTimerRef.current = setTimeout(() => {
            deferredFlushTimerRef.current = null;
            flushPendingWatchTime({ force: true, keepalive: false });
          }, waitMs);
        }
        return;
      }

      accumulatedSecondsRef.current = Math.max(0, accumulatedSecondsRef.current - pendingInt);
      lastSavedPositionRef.current = pos;
      lastHeartbeatSentAtRef.current = Date.now();
      api.learning.recordWatchTime(cId, lId, pendingInt, keepalive ? { keepalive: true } : {}, pos)
        .then((res) => emitWatchFlushed(cId, lId, pendingInt, res))
        .catch((err) => {
          console.warn('Watch time pending flush error:', err?.message || err);
        });
    } else if (!force) {
      if (lId && pos > 0 && pos !== lastSavedPositionRef.current) {
        lastSavedPositionRef.current = pos;
        api.learning.completeLesson(lId, pos, false).catch(() => {});
      }
    }
  }, [videoRef, emitWatchFlushed]);

  // Listen for explicit flush requests (e.g. when reaching 80% watch threshold or video end)
  useEffect(() => {
    const handleForceFlush = (event) => {
      const requestedLessonId = event?.detail?.lessonId;
      if (requestedLessonId && requestedLessonId !== lessonIdRef.current) return;
      flushPendingWatchTime({ force: true, keepalive: false });
    };
    window.addEventListener('unarai-flush-watch-time', handleForceFlush);
    return () => {
      window.removeEventListener('unarai-flush-watch-time', handleForceFlush);
    };
  }, [flushPendingWatchTime]);

  useEffect(() => {
    if (!isPlaying || !courseId || !lessonId) {
      return;
    }

    const interval = setInterval(() => {
      // Pause accumulator if tab is hidden
      if (document.hidden) {
        return;
      }

      const rawRate = Number(videoRef.current?.playbackRate || 1);
      const effectiveRate = Number.isFinite(rawRate) ? Math.min(2.0, Math.max(0.5, rawRate)) : 1;
      accumulatedSecondsRef.current += effectiveRate;

      window.dispatchEvent(new CustomEvent('unarai-watch-tick', {
        detail: {
          courseId,
          lessonId,
          deltaSeconds: effectiveRate,
          pendingSeconds: accumulatedSecondsRef.current,
        },
      }));

      if (accumulatedSecondsRef.current >= 15) {
        const toSend = Math.min(30, Math.round(accumulatedSecondsRef.current));
        accumulatedSecondsRef.current = Math.max(0, accumulatedSecondsRef.current - toSend);
        const pos = Math.floor(videoRef.current?.currentTime ?? currentPositionRef.current ?? 0);
        lastSavedPositionRef.current = pos;
        lastHeartbeatSentAtRef.current = Date.now();
        api.learning.recordWatchTime(courseId, lessonId, toSend, {}, pos)
          .then((res) => emitWatchFlushed(courseId, lessonId, toSend, res))
          .catch((err) => {
            console.warn('Watch time heartbeat error:', err?.message || err);
          });
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      // Flush pending watch time on pause or unmount
      flushPendingWatchTime();
    };
  }, [isPlaying, courseId, lessonId, videoRef, flushPendingWatchTime, emitWatchFlushed]);

  // Unmount and page unload listener
  useEffect(() => {
    const handlePageHide = () => {
      flushPendingWatchTime({ force: false, keepalive: true });
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      if (deferredFlushTimerRef.current) {
        clearTimeout(deferredFlushTimerRef.current);
        deferredFlushTimerRef.current = null;
      }
      flushPendingWatchTime({ force: false, keepalive: true });
    };
  }, [flushPendingWatchTime]);

  return {
    courseIdRef,
    lessonIdRef,
    currentPositionRef,
    flushPendingWatchTime,
  };
}
