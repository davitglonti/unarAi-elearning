import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

import { api } from '../api';
import {
  API_ORIGIN,
  getOrCreateDeviceId,
  getStoredToken,
  resolveBackendUrl,
} from '../api/httpClient';

export interface OfflineResource {
  title: string;
  url: string;
  type?: string;
}

export interface DownloadedLesson {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  durationMinutes: number;
  localUri: string;
  sizeBytes: number;
  downloadedAt: string;
  userId: string;
  /** Securely cached lesson summary/notes for offline reading */
  contentText?: string | null;
  /** Securely cached lesson resources list */
  resources?: OfflineResource[];
  /** ISO timestamp when PRO subscription expires (if known), enforced even offline */
  expiresAt?: string | null;
  /** Last time server confirmed user still has access to this course */
  lastVerifiedAt?: string;
}

const OFFLINE_REVERIFY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Returns true if the local offline lease has expired (either the saved PRO
 * subscriptionExpiresAt has passed, or the app has been offline > 7 days without re-verifying).
 */
export function isOfflineLeaseExpired(item: DownloadedLesson): boolean {
  const now = Date.now();
  if (item.expiresAt) {
    const expMs = Date.parse(item.expiresAt);
    if (Number.isFinite(expMs) && now > expMs) {
      return true;
    }
  }
  const verifiedRef = item.lastVerifiedAt || item.downloadedAt;
  if (verifiedRef) {
    const verifiedMs = Date.parse(verifiedRef);
    if (Number.isFinite(verifiedMs) && now - verifiedMs > OFFLINE_REVERIFY_MAX_AGE_MS) {
      return true;
    }
  }
  return false;
}

