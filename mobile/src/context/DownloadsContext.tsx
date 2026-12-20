import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type * as FileSystem from 'expo-file-system/legacy';

import { useAuth } from './AuthContext';
import {
  canDownloadLessonVideo,
  deleteOfflineLessonFile,
  downloadCandidateToPrivateStorage,
  isOfflineDownloadSupported,
  loadDownloadIndex,
  resolveDownloadCandidates,
  saveDownloadIndex,
  wipeAllOfflineDownloads,
  type DownloadedLesson,
} from '../services/offlineDownloads';

export interface StartDownloadParams {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  durationMinutes: number;
  videoUrl: string;
}

interface DownloadsContextValue {
  downloads: DownloadedLesson[];
  activeProgress: Record<string, number>;
  totalBytes: number;
  isSupported: boolean;
  getDownload: (lessonId: string) => DownloadedLesson | undefined;
  getLocalVideoUri: (lessonId: string) => string | null;
  isDownloading: (lessonId: string) => boolean;
  downloadLesson: (params: StartDownloadParams) => Promise<DownloadedLesson | null>;
  cancelDownload: (lessonId: string) => Promise<void>;
  removeDownload: (lessonId: string) => Promise<void>;
  clearAllDownloads: () => Promise<void>;
}

const DownloadsContext = createContext<DownloadsContextValue | null>(null);

