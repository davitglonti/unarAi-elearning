import { describe, it, expect } from 'vitest';
import {
  isGuid,
  formatSeconds,
  formatWatchedTime,
  stripTextForMeta,
} from '../formatters';

describe('formatters', () => {
  it('validates GUID strings', () => {
    expect(isGuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isGuid('not-a-guid')).toBe(false);
    expect(isGuid(null)).toBe(false);
  });

  it('formats seconds into MM:SS or HH:MM:SS', () => {
    expect(formatSeconds(0)).toBe('00:00');
    expect(formatSeconds(65)).toBe('01:05');
    expect(formatSeconds(3661)).toBe('01:01:01');
    expect(formatSeconds(-10)).toBe('00:00');
  });

  it('formats watched time in Georgian units', () => {
    expect(formatWatchedTime(0)).toBe('0 წთ');
    expect(formatWatchedTime(45)).toBe('45 წმ');
    expect(formatWatchedTime(120)).toBe('2 წთ');
    expect(formatWatchedTime(125)).toBe('2 წთ 5 წმ');
    expect(formatWatchedTime(5400)).toBe('1.5 სთ');
  });

  it('strips HTML tags and truncates meta descriptions cleanly', () => {
    expect(stripTextForMeta('<p>Hello <b>World</b></p>')).toBe('Hello World');
    const longText = 'A'.repeat(200);
    const stripped = stripTextForMeta(longText, 20);
    expect(stripped.length).toBeLessThanOrEqual(20);
    expect(stripped.endsWith('…')).toBe(true);
  });
});
