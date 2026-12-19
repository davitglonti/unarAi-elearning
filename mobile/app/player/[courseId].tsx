import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useVideoPlayer, VideoView } from 'expo-video';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { WebView } from 'react-native-webview';
import {
  BookOpenCheck,
  Bot,
  CheckCircle2,
  Circle,
  HelpCircle,
  ListVideo,
  Play,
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
import { NotesQaTab } from '@/src/components/player/NotesQaTab';
import { QuizTab } from '@/src/components/player/QuizTab';
import { StudyMaterialsTab } from '@/src/components/player/StudyMaterialsTab';
import { UnarFox } from '@/src/components/UnarFox';
import { colors } from '@/src/theme/colors';
import type { AiChatMessage, LessonLearn } from '@/src/types/api';

type PlayerTab = 'lessons' | 'quiz' | 'study' | 'notes' | 'ai';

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
  // Convert standard YouTube links into embed URLs
  const ytWatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytWatch?.[1]) {
    return `https://www.youtube.com/embed/${ytWatch[1]}?playsinline=1&rel=0`;
  }
  // Convert standard Vimeo links into embed URLs
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch?.[1] && !url.includes('player.vimeo.com')) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  // Bunny Stream iframe params matching web BunnyPlayer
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
}: {
  url: string;
  courseId: string;
  lessonId: string;
}) {
  const embedUrl = useMemo(() => normalizeEmbedUrl(url), [url]);

  // Periodic watch-time heartbeat while viewing embedded lesson
  useEffect(() => {
    const interval = setInterval(() => {
      api.learning.recordWatchTime(courseId, lessonId, 15).catch(() => {});
    }, 15_000);
    return () => clearInterval(interval);
  }, [courseId, lessonId]);

  if (Platform.OS === 'web') {
    return (
      <View style={styles.video}>
        {React.createElement('iframe', {
          src: embedUrl,
          style: { width: '100%', height: '100%', border: 0 },
          allow: 'accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture',
          allowFullScreen: true,
        })}
      </View>
    );
  }

  return (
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
}

function NativeLessonVideoBox({
  videoUrl,
  courseId,
  lessonId,
  initialPositionSeconds,
  authHeaders,
  onTimeTick,
}: {
  videoUrl: string;
  courseId: string;
  lessonId: string;
  initialPositionSeconds: number;
  authHeaders?: Record<string, string>;
  onTimeTick: (seconds: number) => void;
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

  const lastHeartbeatRef = useRef(0);

  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof player.currentTime === 'number' && Number.isFinite(player.currentTime)) {
        onTimeTick(Math.floor(player.currentTime));
      }
      if (!player.playing) return;
      const now = Date.now();
      if (now - lastHeartbeatRef.current < 14_000) return;
      lastHeartbeatRef.current = now;
      api.learning
        .recordWatchTime(courseId, lessonId, 15, player.currentTime)
        .catch(() => {});
    }, 4_000);

    return () => clearInterval(interval);
  }, [player, courseId, lessonId, onTimeTick]);

  return (
    <VideoView
      style={styles.video}
      player={player}
      allowsPictureInPicture
      nativeControls
    />
  );
}