export function DownloadsProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [downloads, setDownloads] = useState<DownloadedLesson[]>([]);
  const [activeProgress, setActiveProgress] = useState<Record<string, number>>({});
  const resumablesRef = useRef<Record<string, FileSystem.DownloadResumable>>({});
  const cancelledRef = useRef<Record<string, boolean>>({});
  const prevUserIdRef = useRef<string | null>(null);

  // Hydrate downloads for logged-in user; wipe everything on logout for DRM/subscription safety
  useEffect(() => {
    if (authLoading) return;

    const currentUserId = user?.id ?? null;

    if (!currentUserId) {
      // User logged out (or unauthenticated): cancel active tasks and wipe private offline videos
      const activeIds = Object.keys(resumablesRef.current);
      activeIds.forEach((id) => {
        cancelledRef.current[id] = true;
        resumablesRef.current[id]?.cancelAsync().catch(() => {});
      });
      resumablesRef.current = {};
      setActiveProgress({});
      setDownloads([]);
      if (prevUserIdRef.current !== null) {
        wipeAllOfflineDownloads().catch(() => {});
      }
      prevUserIdRef.current = null;
      return;
    }

    prevUserIdRef.current = currentUserId;
    loadDownloadIndex(currentUserId)
      .then((items) => setDownloads(items))
      .catch(() => setDownloads([]));
  }, [user?.id, authLoading]);

  const getDownload = useCallback(
    (lessonId: string) => downloads.find((d) => d.lessonId === lessonId),
    [downloads]
  );

  const getLocalVideoUri = useCallback(
    (lessonId: string) => downloads.find((d) => d.lessonId === lessonId)?.localUri ?? null,
    [downloads]
  );

  const isDownloading = useCallback(
    (lessonId: string) => typeof activeProgress[lessonId] === 'number',
    [activeProgress]
  );

  const cancelDownload = useCallback(async (lessonId: string) => {
    cancelledRef.current[lessonId] = true;
    const task = resumablesRef.current[lessonId];
    if (task) {
      await task.cancelAsync().catch(() => {});
      delete resumablesRef.current[lessonId];
    }
    setActiveProgress((prev) => {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  }, []);

  const downloadLesson = useCallback(
    async (params: StartDownloadParams): Promise<DownloadedLesson | null> => {
      if (!user?.id) {
        throw new Error('ჩამოსატვირთად გაიარე ავტორიზაცია.');
      }
      if (!canDownloadLessonVideo(params.videoUrl)) {
        throw new Error('ეს ვიდეო გარე პლატფორმიდანაა და ოფლაინ ჩამოტვირთვა არ აქვს.');
      }
      if (typeof activeProgress[params.lessonId] === 'number') {
        return null;
      }

      cancelledRef.current[params.lessonId] = false;
      setActiveProgress((prev) => ({ ...prev, [params.lessonId]: 0.01 }));

      try {
        const candidates = await resolveDownloadCandidates({
          lessonId: params.lessonId,
          courseId: params.courseId,
          videoUrl: params.videoUrl,
        });

        if (!candidates.length) {
          throw new Error(
            'ამ ლექციის MP4 ფაილი ოფლაინ ჩამოტვირთვისთვის ხელმისაწვდომი არ არის.'
          );
        }

        let saved: { localUri: string; sizeBytes: number } | null = null;
        let lastError: unknown = null;

        for (const candidate of candidates) {
          if (cancelledRef.current[params.lessonId]) {
            return null;
          }
          try {
            saved = await downloadCandidateToPrivateStorage({
              lessonId: params.lessonId,
              candidate,
              onProgress: (ratio) => {
                setActiveProgress((prev) => {
                  if (typeof prev[params.lessonId] !== 'number') return prev;
                  return { ...prev, [params.lessonId]: Math.max(0.02, ratio) };
                });
              },
              onResumableCreated: (r) => {
                resumablesRef.current[params.lessonId] = r;
              },
            });
            if (saved) break;
            if (cancelledRef.current[params.lessonId]) return null;
          } catch (err) {
            lastError = err;
          }
        }

        if (cancelledRef.current[params.lessonId]) {
          return null;
        }

        if (!saved) {
          const msg = lastError instanceof Error ? lastError.message : '';
          if (msg.includes('HTTP_403') || msg.includes('HTTP_401')) {
            throw new Error('ამ ვიდეოს ჩამოტვირთვაზე წვდომა შეზღუდულია.');
          }
          throw new Error(
            'ვიდეოს ჩამოტვირთვა ვერ მოხერხდა. შეამოწმე ინტერნეტი და სცადე თავიდან.'
          );
        }

        const record: DownloadedLesson = {
          lessonId: params.lessonId,
          courseId: params.courseId,
          courseTitle: params.courseTitle,
          lessonTitle: params.lessonTitle,
          durationMinutes: params.durationMinutes,
          localUri: saved.localUri,
          sizeBytes: saved.sizeBytes,
          downloadedAt: new Date().toISOString(),
          userId: user.id,
        };

        setDownloads((prev) => {
          const filtered = prev.filter((d) => d.lessonId !== record.lessonId);
          const next = [record, ...filtered];
          saveDownloadIndex(next).catch(() => {});
          return next;
        });

        return record;
      } finally {
        delete resumablesRef.current[params.lessonId];
        setActiveProgress((prev) => {
          const next = { ...prev };
          delete next[params.lessonId];
          return next;
        });
      }
    },
    [user?.id, activeProgress]
  );

  const removeDownload = useCallback(async (lessonId: string) => {
    setDownloads((prev) => {
      const target = prev.find((d) => d.lessonId === lessonId);
      if (target) {
        deleteOfflineLessonFile(target.localUri).catch(() => {});
      }
      const next = prev.filter((d) => d.lessonId !== lessonId);
      saveDownloadIndex(next).catch(() => {});
      return next;
    });
  }, []);

  const clearAllDownloads = useCallback(async () => {
    const activeIds = Object.keys(resumablesRef.current);
    for (const id of activeIds) {
      cancelledRef.current[id] = true;
      await resumablesRef.current[id]?.cancelAsync().catch(() => {});
    }
    resumablesRef.current = {};
    setActiveProgress({});
    setDownloads([]);
    await wipeAllOfflineDownloads();
  }, []);

  const totalBytes = useMemo(
    () => downloads.reduce((acc, item) => acc + (item.sizeBytes || 0), 0),
    [downloads]
  );

  const value = useMemo<DownloadsContextValue>(
    () => ({
      downloads,
      activeProgress,
      totalBytes,
      isSupported: isOfflineDownloadSupported(),
      getDownload,
      getLocalVideoUri,
      isDownloading,
      downloadLesson,
      cancelDownload,
      removeDownload,
      clearAllDownloads,
    }),
    [
      downloads,
      activeProgress,
      totalBytes,
      getDownload,
      getLocalVideoUri,
      isDownloading,
      downloadLesson,
      cancelDownload,
      removeDownload,
      clearAllDownloads,
    ]
  );

  return (
    <DownloadsContext.Provider value={value}>
      {children}
    </DownloadsContext.Provider>
  );
}

export function useDownloads() {
  const ctx = useContext(DownloadsContext);
  if (!ctx) {
    throw new Error('useDownloads must be used within DownloadsProvider');
  }
  return ctx;
}
