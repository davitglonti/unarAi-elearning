import { api } from '@/src/api';
import type { ConfusionEventItem } from '@/src/types/api';

const BUCKET_SEC = 10;
const MIN_SMART_PAUSE_MS = 3000;
const MAX_SMART_PAUSE_MS = 90000;
const MAX_PER_BUCKET = 2;

export function toConfusionBucket(seconds: number): number {
  return Math.max(0, Math.floor((Number(seconds) || 0) / BUCKET_SEC) * BUCKET_SEC);
}

/**
 * Smart Video Confusion Heatmap tracker for mobile player.
 * Distinguishes real confusion pauses (3s–90s while app is active in foreground)
 * from normal background/call interruptions and batches 10s events.
 */
export class MobileConfusionTracker {
  private lessonId: string;
  private pending = new Map<number, ConfusionEventItem>();
  private caps = new Map<number, { rewind: number; pause: number; ai: number }>();
  private pauseMeta: { atMs: number; bucket: number; wentBackground: boolean } | null = null;

  constructor(lessonId: string) {
    this.lessonId = lessonId;
  }

  private record(sec: number, kind: 'rewind' | 'pause' | 'ai') {
    const bucket = toConfusionBucket(sec);
    const cap = this.caps.get(bucket) || { rewind: 0, pause: 0, ai: 0 };
    if (cap[kind] >= MAX_PER_BUCKET) return;
    cap[kind] += 1;
    this.caps.set(bucket, cap);

    const item = this.pending.get(bucket) || {
      bucketStartSec: bucket,
      rewindCount: 0,
      pauseCount: 0,
      aiAskCount: 0,
    };
    if (kind === 'rewind') item.rewindCount += 1;
    else if (kind === 'pause') item.pauseCount += 1;
    else item.aiAskCount += 1;
    this.pending.set(bucket, item);
  }

  onPause(sec: number, isBackground: boolean) {
    this.pauseMeta = {
      atMs: Date.now(),
      bucket: toConfusionBucket(sec),
      wentBackground: isBackground,
    };
  }

  onAppBackground() {
    if (this.pauseMeta) {
      this.pauseMeta.wentBackground = true;
    }
    void this.flush();
  }

  onResume() {
    if (!this.pauseMeta) return;
    const { atMs, bucket, wentBackground } = this.pauseMeta;
    const elapsed = Date.now() - atMs;
    this.pauseMeta = null;
    if (!wentBackground && elapsed >= MIN_SMART_PAUSE_MS && elapsed <= MAX_SMART_PAUSE_MS) {
      this.record(bucket, 'pause');
    }
  }

  onRewind(targetSec: number) {
    this.record(targetSec, 'rewind');
  }

  onAiOpen(sec: number) {
    this.record(sec, 'ai');
  }

  async flush(): Promise<void> {
    if (this.pending.size === 0 || !this.lessonId) return;
    const events = Array.from(this.pending.values());
    this.pending.clear();
    try {
      await api.learning.recordConfusionEvents(this.lessonId, events);
    } catch {
      // silent telemetry failure
    }
  }
}
