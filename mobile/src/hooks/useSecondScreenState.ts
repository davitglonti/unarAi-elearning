import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { api } from '@/src/api';
import { getOrCreateDeviceId } from '@/src/api/httpClient';
import {
  createMobilePlaybackSyncClient,
  type PlaybackSyncClient,
} from '@/src/services/playbackSyncClient';
import type {
  PlaybackHandoffEvent,
  PlaybackRemoteCommand,
  PlaybackSyncState,
} from '@/src/types/api';

interface Options {
  enabled: boolean;
}

/**
 * Listens for active playback on another device (Web / TV / Desktop) via SignalR
 * with automatic REST polling fallback. Exposes remote playback controls and
 * 1-click Spotify Connect handoff to this phone.
 */
export function useSecondScreenState({ enabled }: Options) {
  const [remoteState, setRemoteState] = useState<PlaybackSyncState | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const clientRef = useRef<PlaybackSyncClient | null>(null);
  const mySessionIdRef = useRef<string | null>(null);

  const ensureMySessionId = useCallback(async () => {
    if (!mySessionIdRef.current) {
      const devId = await getOrCreateDeviceId().catch(() => '');
      mySessionIdRef.current = devId ? `mobile_${devId}` : `mobile_${Date.now().toString(36)}`;
    }
    return mySessionIdRef.current;
  }, []);

  const refreshState = useCallback(async () => {
    if (!enabled) return;
    try {
      const state = await api.learning.getPlaybackSyncState();
      setRemoteState(state && state.isActive ? state : null);
    } catch {
      // ignore transient offline errors
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setRemoteState(null);
      return;
    }

    ensureMySessionId();
    refreshState();

    const client = createMobilePlaybackSyncClient({
      onConnectionChange: (ok) => setWsConnected(ok),
      onStateUpdated: (state) => {
        if (state && state.isActive) {
          setRemoteState(state);
        } else {
          setRemoteState(null);
        }
      },
    });
    clientRef.current = client;
    client.connect();

    // Gentle polling fallback when WebSocket isn't connected
    const poll = setInterval(() => {
      if (!clientRef.current?.isConnected()) {
        refreshState();
      }
    }, 4500);

    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        refreshState();
      }
    });

    return () => {
      clearInterval(poll);
      appSub.remove();
      client.disconnect();
      clientRef.current = null;
      setWsConnected(false);
    };
  }, [enabled, ensureMySessionId, refreshState]);

  const sendCommand = useCallback(
    async (command: Omit<PlaybackRemoteCommand, 'senderSessionId' | 'senderDeviceType'>) => {
      const senderSessionId = await ensureMySessionId();
      const payload: PlaybackRemoteCommand = {
        ...command,
        targetSessionId: command.targetSessionId ?? remoteState?.sessionId ?? null,
        senderSessionId,
        senderDeviceType: 'mobile',
      };
      const sentWs = clientRef.current?.invoke('SendRemoteCommand', payload);
      if (!sentWs) {
        await api.learning.sendRemotePlaybackCommand(payload).catch(() => {});
      }
      // Optimistically reflect play/pause/seek in companion UI
      setRemoteState((prev) => {
        if (!prev) return prev;
        if (command.command === 'play') return { ...prev, isPlaying: true };
        if (command.command === 'pause') return { ...prev, isPlaying: false };
        if (command.command === 'toggle') return { ...prev, isPlaying: !prev.isPlaying };
        if (command.command === 'seek' && typeof command.positionSeconds === 'number') {
          return { ...prev, positionSeconds: Math.max(0, command.positionSeconds) };
        }
        if (command.command === 'seekBy' && typeof command.deltaSeconds === 'number') {
          return {
            ...prev,
            positionSeconds: Math.max(0, prev.positionSeconds + command.deltaSeconds),
          };
        }
        if (command.command === 'speed' && typeof command.value === 'number') {
          return { ...prev, playbackRate: command.value };
        }
        if (command.command === 'volume' && typeof command.value === 'number') {
          return { ...prev, volume: command.value, isMuted: command.value <= 0 };
        }
        if (command.command === 'mute') {
          return {
            ...prev,
            isMuted: typeof command.flag === 'boolean' ? command.flag : !prev.isMuted,
          };
        }
        if (command.command === 'fullscreen') {
          return { ...prev, isFullscreen: !prev.isFullscreen };
        }
        return prev;
      });
    },
    [ensureMySessionId, remoteState?.sessionId]
  );

  const sendSnippetToPc = useCallback(
    async (text: string, title?: string): Promise<boolean> => {
      const clean = text.trim();
      if (!clean) return false;
      const senderSessionId = await ensureMySessionId();
      const payload = {
        text: clean,
        title: title || 'მობილურიდან გამოგზავნილი',
        senderSessionId,
        senderDeviceType: 'mobile' as const,
        sentAtUtc: new Date().toISOString(),
      };
      const sentWs = clientRef.current?.invoke('SendSnippetToPc', payload);
      if (!sentWs) {
        try {
          await api.learning.sendSnippetToPc(payload);
        } catch {
          return false;
        }
      }
      return true;
    },
    [ensureMySessionId]
  );

  const takeoverOnMobile = useCallback(async (): Promise<PlaybackHandoffEvent | null> => {
    const targetSessionId = await ensureMySessionId();
    const payload = {
      targetSessionId,
      targetDeviceType: 'mobile' as const,
      targetDeviceLabel: 'მობილური აპი',
      courseId: remoteState?.courseId || null,
      lessonId: remoteState?.lessonId || null,
      positionSeconds: remoteState?.positionSeconds ?? 0,
    };

    try {
      const res = await api.learning.requestPlaybackHandoff(payload);
      return res;
    } catch {
      clientRef.current?.invoke('RequestHandoff', payload);
      return {
        fromSessionId: remoteState?.sessionId || '',
        targetSessionId,
        targetDeviceType: 'mobile',
        targetDeviceLabel: 'მობილური აპი',
        courseId: remoteState?.courseId || null,
        courseTitle: remoteState?.courseTitle || null,
        lessonId: remoteState?.lessonId || null,
        lessonTitle: remoteState?.lessonTitle || null,
        positionSeconds: remoteState?.positionSeconds ?? 0,
        timestampUtc: new Date().toISOString(),
      };
    }
  }, [ensureMySessionId, remoteState]);

  const isRemoteWebActive = Boolean(
    remoteState?.isActive &&
      remoteState?.deviceType !== 'mobile' &&
      remoteState?.sessionId
  );

  return {
    remoteState,
    isRemoteWebActive,
    wsConnected,
    refreshState,
    sendCommand,
    sendSnippetToPc,
    takeoverOnMobile,
  };
}