const OFFLINE_DIR = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}unarai_offline_videos/`
  : '';
const INDEX_FILE = OFFLINE_DIR ? `${OFFLINE_DIR}index.json` : '';
const NOMEDIA_FILE = OFFLINE_DIR ? `${OFFLINE_DIR}.nomedia` : '';

export function isOfflineDownloadSupported(): boolean {
  return Platform.OS !== 'web' && Boolean(OFFLINE_DIR);
}

/**
 * Determines whether a lesson's video URL can be downloaded inside the app.
 * External YouTube / Vimeo embeds cannot be downloaded due to third-party restrictions.
 */
export function canDownloadLessonVideo(videoUrl?: string | null): boolean {
  if (!isOfflineDownloadSupported()) return false;
  if (!videoUrl || !videoUrl.trim()) return false;
  const lower = videoUrl.trim().toLowerCase();
  if (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vimeo.com')
  ) {
    return false;
  }
  return true;
}

function sanitizeFileName(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function isBunnySource(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes('iframe.mediadelivery.net') ||
    lower.includes('video.bunnycdn.com') ||
    lower.includes('b-cdn.net') ||
    (!lower.includes('/') && !lower.includes('://') && url.trim().length >= 16)
  );
}

async function ensureOfflineDir(): Promise<void> {
  if (!OFFLINE_DIR) return;
  const dirInfo = await FileSystem.getInfoAsync(OFFLINE_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(OFFLINE_DIR, { intermediates: true });
  }
  // Keep downloaded videos strictly invisible to Android MediaStore / Gallery
  if (NOMEDIA_FILE) {
    const noMediaInfo = await FileSystem.getInfoAsync(NOMEDIA_FILE);
    if (!noMediaInfo.exists) {
      await FileSystem.writeAsStringAsync(NOMEDIA_FILE, '').catch(() => {});
    }
  }
}

export async function loadDownloadIndex(userId?: string): Promise<DownloadedLesson[]> {
  if (!isOfflineDownloadSupported() || !INDEX_FILE) return [];
  try {
    const info = await FileSystem.getInfoAsync(INDEX_FILE);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(INDEX_FILE);
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Verify each file still exists on disk and belongs to the current user
    const verified: DownloadedLesson[] = [];
    let dirty = false;
    for (const item of parsed as DownloadedLesson[]) {
      if (!item?.lessonId || !item?.localUri) {
        dirty = true;
        continue;
      }
      if (userId && item.userId && item.userId !== userId) {
        // Delete files belonging to a different account
        await FileSystem.deleteAsync(item.localUri, { idempotent: true }).catch(() => {});
        dirty = true;
        continue;
      }
      const fInfo = await FileSystem.getInfoAsync(item.localUri);
      if (fInfo.exists && !fInfo.isDirectory) {
        const sizeBytes =
          'size' in fInfo && typeof fInfo.size === 'number' && fInfo.size > 0
            ? fInfo.size
            : item.sizeBytes || 0;
        verified.push({ ...item, sizeBytes });
      } else {
        dirty = true;
      }
    }

    if (dirty) {
      await saveDownloadIndex(verified);
    }
    return verified;
  } catch {
    return [];
  }
}

export async function saveDownloadIndex(items: DownloadedLesson[]): Promise<void> {
  if (!isOfflineDownloadSupported() || !INDEX_FILE) return;
  await ensureOfflineDir();
  await FileSystem.writeAsStringAsync(INDEX_FILE, JSON.stringify(items));
}

export async function deleteOfflineLessonFile(localUri: string): Promise<void> {
  if (!localUri) return;
  await FileSystem.deleteAsync(localUri, { idempotent: true }).catch(() => {});
}

export async function wipeAllOfflineDownloads(): Promise<void> {
  if (!isOfflineDownloadSupported() || !OFFLINE_DIR) return;
  await FileSystem.deleteAsync(OFFLINE_DIR, { idempotent: true }).catch(() => {});
}

export interface DownloadCandidate {
  url: string;
  headers?: Record<string, string>;
}

/**
 * Resolves one or more downloadable MP4 candidate URLs for a lesson.
 * Supports Bunny Stream signed MP4 fallback (720p -> 480p -> 360p) and
 * protected backend server uploads (/api/... or /uploads/...).
 */
export async function resolveDownloadCandidates(params: {
  lessonId: string;
  courseId: string;
  videoUrl: string;
}): Promise<DownloadCandidate[]> {
  const { lessonId, courseId, videoUrl } = params;
  const trimmed = videoUrl.trim();
  const candidates: DownloadCandidate[] = [];

  const token = await getStoredToken();
  const deviceId = await getOrCreateDeviceId();
  const apiHeaders: Record<string, string> = {};
  if (token) apiHeaders.Authorization = `Bearer ${token}`;
  if (deviceId) apiHeaders['X-Device-Id'] = deviceId;

  const refererHeaders: Record<string, string> = {
    Referer: API_ORIGIN ? `${API_ORIGIN}/` : 'https://unarai.com/',
  };

  if (isBunnySource(trimmed)) {
    try {
      const signed = await api.videos.getSignedPlayback(lessonId, courseId);
      const direct = signed?.directPlayUrl ? resolveBackendUrl(signed.directPlayUrl) : '';
      if (direct && !direct.includes('.m3u8') && !direct.includes('iframe.mediadelivery.net')) {
        const headers =
          API_ORIGIN && direct.startsWith(API_ORIGIN) ? apiHeaders : refererHeaders;
        candidates.push({ url: direct, headers });
        // Bunny MP4 resolution fallbacks if 720p is unavailable for lower-res uploads
        if (direct.includes('/play_720p.mp4')) {
          candidates.push({
            url: direct.replace('/play_720p.mp4', '/play_480p.mp4'),
            headers,
          });
          candidates.push({
            url: direct.replace('/play_720p.mp4', '/play_360p.mp4'),
            headers,
          });
        }
      }
    } catch {
      // Fall through to direct URL check below
    }
  } else {
    const resolved = resolveBackendUrl(trimmed);
    if (resolved && !resolved.includes('.m3u8')) {
      const headers =
        API_ORIGIN && resolved.startsWith(API_ORIGIN) ? apiHeaders : refererHeaders;
      candidates.push({ url: resolved, headers });
    }
  }

  return candidates;
}

export async function downloadCandidateToPrivateStorage(params: {
  lessonId: string;
  candidate: DownloadCandidate;
  onProgress: (ratio: number) => void;
  onResumableCreated: (resumable: FileSystem.DownloadResumable) => void;
}): Promise<{ localUri: string; sizeBytes: number } | null> {
  await ensureOfflineDir();
  const safeName = sanitizeFileName(params.lessonId);
  const tempUri = `${OFFLINE_DIR}${safeName}.part`;
  const finalUri = `${OFFLINE_DIR}${safeName}.mp4`;

  await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});

  const resumable = FileSystem.createDownloadResumable(
    params.candidate.url,
    tempUri,
    { headers: params.candidate.headers },
    (dp) => {
      if (dp.totalBytesExpectedToWrite > 0) {
        const ratio = Math.max(
          0,
          Math.min(1, dp.totalBytesWritten / dp.totalBytesExpectedToWrite)
        );
        params.onProgress(ratio);
      }
    }
  );

  params.onResumableCreated(resumable);

  const result = await resumable.downloadAsync();
  if (!result) {
    // Cancelled by user
    await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});
    return null;
  }

  const contentType =
    (result.headers?.['content-type'] || result.headers?.['Content-Type'] || '').toLowerCase();

  if (
    result.status < 200 ||
    result.status >= 300 ||
    contentType.includes('text/html') ||
    contentType.includes('application/json')
  ) {
    await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});
    throw new Error(`HTTP_${result.status}`);
  }

  const info = await FileSystem.getInfoAsync(tempUri);
  const sizeBytes = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;

  // Reject tiny/corrupted responses (< 16 KB)
  if (!info.exists || sizeBytes < 16 * 1024) {
    await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});
    throw new Error('INVALID_VIDEO_FILE');
  }

  await FileSystem.deleteAsync(finalUri, { idempotent: true }).catch(() => {});
  await FileSystem.moveAsync({ from: tempUri, to: finalUri });

  return { localUri: finalUri, sizeBytes };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  if (mb >= 1) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
