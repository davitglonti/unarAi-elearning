import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { createPlaybackSyncClient } from '../../services/playbackSyncClient';

/**
 * Connects the web/TV video player to SignalR PlaybackSyncHub so a signed-in
 * mobile device automatically acts as a Second Screen companion (remote control,
 * synced timestamp notes, AI Mentor, and 1-click handoff).
 */
export function useSecondScreenSync({
  enabled,
  sessionId,
  videoRef,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  isPlaying,
  setIsPlaying,
  duration,
}) {
  const clientRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);

  const metaRef = useRef({ courseId, courseTitle, lessonId, lessonTitle, isPlaying, duration, sessionId });
  metaRef.current = { courseId, courseTitle, lessonId, lessonTitle, isPlaying, duration, sessionId };

  const publishState = useRef((overridePlaying) => {
    const m = metaRef.current;
    if (!m.sessionId || !window.localStorage.getItem('unarai_token')) return;
    const pos = Math.max(0, Math.floor(videoRef.current?.currentTime || 0));
    const dur = Math.max(0, Math.floor(videoRef.current?.duration || m.duration || 0));
    const playing =
      typeof overridePlaying === 'boolean'
        ? overridePlaying
        : Boolean(videoRef.current ? !videoRef.current.paused : m.isPlaying);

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
        if (!cmd || !video) return;
        const mySession = metaRef.current.sessionId;
        if (cmd.senderSessionId && cmd.senderSessionId === mySession) return;
        if (cmd.targetSessionId && cmd.targetSessionId !== mySession) return;

        const action = String(cmd.command || '').toLowerCase();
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
        }
      },
      onHandoffRequested: (event) => {
        const mySession = metaRef.current.sessionId;
        if (!event || !mySession) return;
        // If another device took over playback, pause the web video cleanly
        if (event.targetSessionId && event.targetSessionId !== mySession) {
          if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
          }
          setIsPlaying?.(false);
        }
      },
    });

    clientRef.current = client;
    client.connect();

    // Push initial state immediately, then every 3s while playing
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
  }, [enabled, sessionId, videoRef, setIsPlaying]);

  // Publish instantly whenever lesson or play/pause state changes
  useEffect(() => {
    if (!enabled || !sessionId) return;
    publishState.current(isPlaying);
  }, [enabled, sessionId, courseId, lessonId, isPlaying]);

  return { isSecondScreenConnected: isConnected };
}
