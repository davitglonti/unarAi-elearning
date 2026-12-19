import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWatchTimeTracker } from '../useWatchTimeTracker';
import { api } from '../../../services/api';

describe('useWatchTimeTracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(api.learning, 'recordWatchTime').mockResolvedValue({
      recordedSeconds: 15,
      totalWatchedSeconds: 15,
    });
    vi.spyOn(api.learning, 'completeLesson').mockResolvedValue({});
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('flushes watch time heartbeat every 15s of active playback and dispatches unarai-watch-flushed', async () => {
    const flushedSpy = vi.fn();
    window.addEventListener('unarai-watch-flushed', flushedSpy);

    const videoRef = { current: { playbackRate: 1, currentTime: 42 } };
    renderHook(() =>
      useWatchTimeTracker({
        courseId: 'c1',
        lessonId: 'l1',
        initialTime: 0,
        isPlaying: true,
        videoRef,
      })
    );

    await act(async () => {
      vi.advanceTimersByTime(14_000);
    });
    expect(api.learning.recordWatchTime).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(1_000);
      await Promise.resolve();
    });

    expect(api.learning.recordWatchTime).toHaveBeenCalledTimes(1);
    expect(api.learning.recordWatchTime).toHaveBeenCalledWith('c1', 'l1', 15, {}, 42);
    expect(flushedSpy).toHaveBeenCalledTimes(1);

    window.removeEventListener('unarai-watch-flushed', flushedSpy);
  });

  it('pauses accumulation while the browser tab is hidden', async () => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });

    const videoRef = { current: { playbackRate: 1, currentTime: 10 } };
    renderHook(() =>
      useWatchTimeTracker({
        courseId: 'c1',
        lessonId: 'l1',
        initialTime: 0,
        isPlaying: true,
        videoRef,
      })
    );

    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });
    expect(api.learning.recordWatchTime).not.toHaveBeenCalled();
  });

  it('clamps playbackRate to max 2.0x so 4x playback cannot inflate watch time beyond 2x', async () => {
    const videoRef = { current: { playbackRate: 4.0, currentTime: 30 } };
    renderHook(() =>
      useWatchTimeTracker({
        courseId: 'c1',
        lessonId: 'l1',
        initialTime: 0,
        isPlaying: true,
        videoRef,
      })
    );

    // At 2.0x clamp, 8 seconds = 16s >= 15s threshold
    await act(async () => {
      vi.advanceTimersByTime(8_000);
    });

    expect(api.learning.recordWatchTime).toHaveBeenCalledTimes(1);
    expect(api.learning.recordWatchTime).toHaveBeenCalledWith('c1', 'l1', 16, {}, 30);
  });

  it('flushes immediately on unarai-flush-watch-time for matching lessonId and ignores other lessons', async () => {
    const videoRef = { current: { playbackRate: 1, currentTime: 100 } };
    renderHook(() =>
      useWatchTimeTracker({
        courseId: 'c1',
        lessonId: 'l1',
        initialTime: 0,
        isPlaying: true,
        videoRef,
      })
    );

    await act(async () => {
      vi.advanceTimersByTime(3_000);
    });

    // Wrong lessonId -> ignored
    await act(async () => {
      window.dispatchEvent(new CustomEvent('unarai-flush-watch-time', { detail: { lessonId: 'other' } }));
    });
    expect(api.learning.recordWatchTime).not.toHaveBeenCalled();

    // Matching lessonId -> flushes 3s even though < 5s normal min
    await act(async () => {
      window.dispatchEvent(new CustomEvent('unarai-flush-watch-time', { detail: { lessonId: 'l1' } }));
    });
    expect(api.learning.recordWatchTime).toHaveBeenCalledWith('c1', 'l1', 3, {}, 100);
  });

  it('flushes pending seconds (>= 5s) when paused', async () => {
    const videoRef = { current: { playbackRate: 1, currentTime: 25 } };
    const { rerender } = renderHook(
      ({ isPlaying }) =>
        useWatchTimeTracker({
          courseId: 'c1',
          lessonId: 'l1',
          initialTime: 0,
          isPlaying,
          videoRef,
        }),
      { initialProps: { isPlaying: true } }
    );

    await act(async () => {
      vi.advanceTimersByTime(6_000);
    });
    expect(api.learning.recordWatchTime).not.toHaveBeenCalled();

    await act(async () => {
      rerender({ isPlaying: false });
    });

    expect(api.learning.recordWatchTime).toHaveBeenCalledWith('c1', 'l1', 6, { keepalive: true }, 25);
  });
});
