import { useState, useRef, useEffect, useCallback } from 'react';
import { DRM_CONTEXT_MENU_NOTICE } from './bunnyPlayerHelpers';

/**
 * Handles DRM anti-piracy protections (moving watermark, context menu blocker,
 * shortcut guards, tab visibility pause), keyboard playback shortcuts,
 * fullscreen change sync, and Bunny Stream iframe postMessage events.
 */
export function useBunnyPlayerGuards({
  videoRef,
  setIsPlaying,
  setCurrentTime,
  currentPositionRef,
  setIsFullscreen,
  togglePlay,
  seekRelative,
  toggleMute,
  toggleFullscreen,
  flushPendingWatchTime,
  onTimeUpdate,
  onEnded,
}) {
  const [drmNotice, setDrmNotice] = useState('');
  const drmNoticeTimeoutRef = useRef(null);
  const [wmIndex, setWmIndex] = useState(() => Math.floor(Math.random() * 8));

  const toggleMuteRef = useRef(toggleMute);
  toggleMuteRef.current = toggleMute;

  const toggleFullscreenRef = useRef(toggleFullscreen);
  toggleFullscreenRef.current = toggleFullscreen;

  // Cycle subtle moving watermark every 18s
  useEffect(() => {
    const id = window.setInterval(() => {
      setWmIndex((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % 8);
    }, 18000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (drmNoticeTimeoutRef.current) clearTimeout(drmNoticeTimeoutRef.current);
    };
  }, []);

  const triggerDrmNotice = useCallback((msg) => {
    setDrmNotice(msg);
    if (drmNoticeTimeoutRef.current) clearTimeout(drmNoticeTimeoutRef.current);
    drmNoticeTimeoutRef.current = setTimeout(() => {
      setDrmNotice('');
    }, 3200);
  }, []);

  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    triggerDrmNotice(DRM_CONTEXT_MENU_NOTICE);
    return false;
  }, [triggerDrmNotice]);

  // Keyboard controls & Anti-Piracy Shortcut Guard
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 1. DRM Protected shortcuts: Save (Ctrl+S), View Source (Ctrl+U), Inspect (F12, Ctrl+Shift+I/J/C)
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ გვერდის და ვიდეოს შენახვა შეზღუდულია UnarAi DRM უსაფრთხოებით');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'U')) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ კოდის წყაროს ნახვა შეზღუდულია');
        return;
      }

      if (
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerDrmNotice('🛡️ დეველოპერის ხელსაწყოებით ჩამოტვირთვა დაბლოკილია');
        return;
      }

      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;

      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
        case 'j':
          e.preventDefault();
          seekRelative(-10);
          break;
        case 'ArrowRight':
        case 'l':
          e.preventDefault();
          seekRelative(10);
          break;
        case 'm':
          e.preventDefault();
          toggleMuteRef.current();
          break;
        case 'f':
          e.preventDefault();
          toggleFullscreenRef.current();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, seekRelative, triggerDrmNotice]);

  // Tab switch / Screen Recording App Background Detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        flushPendingWatchTime();
        if (videoRef.current && !videoRef.current.paused) {
          videoRef.current.pause();
          setIsPlaying(false);
          triggerDrmNotice('⏸️ ვიდეო შეჩერებულია ფანჯრის გადართვის გამო (უსაფრთხოების რეჟიმი)');
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [videoRef, setIsPlaying, triggerDrmNotice, flushPendingWatchTime]);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [setIsFullscreen]);

  // Bunny Stream Iframe postMessage Event Bridge (TSK-019)
  useEffect(() => {
    const handleBunnyMessage = (event) => {
      // Security check: strictly verify allowed origins
      const allowedOrigins = [
        'https://iframe.mediadelivery.net',
        'https://video.bunnycdn.com',
        window.location.origin,
      ];
      const isAllowedOrigin = allowedOrigins.includes(event.origin) || (event.origin && event.origin.endsWith('.b-cdn.net'));
      if (!isAllowedOrigin) return;

      let payload = event.data;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }

      if (!payload || typeof payload !== 'object') return;

      const eventType = payload.event || payload.type || payload.name;
      const eventTime = payload.currentTime ?? payload.time ?? payload.seconds;

      if (eventType === 'bunny:play' || eventType === 'play') {
        setIsPlaying(true);
      } else if (eventType === 'bunny:pause' || eventType === 'pause') {
        setIsPlaying(false);
        flushPendingWatchTime();
      } else if (eventType === 'bunny:seeking' || eventType === 'seeking' || eventType === 'bunny:seeked' || eventType === 'seeked') {
        flushPendingWatchTime();
      } else if (eventType === 'bunny:timeupdate' || eventType === 'timeupdate') {
        if (typeof eventTime === 'number') {
          const floored = Math.max(0, Math.floor(eventTime));
          if (currentPositionRef) currentPositionRef.current = floored;
          if (setCurrentTime) setCurrentTime(floored);
          if (onTimeUpdate) onTimeUpdate(floored);
        }
      } else if (eventType === 'bunny:ended' || eventType === 'ended') {
        setIsPlaying(false);
        flushPendingWatchTime();
        if (onEnded) {
          onEnded();
        }
      }
    };

    window.addEventListener('message', handleBunnyMessage);
    return () => window.removeEventListener('message', handleBunnyMessage);
  }, [setIsPlaying, setCurrentTime, currentPositionRef, onTimeUpdate, onEnded, flushPendingWatchTime]);

  return {
    drmNotice,
    wmIndex,
    triggerDrmNotice,
    handleContextMenu,
  };
}
