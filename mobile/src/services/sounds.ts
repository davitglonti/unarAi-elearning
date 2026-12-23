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
  startup: 0.55,
  tap: 0.35,
  flip: 0.45,
  correct: 0.6,
  wrong: 0.5,
  complete: 0.65,
  level_up: 0.7,
};

let soundEnabledCache = true;
let initialized = false;
const activePlayers = new Set<VideoPlayer>();

export async function initSoundService(): Promise<void> {
  if (initialized) return;
  initialized = true;
  try {
    soundEnabledCache = await getHapticsEnabled();
  } catch {
    soundEnabledCache = true;
  }
}

export function setSoundEffectsEnabledCache(enabled: boolean): void {
  soundEnabledCache = enabled;
}

/**
 * Plays a short bundled UnarAi WAV sound effect using expo-video's lightweight
 * imperative player (works over OTA with no extra native module required).
 */
export function playSound(effect: SoundEffect, ignoreToggle = false): void {
  if (Platform.OS === 'web') return;
  if (!ignoreToggle && !soundEnabledCache) return;

  try {
    const source = SOUND_SOURCES[effect];
    if (!source) return;

    const player = createVideoPlayer(source);
    player.loop = false;
    player.volume = SOUND_VOLUMES[effect] ?? 0.55;
    player.muted = false;
    activePlayers.add(player);

    const cleanup = () => {
      if (!activePlayers.has(player)) return;
      activePlayers.delete(player);
      try {
        sub.remove();
      } catch {
        // ignore
      }
      try {
        player.release();
      } catch {
        // ignore
      }
    };

    const sub = player.addListener('playToEnd', cleanup);
    // Safety cleanup in case playToEnd doesn't fire on some devices
    const maxMs = effect === 'startup' ? 4000 : effect === 'complete' || effect === 'level_up' ? 3500 : 1800;
    setTimeout(cleanup, maxMs);

    player.play();
  } catch {
    // Never interrupt UX if audio playback fails
  }
}
