import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { api, resolveAuthorizedMediaUrl, resolveBackendUrl } from '../services/api';
import { getDesktopBridge } from '../utils/desktop';
import { useSettings } from '../context/SettingsContext';
import { PlayerAiHandRaiseChat } from './player/PlayerAiHandRaiseChat';
import BunnyPlayerControlsBar from './player/BunnyPlayerControlsBar';
import {
  CHAPTER_SEGMENTS_STORAGE_KEY,
  QUALITY_OPTIONS,
  buildChapterSegments,
  buildNormalizedChapters,
  findActiveChapter,
  findHoveredSegment,
  formatPlayerTime,
  isBunnyIframeUrl,
} from './player/bunnyPlayerHelpers';
import { usePlaybackSessionLock } from './player/usePlaybackSessionLock';
import { useSecondScreenSync } from './player/useSecondScreenSync';
import { SecondScreenSnippetPopup } from './player/SecondScreenSnippetPopup';
import { useVideoConfusionTracker } from './player/useVideoConfusionTracker';
import { useWatchTimeTracker } from './player/useWatchTimeTracker';
import { useBunnyPlayerControls } from './player/useBunnyPlayerControls';
import { useBunnyPlayerGuards } from './player/useBunnyPlayerGuards';
import {
  AiProUpgradeCard,
  BunnyIframePlayer,
  EmptyVideoPlaceholder,
  NativePlayerOverlays,
  PlaybackLockOverlay,
} from './player/BunnyPlayerOverlays';

/**
 * Bunny Stream Video Player Component
 * A high-end, responsive video player matching Bunny Stream's exact aesthetic
 * with Enterprise DRM Content Protection (anti-download, context menu blocker,
 * anti-screen-recording dynamic forensic watermark, tab-blur guard).
 */
