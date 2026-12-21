import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const API_BASE = (
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://unarai.com/api'
).replace(/\/+$/, '');

export const API_ORIGIN = /^https?:\/\//i.test(API_BASE)
  ? new URL(API_BASE).origin
  : '';

const TOKEN_KEY = 'unarai_token';
const USER_KEY = 'unarai_user';
const DEVICE_ID_KEY = 'unarai_device_id';

let unauthorizedHandler: (() => void) | null = null;
let cachedDeviceId: string | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function storageSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // ignore storage errors on web
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function storageDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
    } catch {
      // ignore storage errors on web
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function getStoredToken(): Promise<string | null> {
  return storageGet(TOKEN_KEY);
}

export async function setStoredSession(token: string, userJson: string): Promise<void> {
  await Promise.all([
    storageSet(TOKEN_KEY, token),
    storageSet(USER_KEY, userJson),
  ]);
}

export async function getStoredUserJson(): Promise<string | null> {
  return storageGet(USER_KEY);
}

export async function clearStoredSession(): Promise<void> {
  await Promise.all([
    storageDelete(TOKEN_KEY),
    storageDelete(USER_KEY),
  ]);
}

export async function getOrCreateDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;
  const existing = await storageGet(DEVICE_ID_KEY);
  if (existing) {
    cachedDeviceId = existing;
    return existing;
  }
  const generated = `mob-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  cachedDeviceId = generated;
  await storageSet(DEVICE_ID_KEY, generated);
  return generated;
}

export function resolveBackendUrl(path?: string | null): string {
  if (!path) return '';
  const trimmed = String(path).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${API_ORIGIN}${normalized}`;
}

export class ApiError extends Error {
  status: number;
  data: unknown;
  isNetworkError: boolean;

  constructor(message: string, status: number, data?: unknown, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

export function isOfflineError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof ApiError && err.isNetworkError) return true;
  const msg = String((err as { message?: string })?.message || err).toLowerCase();
  return (
    msg.includes('unknownhostexception') ||
    msg.includes('unable to resolve host') ||
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('internet') ||
    msg.includes('ინტერნეტთან კავშირი')
  );
}

export async function request<T = unknown>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const [token, deviceId] = await Promise.all([
    getStoredToken(),
    getOrCreateDeviceId(),
  ]);

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(deviceId ? { 'X-Device-Id': deviceId } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new ApiError(
      'ინტერნეტთან კავშირი არ არის. შეამოწმე Wi-Fi ან მობილური ინტერნეტი.',
      0,
      err,
      true
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (
      response.status === 401 &&
      token &&
      !endpoint.startsWith('/auth/login') &&
      !endpoint.startsWith('/auth/register')
    ) {
      await clearStoredSession();
      unauthorizedHandler?.();
    }
    const message =
      (data as { message?: string; error?: string; title?: string })?.message ||
      (data as { error?: string })?.error ||
      (data as { title?: string })?.title ||
      `მოთხოვნა ვერ შესრულდა (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
