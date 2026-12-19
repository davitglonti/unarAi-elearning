export const DEFAULT_PLAYBACK_BLOCK_MESSAGE =
  'ერთდროულად ვიდეოს ყურება დაშვებულია მხოლოდ 1 მოწყობილობიდან.';

export const CHAPTER_SEGMENTS_STORAGE_KEY = 'unarai_player_chapter_segments';
export const PLAYBACK_SESSION_STORAGE_KEY = 'unarai_playback_session_id';

export const DRM_CONTEXT_MENU_NOTICE =
  '🔒 კონტენტი დაცულია საავტორო უფლებებით — ვიდეოს ჩამოტვირთვა ან კოპირება შეზღუდულია';

export const WATERMARK_POSITIONS = [
  { top: '12%', left: '5%' },
  { top: '12%', right: '5%' },
  { bottom: '18%', left: '5%' },
  { bottom: '18%', right: '5%' },
  { top: '10%', left: '40%' },
  { bottom: '16%', left: '38%' },
  { top: '44%', left: '4%' },
  { top: '44%', right: '4%' },
];

export const QUALITY_OPTIONS = [
  { id: '1080p', label: '1080p Full HD', badge: 'HD', desc: 'Crisp 60fps' },
  { id: '720p', label: '720p HD', badge: 'HD', desc: 'High Quality' },
  { id: '480p', label: '480p SD', badge: 'SD', desc: 'Standard' },
  { id: '360p', label: '360p Data Saver', badge: 'SD', desc: 'Data Saver' },
  { id: 'Auto', label: 'Auto (Adaptive)', badge: 'Auto', desc: 'Automatic' },
];

export function formatPlayerTime(seconds) {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDefaultPlaybackSpeed(activeUser) {
  const s = Number(activeUser?.defaultPlaybackSpeed);
  return Number.isFinite(s) && s >= 0.5 && s <= 2 ? s : 1;
}

export function hasLocalAuthToken() {
  return Boolean(
    typeof window !== 'undefined' && window.localStorage.getItem('unarai_token')
  );
}

export function createMountId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `mnt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateTabSessionId() {
  try {
    let existing = window.sessionStorage.getItem(PLAYBACK_SESSION_STORAGE_KEY);
    if (!existing) {
      existing = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(PLAYBACK_SESSION_STORAGE_KEY, existing);
    }
    return existing;
  } catch {
    return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function isBunnyIframeUrl(src) {
  return Boolean(
    src && (
      src.includes('iframe.mediadelivery.net') ||
      src.includes('video.bunnycdn.com') ||
      src.includes('/embed/')
    )
  );
}

export function buildBunnyIframeUrl(src) {
  let iframeUrl = src;
  if (!iframeUrl.includes('autoplay=')) {
    const sep = iframeUrl.includes('?') ? '&' : '?';
    iframeUrl = `${iframeUrl}${sep}autoplay=false&loop=false&muted=false&preload=true&responsive=true`;
  }
  return iframeUrl;
}

export function buildNormalizedChapters(chapters, duration) {
  if (!Array.isArray(chapters) || chapters.length === 0) return [];
  const seen = new Set();
  return chapters
    .map((ch, idx) => {
      const sec = Math.max(0, Math.floor(Number(ch?.seconds ?? 0)));
      return {
        id: `${sec}-${idx}`,
        seconds: sec,
        timestamp: ch?.timestamp || formatPlayerTime(sec),
        title: (ch?.title || ch?.note || `თავი ${idx + 1}`).trim(),
      };
    })
    .filter((ch) => Number.isFinite(ch.seconds) && (duration <= 0 || ch.seconds < duration))
    .sort((a, b) => a.seconds - b.seconds)
    .filter((ch) => {
      if (seen.has(ch.seconds)) return false;
      seen.add(ch.seconds);
      return true;
    });
}

export function buildChapterSegments(normalizedChapters, duration, title) {
  if (!duration || duration <= 0 || normalizedChapters.length === 0) return [];
  const segments = [];
  if (normalizedChapters[0].seconds > 2) {
    segments.push({
      id: 'intro-0',
      start: 0,
      end: normalizedChapters[0].seconds,
      title: title ? `შესავალი — ${title}` : 'შესავალი',
      shortTitle: 'შესავალი',
      isIntro: true,
    });
  }
  normalizedChapters.forEach((ch, idx) => {
    const next = normalizedChapters[idx + 1];
    const start = idx === 0 && ch.seconds <= 2 ? 0 : ch.seconds;
    const end = next ? Math.min(duration, next.seconds) : duration;
    if (end > start) {
      segments.push({
        id: ch.id,
        start,
        end,
        title: ch.title,
        shortTitle: ch.title,
        timestamp: ch.timestamp,
        seconds: ch.seconds,
        isIntro: false,
      });
    }
  });
  return segments;
}

export function findActiveChapter(normalizedChapters, currentTime) {
  if (normalizedChapters.length === 0) return null;
  for (let i = normalizedChapters.length - 1; i >= 0; i--) {
    if (currentTime >= normalizedChapters[i].seconds) {
      return normalizedChapters[i];
    }
  }
  return null;
}

export function findHoveredSegment(hoverTime, chapterSegments) {
  if (hoverTime === null || chapterSegments.length === 0) return null;
  return (
    chapterSegments.find((seg) => hoverTime >= seg.start && hoverTime < seg.end) ||
    chapterSegments[chapterSegments.length - 1]
  );
}
