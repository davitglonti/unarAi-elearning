import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const BG_AUDIO_KEY = 'unarai_pref_bg_audio';
const DAILY_REMINDER_KEY = 'unarai_pref_daily_reminder';
const WIFI_ONLY_DL_KEY = 'unarai_pref_wifi_only_dl';
const BIOMETRIC_LOCK_KEY = 'unarai_pref_biometric_lock';

async function readBool(key: string, fallback: boolean): Promise<boolean> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    if (raw === null || raw === undefined) return fallback;
    return raw === '1' || raw === 'true';
  } catch {
    return fallback;
  }
}

async function writeBool(key: string, value: boolean): Promise<void> {
  const raw = value ? '1' : '0';
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, raw);
      }
      return;
    }
    await SecureStore.setItemAsync(key, raw);
  } catch {
    // ignore storage errors
  }
}

export function getBackgroundAudioEnabled(): Promise<boolean> {
  return readBool(BG_AUDIO_KEY, true);
}

export function setBackgroundAudioEnabled(enabled: boolean): Promise<void> {
  return writeBool(BG_AUDIO_KEY, enabled);
}

export function getDailyReminderEnabled(): Promise<boolean> {
  return readBool(DAILY_REMINDER_KEY, false);
}

export function setDailyReminderEnabled(enabled: boolean): Promise<void> {
  return writeBool(DAILY_REMINDER_KEY, enabled);
}

export function getWifiOnlyDownloads(): Promise<boolean> {
  return readBool(WIFI_ONLY_DL_KEY, true);
}

export function setWifiOnlyDownloads(enabled: boolean): Promise<void> {
  return writeBool(WIFI_ONLY_DL_KEY, enabled);
}

export function getBiometricLockEnabled(): Promise<boolean> {
  return readBool(BIOMETRIC_LOCK_KEY, false);
}

export function setBiometricLockEnabled(enabled: boolean): Promise<void> {
  return writeBool(BIOMETRIC_LOCK_KEY, enabled);
}

const FACE_ID_LOCK_KEY = 'unarai_pref_face_id_lock';
const FINGERPRINT_LOCK_KEY = 'unarai_pref_fingerprint_lock';

export function getFaceIdLockEnabled(): Promise<boolean> {
  return readBool(FACE_ID_LOCK_KEY, false);
}

export function setFaceIdLockEnabled(enabled: boolean): Promise<void> {
  return writeBool(FACE_ID_LOCK_KEY, enabled);
}

export function getFingerprintLockEnabled(): Promise<boolean> {
  return readBool(FINGERPRINT_LOCK_KEY, false);
}

export function setFingerprintLockEnabled(enabled: boolean): Promise<void> {
  return writeBool(FINGERPRINT_LOCK_KEY, enabled);
}

const BIOMETRIC_CREDS_KEY = 'unarai_biometric_creds';

export interface BiometricCredentials {
  email: string;
  password: string;
}

export async function saveBiometricCredentials(
  email: string,
  password: string
): Promise<void> {
  if (Platform.OS === 'web' || !email.trim() || !password) return;
  try {
    await SecureStore.setItemAsync(
      BIOMETRIC_CREDS_KEY,
      JSON.stringify({ email: email.trim(), password })
    );
  } catch {
    // ignore storage errors
  }
}

export async function getBiometricCredentials(): Promise<BiometricCredentials | null> {
  if (Platform.OS === 'web') return null;
  try {
    const raw = await SecureStore.getItemAsync(BIOMETRIC_CREDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BiometricCredentials>;
    if (typeof parsed.email === 'string' && typeof parsed.password === 'string' && parsed.email && parsed.password) {
      return { email: parsed.email, password: parsed.password };
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearBiometricCredentials(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.deleteItemAsync(BIOMETRIC_CREDS_KEY);
  } catch {
    // ignore storage errors
  }
}

async function readString(key: string, fallback: string): Promise<string> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    return raw && raw.length > 0 ? raw : fallback;
  } catch {
    return fallback;
  }
}

async function writeString(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // ignore storage errors
  }
}

const VIDEO_QUALITY_KEY = 'unarai_pref_video_quality';
const REMINDER_TIME_KEY = 'unarai_pref_reminder_time';
const FLASHCARD_REMINDER_KEY = 'unarai_pref_flashcard_reminder';
const TEXT_SIZE_KEY = 'unarai_pref_text_size';
const HAPTICS_ENABLED_KEY = 'unarai_pref_haptics';
const REDUCED_MOTION_KEY = 'unarai_pref_reduced_motion';

export type VideoQualityPref = 'auto' | '720p' | '1080p';
export type TextSizePref = 'standard' | 'large';

export async function getVideoQualityPref(): Promise<VideoQualityPref> {
  const val = await readString(VIDEO_QUALITY_KEY, 'auto');
  return val === '720p' || val === '1080p' ? val : 'auto';
}

export function setVideoQualityPref(quality: VideoQualityPref): Promise<void> {
  return writeString(VIDEO_QUALITY_KEY, quality);
}

export async function getDailyReminderTime(): Promise<string> {
  const val = await readString(REMINDER_TIME_KEY, '20:00');
  return /^\d{2}:\d{2}$/.test(val) ? val : '20:00';
}

export function setDailyReminderTime(timeHHMM: string): Promise<void> {
  return writeString(REMINDER_TIME_KEY, timeHHMM);
}

export function getFlashcardReminderEnabled(): Promise<boolean> {
  return readBool(FLASHCARD_REMINDER_KEY, false);
}

export function setFlashcardReminderEnabled(enabled: boolean): Promise<void> {
  return writeBool(FLASHCARD_REMINDER_KEY, enabled);
}

export async function getTextSizePref(): Promise<TextSizePref> {
  const val = await readString(TEXT_SIZE_KEY, 'standard');
  return val === 'large' ? 'large' : 'standard';
}

export function setTextSizePref(size: TextSizePref): Promise<void> {
  return writeString(TEXT_SIZE_KEY, size);
}

export function getHapticsEnabled(): Promise<boolean> {
  return readBool(HAPTICS_ENABLED_KEY, true);
}

export function setHapticsEnabled(enabled: boolean): Promise<void> {
  return writeBool(HAPTICS_ENABLED_KEY, enabled);
}

export function getReducedMotionEnabled(): Promise<boolean> {
  return readBool(REDUCED_MOTION_KEY, false);
}

export function setReducedMotionEnabled(enabled: boolean): Promise<void> {
  return writeBool(REDUCED_MOTION_KEY, enabled);
}
