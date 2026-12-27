import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../../services/api';

const BUCKET_SECONDS = 10;
const FLUSH_INTERVAL_MS = 45000;
const MIN_SMART_PAUSE_MS = 3000; // <3s = accidental pause/click
const MAX_SMART_PAUSE_MS = 90000; // >90s = stepped away / phone call -> ignore
const MAX_PER_BUCKET_PER_SESSION = 2;

function toBucket(sec) {
  return Math.max(0, Math.floor((Number(sec) || 0) / BUCKET_SECONDS) * BUCKET_SECONDS);
}

/**
 * Smart Video Confusion Heatmap tracker.
 * Filters out accidental/idle pauses (hidden tab, >90s away, <3s clicks)
 * and batches 10-second rewind, smart-pause, and AI Mentor events every 45s.
 */
export function useVideoConfusionTracker({
  lessonId,
  isPlaying,
  currentTime,
  showAiChat,
  enabled = true,
}) {
  const [heatmap, setHeatmap] = useState(null);
  const [activeHintHotspot, setActiveHintHotspot] = useState(null);

  const pendingRef = useRef(new Map()); // bucket -> { rewindCount, pauseCount, aiAskCount }
  const sessionCapsRef = useRef(new Map()); // bucket -> { rewind, pause, ai }
  const lastTimeRef = useRef(0);
  const wasPlayingRef = useRef(false);
  const pauseMetaRef = useRef(null); // { atMs, bucket, wasHidden }
  const prevAiOpenRef = useRef(false);
  const shownHotspotsRef = useRef(new Set());

  const recordSignal = useCallback((bucketSec, kind) => {
    if (!enabled || !lessonId) return;
    const bucket = toBucket(bucketSec);
    const caps = sessionCapsRef.current.get(bucket) || { rewind: 0, pause: 0, ai: 0 };
    if (caps[kind] >= MAX_PER_BUCKET_PER_SESSION) return;
    caps[kind] += 1;
    sessionCapsRef.current.set(bucket, caps);

    const pending = pendingRef.current.get(bucket) || {
      bucketStartSec: bucket,
      rewindCount: 0,
      pauseCount: 0,
      aiAskCount: 0,
    };
    if (kind === 'rewind') pending.rewindCount += 1;
    else if (kind === 'pause') pending.pauseCount += 1;
    else if (kind === 'ai') pending.aiAskCount += 1;
    pendingRef.current.set(bucket, pending);
  }, [enabled, lessonId]);

  const flush = useCallback(() => {
    if (!enabled || !lessonId || pendingRef.current.size === 0) return;
    const events = Array.from(pendingRef.current.values());
    pendingRef.current.clear();
    api.learning.recordConfusionEvents(lessonId, events).catch(() => {});
  }, [enabled, lessonId]);

  // Reset & fetch heatmap when lesson changes
  useEffect(() => {
    pendingRef.current.clear();
    sessionCapsRef.current.clear();
    shownHotspotsRef.current.clear();
    pauseMetaRef.current = null;
    lastTimeRef.current = 0;
    setActiveHintHotspot(null);

    if (!enabled || !lessonId) {
      setHeatmap(null);
      return undefined;
    }

    let active = true;
    api.learning
      .getLessonConfusion(lessonId)
      .then((res) => {
        if (active && res) setHeatmap(res);
      })
      .catch(() => {
        if (active) setHeatmap(null);
      });

    return () => {
      active = false;
    };
  }, [enabled, lessonId]);

  // Detect tab hiding while paused -> mark pause as non-confusion
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && pauseMetaRef.current) {
        pauseMetaRef.current.wasHidden = true;
      }
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [flush]);

  // Detect smart pauses (3s–25s/90s in foreground) vs normal pauses
  useEffect(() => {
    if (!enabled || !lessonId) return;
    if (wasPlayingRef.current && !isPlaying) {
      pauseMetaRef.current = {
        atMs: Date.now(),
        bucket: toBucket(currentTime),
        wasHidden: typeof document !== 'undefined' ? Boolean(document.hidden) : false,
      };
    } else if (!wasPlayingRef.current && isPlaying && pauseMetaRef.current) {
      const { atMs, bucket, wasHidden } = pauseMetaRef.current;
      const elapsed = Date.now() - atMs;
      pauseMetaRef.current = null;
      if (!wasHidden && elapsed >= MIN_SMART_PAUSE_MS && elapsed <= MAX_SMART_PAUSE_MS) {
        recordSignal(bucket, 'pause');
      }
    }
    wasPlayingRef.current = isPlaying;
  }, [currentTime, enabled, isPlaying, lessonId, recordSignal]);

  // Detect rewinds (seek backwards >= 4 seconds)
  useEffect(() => {
    if (!enabled || !lessonId) return;
    const prev = lastTimeRef.current;
    if (prev - currentTime >= 4) {
      recordSignal(currentTime, 'rewind');
    }
    lastTimeRef.current = currentTime;
  }, [currentTime, enabled, lessonId, recordSignal]);

  // Detect AI Mentor open at current timestamp
  useEffect(() => {
    if (!enabled || !lessonId) return;
    if (showAiChat && !prevAiOpenRef.current) {
      recordSignal(currentTime, 'ai');
    }
    prevAiOpenRef.current = showAiChat;
  }, [currentTime, enabled, lessonId, recordSignal, showAiChat]);

  // Periodic batch flush & flush on unmount
  useEffect(() => {
    if (!enabled || !lessonId) return undefined;
    const interval = window.setInterval(flush, FLUSH_INTERVAL_MS);
    return () => {
      clearInterval(interval);
      flush();
    };
  }, [enabled, flush, lessonId]);

  // Proactive 1-line hint chip 2 seconds before the hottest confusing moment (score >= 70)
  useEffect(() => {
    if (!heatmap?.isReady || !Array.isArray(heatmap.topHotspots)) return;
    const hit = heatmap.topHotspots.find(
      (h) =>
        h.normalizedScore >= 70 &&
        !shownHotspotsRef.current.has(h.bucketStartSec) &&
        currentTime >= Math.max(0, h.bucketStartSec - 2) &&
        currentTime <= h.bucketStartSec + 6
    );
    if (hit) {
      shownHotspotsRef.current.add(hit.bucketStartSec);
      setActiveHintHotspot(hit);
      window.setTimeout(() => {
        setActiveHintHotspot((curr) =>
          curr?.bucketStartSec === hit.bucketStartSec ? null : curr
        );
      }, 9000);
    }
  }, [currentTime, heatmap]);

  const dismissHintHotspot = useCallback(() => setActiveHintHotspot(null), []);

  return {
    heatmap,
    activeHintHotspot,
    dismissHintHotspot,
  };
}
