import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type MiniGameKey = 'match' | 'bug' | 'quiz' | 'order' | 'daily';

export interface LocalGameProgress {
  xp: number;
  played: number;
  streak: number;
  lastDate: string | null;
  dailyDate: string | null;
  dailyScore: number;
  dailyTotal: number;
  dailySeconds: number;
  dailyCourseId: string | null;
  bests: {
    match: number;
    bug: number;
    quiz: number;
    order: number;
  };
}

export const DEFAULT_GAME_PROGRESS: LocalGameProgress = {
  xp: 0,
  played: 0,
  streak: 0,
  lastDate: null,
  dailyDate: null,
  dailyScore: 0,
  dailyTotal: 5,
  dailySeconds: 0,
  dailyCourseId: null,
  bests: {
    match: 0,
    bug: 0,
    quiz: 0,
    order: 0,
  },
};

function storageKey(userId?: string | null): string {
  const safeId = (userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
  return `unarai_game_prog_${safeId || 'guest'}`;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function readRaw(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeRaw(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // ignore storage quota/error gracefully
  }
}

export async function loadGameProgress(userId?: string | null): Promise<LocalGameProgress> {
  const raw = await readRaw(storageKey(userId));
  if (!raw) return DEFAULT_GAME_PROGRESS;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalGameProgress>;
    return {
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      played: typeof parsed.played === 'number' ? parsed.played : 0,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      lastDate: typeof parsed.lastDate === 'string' ? parsed.lastDate : null,
      dailyDate: typeof parsed.dailyDate === 'string' ? parsed.dailyDate : null,
      dailyScore: typeof parsed.dailyScore === 'number' ? parsed.dailyScore : 0,
      dailyTotal: typeof parsed.dailyTotal === 'number' ? parsed.dailyTotal : 5,
      dailySeconds: typeof parsed.dailySeconds === 'number' ? parsed.dailySeconds : 0,
      dailyCourseId:
        typeof parsed.dailyCourseId === 'string' ? parsed.dailyCourseId : null,
      bests: {
        match: typeof parsed.bests?.match === 'number' ? parsed.bests.match : 0,
        bug: typeof parsed.bests?.bug === 'number' ? parsed.bests.bug : 0,
        quiz: typeof parsed.bests?.quiz === 'number' ? parsed.bests.quiz : 0,
        order: typeof parsed.bests?.order === 'number' ? parsed.bests.order : 0,
      },
    };
  } catch {
    return DEFAULT_GAME_PROGRESS;
  }
}

export async function recordGameCompletion(
  userId: string | null | undefined,
  params: {
    game: MiniGameKey;
    score: number;
    total: number;
    seconds: number;
    earnedXp: number;
    courseId?: string | null;
  }
): Promise<LocalGameProgress> {
  const current = await loadGameProgress(userId);
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  const nextStreak =
    current.lastDate === today
      ? Math.max(1, current.streak)
      : current.lastDate === yesterday
        ? current.streak + 1
        : 1;

  const next: LocalGameProgress = {
    xp: current.xp + Math.max(0, Math.round(params.earnedXp)),
    played: current.played + 1,
    streak: nextStreak,
    lastDate: today,
    dailyDate: params.game === 'daily' ? today : current.dailyDate,
    dailyScore: params.game === 'daily' ? params.score : current.dailyScore,
    dailyTotal: params.game === 'daily' ? params.total : current.dailyTotal,
    dailySeconds: params.game === 'daily' ? params.seconds : current.dailySeconds,
    dailyCourseId:
      params.game === 'daily' ? (params.courseId ?? null) : current.dailyCourseId,
    bests: {
      match:
        params.game === 'match'
          ? Math.max(current.bests.match, params.score)
          : current.bests.match,
      bug:
        params.game === 'bug'
          ? Math.max(current.bests.bug, params.score)
          : current.bests.bug,
      quiz:
        params.game === 'quiz'
          ? Math.max(current.bests.quiz, params.score)
          : current.bests.quiz,
      order:
        params.game === 'order'
          ? Math.max(current.bests.order, params.score)
          : current.bests.order,
    },
  };

  await writeRaw(storageKey(userId), JSON.stringify(next));
  return next;
}