export default function BunnyPlayer({
  src,
  poster,
  title,
  moduleTitle,
  onTimeUpdate,
  onEnded,
  initialTime = 0,
  autoPlay = false,
  currentUser = null,
  seekTo = null,
  courseId = null,
  lessonId = null,
  hasAiAccess = false,
  onRequireAiPro = null,
  forcePause = false,
  chapters = [],
  onGenerateChapters = null,
  generatingChapters = false,
  onPrevLesson = null,
  onNextLesson = null,
}) {
  const { settings } = useSettings();
  const watermarkSrc = settings?.videoWatermarkUrl
    ? resolveBackendUrl(settings.videoWatermarkUrl)
    : '/assets/unarai-video-bug.png';
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const activeUser = currentUser || api.auth.getCurrentUser();

  // Core playback & UI menu state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasMediaError, setHasMediaError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const retryTimerRef = useRef(null);
  const pendingSeekRef = useRef(null);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [settingsPanel, setSettingsPanel] = useState('main'); // 'main' | 'quality' | 'speed' | 'remote'
  const [showChaptersMenu, setShowChaptersMenu] = useState(false);
  const [showChapterSegments, setShowChapterSegments] = useState(() => {
    try {
      return window.localStorage.getItem(CHAPTER_SEGMENTS_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [showAiChat, setShowAiChat] = useState(false);
  const [aiChatTimestamp, setAiChatTimestamp] = useState(0);

  // Watch Time Heartbeat Tracking (TSK-WatchTime)
  const {
    courseIdRef,
    lessonIdRef,
    currentPositionRef,
    flushPendingWatchTime,
  } = useWatchTimeTracker({ courseId, lessonId, initialTime, isPlaying, videoRef });

  // Single-device concurrent playback lock
  const handleLockBlocked = useCallback(() => setIsPlaying(false), []);
  const {
    playbackSessionId,
    playbackLockStatus,
    playbackBlockMessage,
    isRetryingLock,
    handleRetryPlaybackLock,
  } = usePlaybackSessionLock({ src, videoRef, courseIdRef, lessonIdRef, onBlocked: handleLockBlocked });

  const isBunnyIframe = isBunnyIframeUrl(src);

  const { incomingSnippet, dismissSnippet } = useSecondScreenSync({
    enabled: Boolean(src && !isBunnyIframe && playbackLockStatus === 'allowed'),
    sessionId: playbackSessionId,
    videoRef,
    containerRef,
    courseId,
    courseTitle: moduleTitle || null,
    lessonId,
    lessonTitle: title || null,
    isPlaying,
    setIsPlaying,
    duration,
    isFullscreen,
    onPrevLesson,
    onNextLesson,
  });
  const {
    heatmap: confusionHeatmap,
    activeHintHotspot,
    dismissHintHotspot,
  } = useVideoConfusionTracker({
    lessonId,
    isPlaying,
    currentTime,
    showAiChat,
    enabled: Boolean(src && !isBunnyIframe && lessonId),
  });
  const [offlineStreamUrl, setOfflineStreamUrl] = useState('');

  useEffect(() => {
    let active = true;
    const offlineApi = getDesktopBridge()?.offline;
    if (!offlineApi?.getStreamUrl || !lessonId || isBunnyIframe) {
      setOfflineStreamUrl('');
      return undefined;
    }

    const resolveOffline = () => {
      const uid = activeUser?.id || activeUser?.email || null;
      offlineApi
        .getStreamUrl(lessonId, uid)
        .then((url) => {
          if (active) setOfflineStreamUrl(url || '');
        })
        .catch(() => {
          if (active) setOfflineStreamUrl('');
        });
    };

    resolveOffline();
    window.addEventListener('unarai-offline-videos-changed', resolveOffline);
    return () => {
      active = false;
      window.removeEventListener('unarai-offline-videos-changed', resolveOffline);
    };
  }, [lessonId, isBunnyIframe]);

  const finalSrc = offlineStreamUrl || resolveAuthorizedMediaUrl(src);

  const effectiveVideoSrc = useMemo(() => {
    if (!finalSrc) return '';
    if (retryNonce === 0) return finalSrc;
    if (offlineStreamUrl || finalSrc.startsWith('blob:') || finalSrc.startsWith('data:')) {
      return finalSrc;
    }
    const separator = finalSrc.includes('?') ? '&' : '?';
    return `${finalSrc}${separator}_vr=${retryNonce}`;
  }, [finalSrc, retryNonce, offlineStreamUrl]);

  // Playback controls & video handlers
  const {
    showControls,
    setShowControls,
    bufferedTime,
    volume,
    isMuted,
    playbackSpeed,
    selectedQuality,
    hoverTime,
    hoverPosition,
    pulsePlayIcon,
    qualityNotice,
    resetControlsTimeout,
    handleMouseMove,
    togglePlay,
    seekRelative,
    handleScrubberChange,
    handleScrubberMouseMove,
    handleScrubberMouseLeave,
    handleVolumeChange,
    toggleMute,
    handleSpeedSelect,
    handleQualitySelect,
    toggleFullscreen,
    handleTimeUpdate,
    handleLoadedMetadata,
  } = useBunnyPlayerControls({
    containerRef,
    videoRef,
    finalSrc,
    initialTime,
    activeUser,
    isPlaying,
    setIsPlaying,
    setCurrentTime,
    duration,
    setDuration,
    setShowSettingsMenu,
    setSettingsPanel,
    setShowChaptersMenu,
    currentPositionRef,
    flushPendingWatchTime,
    onTimeUpdate,
  });

  // DRM guards, watermark cycling, keyboard shortcuts, visibility pause, iframe postMessage bridge
  const { drmNotice, wmIndex, handleContextMenu } = useBunnyPlayerGuards({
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
  });

  // Desktop native integration (Global media shortcuts + Always-on-Top Mini-Player)
  const desktopBridge = getDesktopBridge();
  const isDesktopApp = Boolean(desktopBridge?.isDesktop);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);

  const handleToggleMiniPlayer = useCallback(() => {
    if (!desktopBridge?.media?.toggleMiniPlayer) return;
    desktopBridge.media.toggleMiniPlayer().then((next) => setIsMiniPlayer(Boolean(next))).catch(() => {});
  }, [desktopBridge]);

  useEffect(() => {
    if (!isDesktopApp || !desktopBridge?.media) return;
    desktopBridge.media.getMiniPlayer?.().then((val) => setIsMiniPlayer(Boolean(val))).catch(() => {});
    const offCmd = desktopBridge.media.onCommand?.((command) => {
      if (command === 'toggle-play') togglePlay();
      else if (command === 'seek-backward') seekRelative(-10);
      else if (command === 'seek-forward') seekRelative(10);
    });
    const offMini = desktopBridge.media.onMiniPlayerChanged?.((val) => setIsMiniPlayer(Boolean(val)));
    return () => {
      offCmd?.();
      offMini?.();
    };
  }, [isDesktopApp, desktopBridge, togglePlay, seekRelative]);

  useEffect(() => {
    if (forcePause && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
      flushPendingWatchTime();
    }
  }, [forcePause, flushPendingWatchTime]);

  useEffect(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    pendingSeekRef.current = null;
    setRetryCount(0);
    setRetryNonce(0);
    setHasMediaError(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    return () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [finalSrc]);

  useEffect(() => {
    if (seekTo && typeof seekTo.seconds === 'number' && videoRef.current && finalSrc) {
      flushPendingWatchTime();
      const target = Math.max(0, seekTo.seconds);
      if (videoRef.current.readyState >= 1) {
        pendingSeekRef.current = null;
        videoRef.current.currentTime = target;
        setCurrentTime(target);
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        pendingSeekRef.current = target;
        setCurrentTime(target);
      }
    }
  }, [seekTo, finalSrc, flushPendingWatchTime]);

  useEffect(() => {
    setShowAiChat(false);
    setAiChatTimestamp(0);
    setShowChaptersMenu(false);
    setShowSettingsMenu(false);
    setSettingsPanel('main');
  }, [lessonId]);

  const handleToggleChapterSegments = useCallback(() => {
    if (!hasAiAccess) return;
    setShowChapterSegments((prev) => {
      const next = !prev;
      if (!next) setShowChaptersMenu(false);
      try {
        window.localStorage.setItem(CHAPTER_SEGMENTS_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
    resetControlsTimeout();
  }, [hasAiAccess, resetControlsTimeout]);

  const effectiveShowChapterSegments = Boolean(hasAiAccess && showChapterSegments);

  const captureCurrentVideoSecond = useCallback(() => {
    const sec = Math.max(0, Math.floor(videoRef.current?.currentTime ?? currentTime ?? 0));
    setAiChatTimestamp(sec);
    return sec;
  }, [currentTime]);

  const handleToggleAiHandRaise = useCallback(() => {
    setShowSettingsMenu(false);
    setSettingsPanel('main');
    setShowChaptersMenu(false);
    setShowAiChat((prev) => {
      if (prev) return false;
      captureCurrentVideoSecond();
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
        flushPendingWatchTime();
      }
      return true;
    });
  }, [captureCurrentVideoSecond, flushPendingWatchTime]);

  const handleRetryMedia = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const savedTime = videoRef.current?.currentTime || currentPositionRef.current || 0;
    if (savedTime > 0) {
      pendingSeekRef.current = savedTime;
    }
    setHasMediaError(false);
    setRetryCount(0);
    setIsBuffering(true);
    setRetryNonce((n) => n + 1);
  }, [currentPositionRef]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedTime / duration) * 100 : 0;

  const normalizedChapters = useMemo(() => buildNormalizedChapters(chapters, duration), [chapters, duration]);
  const chapterSegments = useMemo(() => buildChapterSegments(normalizedChapters, duration, title), [normalizedChapters, duration, title]);
  const activeChapter = useMemo(() => findActiveChapter(normalizedChapters, currentTime), [normalizedChapters, currentTime]);
  const hoveredSegment = useMemo(() => findHoveredSegment(hoverTime, chapterSegments), [hoverTime, chapterSegments]);

  const handleSeekToChapterSeconds = useCallback((targetSeconds) => {
    flushPendingWatchTime();
    if (!videoRef.current) return;
    if (videoRef.current.readyState >= 1) {
      const maxDur = duration || videoRef.current.duration || targetSeconds;
      const bounded = Math.max(0, Math.min(maxDur, targetSeconds));
      pendingSeekRef.current = null;
      videoRef.current.currentTime = bounded;
      setCurrentTime(bounded);
    } else {
      const bounded = Math.max(0, targetSeconds);
      pendingSeekRef.current = bounded;
      setCurrentTime(bounded);
    }
    setShowChaptersMenu(false);
    resetControlsTimeout();
  }, [duration, flushPendingWatchTime, resetControlsTimeout]);

  // Concurrent playback guard: checking or blocked by another active device/tab
  if (playbackLockStatus === 'checking' || playbackLockStatus === 'blocked') {
    return (
      <PlaybackLockOverlay
        status={playbackLockStatus}
        message={playbackBlockMessage}
        isRetrying={isRetryingLock}
        onRetry={handleRetryPlaybackLock}
      />
    );
  }

  // Case 1: Official Bunny Stream Embed Iframe
  if (isBunnyIframe) {
    return (
      <BunnyIframePlayer
        src={src}
        title={title}
        watermarkSrc={watermarkSrc}
        siteName={settings?.siteName}
        activeUser={activeUser}
        wmIndex={wmIndex}
        showAiChat={showAiChat}
        hasAiAccess={hasAiAccess}
        onToggleAiHandRaise={handleToggleAiHandRaise}
        onCloseAiChat={() => setShowAiChat(false)}
        onRequireAiPro={onRequireAiPro}
        courseId={courseId}
        lessonId={lessonId}
        aiChatTimestamp={aiChatTimestamp}
        onRefreshTimestamp={captureCurrentVideoSecond}
        formatTime={formatPlayerTime}
      />
    );
  }

  // Case 2: Empty / unuploaded lecture video placeholder
  if (!finalSrc) {
    return <EmptyVideoPlaceholder title={title} />;
  }

  // Case 3: Bunny-styled Modern Streaming Player
  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onContextMenu={handleContextMenu}
      onDragStart={(e) => { e.preventDefault(); return false; }}
      className="relative w-full h-full bg-black rounded-[24px] overflow-hidden shadow-2xl border border-slate-800 select-none group font-poppins"
      style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
    >
      <video
        ref={videoRef}
        src={effectiveVideoSrc}
        poster={poster}
        playsInline
        disablePictureInPicture
        preload="auto"
        controlsList="nodownload nofullscreen noplaybackrate"
        onContextMenu={handleContextMenu}
        onDragStart={(e) => { e.preventDefault(); return false; }}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => setIsPlaying(true)}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => {
          handleLoadedMetadata();
          setRetryCount(0);
          setHasMediaError(false);
          if (pendingSeekRef.current !== null && videoRef.current) {
            const target = pendingSeekRef.current;
            pendingSeekRef.current = null;
            const maxDur = Number.isFinite(videoRef.current.duration) && videoRef.current.duration > 0
              ? videoRef.current.duration
              : target;
            const bounded = Math.max(0, Math.min(maxDur, target));
            try {
              videoRef.current.currentTime = bounded;
              setCurrentTime(bounded);
            } catch {}
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => { setIsBuffering(false); setHasMediaError(false); setRetryCount(0); setIsPlaying(true); }}
        onPause={() => { setIsPlaying(false); flushPendingWatchTime(); }}
        onSeeking={() => { flushPendingWatchTime(); }}
        onError={() => {
          const mediaErrorCode = videoRef.current?.error?.code;
          // Ignore MEDIA_ERR_ABORTED (code 1), commonly fired during fast lesson/source switches or seeks
          if (mediaErrorCode === 1) return;

          flushPendingWatchTime();

          if (retryCount < 2) {
            const savedTime = videoRef.current?.currentTime || currentPositionRef.current || 0;
            if (savedTime > 0) {
              pendingSeekRef.current = savedTime;
            }
            const delayMs = retryCount === 0 ? 500 : 1500;
            setIsBuffering(true);
            setRetryCount((c) => c + 1);
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            retryTimerRef.current = setTimeout(() => {
              retryTimerRef.current = null;
              setRetryNonce((n) => n + 1);
            }, delayMs);
            return;
          }

          setIsBuffering(false);
          setIsPlaying(false);
          setHasMediaError(true);
        }}
        onEnded={() => {
          setIsPlaying(false);
          flushPendingWatchTime();
          if (onEnded) onEnded();
        }}
        className="w-full h-full object-contain cursor-pointer pointer-events-auto"
        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
      />

      <NativePlayerOverlays
        hasMediaError={hasMediaError}
        onRetryMedia={handleRetryMedia}
        handleContextMenu={handleContextMenu}
        activeUser={activeUser}
        wmIndex={wmIndex}
        drmNotice={drmNotice}
        watermarkSrc={watermarkSrc}
        siteName={settings?.siteName}
        showControls={showControls}
        moduleTitle={moduleTitle}
        qualityNotice={qualityNotice}
        isBuffering={isBuffering}
        isPlaying={isPlaying}
        togglePlay={togglePlay}
        pulsePlayIcon={pulsePlayIcon}
      />

      {!hasAiAccess && showAiChat ? (
        <AiProUpgradeCard
          variant="native"
          onClose={() => setShowAiChat(false)}
          onRequireAiPro={onRequireAiPro}
        />
      ) : (
        <PlayerAiHandRaiseChat
          isOpen={showAiChat}
          onClose={() => setShowAiChat(false)}
          courseId={courseId}
          lessonId={lessonId}
          lessonTitle={title}
          timestampSeconds={aiChatTimestamp}
          onRefreshTimestamp={captureCurrentVideoSecond}
          formatTime={formatPlayerTime}
        />
      )}

      <SecondScreenSnippetPopup
        snippet={incomingSnippet}
        onDismiss={dismissSnippet}
      />

      {activeHintHotspot && !showAiChat && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#130B2D]/92 backdrop-blur-md border border-amber-400/45 shadow-xl text-xs text-white max-w-[92%]">
          <span className="truncate font-semibold">
            💡 რთული მომენტი · {formatPlayerTime(activeHintHotspot.bucketStartSec)}
          </span>
          <button
            type="button"
            onClick={() => {
              dismissHintHotspot();
              handleToggleAiHandRaise();
            }}
            className="px-2.5 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-[11px] shrink-0 cursor-pointer transition-colors"
          >
            AI მინიშნება
          </button>
          <button
            type="button"
            onClick={dismissHintHotspot}
            className="text-white/60 hover:text-white text-xs font-bold px-1 cursor-pointer"
            aria-label="დახურვა"
          >
            ✕
          </button>
        </div>
      )}

      <BunnyPlayerControlsBar
        showControls={showControls}
        isPlaying={isPlaying}
        showAiChat={showAiChat}
        showChaptersMenu={showChaptersMenu}
        setShowChaptersMenu={setShowChaptersMenu}
        showSettingsMenu={showSettingsMenu}
        setShowSettingsMenu={setShowSettingsMenu}
        settingsPanel={settingsPanel}
        setSettingsPanel={setSettingsPanel}
        hasMediaError={hasMediaError}
        handleScrubberChange={handleScrubberChange}
        handleScrubberMouseMove={handleScrubberMouseMove}
        handleScrubberMouseLeave={handleScrubberMouseLeave}
        effectiveShowChapterSegments={effectiveShowChapterSegments}
        chapterSegments={chapterSegments}
        duration={duration}
        bufferedTime={bufferedTime}
        currentTime={currentTime}
        hoveredSegment={hoveredSegment}
        progressPercent={progressPercent}
        bufferedPercent={bufferedPercent}
        hoverTime={hoverTime}
        hoverPosition={hoverPosition}
        formatTime={formatPlayerTime}
        togglePlay={togglePlay}
        seekRelative={seekRelative}
        toggleMute={toggleMute}
        isMuted={isMuted}
        volume={volume}
        handleVolumeChange={handleVolumeChange}
        normalizedChapters={normalizedChapters}
        activeChapter={activeChapter}
        resetControlsTimeout={resetControlsTimeout}
        handleSeekToChapterSeconds={handleSeekToChapterSeconds}
        onGenerateChapters={onGenerateChapters}
        generatingChapters={generatingChapters}
        handleToggleAiHandRaise={handleToggleAiHandRaise}
        hasAiAccess={hasAiAccess}
        selectedQuality={selectedQuality}
        playbackSpeed={playbackSpeed}
        showChapterSegments={showChapterSegments}
        handleToggleChapterSegments={handleToggleChapterSegments}
        onRequireAiPro={onRequireAiPro}
        qualityOptions={QUALITY_OPTIONS}
        handleQualitySelect={handleQualitySelect}
        handleSpeedSelect={handleSpeedSelect}
        toggleFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        confusionHeatmap={confusionHeatmap}
        isDesktopApp={isDesktopApp}
        isMiniPlayer={isMiniPlayer}
        onToggleMiniPlayer={handleToggleMiniPlayer}
      />
    </div>
  );
}
