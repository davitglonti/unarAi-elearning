import assert from 'node:assert/strict';
import test from 'node:test';

function normalizeStudyPartyCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function mergeFlashcardReviewQueue(existing, next) {
  const filtered = existing.filter((item) => item.id !== next.id);
  return [...filtered, next].slice(-200);
}

function buildWidgetSnapshot(input) {
  const streakDays = Math.max(0, Math.floor(input.streakDays || 0));
  const watchedMinutesToday = Math.max(0, Math.floor(input.watchedMinutesToday || 0));
  const dailyGoalMinutes = Math.max(1, Math.floor(input.dailyGoalMinutes || 30));
  const dailyGoalPercent = Math.min(100, Math.round((watchedMinutesToday / dailyGoalMinutes) * 100));
  return {
    streakDays,
    watchedMinutesToday,
    dailyGoalMinutes,
    dailyGoalPercent,
    dimmedStarsCount: Math.max(0, Math.floor(input.dimmedStarsCount || 0)),
  };
}

test('normalizeStudyPartyCode strips symbols, uppercases, and caps length', () => {
  assert.equal(normalizeStudyPartyCode(' ab-12 cd '), 'AB12CD');
  assert.equal(normalizeStudyPartyCode(''), '');
  assert.equal(normalizeStudyPartyCode(null), '');
  assert.equal(normalizeStudyPartyCode('abcdef1234567890'), 'ABCDEF123456');
});

test('mergeFlashcardReviewQueue deduplicates by id and keeps latest quality', () => {
  const initial = [
    { id: 'c1', quality: 'again', reviewedAt: '2026-12-29T10:00:00Z' },
    { id: 'c2', quality: 'hard', reviewedAt: '2026-12-29T10:01:00Z' },
  ];
  const merged = mergeFlashcardReviewQueue(initial, {
    id: 'c1',
    quality: 'easy',
    reviewedAt: '2026-12-29T10:05:00Z',
  });
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'c2');
  assert.equal(merged[1].id, 'c1');
  assert.equal(merged[1].quality, 'easy');
});

test('mergeFlashcardReviewQueue caps queue size at 200 items', () => {
  let queue = [];
  for (let i = 0; i < 220; i++) {
    queue = mergeFlashcardReviewQueue(queue, {
      id: `card-${i}`,
      quality: 'easy',
      reviewedAt: '2026-12-29T10:00:00Z',
    });
  }
  assert.equal(queue.length, 200);
  assert.equal(queue[0].id, 'card-20');
  assert.equal(queue[199].id, 'card-219');
});

test('buildWidgetSnapshot clamps percent and negative numbers', () => {
  const s1 = buildWidgetSnapshot({ streakDays: 7, watchedMinutesToday: 45, dailyGoalMinutes: 30, dimmedStarsCount: 2 });
  assert.equal(s1.dailyGoalPercent, 100);
  assert.equal(s1.streakDays, 7);
  assert.equal(s1.dimmedStarsCount, 2);

  const s2 = buildWidgetSnapshot({ streakDays: -5, watchedMinutesToday: 15, dailyGoalMinutes: 0, dimmedStarsCount: -1 });
  assert.equal(s2.streakDays, 0);
  assert.equal(s2.dailyGoalMinutes, 30);
  assert.equal(s2.dimmedStarsCount, 0);
});
