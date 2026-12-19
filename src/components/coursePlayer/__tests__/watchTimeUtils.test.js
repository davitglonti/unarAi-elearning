import { describe, it, expect } from 'vitest';
import { formatRemainingWatchTime } from '../useLessonWatchProgress';

describe('formatRemainingWatchTime', () => {
  it('formats zero, seconds, minutes, and mixed remaining watch durations in Georgian', () => {
    expect(formatRemainingWatchTime(0)).toBe('0 წმ');
    expect(formatRemainingWatchTime(45)).toBe('45 წმ');
    expect(formatRemainingWatchTime(120)).toBe('2 წთ');
    expect(formatRemainingWatchTime(135)).toBe('2 წთ 15 წმ');
  });
});
