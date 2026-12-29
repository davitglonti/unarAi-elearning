import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useVideoPlayer, VideoView } from 'expo-video';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { WebView } from 'react-native-webview';
import {
  BookOpenCheck,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Crown,
  Download,
  Hand,
  Headphones,
  HelpCircle,
  Layers,
  ListVideo,
  Lock,
  Maximize,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  Settings,
  Settings2,
  SlidersHorizontal,
  StickyNote,
  Users,
  WifiOff,
  X,
} from 'lucide-react-native';

import { api } from '@/src/api';
import {
  API_ORIGIN,
  getOrCreateDeviceId,
  resolveBackendUrl,
} from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';
import { usePlaybackSessionLock } from '@/src/hooks/usePlaybackSessionLock';
import { playSound } from '@/src/services/sounds';
import {
  canDownloadLessonVideo,
  formatBytes,
  isOfflineLeaseExpired,
} from '@/src/services/offlineDownloads';
import { getBackgroundAudioEnabled } from '@/src/services/preferences';
import { FlashcardsTab } from '@/src/components/player/FlashcardsTab';
import { CommuteAudioOverlay } from '@/src/components/player/CommuteAudioOverlay';
import { NotesQaTab } from '@/src/components/player/NotesQaTab';
import {
  PlayerAiHandRaiseModal,
  formatPlayerClock,
} from '@/src/components/player/PlayerAiHandRaiseModal';
import { QuizTab } from '@/src/components/player/QuizTab';
import { StudyMaterialsTab } from '@/src/components/player/StudyMaterialsTab';
import { UnarFox } from '@/src/components/UnarFox';
import { colors } from '@/src/theme/colors';
import type { AiChatMessage, LessonLearn } from '@/src/types/api';
import {
  findActiveTimestampIndex,
  parseTimestampToSeconds,
} from '@/src/utils/timestamps';

type PlayerTab = 'lessons' | 'quiz' | 'study' | 'flashcards' | 'notes' | 'ai';

import {
  QUALITY_OPTIONS,
  SPEEDS,
  applyVideoQualityUrl,
  isEmbedVideoUrl,
  normalizeEmbedUrl,
  setLandscapeOrientation,
  type QualityOption,
} from '@/src/components/player/playerVideoUtils';

