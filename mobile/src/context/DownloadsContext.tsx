import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import type * as FileSystem from 'expo-file-system/legacy';
import * as Network from 'expo-network';

import { api } from '../api';
import { useAuth } from './AuthContext';
import { getWifiOnlyDownloads } from '../services/preferences';
import {
  canDownloadLessonVideo,
  deleteOfflineLessonFile,
  downloadCandidateToPrivateStorage,
  isOfflineDownloadSupported,
  isOfflineLeaseExpired,
  loadDownloadIndex,
  resolveDownloadCandidates,
  saveDownloadIndex,
  wipeAllOfflineDownloads,
  type DownloadedLesson,
  type OfflineResource,
} from '../services/offlineDownloads';

export interface StartDownloadParams {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  durationMinutes: number;
  videoUrl: string;
  contentText?: string | null;
  resources?: OfflineResource[];
}

interface DownloadsContextValue {
  downloads: DownloadedLesson[];
  activeProgress: Record<string, number>;
  totalBytes: number;
  isSupported: boolean;
  getDownload: (lessonId: string) => DownloadedLesson | undefined;
  getLocalVideoUri: (lessonId: string) => string | null;
  isDownloading: (lessonId: string) => boolean;
  bulkDownloadingCourseId: string | null;
  downloadLesson: (params: StartDownloadParams) => Promise<DownloadedLesson | null>;
  downloadCourse: (courseId: string, lessons: StartDownloadParams[]) => Promise<{ completed: number; failed: number }>;
  cancelCourseDownload: () => Promise<void>;
  cancelDownload: (lessonId: string) => Promise<void>;
  removeDownload: (lessonId: string) => Promise<void>;
  removeCourseDownloads: (courseId: string) => Promise<void>;
  clearAllDownloads: () => Promise<void>;
}

const DownloadsContext = createContext<DownloadsContextValue | null>(null);

