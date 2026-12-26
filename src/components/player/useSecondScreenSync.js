import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { createPlaybackSyncClient } from '../../services/playbackSyncClient';

/**
 * Connects the web/TV video player to SignalR PlaybackSyncHub so a signed-in
 * mobile device automatically acts as a full Couch Remote & Second Screen companion
 * (play/pause/scrub, speed, volume/mute, fullscreen, prev/next lesson, handoff,
 * and instant Send-Code-to-PC Copy popup).
 */
export function useSecondScreenSync({
  enabled,
  sessionId,
  videoRef,
  containerRef,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  isPlaying,
  setIsPlaying,
  duration,
  isFullscreen = false,
  onPrevLesson = null,
  onNextLesson = null,
}) {
  const clientRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [incomingSnippet, setIncomingSnippet] = useState(null);

  const metaRef = useRef({
    courseId,
    courseTitle,
    lessonId,
    lessonTitle,
    isPlaying,
    duration,
    sessionId,
    isFullscreen,
    onPrevLesson,
    onNextLesson,
  });
  metaRef.current = {
    courseId,
    courseTitle,
    lessonId,
    lessonTitle,
    isPlaying,
    duration,
    sessionId,
    isFullscreen,
    onPrevLesson,
    onNextLesson,
  };

  const dismissSnippet = useCallback(() => setIncomingSnippet(null), []);

  const publishState = useRef((overridePlaying) => {
    const m = metaRef.current;
    if (!m.sessionId || !window.localStorage.getItem('unarai_token')) return;
    const video = videoRef.current;
    const pos = Math.max(0, Math.floor(video?.currentTime || 0));
    const dur = Math.max(0, Math.floor(video?.duration || m.duration || 0));
    const playing =
      typeof overridePlaying === 'boolean'
        ? overridePlaying
        : Boolean(video ? !video.paused : m.isPlaying);
    const playbackRate = Number.isFinite(video?.playbackRate) ? video.playbackRate : 1;
    const volume = Number.isFinite(video?.volume) ? video.volume : 1;
    const isMuted = Boolean(video?.muted);

    const payload = {
      sessionId: m.sessionId,
      deviceType: 'web',
      deviceLabel: 'კომპიუტერი / ბრაუზერი',
      courseId: m.courseId || null,
      courseTitle: m.courseTitle || null,
      lessonId: m.lessonId || null,
      lessonTitle: m.lessonTitle || null,
      positionSeconds: pos,
      durationSeconds: dur,
      isPlaying: playing,
      playbackRate,
      volume,
      isMuted,
      isFullscreen: Boolean(m.isFullscreen || document.fullscreenElement),
    };

    const sentViaWs = clientRef.current?.invoke('UpdatePlaybackState', payload);
    if (!sentViaWs) {
      api.learning.syncPlaybackState(payload).catch(() => {});
    }
  });

  useEffect(() => {
    if (!enabled || !sessionId || typeof window === 'undefined') return undefined;
    const token = window.localStorage.getItem('unarai_token');
    if (!token) return undefined;

    const client = createPlaybackSyncClient({
      getToken: () => window.localStorage.getItem('unarai_token') || '',
      onConnectionChange: (ok) => setIsConnected(Boolean(ok)),
      onRemoteCommand: (cmd) => {
        const video = videoRef.current;
        if (!cmd) return;
        const mySession = metaRef.current.sessionId;
        if (cmd.senderSessionId && cmd.senderSessionId === mySession) return;
        if (cmd.targetSessionId && cmd.targetSessionId !== mySession) return;

        const action = String(cmd.command || '').toLowerCase();
        if (action === 'prevlesson') {
          metaRef.current.onPrevLesson?.();
          return;
        }
        if (action === 'nextlesson') {
          metaRef.current.onNextLesson?.();
          return;
        }
        if (action === 'fullscreen') {
          const targetEl = containerRef?.current || video;
          try {
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            } else {
              targetEl?.requestFullscreen?.().catch(() => {});
            }
          } catch {
            // browser may require direct user gesture on some platforms
          }
          window.setTimeout(() => publishState.current(), 250);
          return;
        }

        if (!video) return;
        if (action === 'play') {
          video.play().then(() => setIsPlaying?.(true)).catch(() => {});
          publishState.current(true);
        } else if (action === 'pause') {
          video.pause();
          setIsPlaying?.(false);
          publishState.current(false);
        } else if (action === 'toggle') {
          if (video.paused) {
            video.play().then(() => setIsPlaying?.(true)).catch(() => {});
            publishState.current(true);
          } else {
            video.pause();
            setIsPlaying?.(false);
            publishState.current(false);
          }
        } else if (action === 'seek' && typeof cmd.positionSeconds === 'number') {
          const maxDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : cmd.positionSeconds;
          video.currentTime = Math.max(0, Math.min(maxDur, cmd.positionSeconds));
          publishState.current();
        } else if (action === 'seekby' && typeof cmd.deltaSeconds === 'number') {
          const maxDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 999999;
          video.currentTime = Math.max(0, Math.min(maxDur, (video.currentTime || 0) + cmd.deltaSeconds));
          publishState.current();
        } else if (action === 'speed' && typeof cmd.value === 'number') {
          const clamped = Math.max(0.5, Math.min(2.5, cmd.value));
          video.playbackRate = clamped;
          publishState.current();
        } else if (action === 'volume' && typeof cmd.value === 'number') {
          const clamped = Math.max(0, Math.min(1, cmd.value));
          video.volume = clamped;
          if (clamped > 0 && video.muted) video.muted = false;
          publishState.current();
        } else if (action === 'mute') {
          video.muted = typeof cmd.flag === 'boolean' ? cmd.flag : !video.muted;
          publishState.current();
        }
      },
      onHandoffRequested: (event) => {
        const mySession = metaRef.current.sessionId;
        if (!event || !mySession) return;
        if (event.targetSessionId && event.targetSessionId !== mySession) {
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          setIsPlaying?.(false);
        }
      },
      onSnippetReceived: (snippet) => {
        if (!snippet?.text) return;
        const mySession = metaRef.current.sessionId;
        if (snippet.senderSessionId && snippet.senderSessionId === mySession) return;
        setIncomingSnippet({
          text: snippet.text,
          title: snippet.title || 'მობილურიდან გამოგზავნილი',
          sentAtUtc: snippet.sentAtUtc || new Date().toISOString(),
        });
      },
    });

    clientRef.current = client;
    client.connect();

    publishState.current();
    const interval = window.setInterval(() => {
      if (metaRef.current.isPlaying) {
        publishState.current(true);
      }
    }, 3000);

    return () => {
      window.clearInterval(interval);
      client.disconnect();
      clientRef.current = null;
      setIsConnected(false);
    };
  }, [enabled, sessionId, videoRef, containerRef, setIsPlaying]);

  useEffect(() => {
    if (!enabled || !sessionId) return;
    publishState.current(isPlaying);
  }, [enabled, sessionId, courseId, lessonId, isPlaying, isFullscreen]);

  return {
    isSecondScreenConnected: isConnected,
    incomingSnippet,
    dismissSnippet,
  };
}
