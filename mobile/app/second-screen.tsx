import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  Bot,
  Clock,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  Smartphone,
  Sparkles,
  StickyNote,
  Wifi,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { NotesQaTab } from '@/src/components/player/NotesQaTab';
import { formatPlayerClock } from '@/src/components/player/PlayerAiHandRaiseModal';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useSecondScreenState } from '@/src/hooks/useSecondScreenState';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';
import {
  findActiveTimestampIndex,
  parseTimestampToSeconds,
} from '@/src/utils/timestamps';

type CompanionTab = 'moments' | 'notes' | 'ai';

export default function SecondScreenCompanion() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { palette, isDark, textScale } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const {
    remoteState,
    isRemoteWebActive,
    wsConnected,
    sendCommand,
    takeoverOnMobile,
  } = useSecondScreenState({ enabled: isAuthenticated });

  const [activeTab, setActiveTab] = useState<CompanionTab>('moments');
  const [isTransferring, setIsTransferring] = useState(false);

  const [aiInput, setAiInput] = useState('');
  const [aiSending, setAiSending] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);

  const lessonId = remoteState?.lessonId || '';
  const courseId = remoteState?.courseId || '';
  const positionSeconds = remoteState?.positionSeconds ?? 0;
  const durationSeconds = remoteState?.durationSeconds ?? 0;
  const progressPct =
    durationSeconds > 0
      ? Math.max(0, Math.min(100, (positionSeconds / durationSeconds) * 100))
      : 0;

  const analysisQuery = useQuery({
    queryKey: ['lesson-key-timestamps', lessonId],
    queryFn: () => api.ai.getLessonAnalysis(lessonId),
    enabled: Boolean(lessonId),
    staleTime: 5 * 60 * 1000,
    retry: 0,
  });

  const chapters = useMemo(() => {
    const raw = analysisQuery.data?.keyTimestamps || [];
    return raw
      .map((ts) => ({
        timestamp: ts.timestamp,
        title: ts.title,
        note: ts.note,
        seconds: parseTimestampToSeconds(ts.timestamp),
      }))
      .filter(
        (ts): ts is { timestamp: string; title: string; note: string | undefined; seconds: number } =>
          ts.seconds !== null
      );
  }, [analysisQuery.data?.keyTimestamps]);

  const activeChapterIdx = findActiveTimestampIndex(chapters, positionSeconds);

  const handleHandoffToPhone = async () => {
    if (!courseId || isTransferring) return;
    playSound('tap');
    setIsTransferring(true);
    try {
      const event = await takeoverOnMobile();
      const targetCourseId = event?.courseId || courseId;
      const targetLessonId = event?.lessonId || lessonId;
      const targetPos = event?.positionSeconds ?? positionSeconds;
      router.replace({
        pathname: '/player/[courseId]',
        params: {
          courseId: targetCourseId,
          lessonId: targetLessonId || undefined,
          title: remoteState?.courseTitle || undefined,
          resumeAt: String(Math.max(0, Math.floor(targetPos))),
        },
      } as never);
    } finally {
      setIsTransferring(false);
    }
  };

  const handleAskAi = async () => {
    const prompt = aiInput.trim();
    if (!prompt || aiSending) return;
    playSound('tap');
    setAiSending(true);
    setAiAnswer(null);
    try {
      const clock = formatPlayerClock(positionSeconds);
      const res = await api.ai.chat(
        courseId || null,
        lessonId || null,
        `[მეორე ეკრანი • ${remoteState?.lessonTitle || 'ლექცია'} • ${clock}] ${prompt}`,
        []
      );
      setAiAnswer(res.reply || res.answer || res.message || 'პასუხი ვერ მოიძებნა.');
      setAiInput('');
    } catch {
      setAiAnswer('AI მენტორთან დაკავშირება ვერ მოხერხდა.');
    } finally {
      setAiSending(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Remote Control Card */}
      <LinearGradient
        colors={['#0B0719', '#1E1442', '#3B1E78']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.deviceBadge}>
            <Monitor size={13} color="#C4B5FD" />
            <Text style={styles.deviceBadgeText}>
              {isRemoteWebActive
                ? remoteState?.deviceLabel || 'კომპიუტერი / TV'
                : 'მეორე ეკრანი მზადაა'}
            </Text>
          </View>
          <View style={[styles.livePill, wsConnected && styles.livePillOk]}>
            <Wifi size={11} color={wsConnected ? '#6EE7B7' : '#FCD34D'} />
            <Text
              style={[
                styles.livePillText,
                { color: wsConnected ? '#6EE7B7' : '#FCD34D' },
              ]}
            >
              {wsConnected ? 'Live' : 'Sync'}
            </Text>
          </View>
        </View>

        {isRemoteWebActive ? (
          <>
            <View style={{ gap: 3 }}>
              {remoteState?.courseTitle ? (
                <Text style={styles.courseLabel} numberOfLines={1}>
                  {remoteState.courseTitle}
                </Text>
              ) : null}
              <Text style={styles.lessonTitle} numberOfLines={2}>
                {remoteState?.lessonTitle || 'აქტიური ლექცია'}
              </Text>
            </View>

            {/* Live Progress Bar */}
            <View style={{ gap: 6 }}>
              <View style={styles.progressTrack}>
                <LinearGradient
                  colors={['#00C896', '#A78BFA']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${progressPct}%` }]}
                />
              </View>
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatPlayerClock(positionSeconds)}</Text>
                <Text style={styles.timeText}>
                  {durationSeconds > 0 ? formatPlayerClock(durationSeconds) : '--:--'}
                </Text>
              </View>
            </View>

            {/* Remote Controls */}
            <View style={styles.remoteRow}>
              <Pressable
                style={styles.remoteSecBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'seekBy', deltaSeconds: -10 });
                }}
              >
                <RotateCcw size={20} color="#FFFFFF" />
                <Text style={styles.remoteSecText}>-10</Text>
              </Pressable>

              <Pressable
                style={styles.remotePlayBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'toggle' });
                }}
              >
                {remoteState?.isPlaying ? (
                  <Pause size={26} color="#0B0719" fill="#0B0719" />
                ) : (
                  <Play size={26} color="#0B0719" fill="#0B0719" />
                )}
              </Pressable>

              <Pressable
                style={styles.remoteSecBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'seekBy', deltaSeconds: 10 });
                }}
              >
                <RotateCw size={20} color="#FFFFFF" />
                <Text style={styles.remoteSecText}>+10</Text>
              </Pressable>
            </View>

            {/* 1-Click Handoff Button */}
            {courseId ? (
              <Pressable
                style={styles.handoffBtn}
                onPress={handleHandoffToPhone}
                disabled={isTransferring}
              >
                {isTransferring ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Smartphone size={16} color="#FFFFFF" />
                    <Text style={styles.handoffBtnText}>
                      გაგრძელება ტელეფონში ({formatPlayerClock(positionSeconds)})
                    </Text>
                  </>
                )}
              </Pressable>
            ) : null}
          </>
        ) : (
          <View style={styles.emptyBox}>
            <Sparkles size={28} color="#C4B5FD" />
            <Text style={styles.emptyTitle}>გახსენი ლექცია კომპიუტერზე</Text>
            <Text style={styles.emptySub}>
              როგორც კი unarai.com-ზე (ან TV ბრაუზერში) ჩართავ ვიდეოს, ეს ეკრანი ავტომატურად იქცევა დისტანციურ პულტად და AI თანამგზავრად.
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Companion Tabs */}
      {isRemoteWebActive && lessonId ? (
        <>
          <View style={styles.tabRow}>
            {[
              { key: 'moments' as const, label: 'მომენტები', icon: Clock },
              { key: 'notes' as const, label: 'ჩანიშვნა', icon: StickyNote },
              { key: 'ai' as const, label: 'AI მენტორი', icon: Bot },
            ].map((tab) => {
              const active = activeTab === tab.key;
              const Icon = tab.icon;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    playSound('tap');
                    setActiveTab(tab.key);
                  }}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                >
                  <Icon
                    size={15}
                    color={active ? '#FFFFFF' : palette.textSecondary}
                  />
                  <Text
                    style={[
                      styles.tabText,
                      active && { color: '#FFFFFF' },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeTab === 'moments' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                მთავარი მომენტები ({chapters.length})
              </Text>
              {chapters.length === 0 ? (
                <Text style={styles.mutedText}>
                  ამ ლექციისთვის მომენტები ჯერ არ არის დამატებული.
                </Text>
              ) : (
                chapters.map((ch, idx) => {
                  const isActive = idx === activeChapterIdx;
                  return (
                    <Pressable
                      key={`ss-ch-${idx}-${ch.seconds}`}
                      onPress={() => {
                        playSound('tap');
                        sendCommand({ command: 'seek', positionSeconds: ch.seconds });
                      }}
                      style={[
                        styles.momentRow,
                        isActive && styles.momentRowActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.momentBadge,
                          isActive && { backgroundColor: palette.violet },
                        ]}
                      >
                        <Text
                          style={[
                            styles.momentBadgeText,
                            isActive && { color: '#FFFFFF' },
                          ]}
                        >
                          {ch.timestamp}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.momentTitle,
                            isActive && { color: palette.violet },
                          ]}
                        >
                          {ch.title}
                        </Text>
                        {ch.note ? (
                          <Text style={styles.mutedText} numberOfLines={2}>
                            {ch.note}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          )}

          {activeTab === 'notes' && courseId && (
            <View style={styles.notesWrap}>
              <NotesQaTab
                lessonId={lessonId}
                courseId={courseId}
                currentTimestampSeconds={positionSeconds}
              />
            </View>
          )}

          {activeTab === 'ai' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                AI მენტორი • {formatPlayerClock(positionSeconds)}
              </Text>
              <Text style={styles.mutedText}>
                იკითხე ზუსტად იმ მომენტზე, რომელიც ახლა დიდ ეკრანზე მიდის.
              </Text>
              <View style={styles.aiInputRow}>
                <TextInput
                  style={[
                    styles.aiInput,
                    { fontSize: Math.round(13.5 * textScale) },
                  ]}
                  placeholder="მაგ: ამიხსენი ეს ნაწილი მარტივად..."
                  placeholderTextColor={palette.textMuted}
                  value={aiInput}
                  onChangeText={setAiInput}
                  multiline
                />
                <Pressable
                  style={[styles.aiSendBtn, aiSending && { opacity: 0.6 }]}
                  onPress={handleAskAi}
                  disabled={aiSending}
                >
                  {aiSending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Send size={16} color="#FFFFFF" />
                  )}
                </Pressable>
              </View>
              {aiAnswer ? (
                <View style={styles.aiAnswerBox}>
                  <Text style={styles.aiAnswerText}>{aiAnswer}</Text>
                </View>
              ) : null}
            </View>
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

const createStyles = (palette: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 40, gap: 14 },
    heroCard: {
      borderRadius: 22,
      padding: 18,
      gap: 14,
      borderWidth: 1,
      borderColor: 'rgba(167, 139, 250, 0.25)',
    },
    heroTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    deviceBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(196, 181, 253, 0.14)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    deviceBadgeText: { color: '#DDD6FE', fontSize: 11.5, fontWeight: '800' },
    livePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(252, 211, 77, 0.15)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
    },
    livePillOk: { backgroundColor: 'rgba(16, 185, 129, 0.18)' },
    livePillText: { fontSize: 10.5, fontWeight: '800' },
    courseLabel: { color: 'rgba(196, 181, 253, 0.8)', fontSize: 12, fontWeight: '600' },
    lessonTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', lineHeight: 24 },
    progressTrack: {
      height: 5,
      borderRadius: 99,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 99 },
    timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
    timeText: {
      color: 'rgba(255,255,255,0.78)',
      fontSize: 11.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    remoteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 24,
      paddingVertical: 4,
    },
    remoteSecBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: 'rgba(255,255,255,0.12)',
    },
    remoteSecText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800', marginTop: 1 },
    remotePlayBtn: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#6FFBBE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    handoffBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.24)',
      borderRadius: 14,
      paddingVertical: 12,
    },
    handoffBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
    emptyBox: { alignItems: 'center', paddingVertical: 18, gap: 8 },
    emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
    emptySub: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: 12.5,
      lineHeight: 19,
      textAlign: 'center',
    },
    tabRow: { flexDirection: 'row', gap: 8 },
    tabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    tabBtnActive: {
      backgroundColor: isDark ? '#4C1D95' : palette.violet,
      borderColor: isDark ? 'rgba(167, 139, 250, 0.45)' : palette.violet,
    },
    tabText: { fontSize: 12.5, fontWeight: '700', color: palette.textSecondary },
    card: {
      backgroundColor: palette.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 14,
      gap: 10,
    },
    cardTitle: { color: palette.textPrimary, fontSize: 14.5, fontWeight: '800' },
    mutedText: { color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 },
    momentRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      padding: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    momentRowActive: {
      borderColor: palette.violet,
      backgroundColor: isDark ? 'rgba(139, 92, 246, 0.14)' : palette.violetLight,
    },
    momentBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 7,
      backgroundColor: isDark ? 'rgba(167, 139, 250, 0.14)' : palette.violetLight,
    },
    momentBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      color: isDark ? '#C4B5FD' : palette.violet,
      fontVariant: ['tabular-nums'],
    },
    momentTitle: { color: palette.textPrimary, fontSize: 13.5, fontWeight: '700' },
    notesWrap: {
      minHeight: 340,
      backgroundColor: palette.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      overflow: 'hidden',
    },
    aiInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    aiInput: {
      flex: 1,
      minHeight: 44,
      maxHeight: 110,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: palette.textPrimary,
    },
    aiSendBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: palette.violet,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aiAnswerBox: {
      backgroundColor: isDark ? 'rgba(139, 92, 246, 0.12)' : palette.violetLight,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(167, 139, 250, 0.3)' : palette.border,
    },
    aiAnswerText: { color: palette.textPrimary, fontSize: 13, lineHeight: 20 },
  });
