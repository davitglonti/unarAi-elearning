import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

import { api } from '../api';
import type { DailyFlashcardsResponse } from '../types/api';

const PRACTICE_DIR = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}unarai_offline_practice/`
  : '';
const FLASHCARDS_CACHE_FILE = PRACTICE_DIR ? `${PRACTICE_DIR}flashcards_cache.json` : '';
const REVIEW_QUEUE_FILE = PRACTICE_DIR ? `${PRACTICE_DIR}review_queue.json` : '';

export type FlashcardQuality = 'again' | 'hard' | 'easy';

export interface QueuedFlashcardReview {
  id: string;
  quality: FlashcardQuality;
  reviewedAt: string;
}

export function mergeFlashcardReviewQueue(
  existing: QueuedFlashcardReview[],
  next: QueuedFlashcardReview
): QueuedFlashcardReview[] {
  const filtered = existing.filter((item) => item.id !== next.id);
  return [...filtered, next].slice(-200);
}

async function ensureDir(): Promise<boolean> {
  if (Platform.OS === 'web' || !PRACTICE_DIR) return false;
  try {
    const info = await FileSystem.getInfoAsync(PRACTICE_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(PRACTICE_DIR, { intermediates: true });
    }
    return true;
  } catch {
    return false;
  }
}

export async function cacheDueFlashcards(data: DailyFlashcardsResponse): Promise<void> {
  if (!(await ensureDir()) || !FLASHCARDS_CACHE_FILE) return;
  try {
    await FileSystem.writeAsStringAsync(
      FLASHCARDS_CACHE_FILE,
      JSON.stringify({ cachedAt: new Date().toISOString(), data })
    );
  } catch {
    // non-fatal cache write error
  }
}

export async function loadCachedDueFlashcards(): Promise<{
  cachedAt: string;
  data: DailyFlashcardsResponse;
} | null> {
  if (Platform.OS === 'web' || !FLASHCARDS_CACHE_FILE) return null;
  try {
    const info = await FileSystem.getInfoAsync(FLASHCARDS_CACHE_FILE);
    if (!info.exists) return null;
    const raw = await FileSystem.readAsStringAsync(FLASHCARDS_CACHE_FILE);
    const parsed = JSON.parse(raw) as { cachedAt: string; data: DailyFlashcardsResponse };
    if (!parsed?.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadPendingFlashcardReviews(): Promise<QueuedFlashcardReview[]> {
  if (Platform.OS === 'web' || !REVIEW_QUEUE_FILE) return [];
  try {
    const info = await FileSystem.getInfoAsync(REVIEW_QUEUE_FILE);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(REVIEW_QUEUE_FILE);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedFlashcardReview[]) : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineFlashcardReview(
  id: string,
  quality: FlashcardQuality
): Promise<number> {
  if (!(await ensureDir()) || !REVIEW_QUEUE_FILE) return 0;
  try {
    const existing = await loadPendingFlashcardReviews();
    const updated = mergeFlashcardReviewQueue(existing, {
      id,
      quality,
      reviewedAt: new Date().toISOString(),
    });
    await FileSystem.writeAsStringAsync(REVIEW_QUEUE_FILE, JSON.stringify(updated));
    return updated.length;
  } catch {
    return 0;
  }
}

/**
 * Flushes queued offline flashcard reviews back to the server when online.
 * Keeps any items that still fail so nothing is ever lost.
 */
export async function flushPendingFlashcardReviews(): Promise<{ synced: number; remaining: number }> {
  const queue = await loadPendingFlashcardReviews();
  if (!queue.length) return { synced: 0, remaining: 0 };

  const failed: QueuedFlashcardReview[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      await api.ai.reviewFlashcard(item.id, item.quality);
      synced += 1;
    } catch {
      failed.push(item);
    }
  }

  try {
    await FileSystem.writeAsStringAsync(REVIEW_QUEUE_FILE, JSON.stringify(failed));
  } catch {
    // ignore
  }

  return { synced, remaining: failed.length };
}