export function DownloadsProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [downloads, setDownloads] = useState<DownloadedLesson[]>([]);
  const [activeProgress, setActiveProgress] = useState<Record<string, number>>({});
  const [bulkDownloadingCourseId, setBulkDownloadingCourseId] = useState<string | null>(null);
  const bulkCancelRef = useRef(false);
  const resumablesRef = useRef<Record<string, FileSystem.DownloadResumable>>({});
  const cancelledRef = useRef<Record<string, boolean>>({});
  const prevUserIdRef = useRef<string | null>(null);

  const verifyOfflineAccess = useCallback(
    async (currentItems?: DownloadedLesson[]) => {
      if (!user?.id) return;
      const list = currentItems ?? downloads;
      if (!list.length) return;

      try {
        const [freshUser, myCourses] = await Promise.all([
          api.auth.getMe(),
          api.enrollments.getMyCourses(),
        ]);

        const hasActivePro = Boolean(
          freshUser.isSubscribed || freshUser.hasActiveOrganizationAccess
        );
        const ownedCourseIds = new Set(
          myCourses
            .filter((c) => !c.isProAccess)
            .map((c) => c.courseId)
        );
        const nowIso = new Date().toISOString();

        const kept: DownloadedLesson[] = [];
        const revoked: DownloadedLesson[] = [];

        for (const item of list) {
          const allowed = hasActivePro || ownedCourseIds.has(item.courseId);
          if (allowed) {
            kept.push({
              ...item,
              lastVerifiedAt: nowIso,
              expiresAt: ownedCourseIds.has(item.courseId)
                ? null
                : freshUser.subscriptionExpiresAt ?? item.expiresAt ?? null,
            });
          } else {
            revoked.push(item);
          }
        }

        for (const item of revoked) {
          await deleteOfflineLessonFile(item.localUri).catch(() => {});
        }

        setDownloads(kept);
        await saveDownloadIndex(kept);
      } catch {
        // Offline or network error: enforce local expiration timestamp so expired PRO cannot play offline
        const stillValid: DownloadedLesson[] = [];
        let changed = false;
        for (const item of list) {
          if (
            item.expiresAt &&
            Number.isFinite(Date.parse(item.expiresAt)) &&
            Date.now() > Date.parse(item.expiresAt)
          ) {
            await deleteOfflineLessonFile(item.localUri).catch(() => {});
            changed = true;
          } else {
            stillValid.push(item);
          }
        }
        if (changed) {
          setDownloads(stillValid);
          await saveDownloadIndex(stillValid);
        }
      }
    },
    [user?.id, downloads]
  );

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
      .then((items) => {
        setDownloads(items);
        if (items.length > 0) {
          verifyOfflineAccess(items).catch(() => {});
        }
      })
      .catch(() => setDownloads([]));
  }, [user?.id, authLoading]);

  // Re-verify subscription & course entitlements whenever app returns to foreground
  useEffect(() => {
    if (!user?.id) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        verifyOfflineAccess().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [user?.id, verifyOfflineAccess]);

  const getDownload = useCallback(
    (lessonId: string) => downloads.find((d) => d.lessonId === lessonId),
    [downloads]
  );

  const getLocalVideoUri = useCallback(
    (lessonId: string) => {
      const item = downloads.find((d) => d.lessonId === lessonId);
      if (!item) return null;
      if (isOfflineLeaseExpired(item)) return null;
      return item.localUri;
    },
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
      if (Platform.OS !== 'web') {
        const wifiOnly = await getWifiOnlyDownloads();
        if (wifiOnly) {
          const net = await Network.getNetworkStateAsync().catch(() => null);
          if (net && net.type !== Network.NetworkStateType.WIFI && net.type !== Network.NetworkStateType.ETHERNET) {
            throw new Error(
              'ჩართულია „მხოლოდ Wi-Fi“ რეჟიმი. დაუკავშირდი Wi-Fi-ს ან გამორთე შეზღუდვა პროფილის პარამეტრებში.'
            );
          }
        }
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

        const nowIso = new Date().toISOString();
        const record: DownloadedLesson = {
          lessonId: params.lessonId,
          courseId: params.courseId,
          courseTitle: params.courseTitle,
          lessonTitle: params.lessonTitle,
          durationMinutes: params.durationMinutes,
          localUri: saved.localUri,
          sizeBytes: saved.sizeBytes,
          contentText: params.contentText ?? null,
          resources: Array.isArray(params.resources) ? params.resources : [],
          downloadedAt: nowIso,
          lastVerifiedAt: nowIso,
          expiresAt: user.subscriptionExpiresAt ?? null,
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

  const cancelCourseDownload = useCallback(async () => {
    bulkCancelRef.current = true;
    const activeIds = Object.keys(resumablesRef.current);
    for (const id of activeIds) {
      await cancelDownload(id);
    }
    setBulkDownloadingCourseId(null);
  }, [cancelDownload]);

  const downloadCourse = useCallback(
    async (
      courseId: string,
      lessons: StartDownloadParams[]
    ): Promise<{ completed: number; failed: number }> => {
      if (bulkDownloadingCourseId) {
        return { completed: 0, failed: 0 };
      }
      if (Platform.OS !== 'web') {
        const wifiOnly = await getWifiOnlyDownloads();
        if (wifiOnly) {
          const net = await Network.getNetworkStateAsync().catch(() => null);
          if (net && net.type !== Network.NetworkStateType.WIFI && net.type !== Network.NetworkStateType.ETHERNET) {
            throw new Error(
              'ჩართულია „მხოლოდ Wi-Fi“ რეჟიმი. დაუკავშირდი Wi-Fi-ს ან გამორთე შეზღუდვა პროფილის პარამეტრებში.'
            );
          }
        }
      }

      const pending = lessons.filter(
        (l) => canDownloadLessonVideo(l.videoUrl) && !downloads.some((d) => d.lessonId === l.lessonId)
      );
      if (!pending.length) {
        return { completed: 0, failed: 0 };
      }

      bulkCancelRef.current = false;
      setBulkDownloadingCourseId(courseId);
      let completed = 0;
      let failed = 0;

      try {
        for (const item of pending) {
          if (bulkCancelRef.current) break;
          try {
            const res = await downloadLesson(item);
            if (res) completed++;
          } catch {
            failed++;
          }
        }
      } finally {
        setBulkDownloadingCourseId(null);
      }
      return { completed, failed };
    },
    [bulkDownloadingCourseId, downloads, downloadLesson]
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

  const removeCourseDownloads = useCallback(async (courseId: string) => {
    setDownloads((prev) => {
      const toRemove = prev.filter((d) => d.courseId === courseId);
      toRemove.forEach((target) => {
        deleteOfflineLessonFile(target.localUri).catch(() => {});
      });
      const next = prev.filter((d) => d.courseId !== courseId);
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
      bulkDownloadingCourseId,
      downloadLesson,
      downloadCourse,
      cancelCourseDownload,
      cancelDownload,
      removeDownload,
      removeCourseDownloads,
      clearAllDownloads,
    }),
    [
      downloads,
      activeProgress,
      totalBytes,
      getDownload,
      getLocalVideoUri,
      isDownloading,
      bulkDownloadingCourseId,
      downloadLesson,
      downloadCourse,
      cancelCourseDownload,
      cancelDownload,
      removeDownload,
      removeCourseDownloads,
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
