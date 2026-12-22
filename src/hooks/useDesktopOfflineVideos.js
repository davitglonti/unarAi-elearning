import { useState, useEffect, useCallback, useMemo } from 'react';
import { api, resolveAuthorizedMediaUrl } from '../services/api';
import { getOrCreateDeviceId } from '../services/api/httpClient';
import { getDesktopBridge } from '../utils/desktop';
import { isBunnyIframeUrl } from '../components/player/bunnyPlayerHelpers';

export function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n <= 0) return '0 MB';
  if (n >= 1024 * 1024 * 1024) {
    return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${Math.max(0.1, n / (1024 * 1024)).toFixed(1)} MB`;
}

export function canDownloadLessonVideo(videoUrl) {
  if (!videoUrl || typeof videoUrl !== 'string') return false;
  const trimmed = videoUrl.trim();
  if (!trimmed) return false;
  if (isBunnyIframeUrl(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be') || lower.includes('vimeo.com')) {
    return false;
  }
  return true;
}

export function useDesktopOfflineVideos(currentUser) {
  const bridge = getDesktopBridge();
  const offlineApi = bridge?.offline || null;
  const userId = currentUser?.id || currentUser?.email || null;

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(Boolean(offlineApi));
  const [progressMap, setProgressMap] = useState({});
  const [errorMap, setErrorMap] = useState({});

  const refresh = useCallback(async () => {
    if (!offlineApi) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      const list = await offlineApi.list(userId);
      setItems(Array.isArray(list) ? list : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [offlineApi, userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!offlineApi?.onProgress) return undefined;
    return offlineApi.onProgress((progress) => {
      if (!progress?.lessonId) return;
      const key = String(progress.lessonId);
      if (progress.status === 'completed') {
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        refresh();
        window.dispatchEvent(new CustomEvent('unarai-offline-videos-changed'));
      } else {
        setProgressMap((prev) => ({
          ...prev,
          [key]: progress,
        }));
      }
    });
  }, [offlineApi, refresh]);

  useEffect(() => {
    const onChanged = () => refresh();
    window.addEventListener('unarai-offline-videos-changed', onChanged);
    return () => window.removeEventListener('unarai-offline-videos-changed', onChanged);
  }, [refresh]);

  const downloadedById = useMemo(() => {
    const map = {};
    for (const item of items) {
      map[String(item.lessonId)] = item;
    }
    return map;
  }, [items]);

  const totalBytes = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.sizeBytes || 0), 0),
    [items]
  );

  const downloadLesson = useCallback(
    async ({ lesson, course }) => {
      if (!offlineApi || !lesson?.id || !canDownloadLessonVideo(lesson.videoUrl)) return null;
      const key = String(lesson.id);
      setErrorMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setProgressMap((prev) => ({
        ...prev,
        [key]: { lessonId: lesson.id, percent: 1, downloadedBytes: 0, totalBytes: 0, status: 'downloading' },
      }));

      try {
        const resolvedUrl = resolveAuthorizedMediaUrl(lesson.videoUrl);
        const entry = await offlineApi.download({
          lessonId: lesson.id,
          courseId: course?.id || course?.courseId || '',
          courseTitle: course?.title || '',
          lessonTitle: lesson.title || 'ლექცია',
          durationMinutes: lesson.durationMinutes || 0,
          thumbnailUrl: course?.thumbnailUrl || '',
          videoUrl: resolvedUrl,
          userId,
          authToken: api.auth.getToken() || '',
          deviceId: getOrCreateDeviceId(),
        });
        await refresh();
        window.dispatchEvent(new CustomEvent('unarai-offline-videos-changed'));
        return entry;
      } catch (err) {
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        setErrorMap((prev) => ({
          ...prev,
          [key]: err?.message || 'ჩამოტვირთვა ვერ მოხერხდა.',
        }));
        return null;
      }
    },
    [offlineApi, userId, refresh]
  );

  const cancelDownload = useCallback(
    async (lessonId) => {
      if (!offlineApi || !lessonId) return;
      const key = String(lessonId);
      await offlineApi.cancel(lessonId);
      setProgressMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [offlineApi]
  );

  const deleteLesson = useCallback(
    async (lessonId) => {
      if (!offlineApi || !lessonId) return;
      await offlineApi.delete(lessonId);
      await refresh();
      window.dispatchEvent(new CustomEvent('unarai-offline-videos-changed'));
    },
    [offlineApi, refresh]
  );

  const clearAll = useCallback(async () => {
    if (!offlineApi) return;
    await offlineApi.clearAll(userId);
    await refresh();
    window.dispatchEvent(new CustomEvent('unarai-offline-videos-changed'));
  }, [offlineApi, userId, refresh]);

  const getStreamUrl = useCallback(
    async (lessonId) => {
      if (!offlineApi || !lessonId) return null;
      return offlineApi.getStreamUrl(lessonId, userId);
    },
    [offlineApi, userId]
  );

  return {
    isSupported: Boolean(offlineApi),
    items,
    downloadedById,
    progressMap,
    errorMap,
    totalBytes,
    loading,
    refresh,
    downloadLesson,
    cancelDownload,
    deleteLesson,
    clearAll,
    getStreamUrl,
  };
}
