import { describe, it, expect } from 'vitest';
import {
  base64ToInt16Array,
  arrayBufferToBase64,
  formatDuration,
  getMicStartErrorMessage,
} from '../audioUtils';

describe('UnarHire audioUtils', () => {
  it('round-trips Int16 PCM buffers through base64 accurately', () => {
    const original = new Int16Array([-32768, -1000, 0, 1234, 32767]);
    const encoded = arrayBufferToBase64(original.buffer);
    const decoded = base64ToInt16Array(encoded);
    expect(Array.from(decoded)).toEqual(Array.from(original));
  });

  it('formats call duration in MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(9)).toBe('00:09');
    expect(formatDuration(125)).toBe('02:05');
  });

  it('maps microphone permission/hardware errors to clear Georgian messages', () => {
    expect(getMicStartErrorMessage({ name: 'NotAllowedError' })).toContain('ნებართვა');
    expect(getMicStartErrorMessage({ name: 'NotFoundError' })).toContain('მიკროფონი ვერ მოიძებნა');
    expect(getMicStartErrorMessage({ name: 'NotReadableError' })).toContain('სხვა პროგრამა');
    expect(getMicStartErrorMessage({ message: 'Custom failure' })).toBe('Custom failure');
  });
});
