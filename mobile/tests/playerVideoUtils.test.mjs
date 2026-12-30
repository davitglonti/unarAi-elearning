import assert from 'node:assert/strict';
import test from 'node:test';

function applyVideoQualityUrl(baseUrl, quality) {
  if (!baseUrl || quality === 'Auto') return baseUrl;
  if (/\/play_\d+p\.mp4/i.test(baseUrl)) {
    return baseUrl.replace(/\/play_\d+p\.mp4/i, `/play_${quality}.mp4`);
  }
  return baseUrl;
}

function isEmbedVideoUrl(url) {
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

function normalizeEmbedUrl(url) {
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

test('applyVideoQualityUrl adapts Bunny MP4 URLs and leaves Auto/local URLs unchanged', () => {
  const bunny = 'https://vz-abc.b-cdn.net/123/play_720p.mp4?token=xyz';
  assert.equal(applyVideoQualityUrl(bunny, '1080p'), 'https://vz-abc.b-cdn.net/123/play_1080p.mp4?token=xyz');
  assert.equal(applyVideoQualityUrl(bunny, '360p'), 'https://vz-abc.b-cdn.net/123/play_360p.mp4?token=xyz');
  assert.equal(applyVideoQualityUrl(bunny, 'Auto'), bunny);
  assert.equal(applyVideoQualityUrl('/api/media/secure/video.mp4', '1080p'), '/api/media/secure/video.mp4');
});

test('isEmbedVideoUrl detects Bunny, YouTube, and Vimeo embeds', () => {
  assert.equal(isEmbedVideoUrl('https://iframe.mediadelivery.net/embed/123/abc'), true);
  assert.equal(isEmbedVideoUrl('https://youtu.be/dQw4w9WgXcQ'), true);
  assert.equal(isEmbedVideoUrl('https://vimeo.com/123456'), true);
  assert.equal(isEmbedVideoUrl('https://vz-abc.b-cdn.net/123/play_720p.mp4'), false);
  assert.equal(isEmbedVideoUrl(''), false);
});

test('normalizeEmbedUrl converts watch URLs and adds Bunny defaults', () => {
  assert.equal(
    normalizeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0'
  );
  assert.equal(
    normalizeEmbedUrl('https://vimeo.com/987654'),
    'https://player.vimeo.com/video/987654'
  );
  assert.equal(
    normalizeEmbedUrl('https://iframe.mediadelivery.net/embed/1/2?token=abc'),
    'https://iframe.mediadelivery.net/embed/1/2?token=abc&autoplay=false&loop=false&muted=false&preload=true&responsive=true'
  );
});
