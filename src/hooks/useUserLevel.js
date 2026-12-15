import { useEffect, useState } from 'react';
import { api } from '../services/api';

let cachedUserId = null;
let cachedLevel = 1;
let inFlightPromise = null;

function clampLevel(raw) {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(5, Math.floor(num));
}

/**
 * Fetches and caches the authenticated user's current gamification level (1-5),
 * keeping all avatar frames in sync on live level-ups.
 */
export function useUserLevel(currentUser) {
  const userId = currentUser?.id || currentUser?.userId || null;
  const [level, setLevel] = useState(() => (userId && cachedUserId === userId ? cachedLevel : 1));

  useEffect(() => {
    if (!userId) {
      cachedUserId = null;
      cachedLevel = 1;
      inFlightPromise = null;
      setLevel(1);
      return undefined;
    }

    let active = true;

    const loadLevel = (force = false) => {
      if (!force && cachedUserId === userId && inFlightPromise === null && cachedLevel >= 1) {
        setLevel(cachedLevel);
      }

      if (!inFlightPromise || force) {
        inFlightPromise = api.learning
          .getStudentWatchStats()
          .then((stats) => {
            const next = clampLevel(stats?.levelNumber ?? stats?.LevelNumber ?? 1);
            cachedUserId = userId;
            cachedLevel = next;
            return next;
          })
          .catch(() => cachedLevel)
          .finally(() => {
            inFlightPromise = null;
          });
      }

      inFlightPromise.then((next) => {
        if (active) setLevel(next);
      });
    };

    loadLevel(cachedUserId !== userId);

    const handleLiveStats = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      const next = clampLevel(detail.levelNumber ?? detail.LevelNumber ?? 1);
      cachedUserId = userId;
      cachedLevel = next;
      if (active) setLevel(next);
    };

    const handleLessonCompleted = () => loadLevel(true);

    window.addEventListener('unar-achievements-updated', handleLiveStats);
    window.addEventListener('unarai-lesson-completed', handleLessonCompleted);

    return () => {
      active = false;
      window.removeEventListener('unar-achievements-updated', handleLiveStats);
      window.removeEventListener('unarai-lesson-completed', handleLessonCompleted);
    };
  }, [userId]);

  return level;
}
