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
