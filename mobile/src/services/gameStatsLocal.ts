import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { GameSummaryResponse } from '../types/api';

const FREE_DAILY_LIMIT = 3;
const GEORGIA_OFFSET_MS = 4 * 60 * 60 * 1000;

async function readRaw(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
    } catch {
      // ignore
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

export function getGeorgiaDayKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs + GEORGIA_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getGeorgiaWeekKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs + GEORGIA_OFFSET_MS);
  const dayOfWeek = (d.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(d.getTime() - dayOfWeek * 86400000);
  const y = monday.getUTCFullYear();
  const m = String(monday.getUTCMonth() + 1).padStart(2, '0');
  const day = String(monday.getUTCDate()).padStart(2, '0');
  return `${y}-W-${m}-${day}`;
}

export function getGeorgiaMonthKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs + GEORGIA_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

interface LocalGameStats {
  dayKey: string;
  attemptsUsedToday: number;
  weekKey: string;
  weeklyBest: number;
  monthKey: string;
  monthlyBest: number;
  allTimeBest: number;
}

function storageKey(gameType: 'blitz' | 'match' | 'order', userId?: string | null): string {
  return `unarai_game_stats_v1_${gameType}_${userId || 'guest'}`;
}

async function readLocal(gameType: 'blitz' | 'match' | 'order', userId?: string | null): Promise<LocalGameStats> {
  const dayKey = getGeorgiaDayKey();
  const weekKey = getGeorgiaWeekKey();
  const monthKey = getGeorgiaMonthKey();
  const empty: LocalGameStats = {
    dayKey,
    attemptsUsedToday: 0,
    weekKey,
    weeklyBest: 0,
    monthKey,
    monthlyBest: 0,
    allTimeBest: 0,
  };
  try {
    const raw = await readRaw(storageKey(gameType, userId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<LocalGameStats>;
    return {
      dayKey,
      attemptsUsedToday: parsed.dayKey === dayKey ? Number(parsed.attemptsUsedToday || 0) : 0,
      weekKey,
      weeklyBest: parsed.weekKey === weekKey ? Number(parsed.weeklyBest || 0) : 0,
      monthKey,
      monthlyBest: parsed.monthKey === monthKey ? Number(parsed.monthlyBest || 0) : 0,
      allTimeBest: Number(parsed.allTimeBest || 0),
    };
  } catch {
    return empty;
  }
}

async function writeLocal(
  gameType: 'blitz' | 'match' | 'order',
  userId: string | null | undefined,
  stats: LocalGameStats
): Promise<void> {
  try {
    await writeRaw(storageKey(gameType, userId), JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export async function getLocalGameSummary(
  gameType: 'blitz' | 'match' | 'order',
  userId: string | null | undefined,
  isPro: boolean
): Promise<GameSummaryResponse> {
  const stats = await readLocal(gameType, userId);
  const nowIso = new Date().toISOString();
  return {
    gameType,
    dayKey: stats.dayKey,
    dailyLimit: FREE_DAILY_LIMIT,
    isPro,
    attemptsUsedToday: stats.attemptsUsedToday,
    attemptsRemainingToday: isPro ? null : Math.max(0, FREE_DAILY_LIMIT - stats.attemptsUsedToday),
    allTimeBest: stats.allTimeBest > 0 ? { score: stats.allTimeBest, bestStreak: 0, playedAt: nowIso, isMine: true } : null,
    weeklyBest: stats.weeklyBest > 0 ? { score: stats.weeklyBest, bestStreak: 0, playedAt: nowIso, isMine: true } : null,
    monthlyBest: stats.monthlyBest > 0 ? { score: stats.monthlyBest, bestStreak: 0, playedAt: nowIso, isMine: true } : null,
    myAllTimeBest: stats.allTimeBest,
    myWeeklyBest: stats.weeklyBest,
    myMonthlyBest: stats.monthlyBest,
  };
}

export async function consumeLocalAttempt(
  gameType: 'blitz' | 'match' | 'order',
  userId: string | null | undefined,
  isPro: boolean
): Promise<{ allowed: boolean; attemptsUsedToday: number; attemptsRemainingToday: number | null }> {
  const stats = await readLocal(gameType, userId);
  if (!isPro && stats.attemptsUsedToday >= FREE_DAILY_LIMIT) {
    return { allowed: false, attemptsUsedToday: stats.attemptsUsedToday, attemptsRemainingToday: 0 };
  }
  const next: LocalGameStats = {
    ...stats,
    attemptsUsedToday: stats.attemptsUsedToday + 1,
  };
  await writeLocal(gameType, userId, next);
  return {
    allowed: true,
    attemptsUsedToday: next.attemptsUsedToday,
    attemptsRemainingToday: isPro ? null : Math.max(0, FREE_DAILY_LIMIT - next.attemptsUsedToday),
  };
}

export async function recordLocalScore(
  gameType: 'blitz' | 'match' | 'order',
  userId: string | null | undefined,
  isPro: boolean,
  score: number
): Promise<GameSummaryResponse> {
  const stats = await readLocal(gameType, userId);
  const safe = Math.max(0, Math.round(score));
  const isNewAll = safe > 0 && safe > stats.allTimeBest;
  const isNewWeek = safe > 0 && safe > stats.weeklyBest;
  const isNewMonth = safe > 0 && safe > stats.monthlyBest;

  const next: LocalGameStats = {
    ...stats,
    allTimeBest: Math.max(stats.allTimeBest, safe),
    weeklyBest: Math.max(stats.weeklyBest, safe),
    monthlyBest: Math.max(stats.monthlyBest, safe),
  };
  await writeLocal(gameType, userId, next);

  const summary = await getLocalGameSummary(gameType, userId, isPro);
  return {
    ...summary,
    isNewAllTimeBest: isNewAll,
    isNewWeeklyBest: isNewWeek,
    isNewMonthlyBest: isNewMonth,
  };
}
