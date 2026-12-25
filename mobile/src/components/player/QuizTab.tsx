import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as SecureStore from 'expo-secure-store';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { ApiError } from '@/src/api/httpClient';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';
import type { QuizQuestion, QuizSessionDto, QuizSubmitResult } from '@/src/types/api';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const MAX_STRIKES = 3;

function cooldownKey(lessonId: string): string {
  return `unarai_quiz_cooldown_v1_${lessonId}`;
}

async function readStoredUnlockMs(lessonId: string): Promise<number> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(cooldownKey(lessonId))
          : null
        : await SecureStore.getItemAsync(cooldownKey(lessonId));
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

async function writeStoredUnlockMs(lessonId: string, unlockMs: number | null): Promise<void> {
  try {
    const key = cooldownKey(lessonId);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        if (unlockMs && unlockMs > Date.now()) {
          localStorage.setItem(key, String(unlockMs));
        } else {
          localStorage.removeItem(key);
        }
      }
      return;
    }
    if (unlockMs && unlockMs > Date.now()) {
      await SecureStore.setItemAsync(key, String(unlockMs));
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  } catch {
    // ignore storage failures
  }
}

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface QuizTabProps {
  courseId: string;
  lessonId: string;
  onExamStateChange?: (active: boolean) => void;
}

