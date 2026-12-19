import { useRef, useEffect, useCallback } from 'react';
import { api } from '../../services/api';

/**
 * Watch time heartbeat tracking hook (TSK-WatchTime).
 * Accumulates active playback seconds while tab is visible and flushes every 15s,
 * on pause/seek, on lesson switch, on pagehide, and on unmount.
 */
export function useWatchTimeTracker({ courseId, lessonId, initialTime, isPlaying, videoRef }) {
  const courseIdRef = useRef(courseId);
  const lessonIdRef = useRef(lessonId);
  const accumulatedSecondsRef = useRef(0);
  const currentPositionRef = useRef(initialTime > 0 ? Math.floor(initialTime) : 0);
  const lastSavedPositionRef = useRef(initialTime > 0 ? Math.floor(initialTime) : 0);

  // Synchronize courseId / lessonId refs and flush on switch
  useEffect(() => {
    if (courseIdRef.current !== courseId || lessonIdRef.current !== lessonId) {
      const prevPos = Math.floor(currentPositionRef.current || 0);
      if (accumulatedSecondsRef.current >= 5 && courseIdRef.current && lessonIdRef.current) {
        const prevCId = courseIdRef.current;
        const prevLId = lessonIdRef.current;
        const pending = accumulatedSecondsRef.current;
        accumulatedSecondsRef.current = 0;
        lastSavedPositionRef.current = prevPos;
        api.learning.recordWatchTime(prevCId, prevLId, pending, { keepalive: true }, prevPos).catch((err) => {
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
  }, [courseId, lessonId, initialTime]);

  const flushPendingWatchTime = useCallback(() => {
    const pending = accumulatedSecondsRef.current;
    const cId = courseIdRef.current;
    const lId = lessonIdRef.current;
    const pos = Math.floor(videoRef.current?.currentTime ?? currentPositionRef.current ?? 0);
    accumulatedSecondsRef.current = 0;
    if (pending >= 5 && cId && lId) {
      lastSavedPositionRef.current = pos;
      api.learning.recordWatchTime(cId, lId, pending, { keepalive: true }, pos).catch((err) => {
        console.warn('Watch time pending flush error:', err?.message || err);
      });
    } else if (lId && pos > 0 && pos !== lastSavedPositionRef.current) {
      lastSavedPositionRef.current = pos;
      api.learning.completeLesson(lId, pos, false).catch(() => {});
    }
  }, [videoRef]);

  useEffect(() => {
    if (!isPlaying || !courseId || !lessonId) {
      return;
    }

    const interval = setInterval(() => {
      // Pause accumulator if tab is hidden
      if (document.hidden) {
        return;
      }

      accumulatedSecondsRef.current += 1;

      if (accumulatedSecondsRef.current >= 15) {
        accumulatedSecondsRef.current = 0;
        const pos = Math.floor(videoRef.current?.currentTime ?? currentPositionRef.current ?? 0);
        lastSavedPositionRef.current = pos;
        api.learning.recordWatchTime(courseId, lessonId, 15, {}, pos).catch((err) => {
          console.warn('Watch time heartbeat error:', err?.message || err);
        });
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      // Flush pending watch time on pause or unmount
      flushPendingWatchTime();
    };
  }, [isPlaying, courseId, lessonId, videoRef, flushPendingWatchTime]);

  // Unmount and page unload listener
  useEffect(() => {
    const handlePageHide = () => {
      flushPendingWatchTime();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      flushPendingWatchTime();
    };
  }, [flushPendingWatchTime]);

  return {
    courseIdRef,
    lessonIdRef,
    currentPositionRef,
    flushPendingWatchTime,
  };
}
