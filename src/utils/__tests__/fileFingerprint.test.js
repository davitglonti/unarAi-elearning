import { describe, it, expect } from 'vitest';
import { computeFastFileFingerprint } from '../fileFingerprint';

describe('computeFastFileFingerprint', () => {
  it('returns identical deterministic fingerprint for identical content and different for changed content', async () => {
    const f1 = new File(['hello-video-content-12345'], 'a.mp4', { type: 'video/mp4' });
    const f2 = new File(['hello-video-content-12345'], 'renamed.mp4', { type: 'video/mp4' });
    const f3 = new File(['different-video-content-999'], 'a.mp4', { type: 'video/mp4' });

    const h1 = await computeFastFileFingerprint(f1);
    const h2 = await computeFastFileFingerprint(f2);
    const h3 = await computeFastFileFingerprint(f3);

    expect(h1).toMatch(/^v1:\d+:/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