export function QuizTab({ courseId, lessonId, onExamStateChange }: QuizTabProps) {
  usePreventScreenCapture();

  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { palette: colors, reducedMotion } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [examOpen, setExamOpen] = useState(false);

  useEffect(() => {
    onExamStateChange?.(examOpen);
    return () => {
      onExamStateChange?.(false);
    };
  }, [examOpen, onExamStateChange]);
  const [session, setSession] = useState<QuizSessionDto | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [strikeCount, setStrikeCount] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [cooldownUnlockAtMs, setCooldownUnlockAtMs] = useState<number | null>(null);
  const [result, setResult] = useState<QuizSubmitResult | null>(null);

  const answersRef = useRef(answers);
  const strikeRef = useRef(strikeCount);
  const currentIndexRef = useRef(currentIndex);
  const submittingRef = useRef(false);

  const applyCooldownSeconds = useCallback(
    (seconds: number) => {
      const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
      if (safe > 0) {
        const unlockMs = Date.now() + safe * 1000;
        setCooldownUnlockAtMs(unlockMs);
        setCooldownSec(safe);
        writeStoredUnlockMs(lessonId, unlockMs);
      } else {
        setCooldownUnlockAtMs(null);
        setCooldownSec(0);
        writeStoredUnlockMs(lessonId, null);
      }
    },
    [lessonId]
  );

  // Reset exam state cleanly when switching lessons
  useEffect(() => {
    setExamOpen(false);
    setSession(null);
    setCurrentIndex(0);
    setAnswers({});
    setStrikeCount(0);
    setRemainingSeconds(null);
    setResult(null);
    submittingRef.current = false;
  }, [lessonId]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);
  useEffect(() => {
    strikeRef.current = strikeCount;
  }, [strikeCount]);
  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  const quizQuery = useQuery({
    queryKey: ['lesson-quiz', lessonId],
    queryFn: () => api.quizzes.getByLesson(lessonId),
    enabled: Boolean(lessonId),
  });

  const quiz = quizQuery.data;

  // Sync DB cooldown timer (server value wins, persisted locally against app restarts/backgrounding)
  useEffect(() => {
    let active = true;
    const syncCooldown = async () => {
      const serverSec = Number(quiz?.remainingCooldownSeconds || 0);
      const storedUnlockMs = await readStoredUnlockMs(lessonId);
      const storedSec =
        storedUnlockMs > Date.now()
          ? Math.ceil((storedUnlockMs - Date.now()) / 1000)
          : 0;
      if (!active) return;
      const effectiveSec = Math.max(serverSec, storedSec);
      if (effectiveSec > 0) {
        const unlockMs = Date.now() + effectiveSec * 1000;
        setCooldownUnlockAtMs(unlockMs);
        setCooldownSec(effectiveSec);
        if (serverSec > 0) {
          writeStoredUnlockMs(lessonId, unlockMs);
        }
      } else {
        setCooldownUnlockAtMs(null);
        setCooldownSec(0);
        writeStoredUnlockMs(lessonId, null);
      }
    };
    syncCooldown();
    return () => {
      active = false;
    };
  }, [lessonId, quiz?.remainingCooldownSeconds]);

  // Timestamp-based cooldown countdown (never drifts when backgrounded)
  useEffect(() => {
    if (!cooldownUnlockAtMs) return;
    const update = () => {
      const rem = Math.max(0, Math.ceil((cooldownUnlockAtMs - Date.now()) / 1000));
      setCooldownSec(rem);
      if (rem <= 0) {
        setCooldownUnlockAtMs(null);
        writeStoredUnlockMs(lessonId, null);
        queryClient.invalidateQueries({ queryKey: ['lesson-quiz', lessonId] });
      }
    };
    update();
    const t = setInterval(update, 1000);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      clearInterval(t);
      appSub.remove();
    };
  }, [cooldownUnlockAtMs, queryClient, lessonId]);

  const submitMutation = useMutation({
    mutationFn: (opts?: { isTimedOut?: boolean; strikes?: number }) => {
      if (!quiz) throw new Error('ტესტი ვერ მოიძებნა.');
      return api.quizzes.submit(quiz.id, answersRef.current, {
        isTimedOut: Boolean(opts?.isTimedOut),
        strikeCount: opts?.strikes ?? strikeRef.current,
      });
    },
    onSuccess: (res) => {
      submittingRef.current = false;
      setResult(res);
      setSession(null);
      setRemainingSeconds(null);
      if (res.passed) {
        applyCooldownSeconds(0);
        playSound('correct');
      } else {
        const cd = Number(res.remainingCooldownSeconds || 0);
        if (res.isInCooldown && cd > 0) {
          applyCooldownSeconds(cd);
        } else {
          applyCooldownSeconds(0);
        }
        playSound('wrong');
      }
      if (res.passed || res.lessonCompleted) {
        queryClient.invalidateQueries({ queryKey: ['course-learn', courseId] });
        queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      }
      queryClient.invalidateQueries({ queryKey: ['lesson-quiz', lessonId] });
    },
    onError: (err) => {
      submittingRef.current = false;
      if (err instanceof ApiError && err.status === 429) {
        const data = err.data as { remainingSeconds?: number; retryAfter?: number } | undefined;
        const rem = Number(data?.remainingSeconds ?? data?.retryAfter ?? 0);
        if (rem > 0) {
          applyCooldownSeconds(rem);
        }
        setExamOpen(false);
        queryClient.invalidateQueries({ queryKey: ['lesson-quiz', lessonId] });
      }
      appAlert(
        'შეზღუდვა',
        err instanceof Error ? err.message : 'ტესტის გაგზავნა ვერ მოხერხდა.'
      );
    },
  });

  const triggerAutoSubmit = useCallback(
    (isTimedOut: boolean, nextStrikes: number) => {
      if (submittingRef.current || result) return;
      submittingRef.current = true;
      submitMutation.mutate({ isTimedOut, strikes: nextStrikes });
    },
    [result, submitMutation]
  );

  const startSessionMutation = useMutation({
    mutationFn: async () => {
      if (!quiz) throw new Error('ტესტი ვერ მოიძებნა.');
      return api.quizzes.startSession(quiz.id);
    },
    onSuccess: (started) => {
      setResult(null);
      setSession(started);
      setAnswers(started.answers || {});
      setCurrentIndex(started.currentQuestionIndex || 0);
      setStrikeCount(started.strikeCount || 0);
      setRemainingSeconds(
        typeof started.remainingSeconds === 'number' && started.remainingSeconds > 0
          ? started.remainingSeconds
          : null
      );
      setExamOpen(true);
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 429) {
        const data = err.data as { remainingSeconds?: number; retryAfter?: number } | undefined;
        const rem = Number(data?.remainingSeconds ?? data?.retryAfter ?? 0);
        if (rem > 0) {
          applyCooldownSeconds(rem);
        }
        queryClient.invalidateQueries({ queryKey: ['lesson-quiz', lessonId] });
      }
      appAlert(
        'ტესტის დაწყება შეზღუდულია',
        err instanceof Error ? err.message : 'სცადე მოგვიანებით.'
      );
    },
  });

  // Live countdown timer from DB session
  useEffect(() => {
    if (!examOpen || result || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      triggerAutoSubmit(true, strikeRef.current);
      return;
    }
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          triggerAutoSubmit(true, strikeRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [examOpen, result, remainingSeconds !== null, triggerAutoSubmit]);

  // Anti-cheat: detect app switch / backgrounding during active exam
  useEffect(() => {
    if (!examOpen || result || !quiz) return;
    let wasBackground = false;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        wasBackground = true;
      } else if (nextState === 'active' && wasBackground) {
        wasBackground = false;
        const nextStrikes = strikeRef.current + 1;
        setStrikeCount(nextStrikes);
        api.quizzes
          .saveSessionProgress(quiz.id, {
            answers: answersRef.current,
            currentQuestionIndex: currentIndexRef.current,
            strikeCount: nextStrikes,
          })
          .catch(() => {});

        if (nextStrikes >= MAX_STRIKES) {
          appAlert(
            'ტესტი ავტომატურად დასრულდა',
            `აპლიკაციიდან გასვლის ლიმიტი (${MAX_STRIKES}/${MAX_STRIKES}) ამოიწურა. შენი მიმდინარე პასუხები გაიგზავნა.`
          );
          triggerAutoSubmit(false, nextStrikes);
        } else {
          appAlert(
            `გაფრთხილება (${nextStrikes}/${MAX_STRIKES})`,
            'ტესტის მიმდინარეობისას სხვა აპში გადასვლა აკრძალულია. 3 გაფრთხილების შემდეგ ტესტი ავტომატურად დასრულდება.'
          );
        }
      }
    });
    return () => sub.remove();
  }, [examOpen, result, quiz, triggerAutoSubmit]);

  const persistProgress = useCallback(
    (nextAnswers: Record<string, string>, nextIdx: number) => {
      if (!quiz) return;
      api.quizzes
        .saveSessionProgress(quiz.id, {
          answers: nextAnswers,
          currentQuestionIndex: nextIdx,
          strikeCount: strikeRef.current,
        })
        .catch(() => {});
    },
    [quiz]
  );

  if (quizQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.violet} />
      </View>
    );
  }

  if (!quiz || !quiz.questions?.length) {
    return (
      <View style={styles.center}>
        <UnarFox
          mood="empty"
          size={64}
          message="ამ გაკვეთილს ტესტი ჯერ არ აქვს დამატებული."
        />
      </View>
    );
  }

  const activeQuestions: QuizQuestion[] =
    session?.questions && session.questions.length > 0
      ? session.questions
      : quiz.questions;
  const totalCount = activeQuestions.length;
  const answeredCount = Object.keys(answers).length;
  const safeIndex = Math.min(currentIndex, totalCount - 1);
  const currentQuestion = activeQuestions[safeIndex];
  const isLast = safeIndex === totalCount - 1;
  const currentSelected = currentQuestion ? answers[currentQuestion.id] : undefined;

  const handleCloseExam = () => {
    if (result) {
      setExamOpen(false);
      return;
    }
    appAlert(
      'ტესტიდან გასვლა',
      'ტესტის დრო ბაზაში გრძელდება. ნამდვილად გსურს დროებით დახურვა?',
      [
        { text: 'გაგრძელება', style: 'cancel' },
        {
          text: 'დახურვა',
          style: 'destructive',
          onPress: () => setExamOpen(false),
        },
      ]
    );
  };

  // Intro Gate Screen (never reveals questions until "ტესტის დაწყება" is pressed)
  return (
    <>
      <ScrollView contentContainerStyle={styles.scroll}>
        <LinearGradient
          colors={['#0B0719', '#1D0F42', '#3B178A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.introHero}
        >
          <View style={styles.introBadge}>
            <ShieldCheck size={13} color="#6FFBBE" />
            <Text style={styles.introBadgeText}>დაცული გამოცდის რეჟიმი</Text>
          </View>
          <Text style={styles.introTitle}>{quiz.title || 'ლექციის ტესტი'}</Text>
          {quiz.description ? (
            <Text style={styles.introDesc}>{quiz.description}</Text>
          ) : null}

          <View style={styles.metaGrid}>
            <View style={styles.metaPill}>
              <HelpCircle size={13} color="#6FFBBE" />
              <Text style={styles.metaPillText}>{quiz.questions.length} კითხვა</Text>
            </View>
            <View style={styles.metaPill}>
              <CheckCircle2 size={13} color="#C4B5FD" />
              <Text style={styles.metaPillText}>
                ზღვარი: {quiz.passingScorePercentage}%
              </Text>
            </View>
            {quiz.activeSession && !quiz.activeSession.isExpired && (
              <View style={styles.metaPill}>
                <Clock size={13} color="#FCD34D" />
                <Text style={styles.metaPillText}>
                  დარჩა: {formatTimer(quiz.activeSession.remainingSeconds)}
                </Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* Anti-cheat rules notice */}
        <View style={styles.rulesCard}>
          <View style={styles.rulesHeader}>
            <ShieldAlert size={16} color={colors.amber} />
            <Text style={styles.rulesTitle}>ტესტირების წესები</Text>
          </View>
          <Text style={styles.ruleLine}>
            • ტესტი იხსნება სრულ ეკრანზე (ვიდეო დამალულია).
          </Text>
          <Text style={styles.ruleLine}>
            • დრო და პროგრესი ითვლება სერვერზე — აპის დახურვით დრო არ ჩერდება.
          </Text>
          <Text style={styles.ruleLine}>
            • სქრინშოთი, ეკრანის ჩაწერა და ტექსტის კოპირება შეზღუდულია.
          </Text>
          <Text style={styles.ruleLine}>
            • სხვა აპლიკაციაში გადასვლაზე იწერება გაფრთხილება ({MAX_STRIKES} გაფრთხილებაზე ავტო-დასრულება).
          </Text>
        </View>

        {cooldownSec > 0 ? (
          <View style={styles.cooldownBox}>
            <Clock size={18} color={colors.amber} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cooldownTitle}>ხელახალი ცდის მოლოდინი</Text>
              <Text style={styles.cooldownSub}>
                შემდეგი ცდა ხელმისაწვდომი იქნება {formatTimer(cooldownSec)}-ში.
              </Text>
            </View>
          </View>
        ) : (
          <Pressable
            style={[
              styles.startBtn,
              startSessionMutation.isPending && { opacity: 0.7 },
            ]}
            onPress={() => startSessionMutation.mutate()}
            disabled={startSessionMutation.isPending}
          >
            {startSessionMutation.isPending ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Play size={17} color={colors.white} fill={colors.white} />
                <Text style={styles.startBtnText}>
                  {quiz.activeSession && !quiz.activeSession.isExpired
                    ? 'ტესტის გაგრძელება'
                    : 'ტესტის დაწყება'}
                </Text>
              </>
            )}
          </Pressable>
        )}
      </ScrollView>

      {/* Dedicated Fullscreen Proctored Exam Modal */}
      <Modal
        visible={examOpen}
        animationType={reducedMotion ? 'none' : 'slide'}
        statusBarTranslucent={false}
        onRequestClose={handleCloseExam}
      >
        <View style={styles.modalRoot}>
          {/* Top Proctored Bar with Android + iOS safe-area inset */}
          <View
            style={[
              styles.examHeader,
              {
                paddingTop:
                  Math.max(
                    insets.top,
                    Platform.OS === 'android' ? StatusBar.currentHeight || 28 : 12
                  ) + 8,
              },
            ]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.examHeaderTitle} numberOfLines={1} selectable={false}>
                {quiz.title || 'ტესტი'}
              </Text>
              {!result && (
                <Text style={styles.examHeaderSub} numberOfLines={1} selectable={false}>
                  კითხვა {safeIndex + 1}/{totalCount} • გაფრთხილება {strikeCount}/{MAX_STRIKES}
                </Text>
              )}
            </View>

            {!result && remainingSeconds !== null && (
              <View
                style={[
                  styles.timerPill,
                  remainingSeconds <= 60 && styles.timerPillDanger,
                ]}
              >
                <Clock
                  size={14}
                  color={remainingSeconds <= 60 ? '#FCA5A5' : '#6FFBBE'}
                />
                <Text
                  style={[
                    styles.timerText,
                    remainingSeconds <= 60 && { color: '#FCA5A5' },
                  ]}
                >
                  {formatTimer(remainingSeconds)}
                </Text>
              </View>
            )}

            <Pressable style={styles.closeBtn} onPress={handleCloseExam} hitSlop={8}>
              <X size={18} color={colors.textPrimary} />
            </Pressable>
          </View>

          {result ? (
            <ScrollView contentContainerStyle={styles.scroll}>
              <LinearGradient
                colors={
                  result.passed
                    ? ['#052E16', '#064E3B', '#0F172A']
                    : ['#450A0A', '#7F1D1D', '#1E1B4B']
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.resultHero}
              >
                <UnarFox mood={result.passed ? 'celebrate' : 'mentor'} size={74} />

                <View
                  style={[
                    styles.scoreCircle,
                    {
                      borderColor: result.passed ? '#34D399' : '#F87171',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.resultScore,
                      { color: result.passed ? '#6FFBBE' : '#FCA5A5' },
                    ]}
                  >
                    {result.scorePercentage}%
                  </Text>
                </View>

                <Text style={styles.resultHeading}>
                  {result.passed ? 'ტესტი ჩაბარებულია!' : 'ტესტი ვერ ჩაბარდა'}
                </Text>

                <View style={styles.resultStatsRow}>
                  <View style={styles.resultStatPill}>
                    <Text style={styles.resultStatText}>
                      სწორი: {result.correctAnswersCount}/{result.totalQuestions}
                    </Text>
                  </View>
                  <View style={styles.resultStatPill}>
                    <Text style={styles.resultStatText}>
                      ბარიერი: {quiz.passingScorePercentage}%
                    </Text>
                  </View>
                  {result.attemptsCount ? (
                    <View style={styles.resultStatPill}>
                      <Text style={styles.resultStatText}>
                        ცდა #{result.attemptsCount}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {result.feedbackMessage ? (
                  <Text style={styles.resultMsg}>{result.feedbackMessage}</Text>
                ) : null}

                {(result.isInCooldown || cooldownSec > 0) && (
                  <View style={styles.resultCooldownPill}>
                    <Clock size={14} color="#FCD34D" />
                    <Text style={styles.resultCooldownText}>
                      3 წარუმატებელი ცდის შემდეგ მოქმედებს მოლოდინი:{' '}
                      {formatTimer(cooldownSec || result.remainingCooldownSeconds || 0)}
                    </Text>
                  </View>
                )}

                <View style={styles.resultActions}>
                  {!result.isInCooldown && cooldownSec <= 0 && (
                    <Pressable
                      style={styles.retryBtn}
                      onPress={() => startSessionMutation.mutate()}
                      disabled={startSessionMutation.isPending}
                    >
                      <RotateCcw size={15} color="#0B0719" />
                      <Text style={styles.retryText}>თავიდან გავლა</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={styles.doneBtn}
                    onPress={() => setExamOpen(false)}
                  >
                    <Text style={styles.doneBtnText}>გაკვეთილზე დაბრუნება</Text>
                  </Pressable>
                </View>
              </LinearGradient>

              {!result.passed && (
                <View style={styles.rulesCard}>
                  <Text style={styles.ruleLine}>
                    სწორი პასუხები და განმარტებები გამოჩნდება ტესტის წარმატებით ჩაბარების შემდეგ.
                  </Text>
                </View>
              )}

              {activeQuestions.map((q, qIdx) => {
                const feedback = result.questionFeedbacks?.find((f) => f.questionId === q.id);
                const selectedOptionId = answers[q.id];
                return (
                  <View key={q.id} style={styles.qCard}>
                    <Text style={styles.qTitle} selectable={false}>
                      {qIdx + 1}. {q.questionText}
                    </Text>
                    <View style={styles.optionsList}>
                      {q.options.map((opt, optIdx) => {
                        const isSelected = selectedOptionId === opt.id;
                        const isCorrectOpt = Boolean(
                          feedback?.correctOptionId && feedback.correctOptionId === opt.id
                        );
                        const isCorrectSelected = isSelected && Boolean(feedback?.isCorrect);
                        const isWrongSelected = isSelected && !feedback?.isCorrect;
                        return (
                          <View
                            key={opt.id}
                            style={[
                              styles.optBtn,
                              (isCorrectOpt || isCorrectSelected) && styles.optBtnCorrect,
                              isWrongSelected && styles.optBtnWrong,
                            ]}
                          >
                            <Text style={styles.optLetter} selectable={false}>
                              {OPTION_LETTERS[optIdx] || optIdx + 1}
                            </Text>
                            <Text style={styles.optText} selectable={false}>
                              {opt.optionText}
                            </Text>
                            {(isCorrectOpt || isCorrectSelected) && (
                              <CheckCircle2 size={16} color={colors.emerald} />
                            )}
                            {isWrongSelected && (
                              <XCircle size={16} color={colors.danger} />
                            )}
                          </View>
                        );
                      })}
                    </View>
                    {feedback?.explanation ? (
                      <Text style={styles.explanation} selectable={false}>
                        ახსნა: {feedback.explanation}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={styles.scroll}>
              {/* Progress Bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${((safeIndex + 1) / totalCount) * 100}%` },
                  ]}
                />
              </View>

              {/* Clickable Question Navigator (shows answered vs unanswered) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.qNavRow}
              >
                {activeQuestions.map((q, qIdx) => {
                  const isAnswered = Boolean(answers[q.id]);
                  const isCurrent = qIdx === safeIndex;
                  return (
                    <Pressable
                      key={`qnav-${q.id}`}
                      onPress={() => {
                        setCurrentIndex(qIdx);
                        persistProgress(answers, qIdx);
                      }}
                      style={[
                        styles.qNavPill,
                        isAnswered && styles.qNavPillAnswered,
                        isCurrent && styles.qNavPillCurrent,
                      ]}
                    >
                      <Text
                        style={[
                          styles.qNavPillText,
                          isAnswered && styles.qNavPillTextAnswered,
                          isCurrent && styles.qNavPillTextCurrent,
                        ]}
                      >
                        {qIdx + 1}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {strikeCount > 0 && (
                <View style={styles.strikeBanner}>
                  <AlertTriangle size={14} color={colors.danger} />
                  <Text style={styles.strikeBannerText} selectable={false}>
                    გაფრთხილება: {strikeCount}/{MAX_STRIKES} — არ დატოვო აპლიკაცია ტესტის დროს!
                  </Text>
                </View>
              )}

              {/* Question Card (non-selectable text to prevent copy-paste) */}
              {currentQuestion && (
                <View style={styles.qCard}>
                  <Text style={styles.qCounter} selectable={false}>
                    კითხვა {safeIndex + 1} / {totalCount}
                  </Text>
                  <Text style={styles.qTitle} selectable={false}>
                    {currentQuestion.questionText}
                  </Text>
                  <View style={styles.optionsList}>
                    {currentQuestion.options.map((opt, optIdx) => {
                      const isSelected = currentSelected === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          style={[styles.optBtn, isSelected && styles.optBtnSelected]}
                          onPress={() => {
                            const nextAnswers = {
                              ...answers,
                              [currentQuestion.id]: opt.id,
                            };
                            setAnswers(nextAnswers);
                            persistProgress(nextAnswers, safeIndex);
                          }}
                        >
                          <View
                            style={[
                              styles.letterBadge,
                              isSelected && styles.letterBadgeSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.optLetter,
                                isSelected && { color: colors.white },
                              ]}
                              selectable={false}
                            >
                              {OPTION_LETTERS[optIdx] || optIdx + 1}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.optText,
                              isSelected && { color: colors.violet, fontWeight: '700' },
                            ]}
                            selectable={false}
                          >
                            {opt.optionText}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Stepper Controls */}
              <View style={styles.navRow}>
                <Pressable
                  style={[styles.navBtn, safeIndex === 0 && styles.navBtnDisabled]}
                  disabled={safeIndex === 0}
                  onPress={() => {
                    const nextIdx = Math.max(0, safeIndex - 1);
                    setCurrentIndex(nextIdx);
                    persistProgress(answers, nextIdx);
                  }}
                >
                  <ChevronLeft size={17} color={colors.textPrimary} />
                  <Text style={styles.navText}>წინა</Text>
                </Pressable>

                {!isLast ? (
                  <Pressable
                    style={[styles.navBtn, styles.nextBtn]}
                    onPress={() => {
                      const nextIdx = Math.min(totalCount - 1, safeIndex + 1);
                      setCurrentIndex(nextIdx);
                      persistProgress(answers, nextIdx);
                    }}
                  >
                    <Text style={[styles.navText, { color: colors.white }]}>შემდეგი</Text>
                    <ChevronRight size={17} color={colors.white} />
                  </Pressable>
                ) : (
                  <Pressable
                    style={[
                      styles.navBtn,
                      answeredCount < totalCount ? styles.submitBtnLocked : styles.submitBtn,
                      submitMutation.isPending && { opacity: 0.7 },
                    ]}
                    disabled={submitMutation.isPending}
                    onPress={() => {
                      if (answeredCount < totalCount) {
                        const firstUnansweredIdx = activeQuestions.findIndex(
                          (q) => !answers[q.id]
                        );
                        const missingCount = totalCount - answeredCount;
                        appAlert(
                          'ყველა კითხვა სავალდებულოა',
                          `პასუხი გაცემული გაქვს ${answeredCount}/${totalCount} კითხვაზე. დარჩენილია ${missingCount} შეუვსებელი კითხვა — ტესტის დასასრულებლად უპასუხე ყველა კითხვას.`,
                          [
                            {
                              text: 'შეუვსებელზე გადასვლა',
                              onPress: () => {
                                if (firstUnansweredIdx >= 0) {
                                  setCurrentIndex(firstUnansweredIdx);
                                  persistProgress(answers, firstUnansweredIdx);
                                }
                              },
                            },
                          ]
                        );
                        return;
                      }
                      triggerAutoSubmit(false, strikeRef.current);
                    }}
                  >
                    {submitMutation.isPending ? (
                      <ActivityIndicator color={colors.white} size="small" />
                    ) : (
                      <Text style={[styles.navText, { color: colors.white }]}>
                        {answeredCount < totalCount
                          ? `დასრულება (${answeredCount}/${totalCount})`
                          : 'ტესტის დასრულება'}
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    scroll: { padding: 16, gap: 14, paddingBottom: 36 },
    introHero: {
      borderRadius: 20,
      padding: 18,
      gap: 10,
    },
    introBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      backgroundColor: 'rgba(111, 251, 190, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(111, 251, 190, 0.3)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    introBadgeText: { color: '#6FFBBE', fontSize: 11, fontWeight: '800' },
    introTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
    introDesc: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
    metaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    metaPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
    },
    metaPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    rulesCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 6,
    },
    rulesHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 2 },
    rulesTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
    ruleLine: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 19 },
    cooldownBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.amberBg,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      padding: 14,
    },
    cooldownTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
    cooldownSub: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
    startBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.violet,
      paddingVertical: 15,
      borderRadius: 14,
    },
    startBtnText: { color: colors.white, fontSize: 15, fontWeight: '800' },
    modalRoot: { flex: 1, backgroundColor: colors.surface },
    examHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingBottom: 14,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    examHeaderTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
    examHeaderSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 3 },
    timerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#0B0719',
      borderWidth: 1,
      borderColor: 'rgba(111, 251, 190, 0.35)',
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 999,
      flexShrink: 0,
    },
    timerPillDanger: {
      backgroundColor: '#450A0A',
    },
    timerText: {
      color: '#6FFBBE',
      fontSize: 13,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.mutedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    progressTrack: {
      height: 6,
      borderRadius: 99,
      backgroundColor: colors.mutedBg,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.violet,
      borderRadius: 99,
    },
    strikeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: 'rgba(220, 38, 38, 0.3)',
      borderRadius: 12,
      padding: 10,
    },
    strikeBannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.danger },
    qCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
    },
    qCounter: {
      fontSize: 11.5,
      fontWeight: '800',
      color: colors.violet,
      textTransform: 'uppercase',
    },
    qTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textPrimary, lineHeight: 23 },
    optionsList: { gap: 9 },
    optBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 12,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    optBtnSelected: {
      borderColor: colors.violet,
      backgroundColor: colors.violetLight,
    },
    optBtnCorrect: {
      borderColor: colors.emerald,
      backgroundColor: colors.emeraldBg,
    },
    optBtnWrong: {
      borderColor: colors.danger,
      backgroundColor: colors.dangerBg,
    },
    letterBadge: {
      width: 26,
      height: 26,
      borderRadius: 8,
      backgroundColor: colors.mutedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    letterBadgeSelected: {
      backgroundColor: colors.violet,
    },
    optLetter: { fontSize: 12, fontWeight: '800', color: colors.textPrimary },
    optText: { flex: 1, fontSize: 13.5, color: colors.textPrimary, lineHeight: 20 },
    explanation: {
      fontSize: 12.5,
      color: colors.textSecondary,
      backgroundColor: colors.surface,
      padding: 10,
      borderRadius: 10,
      lineHeight: 18,
    },
    navRow: { flexDirection: 'row', gap: 10 },
    navBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      borderRadius: 14,
    },
    nextBtn: { backgroundColor: colors.violet, borderColor: colors.violet },
    submitBtn: { backgroundColor: colors.emerald, borderColor: colors.emerald },
    submitBtnLocked: { backgroundColor: colors.textMuted, borderColor: colors.textMuted },
    qNavRow: { flexDirection: 'row', gap: 7, paddingVertical: 2 },
    qNavPill: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    qNavPillAnswered: {
      backgroundColor: colors.emeraldBg,
      borderColor: colors.emerald,
    },
    qNavPillCurrent: {
      backgroundColor: colors.violet,
      borderColor: colors.violet,
    },
    qNavPillText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
    qNavPillTextAnswered: { color: colors.emerald, fontWeight: '800' },
    qNavPillTextCurrent: { color: colors.white, fontWeight: '800' },
    navBtnDisabled: { opacity: 0.45 },
    navText: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
    resultHero: {
      borderRadius: 22,
      padding: 20,
      alignItems: 'center',
      gap: 12,
    },
    scoreCircle: {
      width: 92,
      height: 92,
      borderRadius: 46,
      borderWidth: 3,
      backgroundColor: 'rgba(11, 7, 25, 0.55)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultScore: { fontSize: 28, fontWeight: '900' },
    resultHeading: {
      fontSize: 19,
      fontWeight: '900',
      color: '#FFFFFF',
      textAlign: 'center',
    },
    resultStatsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
    resultStatPill: {
      backgroundColor: 'rgba(255,255,255,0.12)',
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
    },
    resultStatText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    resultMsg: {
      fontSize: 13.5,
      color: '#E2E8F0',
      textAlign: 'center',
      lineHeight: 20,
    },
    resultCooldownPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(245, 158, 11, 0.18)',
      borderWidth: 1,
      borderColor: 'rgba(252, 211, 77, 0.4)',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      width: '100%',
    },
    resultCooldownText: {
      flex: 1,
      color: '#FDE68A',
      fontSize: 12,
      fontWeight: '700',
      lineHeight: 17,
    },
    resultActions: {
      width: '100%',
      gap: 10,
      marginTop: 6,
    },
    retryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#6FFBBE',
      paddingVertical: 13,
      borderRadius: 14,
      width: '100%',
    },
    retryText: { color: '#0B0719', fontSize: 14, fontWeight: '800' },
    doneBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      paddingVertical: 13,
      borderRadius: 14,
      width: '100%',
    },
    doneBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  });
