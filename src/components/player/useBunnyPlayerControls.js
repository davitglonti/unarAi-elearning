import { useState, useRef, useCallback } from 'react';
import { getDefaultPlaybackSpeed } from './bunnyPlayerHelpers';

/**
 * Encapsulates native video playback controls, scrubber interaction,
 * volume/mute, speed/quality selection, fullscreen toggle, controls auto-hide,
 * and video element metadata/timeupdate handlers.
 */
export function useBunnyPlayerControls({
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
}) {
  const controlsTimeoutRef = useRef(null);

  const [bufferedTime, setBufferedTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(() => getDefaultPlaybackSpeed(activeUser));
  const [selectedQuality, setSelectedQuality] = useState('Auto');
  const [showControls, setShowControls] = useState(true);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPosition, setHoverPosition] = useState(0);
  const [pulsePlayIcon, setPulsePlayIcon] = useState(false);
  const [qualityNotice, setQualityNotice] = useState('');

  // Auto-hide controls timer
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowSettingsMenu(false);
        setSettingsPanel('main');
        setShowChaptersMenu(false);
      }, 2500);
    }
  }, [isPlaying, setShowSettingsMenu, setSettingsPanel, setShowChaptersMenu]);

  const handleMouseMove = () => {
    resetControlsTimeout();
  };

  // Toggle Play / Pause
  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch((e) => console.warn('Play error:', e));
      setIsPlaying(true);
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
      flushPendingWatchTime();
    }
    setPulsePlayIcon(true);
    setTimeout(() => setPulsePlayIcon(false), 450);
    resetControlsTimeout();
  }, [videoRef, setIsPlaying, resetControlsTimeout, flushPendingWatchTime]);

  // Seek video by delta seconds (-10s / +10s)
  const seekRelative = useCallback((seconds) => {
    flushPendingWatchTime();
    if (!videoRef.current) return;
    const newTime = Math.max(0, Math.min(videoRef.current.duration || 0, videoRef.current.currentTime + seconds));
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    resetControlsTimeout();
  }, [videoRef, setCurrentTime, resetControlsTimeout, flushPendingWatchTime]);

  // Scrub bar interaction
  const handleScrubberChange = (e) => {
    flushPendingWatchTime();
    if (!videoRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetTime = pos * duration;
    videoRef.current.currentTime = targetTime;
    setCurrentTime(targetTime);
    resetControlsTimeout();
  };

  const handleScrubberMouseMove = (e) => {
    if (!duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPosition(pos * 100);
    setHoverTime(pos * duration);
  };

  const handleScrubberMouseLeave = () => {
    setHoverTime(null);
  };

  // Volume & Mute
  const handleVolumeChange = (newVol) => {
    if (!videoRef.current) return;
    const v = Math.max(0, Math.min(1, parseFloat(newVol)));
    videoRef.current.volume = v;
    videoRef.current.muted = v === 0;
    setVolume(v);
    setIsMuted(v === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.muted = false;
      videoRef.current.volume = volume > 0 ? volume : 0.8;
      setIsMuted(false);
    } else {
      videoRef.current.muted = true;
      setIsMuted(true);
    }
  };

  // Speed change
  const handleSpeedSelect = (speed) => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = speed;
    setPlaybackSpeed(speed);
    setShowSettingsMenu(false);
    setSettingsPanel('main');
    resetControlsTimeout();
  };

  // Quality resolution change
  const handleQualitySelect = (qualityId) => {
    setSelectedQuality(qualityId);
    setShowSettingsMenu(false);
    setSettingsPanel('main');

    const savedTime = videoRef.current ? videoRef.current.currentTime : 0;
    const wasPlaying = videoRef.current ? !videoRef.current.paused : false;

    // Show temporary notice badge
    setQualityNotice(`Resolution: ${qualityId}`);
    setTimeout(() => setQualityNotice(''), 2500);

    // If stream URL contains resolution templates (like Bunny play_720p.mp4), adapt smoothly
    if (videoRef.current && finalSrc.includes('_') && finalSrc.includes('.mp4')) {
      const updatedSrc = qualityId === 'Auto'
        ? finalSrc
        : finalSrc.replace(/play_\d+p\.mp4/, `play_${qualityId}.mp4`);
      if (updatedSrc && videoRef.current.src !== updatedSrc) {
        videoRef.current.src = updatedSrc;
        videoRef.current.currentTime = savedTime;
        if (wasPlaying) {
          videoRef.current.play().catch(() => {});
        }
      }
    }

    resetControlsTimeout();
  };

  // Fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.warn('Fullscreen error:', err);
      });
    } else {
      document.exitFullscreen().catch((err) => {
        console.warn('Exit fullscreen error:', err);
      });
    }
  };

  // Video event handlers
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const t = videoRef.current.currentTime;
    currentPositionRef.current = t;
    setCurrentTime(t);
    if (onTimeUpdate) {
      onTimeUpdate(Math.floor(t));
    }

    // Update buffer progress
    if (videoRef.current.buffered.length > 0) {
      const end = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      setBufferedTime(end);
    }
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = playbackSpeed;
    const videoDuration = videoRef.current.duration || 0;
    setDuration(videoDuration);
    if (initialTime > 0) {
      const resumeAt = videoDuration > 3 && initialTime >= videoDuration - 2
        ? 0
        : Math.max(0, initialTime);
      videoRef.current.currentTime = resumeAt;
      currentPositionRef.current = resumeAt;
      setCurrentTime(resumeAt);
    }
  };

  return {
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
  };
}