function EmbedVideoBox({
  url,
  courseId,
  lessonId,
  lessonTitle,
  durationMinutes,
  onOpenAiExplain,
}: {
  url: string;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  durationMinutes: number;
  onOpenAiExplain: () => void;
}) {
  const embedUrl = useMemo(() => normalizeEmbedUrl(url), [url]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsAiOpen, setFsAiOpen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    setLandscapeOrientation(isFullscreen);
    return () => {
      if (isFullscreen) setLandscapeOrientation(false);
    };
  }, [isFullscreen]);

  useEffect(() => {
    if (!hasInteracted) return;
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        api.learning.recordWatchTime(courseId, lessonId, 15).catch(() => {});
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [courseId, lessonId, hasInteracted]);

  const renderWebContent = () =>
    Platform.OS === 'web' ? (
      <View style={styles.video}>
        {React.createElement('iframe', {
          src: embedUrl,
          style: { width: '100%', height: '100%', border: 0 },
          allow:
            'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture',
          allowFullScreen: true,
        })}
      </View>
    ) : (
      <WebView
        source={{
          uri: embedUrl,
          headers: {
            Referer: API_ORIGIN ? `${API_ORIGIN}/` : 'https://unarai.com/',
          },
        }}
        style={styles.video}
        javaScriptEnabled
        domStorageEnabled
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        originWhitelist={['*']}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.webLoading}>
            <ActivityIndicator size="large" color={colors.violet} />
          </View>
        )}
      />
    );

  const renderEmbedOverlay = (fullscreenMode: boolean) => (
    <View
      style={[
        styles.embedBottomOverlay,
        fullscreenMode && { bottom: 18, left: 18, right: 18 },
      ]}
      pointerEvents="box-none"
    >
      {durationMinutes > 0 ? (
        <View style={styles.floatingDurationPill}>
          <Clock size={11} color="#6FFBBE" />
          <Text style={styles.floatingDurationText}>{durationMinutes} წთ</Text>
        </View>
      ) : (
        <View />
      )}

      <View style={styles.controlsRight}>
        <Pressable
          onPress={() => {
            if (isFullscreen) {
              setFsAiOpen((prev) => !prev);
            } else {
              onOpenAiExplain();
            }
          }}
          style={styles.aiExplainWrap}
        >
          <LinearGradient
            colors={['rgba(124,58,237,0.95)', 'rgba(82,24,229,0.95)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.aiExplainBtn}
          >
            <Hand size={12} color="#FFFFFF" />
            <Text style={styles.aiExplainText}>AI ახსნა</Text>
          </LinearGradient>
        </Pressable>

        <Pressable
          style={styles.fsBtn}
          onPress={() => setIsFullscreen((prev) => !prev)}
          hitSlop={6}
        >
          {fullscreenMode ? (
            <Minimize2 size={15} color="#FFFFFF" />
          ) : (
            <Maximize size={15} color="#FFFFFF" />
          )}
        </Pressable>
      </View>
    </View>
  );

  return (
    <>
      <View
        style={styles.videoWrap}
        onTouchStart={() => {
          if (!hasInteracted) setHasInteracted(true);
        }}
      >
        {!isFullscreen && renderWebContent()}
        {!isFullscreen && (
          <View pointerEvents="none" style={styles.videoWatermarkWrap}>
            <Image
              source={require('@/assets/images/unarai-video-bug.png')}
              style={styles.videoWatermark}
              resizeMode="contain"
            />
          </View>
        )}
        {!isFullscreen && renderEmbedOverlay(false)}
      </View>

      <Modal
        visible={isFullscreen}
        animationType="fade"
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
        onRequestClose={() => setIsFullscreen(false)}
      >
        <StatusBar hidden={isFullscreen} />
        <View style={styles.fullscreenRoot}>
          {renderWebContent()}
          <View pointerEvents="none" style={[styles.videoWatermarkWrap, styles.videoWatermarkWrapFs]}>
            <Image
              source={require('@/assets/images/unarai-video-bug.png')}
              style={[styles.videoWatermark, styles.videoWatermarkFs]}
              resizeMode="contain"
            />
          </View>
          {renderEmbedOverlay(true)}
          <PlayerAiHandRaiseModal
            inlineOverlay
            visible={fsAiOpen}
            onClose={() => setFsAiOpen(false)}
            courseId={courseId}
            lessonId={lessonId}
            lessonTitle={lessonTitle}
            timestampSeconds={0}
          />
        </View>
      </Modal>
    </>
  );
}

function NativeLessonVideoBox({
  videoUrl,
  courseId,
  courseTitle,
  lessonId,
  lessonTitle,
  artworkUrl,
  initialPositionSeconds,
  fallbackDurationMinutes,
  defaultPlaybackSpeed = 1,
  authHeaders,
  isOffline,
  backgroundAudioEnabled = true,
  forcePause = false,
  seekRequest = null,
  chapterMarkers = [],
  activeChapterTitle,
  onOpenChapters,
  onTimeTick,
  onOpenAiExplain,
}: {
  videoUrl: string;
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  artworkUrl?: string;
  initialPositionSeconds: number;
  fallbackDurationMinutes: number;
  defaultPlaybackSpeed?: number;
  authHeaders?: Record<string, string>;
  isOffline?: boolean;
  backgroundAudioEnabled?: boolean;
  forcePause?: boolean;
  seekRequest?: { seconds: number; nonce: number } | null;
  chapterMarkers?: number[];
  activeChapterTitle?: string | null;
  onOpenChapters?: () => void;
  onTimeTick: (seconds: number) => void;
  onOpenAiExplain: (pausedAtSeconds: number) => void;
}) {
  const initialSpeedIdx = useMemo(() => {
    const idx = SPEEDS.findIndex((s) => Math.abs(s - defaultPlaybackSpeed) < 0.01);
    return idx >= 0 ? idx : 0;
  }, [defaultPlaybackSpeed]);

  const [quality, setQuality] = useState<QualityOption>('Auto');
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [chaptersEnabled, setChaptersEnabled] = useState(true);
  const [settingsSubmenu, setSettingsSubmenu] = useState<'main' | 'quality' | 'speed'>('main');
  const [fsAiOpen, setFsAiOpen] = useState(false);
  const [fsAiTs, setFsAiTs] = useState(0);
  const [showCommuteMode, setShowCommuteMode] = useState(false);
  const resumePosRef = useRef(initialPositionSeconds || 0);

  const effectiveVideoUrl = useMemo(
    () => (isOffline ? videoUrl : applyVideoQualityUrl(videoUrl, quality)),
    [videoUrl, quality, isOffline]
  );

  const resolvedArtwork = useMemo(() => {
    const url = artworkUrl ? resolveBackendUrl(artworkUrl) : '';
    return url && /^https?:\/\//i.test(url) ? url : undefined;
  }, [artworkUrl]);

  const videoViewRef = useRef<VideoView>(null);
  const source = useMemo(() => {
    return {
      uri: effectiveVideoUrl,
      ...(authHeaders && Object.keys(authHeaders).length > 0 ? { headers: authHeaders } : {}),
      metadata: {
        title: lessonTitle || 'UnarAi ლექცია',
        artist: courseTitle || 'UnarAi',
        ...(resolvedArtwork ? { artwork: resolvedArtwork } : {}),
      },
    };
  }, [effectiveVideoUrl, authHeaders, lessonTitle, courseTitle, resolvedArtwork]);

  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    p.playbackRate = SPEEDS[initialSpeedIdx];
    p.staysActiveInBackground = backgroundAudioEnabled;
    p.showNowPlayingNotification = false;
    if (resumePosRef.current > 0) {
      p.currentTime = resumePosRef.current;
    }
  });

  const [nowSec, setNowSec] = useState(initialPositionSeconds || 0);
  const [durSec, setDurSec] = useState(Math.max(0, (fallbackDurationMinutes || 0) * 60));
  const [isPlaying, setIsPlaying] = useState(false);

  // Jump immediately when a chapter/key moment timestamp is tapped
  useEffect(() => {
    if (!seekRequest) return;
    const target =
      durSec > 0
        ? Math.max(0, Math.min(durSec, seekRequest.seconds))
        : Math.max(0, seekRequest.seconds);
    try {
      player.currentTime = target;
      if (!forcePause) {
        player.play();
      }
    } catch {
      // ignore if player is not yet ready
    }
    setNowSec(target);
    onTimeTick(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekRequest?.nonce]);

  useEffect(() => {
    player.staysActiveInBackground = backgroundAudioEnabled;
    // Show Android/iOS media notification ONLY while actively playing so it never sticks at --:-- when paused or idle
    player.showNowPlayingNotification = backgroundAudioEnabled && isPlaying;
  }, [player, backgroundAudioEnabled, isPlaying]);

  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying: nextPlaying }) => {
      setIsPlaying(nextPlaying);
      if (!nextPlaying) {
        try {
          player.showNowPlayingNotification = false;
        } catch {
          // ignore
        }
      }
    });
    return () => {
      sub.remove();
    };
  }, [player]);
  const [speedIdx, setSpeedIdx] = useState(initialSpeedIdx);
  const [showOverlay, setShowOverlay] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [barWidth, setBarWidth] = useState(1);
  const lastHeartbeatRef = useRef(0);
  const bgSessionRef = useRef<{ startedAtMs: number; startPosSec: number } | null>(null);
  const pendingBgSecRef = useRef(0);
  const lastBgPosSecRef = useRef(0);
  const bgFlushInFlightRef = useRef(false);
  const appStateRef = useRef(AppState.currentState);
  const speedIdxRef = useRef(speedIdx);
  const bgEnabledRef = useRef(backgroundAudioEnabled);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    speedIdxRef.current = speedIdx;
  }, [speedIdx]);

  useEffect(() => {
    bgEnabledRef.current = backgroundAudioEnabled;
  }, [backgroundAudioEnabled]);

  const queryClient = useQueryClient();

  const finalizeActiveBgSegment = useCallback((curPosSec: number) => {
    const session = bgSessionRef.current;
    bgSessionRef.current = null;
    if (!session) return;

    const wallElapsedSec = (Date.now() - session.startedAtMs) / 1000;
    const rawPosDeltaSec = curPosSec - session.startPosSec;
    const activeRate = SPEEDS[speedIdxRef.current] || 1;
    // Only credit background audio when playback position actually advanced (never count paused time)
    if (wallElapsedSec < 1 || rawPosDeltaSec < 1) return;

    const maxAllowedByWall = wallElapsedSec * Math.max(activeRate, 1) + 2;
    const segmentSec = Math.min(rawPosDeltaSec, maxAllowedByWall);
    if (segmentSec < 1) return;

    pendingBgSecRef.current += segmentSec;
    lastBgPosSecRef.current = Math.max(lastBgPosSecRef.current, curPosSec);
  }, []);

  const flushBackgroundAudio = useCallback(
    (curPosSec: number) => {
      finalizeActiveBgSegment(curPosSec);
      if (bgFlushInFlightRef.current) return;

      const toSend = Math.min(1800, Math.round(pendingBgSecRef.current));
      if (toSend < 1) return;

      pendingBgSecRef.current = Math.max(0, pendingBgSecRef.current - toSend);
      bgFlushInFlightRef.current = true;
      lastHeartbeatRef.current = Date.now();
      const posToReport = Math.floor(Math.max(curPosSec, lastBgPosSecRef.current));

      api.learning
        .recordWatchTime(courseId, lessonId, toSend, posToReport, true)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['student-watch-stats'] });
        })
        .catch(() => {
          // Restore seconds on transient network failure so the next resume/heartbeat retries them
          pendingBgSecRef.current += toSend;
        })
        .finally(() => {
          bgFlushInFlightRef.current = false;
        });
    },
    [courseId, lessonId, queryClient, finalizeActiveBgSegment]
  );

  const flushBackgroundAudioRef = useRef(flushBackgroundAudio);
  useEffect(() => {
    flushBackgroundAudioRef.current = flushBackgroundAudio;
  }, [flushBackgroundAudio]);

  const finalizeActiveBgSegmentRef = useRef(finalizeActiveBgSegment);
  useEffect(() => {
    finalizeActiveBgSegmentRef.current = finalizeActiveBgSegment;
  }, [finalizeActiveBgSegment]);

  useEffect(() => {
    const sub = player.addListener('playingChange', ({ isPlaying: nextPlaying }) => {
      const cur =
        typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
          ? player.currentTime
          : 0;
      if (appStateRef.current !== 'active') {
        if (nextPlaying) {
          if (!bgSessionRef.current && bgEnabledRef.current) {
            bgSessionRef.current = { startedAtMs: Date.now(), startPosSec: cur };
          }
        } else if (bgSessionRef.current) {
          // Preserve exact listened seconds on pause without firing fragile background HTTP calls
          finalizeActiveBgSegmentRef.current(cur);
        }
      }
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prevState = appStateRef.current;
      appStateRef.current = nextState;

      const cur =
        typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
          ? player.currentTime
          : 0;

      const wasActive = prevState === 'active';
      const isNowActive = nextState === 'active';

      if (wasActive && !isNowActive) {
        if (player.playing && bgEnabledRef.current && !bgSessionRef.current) {
          bgSessionRef.current = { startedAtMs: Date.now(), startPosSec: cur };
        }
      } else if (!wasActive && isNowActive) {
        flushBackgroundAudioRef.current(cur);
      }
    });

    return () => {
      sub.remove();
    };
  }, [player]);

  const scheduleAutoHide = useCallback((playing: boolean) => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (!playing) return;
    hideTimerRef.current = setTimeout(() => {
      setShowOverlay(false);
    }, 3500);
  }, []);

  useEffect(() => {
    if (forcePause) {
      try {
        player.pause();
      } catch {
        // ignore
      }
      setIsPlaying(false);
    }
  }, [forcePause, player]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      if (bgSessionRef.current || pendingBgSecRef.current >= 1) {
        const cur =
          typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
            ? player.currentTime
            : 0;
        flushBackgroundAudioRef.current(cur);
      }
      try {
        player.pause();
        player.showNowPlayingNotification = false;
        player.staysActiveInBackground = false;
      } catch {
        // ignore if player is already released
      }
    };
  }, [player]);

  useEffect(() => {
    const interval = setInterval(() => {
      const exactCur =
        typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
          ? player.currentTime
          : 0;
      const cur = Math.floor(exactCur);
      const dur =
        typeof player.duration === 'number' && Number.isFinite(player.duration) && player.duration > 0
          ? Math.floor(player.duration)
          : Math.max(0, (fallbackDurationMinutes || 0) * 60);

      setNowSec(cur);
      if (dur > 0) setDurSec(dur);
      setIsPlaying(Boolean(player.playing));
      onTimeTick(cur);

      const isBgAudio = AppState.currentState !== 'active';
      if (isBgAudio) {
        // Start tracking if playback began in background; flush only on resume/pause/unmount (never drop 14s ticks in Doze)
        if (player.playing && !bgSessionRef.current && backgroundAudioEnabled) {
          bgSessionRef.current = { startedAtMs: Date.now(), startPosSec: exactCur };
        }
        return;
      }

      // Foreground: retry any pending background audio seconds first
      if (pendingBgSecRef.current >= 1 && !bgFlushInFlightRef.current) {
        flushBackgroundAudioRef.current(exactCur);
        return;
      }

      if (player.playing) {
        const now = Date.now();
        if (now - lastHeartbeatRef.current >= 14_000) {
          lastHeartbeatRef.current = now;
          api.learning
            .recordWatchTime(courseId, lessonId, 15, cur, false)
            .catch(() => {});
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [player, courseId, lessonId, fallbackDurationMinutes, onTimeTick, backgroundAudioEnabled]);

  const [surfaceWidth, setSurfaceWidth] = useState(320);
  const [seekHint, setSeekHint] = useState<{ side: 'left' | 'right'; sec: number } | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' } | null>(null);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      if (seekHintTimerRef.current) clearTimeout(seekHintTimerRef.current);
    };
  }, []);

  const handleToggleOverlay = () => {
    const next = !showOverlay;
    setShowOverlay(next);
    if (next && isPlaying) {
      scheduleAutoHide(true);
    }
  };

  const handleVideoSurfacePress = (locationX: number) => {
    const now = Date.now();
    const width = surfaceWidth > 0 ? surfaceWidth : 320;
    const side: 'left' | 'right' = locationX < width / 2 ? 'left' : 'right';
    const prev = lastTapRef.current;

    if (prev && prev.side === side && now - prev.time < 280) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = null;
      const delta = side === 'right' ? 10 : -10;
      handleSeekBy(delta);
      setSeekHint((curr) => ({
        side,
        sec: curr && curr.side === side ? curr.sec + 10 : 10,
      }));
      if (seekHintTimerRef.current) clearTimeout(seekHintTimerRef.current);
      seekHintTimerRef.current = setTimeout(() => setSeekHint(null), 650);
      return;
    }

    lastTapRef.current = { time: now, side };
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      handleToggleOverlay();
      lastTapRef.current = null;
    }, 240);
  };

  const handleTogglePlay = () => {
    if (player.playing) {
      player.pause();
      setIsPlaying(false);
      setShowOverlay(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    } else {
      player.play();
      setIsPlaying(true);
      scheduleAutoHide(true);
    }
  };

  const handleSeekBy = (delta: number) => {
    const next = Math.max(0, Math.min(durSec || 99999, (player.currentTime || 0) + delta));
    player.currentTime = next;
    setNowSec(Math.floor(next));
    scheduleAutoHide(isPlaying);
  };

  const handleSeekBarPress = (locationX: number) => {
    if (durSec <= 0 || barWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / barWidth));
    const target = Math.floor(ratio * durSec);
    player.currentTime = target;
    setNowSec(target);
    scheduleAutoHide(isPlaying);
  };

  const handleSelectSpeed = (nextIdx: number) => {
    setSpeedIdx(nextIdx);
    player.playbackRate = SPEEDS[nextIdx];
    setSettingsSubmenu('main');
    setShowQualityMenu(false);
    scheduleAutoHide(isPlaying);
  };

  useEffect(() => {
    setLandscapeOrientation(isFullscreen);
    return () => {
      if (isFullscreen) setLandscapeOrientation(false);
    };
  }, [isFullscreen]);

  const handleToggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
    setShowOverlay(true);
  };

  const handleAiHandRaise = () => {
    const pausedSec =
      typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
        ? Math.floor(player.currentTime)
        : nowSec;
    if (player.playing) {
      player.pause();
      setIsPlaying(false);
    }
    setShowOverlay(true);
    if (isFullscreen) {
      setFsAiTs(pausedSec);
      setFsAiOpen(true);
      return;
    }
    onOpenAiExplain(pausedSec);
  };

  const handleSelectQuality = (q: QualityOption) => {
    const cur =
      typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
        ? Math.floor(player.currentTime)
        : nowSec;
    resumePosRef.current = cur;
    setQuality(q);
    setShowQualityMenu(false);
    scheduleAutoHide(isPlaying);
  };

  const onBarLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width || 1);
  };

  const pct = durSec > 0 ? Math.min(100, Math.max(0, (nowSec / durSec) * 100)) : 0;

  const renderOverlay = (fullscreenMode: boolean) => (
    <Pressable
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSurfaceWidth(e.nativeEvent.layout.width || 320)}
      onPress={(e) => handleVideoSurfacePress(e.nativeEvent.locationX)}
    >
      {seekHint && (
        <View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              top: '36%',
              zIndex: 20,
              backgroundColor: 'rgba(11,7,25,0.82)',
              borderWidth: 1,
              borderColor: 'rgba(111,251,190,0.4)',
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            },
            seekHint.side === 'left' ? { left: 26 } : { right: 26 },
          ]}
        >
          {seekHint.side === 'left' ? (
            <RotateCcw size={16} color="#6FFBBE" />
          ) : (
            <RotateCw size={16} color="#6FFBBE" />
          )}
          <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }}>
            {seekHint.side === 'left' ? `-${seekHint.sec} წმ` : `+${seekHint.sec} წმ`}
          </Text>
        </View>
      )}
      {showOverlay && (
        <View
          style={[
            styles.overlayRoot,
            fullscreenMode && { paddingTop: 28, paddingBottom: 16, paddingHorizontal: 10 },
          ]}
          pointerEvents="box-none"
        >
          {/* Top row (offline badge when playing from local encrypted storage) */}
          <View style={styles.overlayTopRow}>
            {isOffline && (
              <View style={styles.offlineBadge}>
                <WifiOff size={11} color="#6FFBBE" />
                <Text style={styles.offlineBadgeText}>ოფლაინ</Text>
              </View>
            )}
          </View>

          {/* Center inside video: -10s / Play-Pause / +10s */}
          <View style={styles.overlayCenterRow}>
            <Pressable
              style={styles.centerSeekBtn}
              onPress={() => handleSeekBy(-10)}
              hitSlop={8}
            >
              <RotateCcw size={20} color="#FFFFFF" />
              <Text style={styles.seekBadgeText}>10</Text>
            </Pressable>

            <Pressable
              style={styles.centerPlayBtn}
              onPress={handleTogglePlay}
              hitSlop={8}
            >
              {isPlaying ? (
                <Pause size={26} color="#0B0719" fill="#0B0719" />
              ) : (
                <Play
                  size={26}
                  color="#0B0719"
                  fill="#0B0719"
                  style={{ marginLeft: 3 }}
                />
              )}
            </Pressable>

            <Pressable
              style={styles.centerSeekBtn}
              onPress={() => handleSeekBy(10)}
              hitSlop={8}
            >
              <RotateCw size={20} color="#FFFFFF" />
              <Text style={styles.seekBadgeText}>10</Text>
            </Pressable>
          </View>

          {/* Bottom inside video: Seekable Progress Bar + Time + AI Explain + Speed + Fullscreen */}
          <LinearGradient
            colors={['transparent', 'rgba(11,7,25,0.9)']}
            style={styles.overlayBottom}
          >
            <Pressable
              style={styles.seekTouchArea}
              onLayout={onBarLayout}
              onPress={(e) => handleSeekBarPress(e.nativeEvent.locationX)}
            >
              {chaptersEnabled && durSec > 0 && chapterMarkers.length > 1 ? (
                <View style={styles.segmentedTrackRow}>
                  {(() => {
                    const sorted = Array.from(
                      new Set([
                        0,
                        ...chapterMarkers.filter((s) => s > 0 && s < durSec),
                        durSec,
                      ])
                    ).sort((a, b) => a - b);
                    const segs: { start: number; end: number }[] = [];
                    for (let i = 0; i < sorted.length - 1; i++) {
                      if (sorted[i + 1] > sorted[i]) {
                        segs.push({ start: sorted[i], end: sorted[i + 1] });
                      }
                    }
                    return segs.map((seg, sIdx) => {
                      const len = seg.end - seg.start;
                      const segPct =
                        nowSec >= seg.end
                          ? 100
                          : nowSec <= seg.start
                            ? 0
                            : ((nowSec - seg.start) / len) * 100;
                      return (
                        <View
                          key={`seg-${sIdx}`}
                          style={[styles.seekSegment, { flex: Math.max(0.5, len) }]}
                        >
                          <LinearGradient
                            colors={['#00C896', '#7C3AED']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[styles.seekFill, { width: `${segPct}%` }]}
                          />
                        </View>
                      );
                    });
                  })()}
                  <View style={[styles.seekThumb, { left: `${pct}%` }]} />
                </View>
              ) : (
                <View style={styles.seekTrack}>
                  <LinearGradient
                    colors={['#00C896', '#7C3AED']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.seekFill, { width: `${pct}%` }]}
                  />
                  {chaptersEnabled &&
                    durSec > 0 &&
                    chapterMarkers.map((sec, mIdx) => {
                      const markerPct = Math.max(0, Math.min(100, (sec / durSec) * 100));
                      return (
                        <View
                          key={`cm-${mIdx}-${sec}`}
                          style={[
                            styles.chapterDot,
                            { left: `${markerPct}%` },
                          ]}
                        />
                      );
                    })}
                  <View style={[styles.seekThumb, { left: `${pct}%` }]} />
                </View>
              )}
            </Pressable>

            <View style={styles.bottomControlsRow}>
              <View style={styles.leftControlsGroup}>
                <Text style={styles.timeText}>
                  {formatPlayerClock(nowSec)} /{' '}
                  {durSec > 0 ? formatPlayerClock(durSec) : '--:--'}
                </Text>
                {activeChapterTitle && onOpenChapters ? (
                  <Pressable
                    onPress={onOpenChapters}
                    style={styles.inlineChapterBtn}
                    hitSlop={6}
                  >
                    <Text style={styles.inlineChapterDot}>•</Text>
                    <Text style={styles.inlineChapterText} numberOfLines={1}>
                      {activeChapterTitle}
                    </Text>
                    <ChevronRight size={12} color="rgba(255,255,255,0.72)" />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.controlsRight}>
                <Pressable onPress={handleAiHandRaise} style={styles.aiExplainWrap}>
                  <LinearGradient
                    colors={['rgba(124,58,237,0.95)', 'rgba(82,24,229,0.95)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.aiExplainBtn}
                  >
                    <Hand size={12} color="#FFFFFF" />
                    <Text style={styles.aiExplainText}>AI ახსნა</Text>
                  </LinearGradient>
                </Pressable>

                <Pressable
                  style={[
                    styles.gearBtn,
                    showCommuteMode && styles.gearBtnActive,
                  ]}
                  onPress={() => {
                    setShowQualityMenu(false);
                    setShowCommuteMode(true);
                  }}
                  hitSlop={6}
                  accessibilityLabel="გზის აუდიო რეჟიმი"
                >
                  <Headphones
                    size={15}
                    color={showCommuteMode ? '#0B0719' : '#6FFBBE'}
                  />
                </Pressable>

                <Pressable
                  style={[
                    styles.gearBtn,
                    showQualityMenu && styles.gearBtnActive,
                  ]}
                  onPress={() => {
                    setSettingsSubmenu('main');
                    setShowQualityMenu((prev) => !prev);
                  }}
                  hitSlop={6}
                >
                  <Settings
                    size={15}
                    color={showQualityMenu ? '#0B0719' : '#FFFFFF'}
                  />
                </Pressable>

                <Pressable
                  style={styles.fsBtn}
                  onPress={handleToggleFullscreen}
                  hitSlop={6}
                >
                  {fullscreenMode ? (
                    <Minimize2 size={15} color="#FFFFFF" />
                  ) : (
                    <Maximize size={15} color="#FFFFFF" />
                  )}
                </Pressable>
              </View>
            </View>
          </LinearGradient>
          {showQualityMenu && (
            <View style={styles.qualityMenu}>
              {settingsSubmenu === 'main' && (
                <>
                  <View style={styles.settingsHeaderRow}>
                    <Text style={styles.qualityMenuTitle}>ვიდეოს პარამეტრები</Text>
                    <Text style={styles.settingsMetaText}>
                      {(isOffline ? 'HD' : quality).toUpperCase()} • {SPEEDS[speedIdx]}X
                    </Text>
                  </View>

                  <View style={styles.settingsDivider} />

                  <View style={styles.settingsRow}>
                    <View style={styles.settingsRowLeft}>
                      <SlidersHorizontal size={14} color="#C4B5FD" />
                      <Text style={styles.settingsRowLabel}>თავებად დაყოფა</Text>
                    </View>
                    <Switch
                      value={chaptersEnabled}
                      onValueChange={(v) => setChaptersEnabled(v)}
                      trackColor={{ false: 'rgba(255,255,255,0.2)', true: '#7C3AED' }}
                      thumbColor="#FFFFFF"
                      style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
                    />
                  </View>

                  <Pressable
                    style={styles.settingsRow}
                    onPress={() => setSettingsSubmenu('quality')}
                  >
                    <View style={styles.settingsRowLeft}>
                      <Settings2 size={14} color="#A78BFA" />
                      <Text style={styles.settingsRowLabel}>ხარისხი</Text>
                    </View>
                    <View style={styles.settingsRowRight}>
                      <Text style={styles.settingsRowValue}>
                        {(isOffline ? 'HD' : quality).toUpperCase()}
                      </Text>
                      <ChevronRight size={14} color="rgba(255,255,255,0.6)" />
                    </View>
                  </Pressable>

                  <Pressable
                    style={styles.settingsRow}
                    onPress={() => setSettingsSubmenu('speed')}
                  >
                    <View style={styles.settingsRowLeft}>
                      <Clock size={14} color="#A78BFA" />
                      <Text style={styles.settingsRowLabel}>სიჩქარე</Text>
                    </View>
                    <View style={styles.settingsRowRight}>
                      <Text style={styles.settingsRowValue}>
                        {SPEEDS[speedIdx] === 1 ? '1x (ჩვეულ.)' : `${SPEEDS[speedIdx]}x`}
                      </Text>
                      <ChevronRight size={14} color="rgba(255,255,255,0.6)" />
                    </View>
                  </Pressable>
                </>
              )}

              {settingsSubmenu === 'quality' && (
                <>
                  <Pressable
                    style={styles.settingsBackRow}
                    onPress={() => setSettingsSubmenu('main')}
                  >
                    <Text style={styles.qualityMenuTitle}>‹ ვიდეოს ხარისხი</Text>
                  </Pressable>
                  {(isOffline ? (['Auto'] as const) : QUALITY_OPTIONS).map((q) => {
                    const active = quality === q;
                    return (
                      <Pressable
                        key={q}
                        style={[
                          styles.qualityMenuItem,
                          active && styles.qualityMenuItemActive,
                        ]}
                        onPress={() => {
                          setSettingsSubmenu('main');
                          handleSelectQuality(q);
                        }}
                      >
                        <Text
                          style={[
                            styles.qualityMenuText,
                            active && { color: '#6FFBBE', fontWeight: '800' },
                          ]}
                        >
                          {isOffline
                            ? 'ოფლაინ HD'
                            : q === 'Auto'
                              ? 'Auto (სტანდარტული)'
                              : q}
                        </Text>
                      </Pressable>
                    );
                  })}
                </>
              )}

              {settingsSubmenu === 'speed' && (
                <>
                  <Pressable
                    style={styles.settingsBackRow}
                    onPress={() => setSettingsSubmenu('main')}
                  >
                    <Text style={styles.qualityMenuTitle}>‹ დაკვრის სიჩქარე</Text>
                  </Pressable>
                  {SPEEDS.map((s, sIdx) => {
                    const active = speedIdx === sIdx;
                    return (
                      <Pressable
                        key={`spd-${s}`}
                        style={[
                          styles.qualityMenuItem,
                          active && styles.qualityMenuItemActive,
                        ]}
                        onPress={() => handleSelectSpeed(sIdx)}
                      >
                        <Text
                          style={[
                            styles.qualityMenuText,
                            active && { color: '#6FFBBE', fontWeight: '800' },
                          ]}
                        >
                          {s === 1 ? '1x (ჩვეულ.)' : `${s}x`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </>
              )}
            </View>
          )}
        </View>
      )}
    </Pressable>
  );

  return (
    <>
      <View style={styles.videoWrap}>
        {!isFullscreen && (
          <VideoView
            ref={videoViewRef}
            style={styles.video}
            player={player}
            allowsPictureInPicture
            nativeControls={false}
            contentFit="contain"
          />
        )}
        {!isFullscreen && (
          <View pointerEvents="none" style={styles.videoWatermarkWrap}>
            <Image
              source={require('@/assets/images/unarai-video-bug.png')}
              style={styles.videoWatermark}
              resizeMode="contain"
            />
          </View>
        )}
        {!isFullscreen && renderOverlay(false)}
      </View>
      <CommuteAudioOverlay
        visible={showCommuteMode}
        onClose={() => setShowCommuteMode(false)}
        courseTitle={courseTitle || 'UnarAi კურსი'}
        lessonTitle={lessonTitle || 'ლექცია'}
        isPlaying={isPlaying}
        playbackSpeed={SPEEDS[speedIdx] || 1}
        onTogglePlay={handleTogglePlay}
        onSeekRelative={handleSeekBy}
        onSelectSpeed={(speed) => {
          const idx = SPEEDS.indexOf(speed);
          if (idx >= 0) handleSelectSpeed(idx);
        }}
        onSleepPause={() => {
          try {
            player.pause();
          } catch {
            // ignore
          }
          setIsPlaying(false);
        }}
      />

      {/* Custom Fullscreen Modal keeping Time, Seek Bar, Speed & AI Explain visible */}
      <Modal
        visible={isFullscreen}
        animationType="fade"
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']}
        onRequestClose={() => setIsFullscreen(false)}
      >
        <StatusBar hidden={isFullscreen} />
        <View style={styles.fullscreenRoot}>
          <VideoView
            style={styles.fullscreenVideo}
            player={player}
            allowsPictureInPicture
            nativeControls={false}
            contentFit="contain"
          />
          <View pointerEvents="none" style={[styles.videoWatermarkWrap, styles.videoWatermarkWrapFs]}>
            <Image
              source={require('@/assets/images/unarai-video-bug.png')}
              style={[styles.videoWatermark, styles.videoWatermarkFs]}
              resizeMode="contain"
            />
          </View>
          {renderOverlay(true)}
          <PlayerAiHandRaiseModal
            inlineOverlay
            visible={fsAiOpen}
            onClose={() => setFsAiOpen(false)}
            courseId={courseId}
            lessonId={lessonId}
            lessonTitle={lessonTitle}
            timestampSeconds={fsAiTs}
          />
        </View>
      </Modal>
    </>
  );
}

export default function CoursePlayerScreen() {
  usePreventScreenCapture();

  const { courseId, title, lessonId: initialLessonId, thumbnailUrl: paramThumbnailUrl, resumeAt } = useLocalSearchParams<{
    courseId: string;
    title?: string;
    lessonId?: string;
    thumbnailUrl?: string;
    resumeAt?: string;
  }>();
  const handoffResumeSec = useMemo(() => {
    const n = Number(resumeAt);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }, [resumeAt]);
  const router = useRouter();
  const { token, user } = useAuth();
  const { palette, isDark } = useTheme();
  const {
    downloads,
    activeProgress,
    bulkDownloadingCourseId,
    getDownload,
    getLocalVideoUri,
    downloadLesson,
    downloadCourse,
    cancelCourseDownload,
    cancelDownload,
    removeDownload,
    removeCourseDownloads,
  } = useDownloads();
  const queryClient = useQueryClient();

  const [deviceId, setDeviceId] = useState<string>('');
  const [backgroundAudioEnabled, setBackgroundAudioEnabled] = useState(true);
  const [creatingParty, setCreatingParty] = useState(false);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(
    initialLessonId || null
  );
  const [activeTab, setActiveTab] = useState<PlayerTab>('lessons');
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [aiModalTimestamp, setAiModalTimestamp] = useState(0);
  const [isExamActive, setIsExamActive] = useState(false);
  const [proDownloadSheetOpen, setProDownloadSheetOpen] = useState(false);
  const hasProAccess = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);
  const [aiInput, setAiInput] = useState('');
  const [aiHistory, setAiHistory] = useState<AiChatMessage[]>([]);

  useEffect(() => {
    getOrCreateDeviceId().then(setDeviceId).catch(() => {});
    getBackgroundAudioEnabled().then(setBackgroundAudioEnabled).catch(() => {});
  }, []);

  const contentQuery = useQuery({
    queryKey: ['course-learn', courseId],
    queryFn: () => api.learning.getContent(courseId),
    enabled: Boolean(courseId),
  });

  const allLessons = useMemo<LessonLearn[]>(() => {
    return (contentQuery.data?.sections || []).flatMap((s) => s.lessons || []);
  }, [contentQuery.data]);

  const isOpenAccessCourse = Boolean(contentQuery.data?.isOpenAccess ?? false);
  const isAdmin = user?.role === 'Admin';

  const completedLessonIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of allLessons) {
      if (l.isCompleted) set.add(l.id);
    }
    return set;
  }, [allLessons]);

  const isSectionUnlocked = useCallback(
    (sectionIndex: number): boolean => {
      if (isAdmin || isOpenAccessCourse) return true;
      if (sectionIndex <= 0) return true;

      const sections = contentQuery.data?.sections || [];
      for (let i = 0; i < sectionIndex; i++) {
        const prevSec = sections[i];
        if (!prevSec || !prevSec.lessons || prevSec.lessons.length === 0) continue;

        const allPrevDone = prevSec.lessons.every((l) => completedLessonIds.has(l.id));
        if (!allPrevDone) return false;

        const quizLessons = prevSec.lessons.filter(
          (l) => l.lessonType === 'Quiz' || l.hasQuiz
        );
        for (const ql of quizLessons) {
          if (!completedLessonIds.has(ql.id) && !ql.isQuizPassed) {
            return false;
          }
        }
      }
      return true;
    },
    [isAdmin, isOpenAccessCourse, contentQuery.data?.sections, completedLessonIds]
  );

  const isLessonUnlocked = useCallback(
    (lessonId: string): boolean => {
      const target = allLessons.find((l) => l.id === lessonId);
      if (target?.isFreePreview) return true;
      if (isAdmin) return true;
      // Non-enrolled users only receive videoUrl for free preview lessons from the API
      if (target && !target.videoUrl && !target.hasQuiz && target.lessonType === 'Video') {
        return false;
      }
      if (isOpenAccessCourse) return true;
      const sections = contentQuery.data?.sections || [];
      const secIdx = sections.findIndex((s) =>
        s.lessons?.some((l) => l.id === lessonId)
      );
      if (secIdx > 0 && !isSectionUnlocked(secIdx)) {
        return false;
      }

      const idx = allLessons.findIndex((l) => l.id === lessonId);
      if (idx <= 0) return true;
      const prevLesson = allLessons[idx - 1];
      return completedLessonIds.has(prevLesson?.id);
    },
    [
      isAdmin,
      isOpenAccessCourse,
      contentQuery.data?.sections,
      isSectionUnlocked,
      allLessons,
      completedLessonIds,
    ]
  );

  const activeLesson = useMemo<LessonLearn | null>(() => {
    if (!allLessons.length) return null;
    if (selectedLessonId) {
      const found = allLessons.find((l) => l.id === selectedLessonId);
      if (found && isLessonUnlocked(found.id)) return found;
    }
    return allLessons.find((l) => !l.isCompleted) || allLessons[0];
  }, [allLessons, selectedLessonId, isLessonUnlocked]);

  const [chaptersSheetOpen, setChaptersSheetOpen] = useState(false);
  const [momentsExpanded, setMomentsExpanded] = useState(true);
  const [seekRequest, setSeekRequest] = useState<{ seconds: number; nonce: number } | null>(null);

  // Fetch lesson key timestamps once so chapter bar & seek dots appear even before opening Study tab
  const lessonChaptersQuery = useQuery({
    queryKey: ['lesson-key-timestamps', activeLesson?.id],
    queryFn: () => api.ai.getLessonAnalysis(activeLesson!.id),
    enabled: Boolean(activeLesson?.id),
    staleTime: 5 * 60 * 1000,
    retry: 0,
  });

  const parsedChapters = useMemo(() => {
    const raw = lessonChaptersQuery.data?.keyTimestamps || [];
    return raw
      .map((ts) => ({
        timestamp: ts.timestamp,
        title: ts.title,
        note: ts.note,
        seconds: parseTimestampToSeconds(ts.timestamp),
      }))
      .filter((ts): ts is { timestamp: string; title: string; note: string | undefined; seconds: number } => ts.seconds !== null);
  }, [lessonChaptersQuery.data?.keyTimestamps]);

  const chapterMarkers = useMemo(
    () => parsedChapters.map((c) => c.seconds),
    [parsedChapters]
  );

  const activeChapterIdx = useMemo(
    () => findActiveTimestampIndex(parsedChapters, currentSeconds),
    [parsedChapters, currentSeconds]
  );

  const activeChapter =
    activeChapterIdx >= 0 ? parsedChapters[activeChapterIdx] : parsedChapters[0] || null;

  const handleSeekToTimestamp = useCallback((seconds: number) => {
    const safe = Math.max(0, Math.floor(seconds));
    playSound('tap');
    setSeekRequest({ seconds: safe, nonce: Date.now() });
    setCurrentSeconds(safe);
    setChaptersSheetOpen(false);
  }, []);

  const completeMutation = useMutation({
    mutationFn: (lesson: LessonLearn) =>
      api.learning.completeLesson(
        lesson.id,
        currentSeconds || lesson.lastWatchedPositionSeconds || 0,
        !lesson.isCompleted
      ),
    onSuccess: (_, lesson) => {
      if (!lesson.isCompleted) {
        playSound('complete');
      }
      queryClient.invalidateQueries({ queryKey: ['course-learn', courseId] });
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
    },
    onError: (err) => {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'სტატუსის განახლება ვერ მოხერხდა.'
      );
    },
  });

  const aiMutation = useMutation({
    mutationFn: async (message: string) => {
      const nextHistory: AiChatMessage[] = [
        ...aiHistory,
        { role: 'user', content: message },
      ];
      setAiHistory(nextHistory);
      const res = await api.ai.chat(
        courseId,
        activeLesson?.id || null,
        message,
        nextHistory.slice(-8)
      );
      const reply =
        res.reply || res.answer || res.message || 'პასუხი ვერ მოიძებნა.';
      setAiHistory((prev) => [...prev, { role: 'assistant', content: reply }]);
    },
    onError: (err) => {
      const msg =
        err instanceof Error ? err.message : 'AI მენტორთან კავშირი ვერ მოხერხდა.';
      setAiHistory((prev) => [...prev, { role: 'assistant', content: msg }]);
    },
  });

  const handleSendAi = () => {
    const trimmed = aiInput.trim();
    if (!trimmed || aiMutation.isPending) return;
    setAiInput('');
    aiMutation.mutate(trimmed);
  };

  const handleOpenAiExplain = useCallback(
    (pausedSec?: number) => {
      setAiModalTimestamp(typeof pausedSec === 'number' ? pausedSec : currentSeconds);
      setAiModalVisible(true);
    },
    [currentSeconds]
  );

  const resolvedVideoUrl = activeLesson?.videoUrl
    ? resolveBackendUrl(activeLesson.videoUrl)
    : '';
  const activeLocalUri = activeLesson ? getLocalVideoUri(activeLesson.id) : null;
  const activeDownloadedRecord = activeLesson ? getDownload(activeLesson.id) : undefined;
  const activeDownloadPct =
    activeLesson && typeof activeProgress[activeLesson.id] === 'number'
      ? Math.round(activeProgress[activeLesson.id] * 100)
      : null;
  const canDownloadActive = Boolean(
    activeLesson && canDownloadLessonVideo(activeLesson.videoUrl)
  );
  const isEmbed = !activeLocalUri && isEmbedVideoUrl(resolvedVideoUrl);
  const playbackLock = usePlaybackSessionLock({
    enabled: Boolean(activeLesson && resolvedVideoUrl && !activeLocalUri && token),
    courseId,
    lessonId: activeLesson?.id,
  });

  const contentErrStatus = (contentQuery.error as { status?: number } | null)?.status;
  const isAccessRevoked = contentErrStatus === 401 || contentErrStatus === 403;

  // If the server explicitly revoked access (401/403, e.g. expired PRO), wipe this course's offline files immediately
  useEffect(() => {
    if (isAccessRevoked && courseId) {
      removeCourseDownloads(courseId).catch(() => {});
    }
  }, [isAccessRevoked, courseId, removeCourseDownloads]);

  const courseOfflineDownloads = useMemo(
    () =>
      isAccessRevoked
        ? []
        : downloads.filter((d) => d.courseId === courseId && !isOfflineLeaseExpired(d)),
    [downloads, courseId, isAccessRevoked]
  );

  const activeOfflineFallback = useMemo(() => {
    if (!courseOfflineDownloads.length) return null;
    if (selectedLessonId) {
      const match = courseOfflineDownloads.find((d) => d.lessonId === selectedLessonId);
      if (match) return match;
    }
    return courseOfflineDownloads[0];
  }, [courseOfflineDownloads, selectedLessonId]);

  const handleDownloadAction = useCallback(
    (lesson: LessonLearn) => {
      const existing = getDownload(lesson.id);
      if (existing) {
        appAlert(
          'ოფლაინ ვიდეოს წაშლა',
          `წავშალოთ „${lesson.title}“ (${formatBytes(existing.sizeBytes)}) ტელეფონის მეხსიერებიდან?`,
          [
            { text: 'გაუქმება', style: 'cancel' },
            {
              text: 'წაშლა',
              style: 'destructive',
              onPress: () => {
                removeDownload(lesson.id).catch(() => {});
              },
            },
          ]
        );
        return;
      }

      if (typeof activeProgress[lesson.id] === 'number') {
        cancelDownload(lesson.id).catch(() => {});
        return;
      }

      if (!hasProAccess) {
        setProDownloadSheetOpen(true);
        return;
      }

      if (!lesson.videoUrl) return;
      downloadLesson({
        lessonId: lesson.id,
        courseId,
        courseTitle: contentQuery.data?.title || title || 'კურსი',
        lessonTitle: lesson.title,
        durationMinutes: lesson.durationMinutes || 0,
        videoUrl: lesson.videoUrl,
        contentText: lesson.contentText ?? null,
        resources: Array.isArray(lesson.resources)
          ? lesson.resources.map((r) => ({
              title: r.title || 'რესურსი',
              url: r.url || '',
              type: r.type,
            }))
          : [],
      }).catch((err) => {
        appAlert(
          'ჩამოტვირთვა ვერ მოხერხდა',
          err instanceof Error ? err.message : 'სცადე თავიდან.'
        );
      });
    },
    [
      getDownload,
      removeDownload,
      activeProgress,
      cancelDownload,
      downloadLesson,
      courseId,
      contentQuery.data?.title,
      title,
    ]
  );

  const nativeAuthHeaders = useMemo<Record<string, string> | undefined>(() => {
    if (activeLocalUri) return undefined;
    if (!resolvedVideoUrl || !API_ORIGIN) return undefined;
    if (!resolvedVideoUrl.startsWith(API_ORIGIN)) return undefined;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (deviceId) headers['X-Device-Id'] = deviceId;
    return headers;
  }, [activeLocalUri, resolvedVideoUrl, token, deviceId]);

  const tabs: { key: PlayerTab; label: string; icon: React.ReactNode }[] = [
    {
      key: 'lessons',
      label: 'ლექციები',
      icon: (
        <ListVideo
          size={15}
          color={activeTab === 'lessons' ? palette.violet : palette.textSecondary}
        />
      ),
    },
    {
      key: 'quiz',
      label: 'ტესტი',
      icon: (
        <HelpCircle
          size={15}
          color={activeTab === 'quiz' ? palette.violet : palette.textSecondary}
        />
      ),
    },
    {
      key: 'study',
      label: 'კონსპექტი',
      icon: (
        <BookOpenCheck
          size={15}
          color={activeTab === 'study' ? palette.violet : palette.textSecondary}
        />
      ),
    },
    {
      key: 'flashcards',
      label: 'ფლეშქარდები',
      icon: (
        <Layers
          size={15}
          color={activeTab === 'flashcards' ? palette.violet : palette.textSecondary}
        />
      ),
    },
    {
      key: 'notes',
      label: 'Notes / Q&A',
      icon: (
        <StickyNote
          size={15}
          color={activeTab === 'notes' ? palette.violet : palette.textSecondary}
        />
      ),
    },
    {
      key: 'ai',
      label: 'AI მენტორი',
      icon: (
        <Bot
          size={15}
          color={activeTab === 'ai' ? palette.violet : palette.textSecondary}
        />
      ),
    },
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen
        options={{ title: contentQuery.data?.title || title || 'კურსის პლეერი' }}
      />

      {contentQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.violet} />
        </View>
      ) : contentQuery.isError && activeOfflineFallback ? (
        <>
          <NativeLessonVideoBox
            key={`offline-${activeOfflineFallback.lessonId}`}
            videoUrl={activeOfflineFallback.localUri}
            courseId={courseId}
            courseTitle={activeOfflineFallback.courseTitle || title || 'UnarAi'}
            lessonId={activeOfflineFallback.lessonId}
            lessonTitle={activeOfflineFallback.lessonTitle}
            initialPositionSeconds={0}
            fallbackDurationMinutes={activeOfflineFallback.durationMinutes}
            defaultPlaybackSpeed={user?.defaultPlaybackSpeed ?? 1}
            backgroundAudioEnabled={backgroundAudioEnabled}
            isOffline
            onTimeTick={setCurrentSeconds}
            onOpenAiExplain={() =>
              appAlert(
                'ოფლაინ რეჟიმი',
                'AI ახსნისთვის საჭიროა ინტერნეტთან კავშირი.'
              )
            }
          />
          <View
            style={[
              styles.lessonHeader,
              { backgroundColor: palette.card, borderBottomColor: palette.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={[styles.lessonTitle, { color: palette.textPrimary }]}
                numberOfLines={2}
              >
                {activeOfflineFallback.lessonTitle}
              </Text>
              <Text style={[styles.lessonMeta, { color: palette.emerald }]}>
                ოფლაინ რეჟიმი • {formatBytes(activeOfflineFallback.sizeBytes)}
              </Text>
            </View>
          </View>
          <ScrollView style={styles.bodyScroll} contentContainerStyle={{ padding: 14, gap: 12 }}>
            {activeOfflineFallback.contentText ? (
              <View
                style={{
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                  borderWidth: 1,
                  borderRadius: 16,
                  padding: 14,
                  gap: 6,
                }}
              >
                <Text style={[styles.sectionTitle, { color: palette.violet, marginBottom: 0 }]}>
                  ოფლაინ კონსპექტი
                </Text>
                <Text
                  style={{
                    color: palette.textPrimary,
                    fontSize: 13.5,
                    lineHeight: 21,
                  }}
                >
                  {activeOfflineFallback.contentText}
                </Text>
              </View>
            ) : null}

            {Array.isArray(activeOfflineFallback.resources) &&
            activeOfflineFallback.resources.length > 0 ? (
              <View
                style={{
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                  borderWidth: 1,
                  borderRadius: 16,
                  padding: 14,
                  gap: 6,
                }}
              >
                <Text style={[styles.sectionTitle, { color: palette.violet, marginBottom: 0 }]}>
                  დამატებითი მასალები ({activeOfflineFallback.resources.length})
                </Text>
                {activeOfflineFallback.resources.map((res, rIdx) => (
                  <Text
                    key={`${res.title}-${rIdx}`}
                    style={{ color: palette.textSecondary, fontSize: 13 }}
                  >
                    • {res.title}
                  </Text>
                ))}
              </View>
            ) : null}

            <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
              ჩამოტვირთული გაკვეთილები ({courseOfflineDownloads.length})
            </Text>
            {courseOfflineDownloads.map((item) => {
              const isSelected = item.lessonId === activeOfflineFallback.lessonId;
              return (
                <Pressable
                  key={item.lessonId}
                  style={[
                    styles.lessonRow,
                    {
                      backgroundColor: isSelected ? palette.violetLight : palette.card,
                      borderColor: isSelected ? palette.violet : palette.border,
                    },
                  ]}
                  onPress={() => setSelectedLessonId(item.lessonId)}
                >
                  <CheckCircle2 size={18} color={palette.emerald} />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.lessonRowTitle,
                        { color: isSelected ? palette.violet : palette.textPrimary },
                        isSelected && { fontWeight: '700' },
                      ]}
                    >
                      {item.lessonTitle}
                    </Text>
                    <Text style={[styles.lessonRowSub, { color: palette.textMuted }]}>
                      {item.durationMinutes} წთ • {formatBytes(item.sizeBytes)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : contentQuery.isError ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: palette.danger }]}>
            {(contentQuery.error as Error)?.message || 'კურსი ვერ ჩაიტვირთა.'}
          </Text>
        </View>
      ) : (
        <>
          {(activeLocalUri || resolvedVideoUrl) && activeLesson ? (
            playbackLock.isBlocked ? (
              <View style={styles.videoWrap}>
                <View style={[styles.videoPlaceholder, { paddingHorizontal: 22, gap: 10 }]}>
                  <Lock size={30} color="#FBBF24" />
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 15,
                      fontWeight: '800',
                      textAlign: 'center',
                    }}
                  >
                    აქტიური ყურება სხვა მოწყობილობაზე
                  </Text>
                  <Text
                    style={{
                      color: 'rgba(255,255,255,0.78)',
                      fontSize: 12.5,
                      textAlign: 'center',
                      lineHeight: 18,
                    }}
                  >
                    {playbackLock.blockMessage}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                    <Pressable
                      onPress={playbackLock.handleTakeover}
                      disabled={playbackLock.isRetrying}
                      style={{
                        backgroundColor: '#6C2BFF',
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 10,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                        {playbackLock.isRetrying ? 'იტვირთება...' : 'აქ გაგრძელება'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={playbackLock.handleRetry}
                      disabled={playbackLock.isRetrying}
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.14)',
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        borderRadius: 10,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                        თავიდან ცდა
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : isEmbed ? (
              isExamActive ? (
                <View style={styles.videoWrap} />
              ) : (
                <EmbedVideoBox
                  key={activeLesson.id}
                  url={resolvedVideoUrl}
                  courseId={courseId}
                  lessonId={activeLesson.id}
                  lessonTitle={activeLesson.title}
                  durationMinutes={activeLesson.durationMinutes}
                  onOpenAiExplain={() => handleOpenAiExplain(currentSeconds)}
                />
              )
            ) : (
              <NativeLessonVideoBox
                key={`${activeLesson.id}-${activeLocalUri ? 'local' : 'net'}`}
                videoUrl={activeLocalUri || resolvedVideoUrl}
                courseId={courseId}
                courseTitle={contentQuery.data?.title || title || 'UnarAi'}
                lessonId={activeLesson.id}
                lessonTitle={activeLesson.title}
                artworkUrl={contentQuery.data?.thumbnailUrl || paramThumbnailUrl}
                initialPositionSeconds={
                  handoffResumeSec > 0
                    ? handoffResumeSec
                    : activeLesson.lastWatchedPositionSeconds || 0
                }
                fallbackDurationMinutes={activeLesson.durationMinutes}
                defaultPlaybackSpeed={user?.defaultPlaybackSpeed ?? 1}
                authHeaders={nativeAuthHeaders}
                isOffline={Boolean(activeLocalUri)}
                backgroundAudioEnabled={backgroundAudioEnabled}
                forcePause={isExamActive || playbackLock.isBlocked}
                seekRequest={seekRequest}
                chapterMarkers={chapterMarkers}
                activeChapterTitle={activeChapter?.title || null}
                onOpenChapters={() => {
                  playSound('tap');
                  setChaptersSheetOpen(true);
                }}
                onTimeTick={setCurrentSeconds}
                onOpenAiExplain={handleOpenAiExplain}
              />
            )
          ) : (
            <View style={styles.videoWrap}>
              <View style={styles.videoPlaceholder}>
                <Play size={34} color={colors.white} />
                <Text style={styles.placeholderText}>
                  ამ გაკვეთილს ვიდეო არ აქვს
                </Text>
              </View>
            </View>
          )}

          {activeLesson && (
            <View
              style={[
                styles.lessonHeader,
                { backgroundColor: palette.card, borderBottomColor: palette.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.lessonTitle, { color: palette.textPrimary }]}
                  numberOfLines={2}
                >
                  {activeLesson.title}
                </Text>
                <Text style={[styles.lessonMeta, { color: palette.textSecondary }]}>
                  {activeLesson.durationMinutes} წთ • პროგრესი:{' '}
                  {contentQuery.data?.progressPercentage ?? 0}%
                </Text>
              </View>
              <Pressable
                style={[
                  styles.completeBtn,
                  {
                    backgroundColor: 'rgba(139,92,246,0.18)',
                    marginRight: 6,
                    paddingHorizontal: 10,
                  },
                ]}
                onPress={async () => {
                  if (!courseId || !activeLesson?.id || creatingParty) return;
                  setCreatingParty(true);
                  playSound('tap');
                  try {
                    const room = await api.studyParty.createRoom(courseId, activeLesson.id);
                    router.push({
                      pathname: '/study-party/[code]',
                      params: { code: room.code },
                    } as never);
                  } catch (err) {
                    appAlert(
                      'Study Party',
                      err instanceof Error ? err.message : 'ოთახის შექმნა ვერ მოხერხდა.'
                    );
                  } finally {
                    setCreatingParty(false);
                  }
                }}
                disabled={creatingParty}
                accessibilityLabel="უყურე მეგობრებთან ერთად (Study Party)"
              >
                <Users size={15} color="#C4B5FD" />
              </Pressable>
              <Pressable
                style={[
                  styles.completeBtn,
                  {
                    backgroundColor: activeLesson.isCompleted
                      ? palette.emeraldBg
                      : palette.violetLight,
                  },
                ]}
                onPress={() => completeMutation.mutate(activeLesson)}
                disabled={completeMutation.isPending}
              >
                <CheckCircle2
                  size={15}
                  color={activeLesson.isCompleted ? palette.emerald : palette.violet}
                />
                <Text
                  style={[
                    styles.completeBtnText,
                    {
                      color: activeLesson.isCompleted ? palette.emerald : palette.violet,
                    },
                  ]}
                >
                  {activeLesson.isCompleted ? 'დასრულ.' : 'დასრულება'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Scrollable 5-Tab Study Studio Bar */}
          <View
            style={[
              styles.tabBarWrap,
              { backgroundColor: palette.card, borderBottomColor: palette.border },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabBar}
            >
              {tabs.map((t) => {
                const active = activeTab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    style={[
                      styles.tabItem,
                      active && { borderBottomColor: palette.violet },
                    ]}
                    onPress={() => setActiveTab(t.key)}
                  >
                    {t.icon}
                    <Text
                      style={[
                        styles.tabText,
                        { color: active ? palette.violet : palette.textSecondary },
                        active && { fontWeight: '800' },
                      ]}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {activeTab === 'lessons' && (
            <ScrollView style={styles.bodyScroll} contentContainerStyle={{ padding: 14 }}>
              {(() => {
                const downloadableLessons = allLessons.filter(
                  (l) => canDownloadLessonVideo(l.videoUrl) && isLessonUnlocked(l.id)
                );
                if (!downloadableLessons.length) return null;
                const downloadedCount = downloadableLessons.filter((l) =>
                  Boolean(getDownload(l.id))
                ).length;
                const allDone = downloadedCount === downloadableLessons.length;
                const isBulkActive = bulkDownloadingCourseId === courseId;
                return (
                  <Pressable
                    style={[
                      styles.bulkDlBar,
                      {
                        backgroundColor: allDone
                          ? palette.emeraldBg
                          : palette.violetLight,
                        borderColor: allDone ? palette.emerald : palette.violet,
                      },
                    ]}
                    onPress={() => {
                      if (isBulkActive) {
                        cancelCourseDownload().catch(() => {});
                        return;
                      }
                      if (allDone) return;
                      if (!hasProAccess) {
                        setProDownloadSheetOpen(true);
                        return;
                      }
                      downloadCourse(
                        courseId,
                        downloadableLessons.map((l) => ({
                          lessonId: l.id,
                          courseId,
                          courseTitle: contentQuery.data?.title || title || 'კურსი',
                          lessonTitle: l.title,
                          durationMinutes: l.durationMinutes || 0,
                          videoUrl: l.videoUrl || '',
                          contentText: l.contentText ?? null,
                          resources: Array.isArray(l.resources)
                            ? l.resources.map((r) => ({
                                title: r.title || 'რესურსი',
                                url: r.url || '',
                                type: r.type,
                              }))
                            : [],
                        }))
                      ).catch((err) => {
                        appAlert(
                          'ჩამოტვირთვა ვერ დაიწყო',
                          err instanceof Error ? err.message : 'სცადე თავიდან.'
                        );
                      });
                    }}
                  >
                    {isBulkActive ? (
                      <ActivityIndicator size="small" color={palette.violet} />
                    ) : allDone ? (
                      <CheckCircle2 size={16} color={palette.emerald} />
                    ) : (
                      <Download size={16} color={palette.violet} />
                    )}
                    <Text
                      style={[
                        styles.bulkDlText,
                        { color: allDone ? palette.emerald : palette.violet },
                      ]}
                    >
                      {isBulkActive
                        ? `მიმდინარეობს ჩამოტვირთვა (${downloadedCount}/${downloadableLessons.length}) • გაუქმება`
                        : allDone
                          ? `მთელი კურსი ოფლაინაა (${downloadedCount}/${downloadableLessons.length})`
                          : `ხელმისაწვდომი გაკვეთილების ჩამოტვირთვა (${downloadedCount}/${downloadableLessons.length})`}
                    </Text>
                  </Pressable>
                );
              })()}
              {(contentQuery.data?.sections || []).map((section, sectionIdx) => {
                const sectionUnlocked = isSectionUnlocked(sectionIdx);
                return (
                <View key={section.id} style={styles.sectionBlock}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {!sectionUnlocked && (
                      <Lock size={13} color={palette.amber} />
                    )}
                    <Text
                      style={[
                        styles.sectionTitle,
                        { color: sectionUnlocked ? palette.textSecondary : palette.textMuted },
                      ]}
                    >
                      {section.title}
                    </Text>
                  </View>
                  {section.lessons.map((lesson) => {
                    const isSelected = lesson.id === activeLesson?.id;
                    const unlocked = isLessonUnlocked(lesson.id);
                    const downloaded = getDownload(lesson.id);
                    const pct =
                      typeof activeProgress[lesson.id] === 'number'
                        ? Math.round(activeProgress[lesson.id] * 100)
                        : null;
                    const downloadable = unlocked && canDownloadLessonVideo(lesson.videoUrl);
                    return (
                      <View key={lesson.id} style={isSelected && parsedChapters.length > 0 ? styles.activeLessonGroup : undefined}>
                        <Pressable
                          style={[
                            styles.lessonRow,
                            {
                              backgroundColor: isSelected
                                ? isDark
                                  ? '#2A1E4D'
                                  : palette.violet
                                : palette.card,
                              borderColor: isSelected
                                ? isDark
                                  ? 'rgba(167, 139, 250, 0.35)'
                                  : palette.violet
                                : palette.border,
                              opacity: unlocked ? 1 : 0.6,
                            },
                            isSelected && parsedChapters.length > 0 && {
                              borderBottomLeftRadius: 0,
                              borderBottomRightRadius: 0,
                              borderBottomWidth: 0,
                            },
                          ]}
                          onPress={() => {
                            if (!unlocked) {
                              appAlert(
                                'გაკვეთილი ჩაკეტილია',
                                'ამ გაკვეთილის გასახსნელად ჯერ დაასრულე წინა ლექცია.'
                              );
                              return;
                            }
                            setSelectedLessonId(lesson.id);
                            setCurrentSeconds(lesson.lastWatchedPositionSeconds || 0);
                          }}
                        >
                          {isSelected ? (
                            <Play
                              size={16}
                              color={isDark ? '#C4B5FD' : '#FFFFFF'}
                              fill={isDark ? '#C4B5FD' : '#FFFFFF'}
                            />
                          ) : lesson.isCompleted ? (
                            <CheckCircle2 size={18} color={palette.emerald} />
                          ) : !unlocked ? (
                            <Lock size={17} color={palette.amber} />
                          ) : (
                            <Circle size={18} color={palette.textMuted} />
                          )}
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.lessonRowTitle,
                                {
                                  color: !unlocked
                                    ? palette.textMuted
                                    : isSelected
                                      ? '#FFFFFF'
                                      : palette.textPrimary,
                                },
                                isSelected && { fontWeight: '700' },
                              ]}
                            >
                              {lesson.title}
                            </Text>
                            <Text
                              style={[
                                styles.lessonRowSub,
                                {
                                  color: isSelected
                                    ? isDark
                                      ? 'rgba(196, 181, 253, 0.78)'
                                      : 'rgba(255,255,255,0.82)'
                                    : palette.textMuted,
                                },
                              ]}
                            >
                              {lesson.durationMinutes} წთ
                              {lesson.hasQuiz ? ' • ტესტი' : ''}
                              {!unlocked
                                ? ' • ჩაკეტილია'
                                : downloaded
                                  ? ` • ოფლაინ (${formatBytes(downloaded.sizeBytes)})`
                                  : ''}
                            </Text>
                          </View>
                          {downloadable && (
                            <Pressable
                              style={[
                                styles.rowDownloadBtn,
                                {
                                  backgroundColor: isSelected
                                    ? isDark
                                      ? 'rgba(167, 139, 250, 0.14)'
                                      : 'rgba(255,255,255,0.2)'
                                    : downloaded
                                      ? palette.emeraldBg
                                      : pct !== null
                                        ? palette.violetLight
                                        : palette.surface,
                                  borderColor: isSelected
                                    ? isDark
                                      ? 'rgba(167, 139, 250, 0.3)'
                                      : 'rgba(255,255,255,0.35)'
                                    : downloaded
                                      ? palette.emerald
                                      : palette.border,
                                },
                              ]}
                              onPress={(e) => {
                                e.stopPropagation();
                                handleDownloadAction(lesson);
                              }}
                              hitSlop={6}
                            >
                              {pct !== null ? (
                                <Text
                                  style={[
                                    styles.rowDownloadPct,
                                    { color: isSelected ? '#E9D5FF' : palette.violet },
                                  ]}
                                >
                                  {pct}%
                                </Text>
                              ) : downloaded ? (
                                <CheckCircle2
                                  size={15}
                                  color={isSelected ? '#6EE7B7' : palette.emerald}
                                />
                              ) : (
                                <Download
                                  size={15}
                                  color={isSelected ? '#DDD6FE' : palette.textSecondary}
                                />
                              )}
                            </Pressable>
                          )}
                        </Pressable>

                        {/* Website-style inline მთავარი მომენტები accordion under active lesson */}
                        {isSelected && parsedChapters.length > 0 && (
                          <View
                            style={[
                              styles.inlineMomentsCard,
                              {
                                backgroundColor: isDark
                                  ? 'rgba(255, 255, 255, 0.03)'
                                  : '#F8F7FC',
                                borderColor: isDark
                                  ? 'rgba(167, 139, 250, 0.22)'
                                  : '#DDD6FE',
                              },
                            ]}
                          >
                            <Pressable
                              style={styles.inlineMomentsHeader}
                              onPress={() => {
                                playSound('tap');
                                setMomentsExpanded((prev) => !prev);
                              }}
                            >
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Clock
                                  size={14}
                                  color={isDark ? '#C4B5FD' : palette.violet}
                                />
                                <Text
                                  style={[
                                    styles.inlineMomentsTitle,
                                    { color: isDark ? '#DDD6FE' : palette.violet },
                                  ]}
                                >
                                  მთავარი მომენტები ({parsedChapters.length})
                                </Text>
                              </View>
                              {momentsExpanded ? (
                                <ChevronUp
                                  size={16}
                                  color={isDark ? '#C4B5FD' : palette.violet}
                                />
                              ) : (
                                <ChevronDown
                                  size={16}
                                  color={isDark ? '#C4B5FD' : palette.violet}
                                />
                              )}
                            </Pressable>

                            {momentsExpanded && (
                              <View style={styles.inlineMomentsList}>
                                {parsedChapters.map((ch, mIdx) => {
                                  const isActiveMoment = mIdx === activeChapterIdx;
                                  return (
                                    <Pressable
                                      key={`inline-m-${mIdx}-${ch.seconds}`}
                                      onPress={() => handleSeekToTimestamp(ch.seconds)}
                                      style={({ pressed }) => [
                                        styles.inlineMomentRow,
                                        {
                                          backgroundColor: isActiveMoment
                                            ? isDark
                                              ? 'rgba(139, 92, 246, 0.14)'
                                              : palette.violetLight
                                            : palette.card,
                                          borderColor: isActiveMoment
                                            ? isDark
                                              ? 'rgba(167, 139, 250, 0.45)'
                                              : palette.violet
                                            : palette.border,
                                        },
                                        pressed && { opacity: 0.85 },
                                      ]}
                                    >
                                      <View style={styles.inlineMomentTop}>
                                        <View
                                          style={[
                                            styles.inlineMomentBadge,
                                            {
                                              backgroundColor: isActiveMoment
                                                ? isDark
                                                  ? '#5B21B6'
                                                  : palette.violet
                                                : isDark
                                                  ? 'rgba(167, 139, 250, 0.14)'
                                                  : palette.violetLight,
                                            },
                                          ]}
                                        >
                                          <Text
                                            style={[
                                              styles.inlineMomentBadgeText,
                                              {
                                                color: isActiveMoment
                                                  ? '#FFFFFF'
                                                  : isDark
                                                    ? '#C4B5FD'
                                                    : palette.violet,
                                              },
                                            ]}
                                          >
                                            {ch.timestamp}
                                          </Text>
                                        </View>
                                        <Text
                                          style={[
                                            styles.inlineMomentRowTitle,
                                            {
                                              color: isActiveMoment
                                                ? isDark
                                                  ? '#EDE9FE'
                                                  : palette.violet
                                                : palette.textPrimary,
                                            },
                                          ]}
                                          numberOfLines={2}
                                        >
                                          {ch.title}
                                        </Text>
                                      </View>
                                      {ch.note ? (
                                        <Text
                                          style={[
                                            styles.inlineMomentRowNote,
                                            { color: palette.textSecondary },
                                          ]}
                                          numberOfLines={3}
                                        >
                                          {ch.note}
                                        </Text>
                                      ) : null}
                                    </Pressable>
                                  );
                                })}
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
                );
              })}
            </ScrollView>
          )}

          {activeTab === 'quiz' && activeLesson && (
            <QuizTab
              key={activeLesson.id}
              courseId={courseId}
              lessonId={activeLesson.id}
              onExamStateChange={setIsExamActive}
            />
          )}

          {activeTab === 'study' && activeLesson && (
            <StudyMaterialsTab
              key={activeLesson.id}
              lessonId={activeLesson.id}
              contentText={activeLesson.contentText}
            />
          )}

          {activeTab === 'flashcards' && activeLesson && (
            <FlashcardsTab key={activeLesson.id} lessonId={activeLesson.id} />
          )}

          {activeTab === 'notes' && activeLesson && (
            <NotesQaTab
              key={activeLesson.id}
              lessonId={activeLesson.id}
              courseId={courseId}
              currentTimestampSeconds={currentSeconds}
              initialRating={activeLesson.myRating}
            />
          )}

          {activeTab === 'ai' && (
            <View style={{ flex: 1 }}>
              <ScrollView
                style={styles.bodyScroll}
                contentContainerStyle={{ padding: 14, gap: 10 }}
              >
                {aiHistory.length === 0 && (
                  <View style={{ paddingVertical: 20 }}>
                    <UnarFox
                      mood="mentor"
                      size={96}
                      message="დაუსვი ნებისმიერი შეკითხვა მიმდინარე გაკვეთილზე UnarAi-ს AI მენტორს."
                    />
                  </View>
                )}
                {aiHistory.map((m, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.chatBubble,
                      m.role === 'user'
                        ? { alignSelf: 'flex-end', backgroundColor: palette.violet }
                        : {
                            alignSelf: 'flex-start',
                            backgroundColor: palette.card,
                            borderWidth: 1,
                            borderColor: palette.border,
                          },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chatText,
                        { color: m.role === 'user' ? palette.white : palette.textPrimary },
                      ]}
                    >
                      {m.content}
                    </Text>
                  </View>
                ))}
                {aiMutation.isPending && (
                  <ActivityIndicator
                    size="small"
                    color={palette.violet}
                    style={{ alignSelf: 'flex-start', marginLeft: 8 }}
                  />
                )}
              </ScrollView>
              <View
                style={[
                  styles.chatInputBar,
                  { backgroundColor: palette.card, borderTopColor: palette.border },
                ]}
              >
                <TextInput
                  style={[
                    styles.chatInput,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={aiInput}
                  onChangeText={setAiInput}
                  placeholder="დასვი შეკითხვა გაკვეთილზე..."
                  placeholderTextColor={palette.textMuted}
                  onSubmitEditing={handleSendAi}
                />
                <Pressable
                  style={[styles.sendBtn, { backgroundColor: palette.violet }]}
                  onPress={handleSendAi}
                >
                  <Send size={18} color={palette.white} />
                </Pressable>
              </View>
            </View>
          )}

          {activeLesson && (
            <PlayerAiHandRaiseModal
              visible={aiModalVisible}
              onClose={() => setAiModalVisible(false)}
              courseId={courseId}
              lessonId={activeLesson.id}
              lessonTitle={activeLesson.title}
              timestampSeconds={aiModalTimestamp}
            />
          )}
        </>
      )}

      {/* Video Key Moments / Chapters Bottom Sheet */}
      <Modal
        visible={chaptersSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setChaptersSheetOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(11, 7, 25, 0.65)',
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setChaptersSheetOpen(false)}
          />
          <View
            style={[
              styles.chapterSheet,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
              },
            ]}
          >
            <View
              style={[
                styles.chapterSheetHandle,
                { backgroundColor: palette.border },
              ]}
            />
            <View style={styles.chapterSheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Clock size={18} color={palette.violet} />
                <Text
                  style={[
                    styles.chapterSheetTitle,
                    { color: palette.textPrimary },
                  ]}
                >
                  მნიშვნელოვანი მომენტები ({parsedChapters.length})
                </Text>
              </View>
              <Pressable
                onPress={() => setChaptersSheetOpen(false)}
                hitSlop={10}
                style={[styles.chapterSheetClose, { backgroundColor: palette.mutedBg }]}
              >
                <X size={16} color={palette.textSecondary} />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 24 }}
            >
              {parsedChapters.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <Pressable
                    key={`sheet-ch-${idx}-${ch.seconds}`}
                    onPress={() => handleSeekToTimestamp(ch.seconds)}
                    style={({ pressed }) => [
                      styles.chapterSheetRow,
                      {
                        borderColor: isActive ? palette.violet : palette.border,
                        backgroundColor: isActive ? palette.violetLight : palette.surface,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <View
                      style={[
                        styles.chapterSheetBadge,
                        {
                          backgroundColor: isActive ? palette.violet : palette.violetLight,
                        },
                      ]}
                    >
                      <Play
                        size={10}
                        color={isActive ? '#FFFFFF' : palette.violet}
                        fill={isActive ? '#FFFFFF' : palette.violet}
                      />
                      <Text
                        style={[
                          styles.chapterSheetBadgeText,
                          { color: isActive ? '#FFFFFF' : palette.violet },
                        ]}
                      >
                        {ch.timestamp}
                      </Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[
                          styles.chapterSheetRowTitle,
                          { color: isActive ? palette.violet : palette.textPrimary },
                        ]}
                      >
                        {ch.title}
                      </Text>
                      {ch.note ? (
                        <Text
                          style={[
                            styles.chapterSheetRowNote,
                            { color: palette.textSecondary },
                          ]}
                        >
                          {ch.note}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* UnarAi Pro Offline Download Gate Bottom Sheet (Reader App safe — no prices/checkout) */}
      <Modal
        visible={proDownloadSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setProDownloadSheetOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: 'rgba(11, 7, 25, 0.72)',
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setProDownloadSheetOpen(false)}
          />
          <View
            style={{
              backgroundColor: palette.card,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderColor: palette.border,
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: 34,
              alignItems: 'center',
              gap: 14,
            }}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 999,
                backgroundColor: palette.border,
                marginBottom: 4,
              }}
            />

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Crown size={16} color="#F59E0B" />
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '800',
                  color: palette.textPrimary,
                }}
              >
                UnarAi Pro
              </Text>
            </View>

            <LinearGradient
              colors={['#6C2BFF', '#A855F7', '#6FFBBE']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 112,
                height: 112,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
                marginVertical: 4,
              }}
            >
              <Download size={44} color="#FFFFFF" strokeWidth={2.4} />
            </LinearGradient>

            <Text
              style={{
                fontSize: 20,
                fontWeight: '900',
                color: palette.textPrimary,
                textAlign: 'center',
                lineHeight: 27,
              }}
            >
              გსურს ლექციების ოფლაინ ჩამოტვირთვა?
            </Text>

            <Text
              style={{
                fontSize: 13.5,
                color: palette.textSecondary,
                textAlign: 'center',
                lineHeight: 20,
                paddingHorizontal: 6,
              }}
            >
              ჩამოტვირთე ვიდეოები და კონსპექტები უინტერნეტოდ საყურებლად და
              დაზოგე მობილური ინტერნეტი UnarAi Pro-სთან ერთად.
            </Text>

            <Pressable
              onPress={() => setProDownloadSheetOpen(false)}
              style={({ pressed }) => [
                {
                  width: '100%',
                  backgroundColor: '#6FFBBE',
                  paddingVertical: 14,
                  borderRadius: 999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 6,
                },
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text
                style={{
                  color: '#0B0719',
                  fontSize: 15,
                  fontWeight: '900',
                }}
              >
                გასაგებია
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { fontSize: 14, textAlign: 'center' },
  videoWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: colors.obsidian,
    position: 'relative',
  },
  video: { width: '100%', height: '100%', backgroundColor: colors.obsidian },
  fullscreenRoot: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenVideo: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  videoWatermarkWrap: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 15,
    opacity: 0.85,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
    elevation: 4,
  },
  videoWatermarkWrapFs: {
    top: 20,
    right: 20,
  },
  videoWatermark: {
    width: 28,
    height: 28,
  },
  videoWatermarkFs: {
    width: 34,
    height: 34,
  },
  webLoading: {
    position: 'absolute',
    inset: 0,
    backgroundColor: colors.obsidian,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 10,
  },
  placeholderText: {
    color: colors.white,
    fontSize: 13,
    textAlign: 'center',
    opacity: 0.85,
  },
  embedBottomOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  overlayRoot: {
    flex: 1,
    backgroundColor: 'rgba(11, 7, 25, 0.34)',
    justifyContent: 'space-between',
  },
  overlayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  floatingDurationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(11, 7, 25, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  floatingDurationText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  overlayCenterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  centerSeekBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(11, 7, 25, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekBadgeText: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    bottom: 6,
  },
  centerPlayBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6FFBBE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  overlayBottom: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 16,
    gap: 6,
  },
  seekTouchArea: {
    paddingVertical: 6,
  },
  seekTrack: {
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.28)',
    position: 'relative',
    justifyContent: 'center',
  },
  seekFill: {
    height: '100%',
    borderRadius: 99,
  },
  seekThumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#6FFBBE',
    marginLeft: -6,
  },
  chapterDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(11,7,25,0.6)',
    marginLeft: -3,
  },
  chapterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  chapterBarBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  chapterBarTime: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  chapterBarTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  chapterBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  chapterBarCount: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  chapterSheet: {
    maxHeight: '68%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 16,
    gap: 12,
  },
  chapterSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
  },
  chapterSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chapterSheetTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  chapterSheetClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterSheetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
  chapterSheetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chapterSheetBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  chapterSheetRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  chapterSheetRowNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  segmentedTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 4,
    position: 'relative',
  },
  seekSegment: {
    height: 4,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  bottomControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftControlsGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  inlineChapterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    minWidth: 0,
  },
  inlineChapterDot: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 12,
    fontWeight: '700',
  },
  inlineChapterText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  controlsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  gearBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  timeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  speedPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  speedText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  qualityMenu: {
    position: 'absolute',
    right: 12,
    bottom: 54,
    width: 230,
    backgroundColor: 'rgba(13, 9, 28, 0.96)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
    padding: 10,
    zIndex: 40,
    gap: 4,
  },
  settingsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingHorizontal: 4,
    paddingBottom: 2,
  },
  settingsMetaText: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '800',
  },
  settingsDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: 2,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderRadius: 9,
  },
  settingsRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsRowLabel: {
    color: '#F1F5F9',
    fontSize: 12.5,
    fontWeight: '700',
  },
  settingsRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  settingsRowValue: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 11.5,
    fontWeight: '700',
  },
  settingsBackRow: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginBottom: 2,
  },
  qualityMenuTitle: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
  },
  qualityMenuItem: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  qualityMenuItemActive: {
    backgroundColor: 'rgba(124, 58, 237, 0.28)',
  },
  qualityMenuText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  activeLessonGroup: {
    borderRadius: 13,
    overflow: 'hidden',
  },
  inlineMomentsCard: {
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 13,
    borderBottomRightRadius: 13,
    padding: 10,
    gap: 8,
  },
  inlineMomentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  inlineMomentsTitle: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  inlineMomentsList: {
    gap: 7,
  },
  inlineMomentRow: {
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  inlineMomentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inlineMomentBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  inlineMomentBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  inlineMomentRowTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  inlineMomentRowNote: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  fsBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiExplainWrap: { borderRadius: 999, overflow: 'hidden' },
  aiExplainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    borderRadius: 999,
  },
  aiExplainText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  lessonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderBottomWidth: 1,
  },
  lessonTitle: { fontSize: 14.5, fontWeight: '800' },
  lessonMeta: { fontSize: 12, marginTop: 2 },
  lessonHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  downloadHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 34,
    height: 34,
    paddingHorizontal: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  downloadHeaderText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rowDownloadBtn: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 7,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowDownloadPct: {
    fontSize: 10.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 8,
    marginLeft: 10,
    backgroundColor: 'rgba(11, 7, 25, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(111, 251, 190, 0.4)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  offlineBadgeText: {
    color: '#6FFBBE',
    fontSize: 11,
    fontWeight: '800',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  completeBtnText: { fontSize: 12, fontWeight: '700' },
  tabBarWrap: { borderBottomWidth: 1 },
  tabBar: { paddingHorizontal: 10, gap: 4 },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: { fontSize: 12.5, fontWeight: '600' },
  bodyScroll: { flex: 1 },
  bulkDlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    marginBottom: 14,
  },
  bulkDlText: { fontSize: 12.5, fontWeight: '800' },
  sectionBlock: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  lessonRowTitle: { fontSize: 13.5, fontWeight: '600' },
  lessonRowSub: { fontSize: 11, marginTop: 2 },
  chatBubble: { maxWidth: '85%', padding: 12, borderRadius: 14 },
  chatText: { fontSize: 14, lineHeight: 20 },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
  },
  chatInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
