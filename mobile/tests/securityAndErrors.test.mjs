import assert from 'node:assert/strict';
import test from 'node:test';

const WATERMARK_POSITIONS = [
  { top: 10, left: 10 },
  { top: 10, right: 50 },
  { bottom: 14, left: 10 },
  { bottom: 14, right: 10 },
];

function buildForensicLabel(user, roomCode, tick) {
  const identity = user?.email?.trim() || user?.fullName?.trim() || 'UnarAi Viewer';
  const shortId = String(user?.id || '').replace(/-/g, '').slice(0, 6).toUpperCase();
  const d = new Date(tick);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const parts = [identity];
  if (shortId) parts.push(`#${shortId}`);
  if (roomCode) parts.push(roomCode.toUpperCase());
  parts.push(`${hh}:${mm}`);
  return parts.join(' • ');
}

function createDeduper(windowMs = 10_000) {
  const seen = new Map();
  return (key, now) => {
    const prev = seen.get(key) ?? -Infinity;
    if (now - prev < windowMs) return false;
    seen.set(key, now);
    return true;
  };
}

test('buildForensicLabel formats viewer identity, short id, room code, and time', () => {
  const ts = new Date(2026, 11, 30, 8, 4).getTime();
  assert.equal(
    buildForensicLabel({ id: 'abc-123-def', email: 'nino@unarai.com' }, 'xy99zz', ts),
    'nino@unarai.com • #ABC123 • XY99ZZ • 08:04'
  );
  assert.equal(
    buildForensicLabel(null, '', ts),
    'UnarAi Viewer • 08:04'
  );
  assert.equal(WATERMARK_POSITIONS.length >= 4, true);
});

test('error deduplicator suppresses duplicates within window and allows after expiry', () => {
  const shouldReport = createDeduper(10_000);
  assert.equal(shouldReport('TypeError:x', 1000), true);
  assert.equal(shouldReport('TypeError:x', 5000), false);
  assert.equal(shouldReport('TypeError:y', 5000), true);
  assert.equal(shouldReport('TypeError:x', 11500), true);
});
