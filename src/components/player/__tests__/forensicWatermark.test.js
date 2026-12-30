import { describe, it, expect } from 'vitest';
import { buildForensicWatermarkLabel } from '../forensicWatermark';

describe('buildForensicWatermarkLabel', () => {
  it('includes email, short ID, room code, and HH:MM timestamp', () => {
    const label = buildForensicWatermarkLabel({
      user: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'student@unarai.com',
        fullName: 'Test Student',
      },
      roomCode: 'ab12cd',
      now: new Date(2026, 11, 30, 9, 5),
    });

    expect(label).toBe('student@unarai.com • #123E45 • AB12CD • 09:05');
  });

  it('falls back cleanly when user or roomCode is missing', () => {
    const label = buildForensicWatermarkLabel({
      user: null,
      roomCode: '',
      now: new Date(2026, 11, 30, 14, 30),
    });

    expect(label).toBe('UnarAi Viewer • 14:30');
  });
});
