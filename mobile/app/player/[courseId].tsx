import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useVideoPlayer, VideoView } from 'expo-video';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { WebView } from 'react-native-webview';
import {
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  Hand,
  HelpCircle,
  ListVideo,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  StickyNote,
} from 'lucide-react-native';

import { api } from '@/src/api';
import {
  API_ORIGIN,
  getOrCreateDeviceId,
  resolveBackendUrl,
} from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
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

type PlayerTab = 'lessons' | 'quiz' | 'study' | 'notes' | 'ai';

const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

function isEmbedVideoUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('iframe.mediadelivery.net') ||
    lower.includes('video.bunnycdn.com') ||
    lower.includes('/embed/') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vimeo.com')
  );
}

function normalizeEmbedUrl(url: string): string {
  const ytWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return `https://www.youtube.com/embed/${ytWatch[1]}?playsinline=1&rel=0`;
  }
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch?.[1] && !url.includes('player.vimeo.com')) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  if (url.includes('iframe.mediadelivery.net') && !url.includes('autoplay=')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}autoplay=false&loop=false&muted=false&preload=true&responsive=true`;
  }
  return url;
}

function EmbedVideoBox({
  url,
  courseId,
  lessonId,
  durationMinutes,
  onOpenAiExplain,
}: {
  url: string;
  courseId: string;
  lessonId: string;
  durationMinutes: number;
  onOpenAiExplain: () => void;
}) {
  const embedUrl = useMemo(() => normalizeEmbedUrl(url), [url]);

  useEffect(() => {
    const interval = setInterval(() => {
      api.learning.recordWatchTime(courseId, lessonId, 15).catch(() => {});
    }, 15_000);
    return () => clearInterval(interval);
  }, [courseId, lessonId]);

  const totalLabel =
    durationMinutes > 0 ? formatPlayerClock(durationMinutes * 60) : '--:--';

  return (
    <View>
      <View style={styles.videoWrap}>
        {Platform.OS === 'web' ? (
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
        )}
      </View>

      {/* UnarAi Player Strip with Duration + AI Hand-Raise Explain */}
      <View style={styles.controlStrip}>
        <View style={styles.timeCluster}>
          <Clock size={13} color="#6FFBBE" />
          <Text style={styles.timeText}>
            ხანგრძლივობა: {durationMinutes > 0 ? `${durationMinutes} წთ (${totalLabel})` : totalLabel}
          </Text>
        </View>
        <Pressable onPress={onOpenAiExplain} style={styles.aiExplainWrap}>
          <LinearGradient
            colors={['#7C3AED', '#5218E5']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.aiExplainBtn}
          >
            <Hand size={13} color="#FFFFFF" />
            <Text style={styles.aiExplainText}>AI ახსნა</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

function NativeLessonVideoBox({
  videoUrl,
  courseId,
  lessonId,
  initialPositionSeconds,
  fallbackDurationMinutes,
  authHeaders,
  onTimeTick,
  onOpenAiExplain,
}: {
  videoUrl: string;
  courseId: string;
  lessonId: string;
  initialPositionSeconds: number;
  fallbackDurationMinutes: number;
  authHeaders?: Record<string, string>;
  onTimeTick: (seconds: number) => void;
  onOpenAiExplain: (pausedAtSeconds: number) => void;
}) {
  const source = useMemo(() => {
    if (authHeaders && Object.keys(authHeaders).length > 0) {
      return { uri: videoUrl, headers: authHeaders };
    }
    return videoUrl;
  }, [videoUrl, authHeaders]);

  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
    if (initialPositionSeconds > 0) {
      p.currentTime = initialPositionSeconds;
    }
  });

  const [nowSec, setNowSec] = useState(initialPositionSeconds || 0);
  const [durSec, setDurSec] = useState(Math.max(0, (fallbackDurationMinutes || 0) * 60));
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const lastHeartbeatRef = useRef(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const cur =
        typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)
          ? Math.floor(player.currentTime)
          : 0;
      const dur =
        typeof player.duration === 'number' && Number.isFinite(player.duration) && player.duration > 0
          ? Math.floor(player.duration)
          : Math.max(0, (fallbackDurationMinutes || 0) * 60);

      setNowSec(cur);
      if (dur > 0) setDurSec(dur);
      setIsPlaying(Boolean(player.playing));
      onTimeTick(cur);

      if (player.playing) {
        const now = Date.now();
        if (now - lastHeartbeatRef.current >= 14_000) {
          lastHeartbeatRef.current = now;
          api.learning.recordWatchTime(courseId, lessonId, 15, cur).catch(() => {});
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [player, courseId, lessonId, fallbackDurationMinutes, onTimeTick]);

  const handleTogglePlay = () => {
    if (player.playing) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

  const handleSeekBy = (delta: number) => {
    const next = Math.max(0, Math.min(durSec || 99999, (player.currentTime || 0) + delta));
    player.currentTime = next;
    setNowSec(Math.floor(next));
  };

  const handleCycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    player.playbackRate = SPEEDS[nextIdx];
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
    onOpenAiExplain(pausedSec);
  };

  const pct = durSec > 0 ? Math.min(100, Math.max(0, (nowSec / durSec) * 100)) : 0;

  return (
    <View>
      <View style={styles.videoWrap}>
        <VideoView
          style={styles.video}
          player={player}
          allowsPictureInPicture
          nativeControls
        />
      </View>

      {/* Thin live progress bar */}
      <View style={styles.thinTrack}>
        <LinearGradient
          colors={['#00C896', '#7C3AED']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.thinFill, { width: `${pct}%` }]}
        />
      </View>

      {/* UnarAi Player Control Strip: Play/Pause, -10/+10, Exact Time/Duration, Speed, AI Explain */}
      <View style={styles.controlStrip}>
        <View style={styles.controlsLeft}>
          <Pressable style={styles.ctrlBtn} onPress={() => handleSeekBy(-10)} hitSlop={6}>
            <RotateCcw size={15} color="#FFFFFF" />
          </Pressable>
          <Pressable style={styles.playCtrlBtn} onPress={handleTogglePlay} hitSlop={6}>
            {isPlaying ? (
              <Pause size={15} color="#0B0719" fill="#0B0719" />
            ) : (
              <Play size={15} color="#0B0719" fill="#0B0719" />
            )}
          </Pressable>
          <Pressable style={styles.ctrlBtn} onPress={() => handleSeekBy(10)} hitSlop={6}>
            <RotateCw size={15} color="#FFFFFF" />
          </Pressable>

          <Text style={styles.timeText}>
            {formatPlayerClock(nowSec)} / {durSec > 0 ? formatPlayerClock(durSec) : '--:--'}
          </Text>
        </View>

        <View style={styles.controlsRight}>
          <Pressable style={styles.speedPill} onPress={handleCycleSpeed} hitSlop={6}>
            <Text style={styles.speedText}>{SPEEDS[speedIdx]}x</Text>
          </Pressable>

          <Pressable onPress={handleAiHandRaise} style={styles.aiExplainWrap}>
            <LinearGradient
              colors={['#7C3AED', '#5218E5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.aiExplainBtn}
            >
              <Hand size={13} color="#FFFFFF" />
              <Text style={styles.aiExplainText}>AI ახსნა</Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function CoursePlayerScreen() {
  usePreventScreenCapture();

  const { courseId, title } = useLocalSearchParams<{
    courseId: string;
    title?: string;
  }>();
  const { token } = useAuth();
  const { palette } = useTheme();
  const queryClient = useQueryClient();

  const [deviceId, setDeviceId] = useState<string>('');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PlayerTab>('lessons');
  const [currentSeconds, setCurrentSeconds] = useState(0);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [aiModalTimestamp, setAiModalTimestamp] = useState(0);
  const [aiInput, setAiInput] = useState('');
  const [aiHistory, setAiHistory] = useState<AiChatMessage[]>([]);

  useEffect(() => {
    getOrCreateDeviceId().then(setDeviceId).catch(() => {});
  }, []);

  const contentQuery = useQuery({
    queryKey: ['course-learn', courseId],
    queryFn: () => api.learning.getContent(courseId),
    enabled: Boolean(courseId),
  });

  const allLessons = useMemo<LessonLearn[]>(() => {
    return (contentQuery.data?.sections || []).flatMap((s) => s.lessons || []);
  }, [contentQuery.data]);

  const activeLesson = useMemo<LessonLearn | null>(() => {
    if (!allLessons.length) return null;
    if (selectedLessonId) {
      const found = allLessons.find((l) => l.id === selectedLessonId);
      if (found) return found;
    }
    return allLessons.find((l) => !l.isCompleted) || allLessons[0];
  }, [allLessons, selectedLessonId]);

  const completeMutation = useMutation({
    mutationFn: (lesson: LessonLearn) =>
      api.learning.completeLesson(
        lesson.id,
        currentSeconds || lesson.lastWatchedPositionSeconds || 0,
        !lesson.isCompleted
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-learn', courseId] });
      queryClient.invalidateQueries({ queryKey: ['my-courses'] });
    },
    onError: (err) => {
      Alert.alert(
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
  const isEmbed = isEmbedVideoUrl(resolvedVideoUrl);

  const nativeAuthHeaders = useMemo<Record<string, string> | undefined>(() => {
    if (!resolvedVideoUrl || !API_ORIGIN) return undefined;
    if (!resolvedVideoUrl.startsWith(API_ORIGIN)) return undefined;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (deviceId) headers['X-Device-Id'] = deviceId;
    return headers;
  }, [resolvedVideoUrl, token, deviceId]);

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
      ) : contentQuery.isError ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: palette.danger }]}>
            {(contentQuery.error as Error)?.message || 'კურსი ვერ ჩაიტვირთა.'}
          </Text>
        </View>
      ) : (
        <>
          {resolvedVideoUrl && activeLesson ? (
            isEmbed ? (
              <EmbedVideoBox
                key={activeLesson.id}
                url={resolvedVideoUrl}
                courseId={courseId}
                lessonId={activeLesson.id}
                durationMinutes={activeLesson.durationMinutes}
                onOpenAiExplain={() => handleOpenAiExplain(currentSeconds)}
              />
            ) : (
              <NativeLessonVideoBox
                key={activeLesson.id}
                videoUrl={resolvedVideoUrl}
                courseId={courseId}
                lessonId={activeLesson.id}
                initialPositionSeconds={activeLesson.lastWatchedPositionSeconds || 0}
                fallbackDurationMinutes={activeLesson.durationMinutes}
                authHeaders={nativeAuthHeaders}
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
              {(contentQuery.data?.sections || []).map((section) => (
                <View key={section.id} style={styles.sectionBlock}>
                  <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                    {section.title}
                  </Text>
                  {section.lessons.map((lesson) => {
                    const isSelected = lesson.id === activeLesson?.id;
                    return (
                      <Pressable
                        key={lesson.id}
                        style={[
                          styles.lessonRow,
                          {
                            backgroundColor: isSelected
                              ? palette.violetLight
                              : palette.card,
                            borderColor: isSelected ? palette.violet : palette.border,
                          },
                        ]}
                        onPress={() => {
                          setSelectedLessonId(lesson.id);
                          setCurrentSeconds(lesson.lastWatchedPositionSeconds || 0);
                        }}
                      >
                        {lesson.isCompleted ? (
                          <CheckCircle2 size={18} color={palette.emerald} />
                        ) : (
                          <Circle
                            size={18}
                            color={isSelected ? palette.violet : palette.textMuted}
                          />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.lessonRowTitle,
                              { color: isSelected ? palette.violet : palette.textPrimary },
                              isSelected && { fontWeight: '700' },
                            ]}
                          >
                            {lesson.title}
                          </Text>
                          <Text style={[styles.lessonRowSub, { color: palette.textMuted }]}>
                            {lesson.durationMinutes} წთ
                            {lesson.hasQuiz ? ' • ტესტი' : ''}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          )}

          {activeTab === 'quiz' && activeLesson && (
            <QuizTab
              key={activeLesson.id}
              courseId={courseId}
              lessonId={activeLesson.id}
            />
          )}

          {activeTab === 'study' && activeLesson && (
            <StudyMaterialsTab
              key={activeLesson.id}
              lessonId={activeLesson.id}
              contentText={activeLesson.contentText}
            />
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

          {/* AI Hand-Raise Explain Modal triggered directly from the Video Player */}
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { fontSize: 14, textAlign: 'center' },
  videoWrap: { width: '100%', aspectRatio: 16 / 9, backgroundColor: colors.obsidian },
  video: { width: '100%', height: '100%', backgroundColor: colors.obsidian },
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
  thinTrack: {
    width: '100%',
    height: 3.5,
    backgroundColor: '#1E163A',
  },
  thinFill: { height: '100%' },
  controlStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0B0719',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  controlsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  controlsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  ctrlBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCtrlBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#6FFBBE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  speedPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  speedText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  aiExplainWrap: { borderRadius: 10, overflow: 'hidden' },
  aiExplainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  aiExplainText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  lessonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderBottomWidth: 1,
  },
  lessonTitle: { fontSize: 14.5, fontWeight: '800' },
  lessonMeta: { fontSize: 12, marginTop: 2 },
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