export default function CoursePlayerScreen() {
  usePreventScreenCapture();

  const { courseId, title } = useLocalSearchParams<{
    courseId: string;
    title?: string;
  }>();
  const { token } = useAuth();
  const queryClient = useQueryClient();

  const [deviceId, setDeviceId] = useState<string>('');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PlayerTab>('lessons');
  const [currentSeconds, setCurrentSeconds] = useState(0);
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

  const resolvedVideoUrl = activeLesson?.videoUrl
    ? resolveBackendUrl(activeLesson.videoUrl)
    : '';
  const isEmbed = isEmbedVideoUrl(resolvedVideoUrl);

  // Attach JWT + DeviceId only for our own backend origin streams (/api/media/secure/...)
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
          color={activeTab === 'lessons' ? colors.violet : colors.textSecondary}
        />
      ),
    },
    {
      key: 'quiz',
      label: 'ტესტი',
      icon: (
        <HelpCircle
          size={15}
          color={activeTab === 'quiz' ? colors.violet : colors.textSecondary}
        />
      ),
    },
    {
      key: 'study',
      label: 'კონსპექტი',
      icon: (
        <BookOpenCheck
          size={15}
          color={activeTab === 'study' ? colors.violet : colors.textSecondary}
        />
      ),
    },
    {
      key: 'notes',
      label: 'Notes / Q&A',
      icon: (
        <StickyNote
          size={15}
          color={activeTab === 'notes' ? colors.violet : colors.textSecondary}
        />
      ),
    },
    {
      key: 'ai',
      label: 'AI მენტორი',
      icon: (
        <Bot
          size={15}
          color={activeTab === 'ai' ? colors.violet : colors.textSecondary}
        />
      ),
    },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen
        options={{ title: contentQuery.data?.title || title || 'კურსის პლეერი' }}
      />

      {contentQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.violet} />
        </View>
      ) : contentQuery.isError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {(contentQuery.error as Error)?.message || 'კურსი ვერ ჩაიტვირთა.'}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.videoWrap}>
            {resolvedVideoUrl && activeLesson ? (
              isEmbed ? (
                <EmbedVideoBox
                  key={activeLesson.id}
                  url={resolvedVideoUrl}
                  courseId={courseId}
                  lessonId={activeLesson.id}
                />
              ) : (
                <NativeLessonVideoBox
                  key={activeLesson.id}
                  videoUrl={resolvedVideoUrl}
                  courseId={courseId}
                  lessonId={activeLesson.id}
                  initialPositionSeconds={activeLesson.lastWatchedPositionSeconds || 0}
                  authHeaders={nativeAuthHeaders}
                  onTimeTick={setCurrentSeconds}
                />
              )
            ) : (
              <View style={styles.videoPlaceholder}>
                <Play size={34} color={colors.white} />
                <Text style={styles.placeholderText}>
                  ამ გაკვეთილს ვიდეო არ აქვს
                </Text>
              </View>
            )}
          </View>

          {activeLesson && (
            <View style={styles.lessonHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.lessonTitle} numberOfLines={2}>
                  {activeLesson.title}
                </Text>
                <Text style={styles.lessonMeta}>
                  {activeLesson.durationMinutes} წთ • პროგრესი:{' '}
                  {contentQuery.data?.progressPercentage ?? 0}%
                </Text>
              </View>
              <Pressable
                style={[
                  styles.completeBtn,
                  activeLesson.isCompleted && styles.completeBtnDone,
                ]}
                onPress={() => completeMutation.mutate(activeLesson)}
                disabled={completeMutation.isPending}
              >
                <CheckCircle2
                  size={15}
                  color={activeLesson.isCompleted ? colors.emerald : colors.violet}
                />
                <Text
                  style={[
                    styles.completeBtnText,
                    activeLesson.isCompleted && { color: colors.emerald },
                  ]}
                >
                  {activeLesson.isCompleted ? 'დასრულ.' : 'დასრულება'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Scrollable 5-Tab Study Studio Bar */}
          <View style={styles.tabBarWrap}>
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
                    style={[styles.tabItem, active && styles.tabItemActive]}
                    onPress={() => setActiveTab(t.key)}
                  >
                    {t.icon}
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>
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
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  {section.lessons.map((lesson) => {
                    const isSelected = lesson.id === activeLesson?.id;
                    return (
                      <Pressable
                        key={lesson.id}
                        style={[
                          styles.lessonRow,
                          isSelected && styles.lessonRowActive,
                        ]}
                        onPress={() => {
                          setSelectedLessonId(lesson.id);
                          setCurrentSeconds(lesson.lastWatchedPositionSeconds || 0);
                        }}
                      >
                        {lesson.isCompleted ? (
                          <CheckCircle2 size={18} color={colors.emerald} />
                        ) : (
                          <Circle
                            size={18}
                            color={isSelected ? colors.violet : colors.textMuted}
                          />
                        )}
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.lessonRowTitle,
                              isSelected && { color: colors.violet, fontWeight: '700' },
                            ]}
                          >
                            {lesson.title}
                          </Text>
                          <Text style={styles.lessonRowSub}>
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
                      size={64}
                      message="დაუსვი ნებისმიერი შეკითხვა მიმდინარე გაკვეთილზე UnarAi-ს AI მენტორს."
                    />
                  </View>
                )}
                {aiHistory.map((m, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.chatBubble,
                      m.role === 'user' ? styles.chatUser : styles.chatAi,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chatText,
                        m.role === 'user' && { color: colors.white },
                      ]}
                    >
                      {m.content}
                    </Text>
                  </View>
                ))}
                {aiMutation.isPending && (
                  <ActivityIndicator
                    size="small"
                    color={colors.violet}
                    style={{ alignSelf: 'flex-start', marginLeft: 8 }}
                  />
                )}
              </ScrollView>
              <View style={styles.chatInputBar}>
                <TextInput
                  style={styles.chatInput}
                  value={aiInput}
                  onChangeText={setAiInput}
                  placeholder="დასვი შეკითხვა გაკვეთილზე..."
                  placeholderTextColor={colors.textMuted}
                  onSubmitEditing={handleSendAi}
                />
                <Pressable style={styles.sendBtn} onPress={handleSendAi}>
                  <Send size={18} color={colors.white} />
                </Pressable>
              </View>
            </View>
          )}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { color: colors.danger, fontSize: 14, textAlign: 'center' },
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
  lessonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lessonTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  lessonMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.violetLight,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  completeBtnDone: { backgroundColor: colors.emeraldBg },
  completeBtnText: { fontSize: 12, fontWeight: '700', color: colors.violet },
  tabBarWrap: {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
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
  tabItemActive: { borderBottomColor: colors.violet },
  tabText: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  tabTextActive: { color: colors.violet, fontWeight: '800' },
  bodyScroll: { flex: 1 },
  sectionBlock: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textSecondary,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  lessonRowActive: {
    borderColor: colors.violet,
    backgroundColor: colors.violetLight,
  },
  lessonRowTitle: { fontSize: 13.5, fontWeight: '600', color: colors.textPrimary },
  lessonRowSub: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  chatBubble: { maxWidth: '85%', padding: 12, borderRadius: 14 },
  chatUser: { alignSelf: 'flex-end', backgroundColor: colors.violet },
  chatAi: {
    alignSelf: 'flex-start',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatText: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chatInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
