import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, Vibration, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ReduceMotion, ReducedMotionConfig } from 'react-native-reanimated';
import {
  getHapticsEnabled,
  getReducedMotionEnabled,
  getTextSizePref,
  setHapticsEnabled,
  setReducedMotionEnabled,
  setTextSizePref,
  type TextSizePref,
} from '../services/preferences';
import { initSoundService, playSound, setSoundEffectsEnabledCache } from '../services/sounds';

export interface ThemePalette {
  violet: string;
  violetDeep: string;
  violetLight: string;
  lavender: string;
  obsidian: string;
  surface: string;
  card: string;
  mutedBg: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  emerald: string;
  emeraldBg: string;
  amber: string;
  amberBg: string;
  danger: string;
  dangerBg: string;
  white: string;
}

export const lightPalette: ThemePalette = {
  violet: '#6C2BFF',
  violetDeep: '#5218E5',
  violetLight: '#F5F2FF',
  lavender: '#A855F7',
  obsidian: '#0B0719',
  surface: '#FAFAFB',
  card: '#FFFFFF',
  mutedBg: '#F4F4F6',
  border: '#E4E4E7',
  textPrimary: '#0B0719',
  textSecondary: '#52525B',
  textMuted: '#71717A',
  emerald: '#10B981',
  emeraldBg: '#ECFDF5',
  amber: '#F59E0B',
  amberBg: '#FFFBEB',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  white: '#FFFFFF',
};

export const darkPalette: ThemePalette = {
  violet: '#8B5CF6',
  violetDeep: '#6C2BFF',
  violetLight: 'rgba(139, 92, 246, 0.18)',
  lavender: '#C084FC',
  obsidian: '#0B0719',
  surface: '#0B0719',
  card: '#151029',
  mutedBg: '#1F183B',
  border: '#2D2352',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  emerald: '#34D399',
  emeraldBg: 'rgba(16, 185, 129, 0.16)',
  amber: '#FBBF24',
  amberBg: 'rgba(245, 158, 11, 0.16)',
  danger: '#F87171',
  dangerBg: 'rgba(220, 38, 38, 0.16)',
  white: '#FFFFFF',
};

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'unarai_theme_mode';

async function loadSavedMode(): Promise<ThemeMode | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(THEME_STORAGE_KEY)
          : null
        : await SecureStore.getItemAsync(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    return null;
  } catch {
    return null;
  }
}

async function saveMode(mode: ThemeMode): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
      return;
    }
    await SecureStore.setItemAsync(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export type HapticStyle = 'light' | 'medium' | 'success';

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => void;
  toggleDarkMode: () => void;
  textSize: TextSizePref;
  textScale: number;
  setTextSize: (size: TextSizePref) => void;
  hapticsEnabled: boolean;
  setHaptics: (enabled: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
  triggerHaptic: (style?: HapticStyle) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [textSize, setTextSizeState] = useState<TextSizePref>('standard');
  const [hapticsEnabled, setHapticsState] = useState<boolean>(true);
  const [reducedMotion, setReducedMotionState] = useState<boolean>(false);

  useEffect(() => {
    loadSavedMode().then((saved) => {
      if (saved) setModeState(saved);
    });
    getTextSizePref().then((v) => setTextSizeState(v)).catch(() => {});
    getHapticsEnabled()
      .then((v) => {
        setHapticsState(v);
        setSoundEffectsEnabledCache(v);
      })
      .catch(() => {});
    initSoundService().catch(() => {});
    getReducedMotionEnabled().then((v) => setReducedMotionState(v)).catch(() => {});
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    saveMode(next);
  }, []);

  const setTextSize = useCallback((next: TextSizePref) => {
    setTextSizeState(next);
    setTextSizePref(next).catch(() => {});
  }, []);

  const setHaptics = useCallback((enabled: boolean) => {
    setHapticsState(enabled);
    setSoundEffectsEnabledCache(enabled);
    setHapticsEnabled(enabled).catch(() => {});
    if (enabled && Platform.OS !== 'web') {
      playSound('tap', true);
      try {
        Vibration.vibrate(12);
      } catch {
        // ignore unsupported vibration errors
      }
    }
  }, []);

  const setReducedMotion = useCallback((enabled: boolean) => {
    setReducedMotionState(enabled);
    setReducedMotionEnabled(enabled).catch(() => {});
  }, []);

  const triggerHaptic = useCallback(
    (style: HapticStyle = 'light') => {
      if (!hapticsEnabled || Platform.OS === 'web') return;
      if (style === 'success') {
        playSound('correct');
      } else if (style === 'medium') {
        playSound('wrong');
      } else {
        playSound('tap');
      }
      try {
        if (style === 'success') {
          Vibration.vibrate([0, 12, 35, 18]);
        } else if (style === 'medium') {
          Vibration.vibrate(20);
        } else {
          Vibration.vibrate(10);
        }
      } catch {
        // ignore devices without vibration motor
      }
    },
    [hapticsEnabled]
  );

  const isDark =
    mode === 'dark' || (mode === 'system' && systemScheme === 'dark');

  const toggleDarkMode = useCallback(() => {
    setMode(isDark ? 'light' : 'dark');
  }, [isDark, setMode]);

  const textScale = textSize === 'large' ? 1.18 : 1;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark,
      palette: isDark ? darkPalette : lightPalette,
      setMode,
      toggleDarkMode,
      textSize,
      textScale,
      setTextSize,
      hapticsEnabled,
      setHaptics,
      reducedMotion,
      setReducedMotion,
      triggerHaptic,
    }),
    [
      mode,
      isDark,
      setMode,
      toggleDarkMode,
      textSize,
      textScale,
      setTextSize,
      hapticsEnabled,
      setHaptics,
      reducedMotion,
      setReducedMotion,
      triggerHaptic,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      <ReducedMotionConfig
        mode={reducedMotion ? ReduceMotion.Always : ReduceMotion.System}
      />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: 'light',
      isDark: false,
      palette: lightPalette,
      setMode: () => {},
      toggleDarkMode: () => {},
      textSize: 'standard',
      textScale: 1,
      setTextSize: () => {},
      hapticsEnabled: true,
      setHaptics: () => {},
      reducedMotion: false,
      setReducedMotion: () => {},
      triggerHaptic: () => {},
    };
  }
  return ctx;
}
