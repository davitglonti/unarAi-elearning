import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type GestureResponderEvent,
  type LayoutChangeEvent,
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
  Check,
  Clock,
  Maximize,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  StickyNote,
  Volume2,
  VolumeX,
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
const REMOTE_SPEEDS = [1, 1.25, 1.5, 2] as const;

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
    sendSnippetToPc,
    takeoverOnMobile,
  } = useSecondScreenState({ enabled: isAuthenticated });

  const [activeTab, setActiveTab] = useState<CompanionTab>('moments');
  const [isTransferring, setIsTransferring] = useState(false);

  // Scrubbable progress bar state
  const [scrubWidth, setScrubWidth] = useState(1);
  const [scrubSec, setScrubSec] = useState<number | null>(null);
  const scrubSecRef = useRef<number | null>(null);

  // Volume bar state
  const [volWidth, setVolWidth] = useState(1);
  const [volPreview, setVolPreview] = useState<number | null>(null);
  const volPreviewRef = useRef<number | null>(null);

  // AI Mentor & Send-to-PC state
  const [aiInput, setAiInput] = useState('');
  const [aiSending, setAiSending] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [sentFeedback, setSentFeedback] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const lessonId = remoteState?.lessonId || '';
  const courseId = remoteState?.courseId || '';
  const durationSeconds = remoteState?.durationSeconds ?? 0;
  const livePositionSeconds = remoteState?.positionSeconds ?? 0;
  const shownPosition = scrubSec !== null ? scrubSec : livePositionSeconds;
  const progressPct =
    durationSeconds > 0
      ? Math.max(0, Math.min(100, (shownPosition / durationSeconds) * 100))
      : 0;

  const activeSpeed = remoteState?.playbackRate ?? 1;
  const isMuted = Boolean(remoteState?.isMuted);
  const isFullscreen = Boolean(remoteState?.isFullscreen);
  const liveVolume = isMuted ? 0 : Math.max(0, Math.min(1, remoteState?.volume ?? 1));
  const shownVolume = volPreview !== null ? volPreview : liveVolume;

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

  const activeChapterIdx = findActiveTimestampIndex(chapters, shownPosition);

  const calcScrubSeconds = (evt: GestureResponderEvent): number => {
    if (durationSeconds <= 0) return 0;
    const x = evt.nativeEvent.locationX;
    const ratio = Math.max(0, Math.min(1, x / Math.max(1, scrubWidth)));
    return Math.round(ratio * durationSeconds);
  };

  const calcVolume = (evt: GestureResponderEvent): number => {
    const x = evt.nativeEvent.locationX;
    const ratio = Math.max(0, Math.min(1, x / Math.max(1, volWidth)));
    return Math.round(ratio * 100) / 100;
  };

  const handleHandoffToPhone = async () => {
    if (!courseId || isTransferring) return;
    playSound('tap');
    setIsTransferring(true);
    try {
      const event = await takeoverOnMobile();
      const targetCourseId = event?.courseId || courseId;
      const targetLessonId = event?.lessonId || lessonId;
      const targetPos = event?.positionSeconds ?? livePositionSeconds;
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
    setSentFeedback('idle');
    try {
      const clock = formatPlayerClock(livePositionSeconds);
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

  const handleSendToPc = async (text: string, customTitle?: string) => {
    const clean = text.trim();
    if (!clean || sentFeedback === 'sending') return;
    playSound('tap');
    setSentFeedback('sending');
    const clock = formatPlayerClock(livePositionSeconds);
    const ok = await sendSnippetToPc(clean, customTitle || `AI მენტორი • ${clock}`);
    if (ok) {
      playSound('correct');
      setSentFeedback('sent');
      setTimeout(() => setSentFeedback('idle'), 2200);
    } else {
      playSound('wrong');
      setSentFeedback('error');
      setTimeout(() => setSentFeedback('idle'), 2200);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Couch Remote Card */}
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

            {/* Interactive Scrubbable Progress Bar */}
            <View style={{ gap: 6 }}>
              <View
                style={styles.scrubTouchArea}
                onLayout={(e: LayoutChangeEvent) =>
                  setScrubWidth(e.nativeEvent.layout.width || 1)
                }
                onStartShouldSetResponder={() => durationSeconds > 0}
                onMoveShouldSetResponder={() => durationSeconds > 0}
                onResponderGrant={(e) => {
                  const sec = calcScrubSeconds(e);
                  scrubSecRef.current = sec;
                  setScrubSec(sec);
                }}
                onResponderMove={(e) => {
                  const sec = calcScrubSeconds(e);
                  scrubSecRef.current = sec;
                  setScrubSec(sec);
                }}
                onResponderRelease={() => {
                  const target = scrubSecRef.current;
                  scrubSecRef.current = null;
                  setScrubSec(null);
                  if (target !== null) {
                    playSound('tap');
                    sendCommand({ command: 'seek', positionSeconds: target });
                  }
                }}
                onResponderTerminate={() => {
                  scrubSecRef.current = null;
                  setScrubSec(null);
                }}
              >
                <View style={styles.progressTrack}>
                  <LinearGradient
                    colors={['#00C896', '#A78BFA']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.progressFill, { width: `${progressPct}%` }]}
                  />
                </View>
                {durationSeconds > 0 && (
                  <View
                    style={[
                      styles.scrubThumb,
                      { left: `${progressPct}%` },
                      scrubSec !== null && styles.scrubThumbActive,
                    ]}
                  />
                )}
              </View>
              <View style={styles.timeRow}>
                <Text
                  style={[
                    styles.timeText,
                    scrubSec !== null && { color: '#6EE7B7', fontWeight: '800' },
                  ]}
                >
                  {formatPlayerClock(shownPosition)}
                </Text>
                <Text style={styles.timeText}>
                  {durationSeconds > 0 ? formatPlayerClock(durationSeconds) : '--:--'}
                </Text>
              </View>
            </View>

            {/* Full Transport Remote: Prev | -10 | Play/Pause | +10 | Next */}
            <View style={styles.remoteRow}>
              <Pressable
                style={styles.remoteNavBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'prevLesson' });
                }}
              >
                <SkipBack size={18} color="#E9D5FF" />
              </Pressable>

              <Pressable
                style={styles.remoteSecBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'seekBy', deltaSeconds: -10 });
                }}
              >
                <RotateCcw size={18} color="#FFFFFF" />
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
                <RotateCw size={18} color="#FFFFFF" />
                <Text style={styles.remoteSecText}>+10</Text>
              </Pressable>

              <Pressable
                style={styles.remoteNavBtn}
                onPress={() => {
                  playSound('tap');
                  sendCommand({ command: 'nextLesson' });
                }}
              >
                <SkipForward size={18} color="#E9D5FF" />
              </Pressable>
            </View>

            {/* Compact Couch Remote Bar: Speed + Volume Slider/Mute + Fullscreen */}
            <View style={styles.couchBar}>
              <View style={styles.speedChipsRow}>
                {REMOTE_SPEEDS.map((spd) => {
                  const active = Math.abs(activeSpeed - spd) < 0.05;
                  return (
                    <Pressable
                      key={`spd-${spd}`}
                      onPress={() => {
                        playSound('tap');
                        sendCommand({ command: 'speed', value: spd });
                      }}
                      style={[
                        styles.speedChip,
                        active && styles.speedChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.speedChipText,
                          active && styles.speedChipTextActive,
                        ]}
                      >
                        {spd}x
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.volumeRow}>
                <Pressable
                  style={styles.couchIconBtn}
                  onPress={() => {
                    playSound('tap');
                    sendCommand({ command: 'mute', flag: !isMuted });
                  }}
                >
                  {isMuted || shownVolume <= 0.01 ? (
                    <VolumeX size={16} color="#FCA5A5" />
                  ) : (
                    <Volume2 size={16} color="#FFFFFF" />
                  )}
                </Pressable>

                <View
                  style={styles.volTouchArea}
                  onLayout={(e: LayoutChangeEvent) =>
                    setVolWidth(e.nativeEvent.layout.width || 1)
                  }
                  onStartShouldSetResponder={() => true}
                  onMoveShouldSetResponder={() => true}
                  onResponderGrant={(e) => {
                    const v = calcVolume(e);
                    volPreviewRef.current = v;
                    setVolPreview(v);
                  }}
                  onResponderMove={(e) => {
                    const v = calcVolume(e);
                    volPreviewRef.current = v;
                    setVolPreview(v);
                  }}
                  onResponderRelease={() => {
                    const target = volPreviewRef.current;
                    volPreviewRef.current = null;
                    setVolPreview(null);
                    if (target !== null) {
                      sendCommand({ command: 'volume', value: target });
                    }
                  }}
                  onResponderTerminate={() => {
                    volPreviewRef.current = null;
                    setVolPreview(null);
                  }}
                >
                  <View style={styles.volTrack}>
                    <View
                      style={[
                        styles.volFill,
                        { width: `${Math.round(shownVolume * 100)}%` },
                      ]}
                    />
                  </View>
                  <View
                    style={[
                      styles.volThumb,
                      { left: `${Math.round(shownVolume * 100)}%` },
                    ]}
                  />
                </View>

                <Text style={styles.volPctText}>
                  {Math.round(shownVolume * 100)}%
                </Text>

                <Pressable
                  style={[
                    styles.couchIconBtn,
                    isFullscreen && styles.couchIconBtnActive,
                  ]}
                  onPress={() => {
                    playSound('tap');
                    sendCommand({ command: 'fullscreen' });
                  }}
                >
                  {isFullscreen ? (
                    <Minimize2 size={15} color="#0B0719" />
                  ) : (
                    <Maximize size={15} color="#FFFFFF" />
                  )}
                </Pressable>
              </View>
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
                      გაგრძელება ტელეფონში ({formatPlayerClock(livePositionSeconds)})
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
              როგორც კი unarai.com-ზე (ან TV ბრაუზერში) ჩართავ ვიდეოს, ეს ეკრანი ავტომატურად იქცევა დივნის პულტად და AI თანამგზავრად.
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
                currentTimestampSeconds={livePositionSeconds}
              />
            </View>
          )}

          {activeTab === 'ai' && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                AI მენტორი • {formatPlayerClock(livePositionSeconds)}
              </Text>
              <Text style={styles.mutedText}>
                იკითხე კოდზე ან ახსნაზე და 1 შეხებით გაგზავნე პასუხი პირდაპირ კომპიუტერის ეკრანზე (Copy ღილაკით).
              </Text>
              <View style={styles.aiInputRow}>
                <TextInput
                  style={[
                    styles.aiInput,
                    { fontSize: Math.round(13.5 * textScale) },
                  ]}
                  placeholder="მაგ: მომეცი ამ კოდის მაგალითი..."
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

              {aiInput.trim().length > 0 && (
                <Pressable
                  style={styles.sendRawPcBtn}
                  onPress={() => handleSendToPc(aiInput, `ჩანიშვნა • ${formatPlayerClock(livePositionSeconds)}`)}
                  disabled={sentFeedback === 'sending'}
                >
                  <Monitor size={14} color={palette.violet} />
                  <Text style={styles.sendRawPcText}>
                    ტექსტის / კოდის გაგზავნა კომპიუტერზე
                  </Text>
                </Pressable>
              )}

              {aiAnswer ? (
                <View style={styles.aiAnswerBox}>
                  <Text style={styles.aiAnswerText}>{aiAnswer}</Text>
                  <Pressable
                    style={[
                      styles.sendAnswerPcBtn,
                      sentFeedback === 'sent' && { backgroundColor: palette.emerald },
                    ]}
                    onPress={() => handleSendToPc(aiAnswer)}
                    disabled={sentFeedback === 'sending'}
                  >
                    {sentFeedback === 'sending' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : sentFeedback === 'sent' ? (
                      <>
                        <Check size={15} color="#FFFFFF" />
                        <Text style={styles.sendAnswerPcText}>გაიგზავნა კომპიუტერზე!</Text>
                      </>
                    ) : (
                      <>
                        <Monitor size={15} color="#FFFFFF" />
                        <Text style={styles.sendAnswerPcText}>კომპიუტერზე გაგზავნა</Text>
                      </>
                    )}
                  </Pressable>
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
      gap: 13,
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
    scrubTouchArea: {
      height: 24,
      justifyContent: 'center',
      position: 'relative',
    },
    progressTrack: {
      height: 6,
      borderRadius: 99,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: 99 },
    scrubThumb: {
      position: 'absolute',
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: '#6FFBBE',
      borderWidth: 2,
      borderColor: '#0B0719',
      marginLeft: -7,
    },
    scrubThumbActive: {
      width: 18,
      height: 18,
      borderRadius: 9,
      marginLeft: -9,
    },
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
      justifyContent: 'space-between',
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    remoteNavBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    remoteSecBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: 'rgba(255,255,255,0.12)',
    },
    remoteSecText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', marginTop: 1 },
    remotePlayBtn: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: '#6FFBBE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    couchBar: {
      backgroundColor: 'rgba(255,255,255,0.07)',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.12)',
      padding: 10,
      gap: 10,
    },
    speedChipsRow: {
      flexDirection: 'row',
      gap: 6,
    },
    speedChip: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: 'rgba(255,255,255,0.08)',
      alignItems: 'center',
    },
    speedChipActive: {
      backgroundColor: '#6C2BFF',
    },
    speedChipText: {
      color: 'rgba(255,255,255,0.78)',
      fontSize: 12,
      fontWeight: '700',
    },
    speedChipTextActive: {
      color: '#FFFFFF',
      fontWeight: '800',
    },
    volumeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    couchIconBtn: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: 'rgba(255,255,255,0.12)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    couchIconBtnActive: {
      backgroundColor: '#6FFBBE',
    },
    volTouchArea: {
      flex: 1,
      height: 24,
      justifyContent: 'center',
      position: 'relative',
    },
    volTrack: {
      height: 5,
      borderRadius: 99,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    volFill: {
      height: '100%',
      borderRadius: 99,
      backgroundColor: '#A78BFA',
    },
    volThumb: {
      position: 'absolute',
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: '#FFFFFF',
      marginLeft: -6,
    },
    volPctText: {
      width: 34,
      textAlign: 'right',
      color: 'rgba(255,255,255,0.8)',
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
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
    sendRawPcBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: palette.violetLight,
      borderWidth: 1,
      borderColor: palette.border,
    },
    sendRawPcText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: palette.violet,
    },
    aiAnswerBox: {
      backgroundColor: isDark ? 'rgba(139, 92, 246, 0.12)' : palette.violetLight,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(167, 139, 250, 0.3)' : palette.border,
      gap: 10,
    },
    aiAnswerText: { color: palette.textPrimary, fontSize: 13, lineHeight: 20 },
    sendAnswerPcBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: palette.violet,
      paddingVertical: 10,
      borderRadius: 11,
    },
    sendAnswerPcText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
  });
