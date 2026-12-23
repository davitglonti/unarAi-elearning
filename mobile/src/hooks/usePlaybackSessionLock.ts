import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { api } from '@/src/api';
import { getOrCreateDeviceId } from '@/src/api/httpClient';

const DEFAULT_BLOCK_MESSAGE =
  'თქვენი ანგარიშით ვიდეო უკვე ირთვება სხვა მოწყობილობაზე ან ბრაუზერში. ერთდროულად ყურება შესაძლებელია მხოლოდ 1 მოწყობილობაზე.';

function makeMountId(): string {
  return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

interface Options {
  enabled: boolean;
  courseId?: string;
  lessonId?: string;
  onBlocked?: () => void;
}

/**
 * Single-device concurrent playback lock hook for mobile.
 * Uses the exact same backend lease endpoints as the website so web & mobile
 * mutually exclude simultaneous video playback on the same account.
 */
export function usePlaybackSessionLock({
  enabled,
  courseId,
  lessonId,
  onBlocked,
}: Options) {
  const sessionIdRef = useRef<string | null>(null);
  const mountIdRef = useRef<string>(makeMountId());
  const onBlockedRef = useRef(onBlocked);
  onBlockedRef.current = onBlocked;

  const [status, setStatus] = useState<'allowed' | 'blocked'>('allowed');
  const [message, setMessage] = useState<string>(DEFAULT_BLOCK_MESSAGE);
  const [isRetrying, setIsRetrying] = useState(false);

  const ensureSessionId = useCallback(async () => {
    if (!sessionIdRef.current) {
      const devId = await getOrCreateDeviceId().catch(() => '');
      sessionIdRef.current = devId ? `mobile_${devId}` : `mobile_${mountIdRef.current}`;
    }
    return sessionIdRef.current;
  }, []);

  const sendHeartbeat = useCallback(
    async (forceTakeover = false) => {
      if (!enabled) {
        setStatus('allowed');
        return true;
      }
      try {
        const sessionId = await ensureSessionId();
        const res = await api.learning.heartbeatPlaybackSession({
          sessionId,
          mountId: mountIdRef.current,
          courseId: courseId || null,
          lessonId: lessonId || null,
          forceTakeover,
        });
        if (res && res.allowed === false) {
          onBlockedRef.current?.();
          setMessage(res.message || DEFAULT_BLOCK_MESSAGE);
          setStatus('blocked');
          return false;
        }
        setStatus('allowed');
        return true;
      } catch {
        // Fail-open on transient offline / network errors so offline playback still works
        return true;
      }
    },
    [enabled, courseId, lessonId, ensureSessionId]
  );

  const releaseLease = useCallback(async () => {
    if (!sessionIdRef.current) return;
    try {
      await api.learning.releasePlaybackSession({
        sessionId: sessionIdRef.current,
        mountId: mountIdRef.current,
      });
    } catch {
      // ignore release errors on unmount
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setStatus('allowed');
      return;
    }

    sendHeartbeat(false);

    const intervalId = setInterval(() => {
      sendHeartbeat(false);
    }, 8000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        sendHeartbeat(false);
      }
    });

    return () => {
      clearInterval(intervalId);
      appStateSub.remove();
      releaseLease();
    };
  }, [enabled, sendHeartbeat, releaseLease]);

  const handleTakeover = useCallback(async () => {
    setIsRetrying(true);
    try {
      await sendHeartbeat(true);
    } finally {
      setIsRetrying(false);
    }
  }, [sendHeartbeat]);

  const handleRetry = useCallback(async () => {
    setIsRetrying(true);
    try {
      await sendHeartbeat(false);
    } finally {
      setIsRetrying(false);
    }
  }, [sendHeartbeat]);

  return {
    isBlocked: status === 'blocked',
    blockMessage: message,
    isRetrying,
    handleTakeover,
    handleRetry,
  };
}
