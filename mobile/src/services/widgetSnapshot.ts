import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

export interface WidgetSnapshot {
  streakDays: number;
  watchedMinutesToday: number;
  dailyGoalMinutes: number;
  dailyGoalPercent: number;
  nextCourseId?: string | null;
  nextLessonTitle?: string | null;
  dimmedStarsCount: number;
  updatedAt: string;
}

const SNAPSHOT_FILE = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}widget_snapshot.json`
  : '';

export function buildWidgetSnapshot(input: {
  streakDays?: number;
  watchedMinutesToday?: number;
  dailyGoalMinutes?: number;
  nextCourseId?: string | null;
  nextLessonTitle?: string | null;
  dimmedStarsCount?: number;
}): WidgetSnapshot {
  const streakDays = Math.max(0, Math.floor(input.streakDays || 0));
  const watchedMinutesToday = Math.max(0, Math.floor(input.watchedMinutesToday || 0));
  const dailyGoalMinutes = Math.max(1, Math.floor(input.dailyGoalMinutes || 30));
  const dailyGoalPercent = Math.min(100, Math.round((watchedMinutesToday / dailyGoalMinutes) * 100));

  return {
    streakDays,
    watchedMinutesToday,
    dailyGoalMinutes,
    dailyGoalPercent,
    nextCourseId: input.nextCourseId || null,
    nextLessonTitle: input.nextLessonTitle || null,
    dimmedStarsCount: Math.max(0, Math.floor(input.dimmedStarsCount || 0)),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Persists a normalized JSON snapshot for Android AppWidget / iOS WidgetKit extensions
 * to read during native EAS builds.
 */
export async function saveWidgetSnapshotAsync(snapshot: WidgetSnapshot): Promise<boolean> {
  if (Platform.OS === 'web' || !SNAPSHOT_FILE) return false;
  try {
    await FileSystem.writeAsStringAsync(SNAPSHOT_FILE, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}
