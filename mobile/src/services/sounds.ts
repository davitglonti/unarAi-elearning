import { Platform } from 'react-native';
import { createVideoPlayer, type VideoPlayer } from 'expo-video';
import { getHapticsEnabled } from './preferences';

export type SoundEffect =
  | 'startup'
  | 'tap'
  | 'flip'
  | 'correct'
  | 'wrong'
  | 'complete'
  | 'level_up';

const SOUND_SOURCES: Record<SoundEffect, number> = {
  startup: require('../../assets/sounds/unarai_startup.wav'),
  tap: require('../../assets/sounds/unarai_tap.wav'),
  flip: require('../../assets/sounds/unarai_flip.wav'),
  correct: require('../../assets/sounds/unarai_correct.wav'),
  wrong: require('../../assets/sounds/unarai_wrong.wav'),
  complete: require('../../assets/sounds/unarai_complete.wav'),
  level_up: require('../../assets/sounds/unarai_level_up.wav'),
};

const SOUND_VOLUMES: Record<SoundEffect, number> = {
  startup: 0.75,
  tap: 0.55,
  flip: 0.65,
  correct: 0.8,
  wrong: 0.7,
  complete: 0.85,
  level_up: 0.9,
};

let soundEnabledCache = true;
let initialized = false;
const playerPool = new Map<SoundEffect, VideoPlayer>();
const lastPlayedAt = new Map<SoundEffect, number>();

function configurePlayer(player: VideoPlayer, effect: SoundEffect): void {
  player.loop = false;
  player.muted = false;
  player.volume = SOUND_VOLUMES[effect] ?? 0.7;
  // Prevent short UI sounds from hijacking audio focus or stopping lesson video
  try {
    (player as unknown as { audioMixingMode?: string }).audioMixingMode = 'mixWithOthers';
  } catch {
    // ignore if unsupported on older native runtime
  }
  try {
    (player as unknown as { staysActiveInBackground?: boolean }).staysActiveInBackground = false;
  } catch {
    // ignore
  }
}

function getOrCreatePlayer(effect: SoundEffect): VideoPlayer | null {
  const existing = playerPool.get(effect);
  if (existing) return existing;

  const source = SOUND_SOURCES[effect];
  if (!source) return null;

  try {
    const player = createVideoPlayer(source);
    configurePlayer(player, effect);
    playerPool.set(effect, player);
    return player;
  } catch {
    return null;
  }
}

export async function initSoundService(): Promise<void> {
  if (initialized) return;
  initialized = true;
  try {
    soundEnabledCache = await getHapticsEnabled();
  } catch {
    soundEnabledCache = true;
  }
  if (Platform.OS === 'web') return;

  // Warm up the most frequently used players so the first tap plays instantaneously
  try {
    getOrCreatePlayer('startup');
    getOrCreatePlayer('tap');
    getOrCreatePlayer('flip');
    getOrCreatePlayer('correct');
    getOrCreatePlayer('wrong');
    getOrCreatePlayer('complete');
    getOrCreatePlayer('level_up');
  } catch {
    // ignore preload errors
  }
}

export function setSoundEffectsEnabledCache(enabled: boolean): void {
  soundEnabledCache = enabled;
}

/**
 * Plays a short bundled UnarAi WAV sound effect using a preloaded, reusable
 * expo-video player pool with mixWithOthers audio focus so sounds work reliably
 * on both iOS and Android without leaking ExoPlayer/AVPlayer instances.
 */
export function playSound(effect: SoundEffect, ignoreToggle = false): void {
  if (Platform.OS === 'web') return;
  if (!ignoreToggle && !soundEnabledCache) return;

  // Tiny debounce for ultra-rapid double-taps
  const now = Date.now();
  const prev = lastPlayedAt.get(effect) ?? 0;
  const minGapMs = effect === 'tap' ? 45 : 120;
  if (now - prev < minGapMs) return;
  lastPlayedAt.set(effect, now);

  try {
    const player = getOrCreatePlayer(effect);
    if (!player) return;

    configurePlayer(player, effect);

    const anyPlayer = player as unknown as {
      replay?: () => void;
      currentTime?: number;
      play: () => void;
    };

    if (typeof anyPlayer.replay === 'function') {
      anyPlayer.replay();
    } else {
      try {
        anyPlayer.currentTime = 0;
      } catch {
        // ignore if source not yet seekable on very first call
      }
      anyPlayer.play();
    }
  } catch {
    // If the pooled player got invalidated by the OS, recreate once on next tap
    try {
      const dead = playerPool.get(effect);
      playerPool.delete(effect);
      dead?.release();
    } catch {
      // ignore cleanup errors
    }
  }
}
