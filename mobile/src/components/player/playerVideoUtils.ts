import { Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

export const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
export const QUALITY_OPTIONS = ['Auto', '1080p', '720p', '480p', '360p'] as const;
export type QualityOption = (typeof QUALITY_OPTIONS)[number];

export function applyVideoQualityUrl(baseUrl: string, quality: QualityOption): string {
  if (!baseUrl || quality === 'Auto') return baseUrl;
  if (/\/play_\d+p\.mp4/i.test(baseUrl)) {
    return baseUrl.replace(/\/play_\d+p\.mp4/i, `/play_${quality}.mp4`);
  }
  return baseUrl;
}

export async function setLandscapeOrientation(landscape: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (landscape) {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    } else {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    }
  } catch {
    // ignore if unsupported in current runtime
  }
}

export function isEmbedVideoUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('iframe.mediadelivery.net') ||
    lower.includes('video.bunnycdn.com') ||
    lower.includes('/embed/') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vimeo.com')
  );
}

export function normalizeEmbedUrl(url: string): string {
  const ytWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return `https://www.youtube.com/embed/${ytWatch[1]}?playsinline=1&rel=0`;
  }
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch?.[1] && !url.includes('player.vimeo.com')) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  if (url.includes('iframe.mediadelivery.net') && !url.includes('autoplay=')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}autoplay=false&loop=false&muted=false&preload=true&responsive=true`;
  }
  return url;
}
