import { useState, useRef, useEffect, useCallback } from 'react';
import { api } from '../../services/api';
import {
  DEFAULT_PLAYBACK_BLOCK_MESSAGE,
  createMountId,
  getOrCreateTabSessionId,
  hasLocalAuthToken,
} from './bunnyPlayerHelpers';

/**
 * Single-device concurrent playback lock hook.
 * Acquires, heartbeats (every 8s), and releases the user's playback lease.
 */
export function usePlaybackSessionLock({ src, videoRef, courseIdRef, lessonIdRef, onBlocked }) {
  const playbackTabSessionIdRef = useRef(null);
  if (!playbackTabSessionIdRef.current) {
    playbackTabSessionIdRef.current = getOrCreateTabSessionId();
  }
  const playbackMountIdRef = useRef(createMountId());

  const [playbackLockStatus, setPlaybackLockStatus] = useState(() =>
    src && hasLocalAuthToken() ? 'checking' : 'allowed'
  );
  const [playbackBlockMessage, setPlaybackBlockMessage] = useState(
    DEFAULT_PLAYBACK_BLOCK_MESSAGE
  );
  const [isRetryingLock, setIsRetryingLock] = useState(false);

  const onBlockedRef = useRef(onBlocked);
  onBlockedRef.current = onBlocked;

  const sendPlaybackHeartbeat = useCallback(async (forceTakeover = false) => {
    if (!src || !window.localStorage.getItem('unarai_token')) {
      setPlaybackLockStatus('allowed');
      return { allowed: true };
    }
    try {
      const res = await api.learning.heartbeatPlaybackSession({
        sessionId: playbackTabSessionIdRef.current,
        mountId: playbackMountIdRef.current,
        courseId: courseIdRef.current || null,
        lessonId: lessonIdRef.current || null,
        forceTakeover,
      });
      if (res && res.allowed === false) {
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
        }
        onBlockedRef.current?.();
        setPlaybackBlockMessage(res.message || DEFAULT_PLAYBACK_BLOCK_MESSAGE);
        setPlaybackLockStatus('blocked');
        return res;
      }
      setPlaybackLockStatus('allowed');
      return res || { allowed: true };
    } catch {
      // Fail-open on transient network errors so legitimate playback is not broken
      setPlaybackLockStatus((prev) => (prev === 'checking' ? 'allowed' : prev));
      return { allowed: true };
    }
  }, [src, videoRef, courseIdRef, lessonIdRef]);

  useEffect(() => {
    if (!src || !window.localStorage.getItem('unarai_token')) {
      setPlaybackLockStatus('allowed');
      return undefined;
    }

    (async () => {
      setPlaybackLockStatus('checking');
      await sendPlaybackHeartbeat(false);
    })();

    const releaseLease = () => {
      if (!window.localStorage.getItem('unarai_token')) return;
      api.learning.releasePlaybackSession(
        {
          sessionId: playbackTabSessionIdRef.current,
          mountId: playbackMountIdRef.current,
        },
        { keepalive: true }
      ).catch(() => {});
    };

    window.addEventListener('pagehide', releaseLease);
    window.addEventListener('beforeunload', releaseLease);

    return () => {
      window.removeEventListener('pagehide', releaseLease);
      window.removeEventListener('beforeunload', releaseLease);
      releaseLease();
    };
  }, [src, sendPlaybackHeartbeat]);

  useEffect(() => {
    if (playbackLockStatus !== 'allowed' || !src || !window.localStorage.getItem('unarai_token')) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      sendPlaybackHeartbeat(false);
    }, 8000);

    return () => window.clearInterval(intervalId);
  }, [playbackLockStatus, src, sendPlaybackHeartbeat]);

  const handleRetryPlaybackLock = useCallback(async (forceTakeover = false) => {
    setIsRetryingLock(true);
    try {
      await sendPlaybackHeartbeat(forceTakeover);
    } finally {
      setIsRetryingLock(false);
    }
  }, [sendPlaybackHeartbeat]);

  return {
    playbackSessionId: playbackTabSessionIdRef.current,
    playbackLockStatus,
    playbackBlockMessage,
    isRetryingLock,
    handleRetryPlaybackLock,
  };
}
