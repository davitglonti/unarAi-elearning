import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Database,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { BLITZ_LOCAL_BANK } from '@/src/data/blitzFallbackBank';
import { recordGameCompletion } from '@/src/services/gameProgress';
import {
  consumeLocalAttempt,
  getLocalGameSummary,
  recordLocalScore,
} from '@/src/services/gameStatsLocal';
import type { GameSummaryResponse } from '@/src/types/api';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const SPEED_ROUND_SECONDS = 45;
const BATCH_SIZE = 15;
const PREFETCH_THRESHOLD = 5;
const BASE_POINTS = 10;
const WRONG_PENALTY = 5;
const FREE_DAILY_LIMIT = 3;

function pointsForStreak(streak: number): number {
  return BASE_POINTS + Math.min(Math.max(streak - 1, 0), 4) * 5;
}

interface PlayableQuestion {
  id: string;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: 'db' | 'fallback';
}

const BLITZ_CATEGORIES: { key: string; label: string }[] = [
  { key: 'all', label: 'ყველა' },
  { key: 'flags', label: 'დროშები 🏳️' },
  { key: 'georgia_history', label: 'საქ. ისტორია' },
  { key: 'georgia_culture', label: 'ქართ. კულტურა' },
  { key: 'geography', label: 'გეოგრაფია' },
  { key: 'general', label: 'ზოგადი' },
  { key: 'science', label: 'მეცნიერება' },
  { key: 'history', label: 'ისტორია' },
  { key: 'logic', label: 'ლოგიკა' },
  { key: 'tech_ai', label: 'ტექ. & AI' },
  { key: 'business_finance', label: 'ბიზნესი' },
  { key: 'sports_cinema', label: 'სპორტი & კინო' },
];

export default function LightningBlitzScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const activeCourseId = typeof params.courseId === 'string' ? params.courseId : null;
  const hasProAccess = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [status, setStatus] = useState<'intro' | 'playing' | 'done'>('intro');

  const [queue, setQueue] = useState<PlayableQuestion[]>([]);
  const [totalInDbPool, setTotalInDbPool] = useState<number>(0);
  const [isFetchingBatch, setIsFetchingBatch] = useState<boolean>(false);
  const [usingDb, setUsingDb] = useState<boolean>(true);

  const [summary, setSummary] = useState<GameSummaryResponse | null>(null);
  const [isStartingAttempt, setIsStartingAttempt] = useState<boolean>(false);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const [newRecordBanner, setNewRecordBanner] = useState<string | null>(null);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const fetchingRef = useRef<boolean>(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(Date.now());
  const activeAttemptIdRef = useRef<string | null>(null);

  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(SPEED_ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [score, setScore] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{
    kind: 'correct' | 'wrong';
    text: string;
  } | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const remote = await api.games.getSummary('blitz');
      if (remote && typeof remote.dailyLimit === 'number') {
        setSummary(remote);
        return;
      }
    } catch {
      // Fallback seamlessly to local mirror
    }
    const local = await getLocalGameSummary('blitz', user?.id, hasProAccess);
    setSummary(local);
  }, [hasProAccess, user?.id]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const effectiveIsPro = summary?.isPro ?? hasProAccess;
  const attemptsUsedToday = summary?.attemptsUsedToday ?? 0;
  const dailyLimit = summary?.dailyLimit ?? FREE_DAILY_LIMIT;
  const attemptsRemaining = effectiveIsPro
    ? null
    : Math.max(0, summary?.attemptsRemainingToday ?? dailyLimit - attemptsUsedToday);
  const isLimitReached = !effectiveIsPro && attemptsRemaining !== null && attemptsRemaining <= 0;

  const drawLocalBatch = useCallback((cat: string, count: number): PlayableQuestion[] => {
    const filtered =
      cat === 'all'
        ? BLITZ_LOCAL_BANK
        : BLITZ_LOCAL_BANK.filter((q) => q.category === cat);
    const pool = filtered.length > 0 ? filtered : BLITZ_LOCAL_BANK;

    let unseen = pool.filter((q) => !seenIdsRef.current.has(q.id));
    if (unseen.length === 0) {
      for (const item of pool) seenIdsRef.current.delete(item.id);
      unseen = [...pool];
    }

    const shuffled = [...unseen];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    const picked = shuffled.slice(0, Math.min(count, shuffled.length));
    return picked.map((q) => {
      seenIdsRef.current.add(q.id);
      const opts = q.options.map((text, optIdx) => ({
        text,
        ok: optIdx === q.correctIndex,
      }));
      for (let i = opts.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = opts[i];
        opts[i] = opts[j];
        opts[j] = tmp;
      }
      const correctIdx = Math.max(0, opts.findIndex((o) => o.ok));
      return {
        id: `${q.id}-${Math.random().toString(36).slice(2, 7)}`,
        badge: q.badge,
        question: q.question,
        options: opts.map((o) => o.text),
        correctIndex: correctIdx,
        explanation: q.explanation,
        source: 'fallback',
      };
    });
  }, []);

  const fetchMoreQuestions = useCallback(
    async (replace = false, categoryOverride?: string) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      setIsFetchingBatch(true);
      const cat = categoryOverride ?? selectedCategory;
      try {
        const excludeList = replace ? [] : Array.from(seenIdsRef.current);
        const res = await api.games.getBlitzQuestions({
          count: BATCH_SIZE,
          category: cat,
          excludeIds: excludeList,
        });

        if (res.poolReset) {
          seenIdsRef.current.clear();
        }

        if (Array.isArray(res.questions) && res.questions.length > 0) {
          setUsingDb(true);
          setTotalInDbPool(res.totalInPool || BLITZ_LOCAL_BANK.length);
          const mapped: PlayableQuestion[] = res.questions.map((q) => ({
            id: q.id,
            badge: q.badge || 'ზოგადი',
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            source: 'db',
          }));
          for (const m of mapped) seenIdsRef.current.add(m.id);
          setQueue((prev) => (replace ? mapped : [...prev, ...mapped]));
        } else {
          setUsingDb(false);
          setTotalInDbPool(BLITZ_LOCAL_BANK.length);
          const batch = drawLocalBatch(cat, BATCH_SIZE);
          setQueue((prev) => (replace ? batch : [...prev, ...batch]));
        }
      } catch {
        setUsingDb(false);
        setTotalInDbPool(BLITZ_LOCAL_BANK.length);
        const batch = drawLocalBatch(cat, BATCH_SIZE);
        setQueue((prev) => (replace ? batch : [...prev, ...batch]));
      } finally {
        fetchingRef.current = false;
        setIsFetchingBatch(false);
      }
    },
    [drawLocalBatch, selectedCategory]
  );

  // Preload pool size & first batch while user reads rules (timer stays paused)
  useEffect(() => {
    fetchMoreQuestions(true, 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (status !== 'playing') return;
    if (queue.length - idx <= PREFETCH_THRESHOLD) {
      fetchMoreQuestions(false);
    }
  }, [fetchMoreQuestions, idx, queue.length, status]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const finishGame = useCallback(
    (finalScore: number, finalCorrect: number, finalAnswered: number, finalBestCombo: number) => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      setStatus('done');
      if (recordedRef.current) return;
      recordedRef.current = true;
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const xp = Math.max(10, finalCorrect * 10 + (finalBestCombo >= 3 ? 25 : 0));
      playSound(finalCorrect >= 3 ? 'complete' : 'wrong');

      recordGameCompletion(user?.id, {
        game: 'quiz',
        score: finalScore,
        total: Math.max(1, finalAnswered * 25),
        seconds: elapsed,
        earnedXp: xp,
        courseId: activeCourseId,
      }).catch(() => {});

      const submit = async () => {
        if (user?.id) {
          try {
            const updated = await api.games.submitScore('blitz', {
              attemptId: activeAttemptIdRef.current,
              category: selectedCategory,
              score: finalScore,
              bestStreak: finalBestCombo,
              correctCount: finalCorrect,
              answeredCount: finalAnswered,
              durationSeconds: elapsed,
            });
            if (updated) {
              setSummary(updated);
              if (updated.isNewAllTimeBest) {
                setNewRecordBanner('🏆 ახალი საერთო პირადი რეკორდი!');
              } else if (updated.isNewMonthlyBest) {
                setNewRecordBanner('🔥 ახალი თვის პირადი რეკორდი!');
              } else if (updated.isNewWeeklyBest) {
                setNewRecordBanner('✨ ახალი კვირის პირადი რეკორდი!');
              }
              return;
            }
          } catch {
            // Fallback to local save
          }
        }
        const localUpdated = await recordLocalScore('blitz', user?.id, hasProAccess, finalScore);
        setSummary(localUpdated);
        if (localUpdated.isNewAllTimeBest) {
          setNewRecordBanner('🏆 ახალი საერთო პირადი რეკორდი!');
        } else if (localUpdated.isNewMonthlyBest) {
          setNewRecordBanner('🔥 ახალი თვის პირადი რეკორდი!');
        } else if (localUpdated.isNewWeeklyBest) {
          setNewRecordBanner('✨ ახალი კვირის პირადი რეკორდი!');
        }
      };
      submit();
    },
    [activeCourseId, hasProAccess, selectedCategory, user?.id]
  );

  useEffect(() => {
    if (status !== 'playing' || queue.length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finishGame(score, correctCount, answeredCount, bestCombo);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [answeredCount, bestCombo, correctCount, finishGame, queue.length, score, status]);

  const startGame = async (nextCategory: string = selectedCategory) => {
    if (isStartingAttempt) return;
    setLimitNotice(null);
    setNewRecordBanner(null);

    if (isLimitReached) {
      playSound('wrong');
      setLimitNotice(
        `დღევანდელი ${dailyLimit} უფასო მცდელობა ამოიწურა. სცადე ხვალ ან გამოიყენე Pro სტატუსი ულიმიტო თამაშისთვის.`
      );
      return;
    }

    setIsStartingAttempt(true);
    let startedOnServer = false;
    activeAttemptIdRef.current = null;

    if (user?.id) {
      try {
        const res = await api.games.startAttempt('blitz');
        activeAttemptIdRef.current = res.attemptId;
        startedOnServer = true;
        setSummary((prev) =>
          prev
            ? {
                ...prev,
                isPro: res.isPro,
                attemptsUsedToday: res.attemptsUsedToday,
                attemptsRemainingToday: res.attemptsRemainingToday,
                dailyLimit: res.dailyLimit,
              }
            : null
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        const statusCode =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: number }).status)
            : 0;
        if (statusCode === 429 || msg.includes('უფასო მცდელობა ამოიწურა')) {
          setIsStartingAttempt(false);
          playSound('wrong');
          setLimitNotice(
            msg ||
              `დღევანდელი ${dailyLimit} უფასო მცდელობა ამოიწურა. სცადე ხვალ ან Pro სტატუსით ულიმიტოდ.`
          );
          setSummary((prev) =>
            prev
              ? {
                  ...prev,
                  attemptsUsedToday: dailyLimit,
                  attemptsRemainingToday: 0,
                }
              : prev
          );
          return;
        }
      }
    }

    if (!startedOnServer) {
      const localAttempt = await consumeLocalAttempt('blitz', user?.id, hasProAccess);
      if (!localAttempt.allowed) {
        setIsStartingAttempt(false);
        playSound('wrong');
        setLimitNotice(
          `დღევანდელი ${dailyLimit} უფასო მცდელობა ამოიწურა. სცადე ხვალ ან Pro სტატუსით ულიმიტოდ.`
        );
        setSummary((prev) =>
          prev
            ? {
                ...prev,
                attemptsUsedToday: localAttempt.attemptsUsedToday,
                attemptsRemainingToday: 0,
              }
            : prev
        );
        return;
      }
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              attemptsUsedToday: localAttempt.attemptsUsedToday,
              attemptsRemainingToday: localAttempt.attemptsRemainingToday,
            }
          : prev
      );
    }

    setIsStartingAttempt(false);

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    playSound('tap');
    recordedRef.current = false;
    startedAtRef.current = Date.now();
    seenIdsRef.current.clear();
    setSelectedCategory(nextCategory);
    setIdx(0);
    setSelectedOpt(null);
    setTimeLeft(SPEED_ROUND_SECONDS);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setWrongCount(0);
    setAnsweredCount(0);
    setScore(0);
    setLastFeedback(null);
    setStatus('playing');
    fetchMoreQuestions(true, nextCategory);
  };

  const handleSelectCategoryOnIntro = (catKey: string) => {
    playSound('tap');
    setSelectedCategory(catKey);
    seenIdsRef.current.clear();
    fetchMoreQuestions(true, catKey);
  };

  const current = queue[idx] || null;

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedOpt !== null || status !== 'playing') return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === current.correctIndex;
    const nextAnswered = answeredCount + 1;
    setAnsweredCount(nextAnswered);

    if (isCorrect) {
      const nextCombo = combo + 1;
      const gained = pointsForStreak(nextCombo);
      const nextScore = score + gained;
      const gotTimeBonus = nextCombo >= 3 && nextCombo % 3 === 0;

      setCombo(nextCombo);
      if (nextCombo > bestCombo) setBestCombo(nextCombo);
      setCorrectCount((c) => c + 1);
      setScore(nextScore);

      if (gotTimeBonus) {
        setTimeLeft((t) => Math.min(99, t + 4));
        setLastFeedback({
          kind: 'correct',
          text: `🔥 x${nextCombo} სტრიკი! +${gained} ქულა • +4 წმ`,
        });
        playSound('level_up');
      } else if (nextCombo >= 2) {
        setLastFeedback({
          kind: 'correct',
          text: `🔥 x${nextCombo} სტრიკი • +${gained} ქულა`,
        });
        playSound(nextCombo >= 3 ? 'level_up' : 'correct');
      } else {
        setLastFeedback({
          kind: 'correct',
          text: `სწორია! +${gained} ქულა`,
        });
        playSound('correct');
      }
      triggerHaptic('success');
    } else {
      const nextScore = Math.max(0, score - WRONG_PENALTY);
      const hadStreak = combo >= 2;
      setCombo(0);
      setWrongCount((w) => w + 1);
      setScore(nextScore);
      setLastFeedback({
        kind: 'wrong',
        text: hadStreak
          ? `-${WRONG_PENALTY} ქულა • სტრიკი გაწყდა`
          : `-${WRONG_PENALTY} ქულა`,
      });
      playSound('wrong');
      triggerHaptic('medium');
    }

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(() => {
      setIdx((prev) => prev + 1);
      setSelectedOpt(null);
      setLastFeedback(null);
    }, isCorrect ? 650 : 1250);
  };

  const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
  const accuracy =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const timerColor =
    timeLeft <= 8 ? '#FCA5A5' : timeLeft <= 18 ? '#FCD34D' : '#6FFBBE';

  const handleShare = async () => {
    playSound('tap');
    const catObj = BLITZ_CATEGORIES.find((c) => c.key === selectedCategory);
    const msg = `UnarAi · სწრაფი ბლიცი (45 წმ)\nკატეგორია: ${catObj?.label || 'ყველა'}\nშედეგი: ${score} ქულა • ${correctCount}/${answeredCount} სწორი (${accuracy}%)\nსაუკეთესო სტრიკი: 🔥 x${bestCombo}\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  const renderBestScoresCard = () => {
    const allVal = summary?.allTimeBest?.score ?? summary?.myAllTimeBest ?? 0;
    const weekVal = summary?.weeklyBest?.score ?? summary?.myWeeklyBest ?? 0;
    const monthVal = summary?.monthlyBest?.score ?? summary?.myMonthlyBest ?? 0;

    return (
      <View style={styles.bestCard}>
        <View style={[styles.bestHeader, { justifyContent: 'space-between' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Trophy size={15} color={palette.amber} />
            <Text style={styles.bestTitle}>საუკეთესო შედეგები</Text>
          </View>
          <Pressable
            onPress={() => {
              playSound('tap');
              router.push('/games/leaderboard?gameType=blitz' as never);
            }}
            style={({ pressed }) => [
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: 'rgba(245,158,11,0.16)',
                borderWidth: 1,
                borderColor: 'rgba(245,158,11,0.38)',
              },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Trophy size={12} color={palette.amber} />
            <Text style={{ color: palette.amber, fontSize: 11, fontWeight: '800' }}>
              ლიდერბორდი
            </Text>
          </Pressable>
        </View>
        <View style={styles.bestRow}>
          <View style={styles.bestBox}>
            <Text style={styles.bestLabel}>საერთო</Text>
            <Text style={styles.bestVal}>{allVal}</Text>
            {summary?.allTimeBest?.playerName && !summary.allTimeBest.isMine ? (
              <Text style={styles.bestHolder} numberOfLines={1}>
                {summary.allTimeBest.playerName}
              </Text>
            ) : allVal > 0 ? (
              <Text style={styles.bestHolderMine}>შენი</Text>
            ) : (
              <Text style={styles.bestHolder}>—</Text>
            )}
          </View>
          <View style={styles.bestBox}>
            <Text style={styles.bestLabel}>კვირის</Text>
            <Text style={[styles.bestVal, { color: palette.violet }]}>{weekVal}</Text>
            {summary?.weeklyBest?.playerName && !summary.weeklyBest.isMine ? (
              <Text style={styles.bestHolder} numberOfLines={1}>
                {summary.weeklyBest.playerName}
              </Text>
            ) : weekVal > 0 ? (
              <Text style={styles.bestHolderMine}>შენი</Text>
            ) : (
              <Text style={styles.bestHolder}>—</Text>
            )}
          </View>
          <View style={styles.bestBox}>
            <Text style={styles.bestLabel}>თვის</Text>
            <Text style={[styles.bestVal, { color: palette.emerald }]}>{monthVal}</Text>
            {summary?.monthlyBest?.playerName && !summary.monthlyBest.isMine ? (
              <Text style={styles.bestHolder} numberOfLines={1}>
                {summary.monthlyBest.playerName}
              </Text>
            ) : monthVal > 0 ? (
              <Text style={styles.bestHolderMine}>შენი</Text>
            ) : (
              <Text style={styles.bestHolder}>—</Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderAttemptsBanner = () => (
    <View
      style={[
        styles.attemptsBanner,
        effectiveIsPro
          ? styles.attemptsBannerPro
          : isLimitReached
            ? styles.attemptsBannerEmpty
            : styles.attemptsBannerFree,
      ]}
    >
      {effectiveIsPro ? (
        <Crown size={15} color={palette.amber} />
      ) : isLimitReached ? (
        <Lock size={15} color={palette.danger} />
      ) : (
        <Calendar size={15} color={palette.violet} />
      )}
      <Text style={styles.attemptsText}>
        {effectiveIsPro
          ? 'Pro სტატუსი • ულიმიტო მცდელობები'
          : isLimitReached
            ? `დღევანდელი ${dailyLimit}/${dailyLimit} მცდელობა ამოიწურა • განახლდება ხვალ`
            : `დარჩენილი მცდელობები დღეს: ${attemptsRemaining}/${dailyLimit}`}
      </Text>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Header */}
      <LinearGradient
        colors={['#0B0719', '#241254', '#5B21B6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Zap size={13} color="#C4B5FD" />
            <Text style={styles.heroBadgeText}>45 წმ ბლიცი</Text>
          </View>
          {status === 'playing' ? (
            <View style={styles.timerPill}>
              <Clock size={13} color={timerColor} />
              <Text style={[styles.timerText, { color: timerColor }]}>
                {timeLeft} წმ
              </Text>
            </View>
          ) : usingDb && totalInDbPool > 0 ? (
            <View style={styles.timerPill}>
              <Database size={12} color="#6FFBBE" />
              <Text style={[styles.timerText, { color: '#6FFBBE' }]}>
                {totalInDbPool} კითხვა
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.heroTitle}>
          {status === 'intro'
            ? 'ზოგადი ცოდნის ბლიცი'
            : BLITZ_CATEGORIES.find((c) => c.key === selectedCategory)?.label || 'ზოგადი ბლიცი'}
        </Text>

        {status === 'playing' ? (
          <View style={styles.pillsRow}>
            <View style={styles.statPill}>
              <Text style={styles.statPillText}>
                #{idx + 1} • {correctCount} სწორი
              </Text>
            </View>
            <View
              style={[
                styles.statPill,
                combo >= 2 && styles.streakPillHot,
              ]}
            >
              <Flame size={13} color={combo >= 2 ? '#FDE047' : '#FCD34D'} />
              <Text
                style={[
                  styles.statPillText,
                  combo >= 2 && { color: '#FEF08A', fontWeight: '900' },
                ]}
              >
                {combo >= 2 ? `სტრიკი x${combo}` : `x${combo}`}
              </Text>
            </View>
            <View style={styles.statPill}>
              <Trophy size={12} color="#C4B5FD" />
              <Text style={styles.statPillText}>{score} ქულა</Text>
            </View>
          </View>
        ) : (
          <Text style={styles.heroSub}>
            დროშები, საქართველოს ისტორია, გეოგრაფია, მეცნიერება და ლოგიკა — 45-წამიანი გამოწვევა
          </Text>
        )}
      </LinearGradient>

      {/* INTRO / RULES SCREEN */}
      {status === 'intro' && (
        <View style={{ gap: 12 }}>
          {renderAttemptsBanner()}
          {renderBestScoresCard()}

          {/* Category Picker */}
          <View style={{ gap: 7 }}>
            <Text style={styles.sectionLabel}>აირჩიე კატეგორია</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catRow}
            >
              {BLITZ_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.key;
                return (
                  <Pressable
                    key={cat.key}
                    style={[styles.catChip, active && styles.catChipActive]}
                    onPress={() => handleSelectCategoryOnIntro(cat.key)}
                  >
                    <Text
                      style={[
                        styles.catChipText,
                        active && styles.catChipTextActive,
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Rules Card */}
          <View style={styles.rulesCard}>
            <View style={styles.rulesHeader}>
              <BookOpen size={18} color={palette.violet} />
              <Text style={styles.rulesTitle}>თამაშის წესები</Text>
            </View>

            <View style={styles.ruleRow}>
              <View style={[styles.ruleIconBox, { backgroundColor: palette.emeraldBg }]}>
                <CheckCircle2 size={16} color={palette.emerald} />
              </View>
              <Text style={styles.ruleText}>
                <Text style={styles.ruleBold}>სწორი პასუხი: +{BASE_POINTS} ქულა.</Text>{' '}
                უპასუხე რაც შეიძლება სწრაფად და ზუსტად.
              </Text>
            </View>

            <View style={styles.ruleRow}>
              <View style={[styles.ruleIconBox, { backgroundColor: palette.amberBg }]}>
                <Flame size={16} color={palette.amber} />
              </View>
              <Text style={styles.ruleText}>
                <Text style={styles.ruleBold}>სტრიკის ბონუსი 🔥:</Text> ზედიზედ სწორ
                პასუხებზე იღებ მეტ ქულას (x2 → +15, x3 → +20, x4 → +25, x5+ → +30).
              </Text>
            </View>

            <View style={styles.ruleRow}>
              <View style={[styles.ruleIconBox, { backgroundColor: palette.violetLight }]}>
                <Clock size={16} color={palette.violet} />
              </View>
              <Text style={styles.ruleText}>
                <Text style={styles.ruleBold}>დროის ბონუსი:</Text> ყოველ მე-3 ზედიზედ
                სწორ პასუხზე გემატება <Text style={styles.ruleBold}>+4 წამი</Text>.
              </Text>
            </View>

            <View style={styles.ruleRow}>
              <View
                style={[
                  styles.ruleIconBox,
                  { backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEF2F2' },
                ]}
              >
                <AlertTriangle size={16} color={palette.danger} />
              </View>
              <Text style={styles.ruleText}>
                <Text style={styles.ruleBold}>არასწორი პასუხი: -{WRONG_PENALTY} ქულა</Text>{' '}
                (0-ზე ქვემოთ არ ჩადის) და მიმდინარე სტრიკი იწყება თავიდან.
              </Text>
            </View>
          </View>

          {limitNotice ? (
            <View style={styles.limitNoticeBox}>
              <Text style={styles.limitNoticeText}>{limitNotice}</Text>
            </View>
          ) : null}

          {/* Primary Start Button */}
          <Pressable
            style={({ pressed }) => [
              styles.startBtn,
              isLimitReached && { opacity: 0.55 },
              pressed && !isLimitReached && { opacity: 0.92 },
            ]}
            disabled={isStartingAttempt}
            onPress={() => startGame(selectedCategory)}
          >
            <LinearGradient
              colors={isLimitReached ? ['#475569', '#334155'] : ['#6C2BFF', '#4F46E5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startBtnInner}
            >
              {isStartingAttempt ? (
                <ActivityIndicator color={staticColors.white} />
              ) : isLimitReached ? (
                <>
                  <Lock size={17} color={staticColors.white} />
                  <Text style={styles.startBtnText}>დღეს ამოიწურა (3/3)</Text>
                </>
              ) : (
                <>
                  <Play size={18} color={staticColors.white} fill={staticColors.white} />
                  <Text style={styles.startBtnText}>თამაშის დაწყება</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {/* RESULT SCREEN */}
      {status === 'done' && (
        <View style={{ gap: 12 }}>
          <View style={styles.resultCard}>
            <View style={[styles.resultIconBox, { backgroundColor: palette.violetLight }]}>
              <Trophy size={30} color={palette.violet} />
            </View>
            <Text style={styles.resultTitle}>დრო ამოიწურა!</Text>
            {newRecordBanner ? (
              <View style={styles.newRecordPill}>
                <Text style={styles.newRecordText}>{newRecordBanner}</Text>
              </View>
            ) : null}
            <Text style={styles.resultSub}>
              {correctCount} სწორი • {wrongCount} შეცდომა • სიზუსტე {accuracy}%
            </Text>

            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>{score}</Text>
                <Text style={styles.metricLabel}>ქულა</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={[styles.metricVal, { color: palette.amber }]}>
                  🔥 x{bestCombo}
                </Text>
                <Text style={styles.metricLabel}>საუკ. სტრიკი</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricVal}>{elapsedSeconds} წმ</Text>
                <Text style={styles.metricLabel}>დრო</Text>
              </View>
            </View>

            <View style={styles.resultActions}>
              <Pressable
                style={[styles.primaryBtn, isLimitReached && { opacity: 0.55 }]}
                disabled={isStartingAttempt}
                onPress={() => startGame(selectedCategory)}
              >
                {isLimitReached ? (
                  <>
                    <Lock size={15} color={staticColors.white} />
                    <Text style={styles.primaryBtnText}>მცდელობები ამოიწურა (3/3)</Text>
                  </>
                ) : (
                  <>
                    <RotateCcw size={16} color={staticColors.white} />
                    <Text style={styles.primaryBtnText}>თავიდან თამაში</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  playSound('tap');
                  setStatus('intro');
                  loadSummary();
                }}
              >
                <BookOpen size={16} color={palette.violet} />
                <Text style={styles.secondaryBtnText}>წესები და კატეგორია</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  playSound('tap');
                  router.push('/games/leaderboard?gameType=blitz' as never);
                }}
              >
                <Trophy size={16} color={palette.amber} />
                <Text style={[styles.secondaryBtnText, { color: palette.amber }]}>
                  ლიდერბორდის ნახვა
                </Text>
              </Pressable>
              <Pressable style={styles.ghostBtn} onPress={handleShare}>
                <Share2 size={15} color={palette.violet} />
                <Text style={[styles.ghostBtnText, { color: palette.violet }]}>
                  შედეგის გაზიარება
                </Text>
              </Pressable>
              <Pressable
                style={styles.ghostBtn}
                onPress={() => {
                  playSound('tap');
                  router.back();
                }}
              >
                <Text style={styles.ghostBtnText}>სხვა თამაშებზე დაბრუნება</Text>
              </Pressable>
            </View>
          </View>

          {renderAttemptsBanner()}
          {renderBestScoresCard()}
        </View>
      )}

      {/* PLAYING SCREEN */}
      {status === 'playing' && (
        current ? (
          <View style={styles.playCard}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.sourcePill}>
                <Sparkles size={12} color={palette.violet} />
                <Text style={styles.sourcePillText} numberOfLines={1}>
                  {current.badge}
                  {usingDb ? ' • ბაზიდან' : ''}
                </Text>
              </View>
              {lastFeedback && (
                <View
                  style={[
                    styles.deltaPill,
                    lastFeedback.kind === 'correct'
                      ? styles.deltaPillCorrect
                      : styles.deltaPillWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.deltaPillText,
                      lastFeedback.kind === 'correct'
                        ? { color: palette.emerald }
                        : { color: palette.danger },
                    ]}
                  >
                    {lastFeedback.text}
                  </Text>
                </View>
              )}
            </View>

            <Text
              style={[
                styles.questionText,
                {
                  fontSize: Math.round(18 * textScale),
                  lineHeight: Math.round(26 * textScale),
                },
              ]}
            >
              {current.question}
            </Text>

            <View style={styles.optionsList}>
              {current.options.map((opt, optIdx) => {
                const revealed = selectedOpt !== null;
                const isSelected = selectedOpt === optIdx;
                const isRight = optIdx === current.correctIndex;

                let borderColor = palette.border;
                let bgColor = palette.surface;
                let textColor = palette.textPrimary;

                if (revealed) {
                  if (isRight) {
                    borderColor = palette.emerald;
                    bgColor = palette.emeraldBg;
                    textColor = '#065F46';
                  } else if (isSelected) {
                    borderColor = palette.danger;
                    bgColor = isDark ? 'rgba(239,68,68,0.2)' : '#FEF2F2';
                    textColor = isDark ? '#FECACA' : '#991B1B';
                  }
                }

                return (
                  <Pressable
                    key={`${current.id}-${optIdx}`}
                    disabled={revealed}
                    onPress={() => handleSelectOption(optIdx)}
                    style={({ pressed }) => [
                      styles.optionBtn,
                      { borderColor, backgroundColor: bgColor },
                      pressed && !revealed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        { color: textColor, fontSize: Math.round(14 * textScale) },
                      ]}
                    >
                      {opt}
                    </Text>
                    {revealed && isRight && (
                      <CheckCircle2 size={18} color={palette.emerald} />
                    )}
                    {revealed && isSelected && !isRight && (
                      <XCircle size={18} color={palette.danger} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {selectedOpt !== null &&
              selectedOpt !== current.correctIndex &&
              current.explanation ? (
              <View style={styles.explainBox}>
                <Text style={styles.explainText}>{current.explanation}</Text>
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.center}>
            {isFetchingBatch ? (
              <>
                <ActivityIndicator size="large" color={palette.violet} />
                <Text style={styles.loadingText}>ვტვირთავთ კითხვებს ბაზიდან...</Text>
              </>
            ) : (
              <Pressable
                style={styles.primaryBtn}
                onPress={() => fetchMoreQuestions(true, selectedCategory)}
              >
                <Text style={styles.primaryBtnText}>კითხვების ჩატვირთვა</Text>
              </Pressable>
            )}
          </View>
        )
      )}
    </ScrollView>
  );
}

const createStyles = (palette: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 48, gap: 13 },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      gap: 10,
    },
    loadingText: { fontSize: 13.5, fontWeight: '600', color: palette.textMuted },
    hero: {
      borderRadius: 22,
      padding: 16,
      gap: 9,
      borderWidth: 1,
      borderColor: 'rgba(196,181,253,0.28)',
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(196,181,253,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroBadgeText: { color: '#DDD6FE', fontSize: 11, fontWeight: '800' },
    timerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(11,7,25,0.5)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    timerText: { fontSize: 12.5, fontWeight: '800' },
    heroTitle: { color: staticColors.white, fontSize: 19, fontWeight: '800' },
    heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, lineHeight: 18 },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    statPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    streakPillHot: {
      backgroundColor: 'rgba(245,158,11,0.28)',
      borderWidth: 1,
      borderColor: 'rgba(253,224,71,0.55)',
    },
    statPillText: { color: staticColors.white, fontSize: 11.5, fontWeight: '700' },
    attemptsBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 13,
      paddingVertical: 10,
      borderRadius: 14,
      borderWidth: 1,
    },
    attemptsBannerPro: {
      backgroundColor: isDark ? 'rgba(245,158,11,0.14)' : palette.amberBg,
      borderColor: 'rgba(245,158,11,0.35)',
    },
    attemptsBannerFree: {
      backgroundColor: isDark ? 'rgba(108,43,255,0.14)' : palette.violetLight,
      borderColor: isDark ? 'rgba(168,85,247,0.32)' : 'rgba(108,43,255,0.22)',
    },
    attemptsBannerEmpty: {
      backgroundColor: isDark ? 'rgba(220,38,38,0.15)' : palette.dangerBg,
      borderColor: 'rgba(220,38,38,0.35)',
    },
    attemptsText: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '700',
      color: palette.textPrimary,
    },
    bestCard: {
      backgroundColor: palette.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 13,
      gap: 10,
    },
    bestHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    bestTitle: { fontSize: 13, fontWeight: '800', color: palette.textPrimary },
    bestRow: { flexDirection: 'row', gap: 8 },
    bestBox: {
      flex: 1,
      backgroundColor: palette.surface,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: palette.border,
      paddingVertical: 9,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 2,
    },
    bestLabel: { fontSize: 11, fontWeight: '700', color: palette.textMuted },
    bestVal: { fontSize: 19, fontWeight: '900', color: palette.textPrimary },
    bestHolder: { fontSize: 10, fontWeight: '600', color: palette.textMuted },
    bestHolderMine: { fontSize: 10, fontWeight: '700', color: palette.emerald },
    sectionLabel: {
      fontSize: 12.5,
      fontWeight: '800',
      color: palette.textSecondary,
      paddingHorizontal: 2,
    },
    catRow: { gap: 8, paddingVertical: 2, paddingRight: 6 },
    catChip: {
      paddingHorizontal: 13,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    catChipActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    catChipText: { fontSize: 12.5, fontWeight: '700', color: palette.textSecondary },
    catChipTextActive: { color: staticColors.white },
    rulesCard: {
      backgroundColor: palette.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 16,
      gap: 12,
    },
    rulesHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
    rulesTitle: { fontSize: 16, fontWeight: '800', color: palette.textPrimary },
    ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
    ruleIconBox: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ruleText: {
      flex: 1,
      fontSize: 13,
      lineHeight: 18,
      color: palette.textSecondary,
      fontWeight: '500',
    },
    ruleBold: { fontWeight: '800', color: palette.textPrimary },
    limitNoticeBox: {
      backgroundColor: isDark ? 'rgba(220,38,38,0.16)' : palette.dangerBg,
      borderRadius: 13,
      padding: 11,
      borderWidth: 1,
      borderColor: 'rgba(220,38,38,0.35)',
    },
    limitNoticeText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: isDark ? '#FECACA' : '#991B1B',
      textAlign: 'center',
      lineHeight: 18,
    },
    startBtn: { borderRadius: 16, overflow: 'hidden', marginTop: 2 },
    startBtnInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 15,
    },
    startBtnText: { color: staticColors.white, fontSize: 15.5, fontWeight: '800' },
    playCard: {
      backgroundColor: palette.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 16,
      gap: 14,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    sourcePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: isDark ? 'rgba(124,58,237,0.2)' : palette.violetLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 1,
    },
    sourcePillText: { fontSize: 11.5, fontWeight: '800', color: palette.violet },
    deltaPill: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
    },
    deltaPillCorrect: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : palette.emeraldBg,
      borderColor: 'rgba(16,185,129,0.35)',
    },
    deltaPillWrong: {
      backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEF2F2',
      borderColor: 'rgba(239,68,68,0.35)',
    },
    deltaPillText: { fontSize: 11.5, fontWeight: '800' },
    questionText: { fontWeight: '800', color: palette.textPrimary },
    optionsList: { gap: 10 },
    optionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderRadius: 15,
      borderWidth: 1.5,
    },
    optionText: { flex: 1, fontWeight: '700', lineHeight: 20 },
    explainBox: {
      backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : palette.amberBg,
      borderRadius: 13,
      padding: 11,
      borderWidth: 1,
      borderColor: 'rgba(245,158,11,0.3)',
    },
    explainText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: isDark ? '#FDE68A' : '#78350F',
      lineHeight: 18,
    },
    resultCard: {
      backgroundColor: palette.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 20,
      alignItems: 'center',
      gap: 10,
    },
    resultIconBox: {
      width: 64,
      height: 64,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    resultTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: palette.textPrimary,
      textAlign: 'center',
    },
    newRecordPill: {
      backgroundColor: isDark ? 'rgba(245,158,11,0.2)' : palette.amberBg,
      borderColor: 'rgba(245,158,11,0.4)',
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    newRecordText: {
      fontSize: 12.5,
      fontWeight: '800',
      color: isDark ? '#FDE047' : '#92400E',
    },
    resultSub: { fontSize: 13.5, fontWeight: '600', color: palette.textSecondary },
    metricsRow: { flexDirection: 'row', gap: 10, width: '100%', marginVertical: 6 },
    metricBox: {
      flex: 1,
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      gap: 2,
    },
    metricVal: { fontSize: 16, fontWeight: '800', color: palette.textPrimary },
    metricLabel: { fontSize: 11, fontWeight: '600', color: palette.textMuted },
    resultActions: { width: '100%', gap: 10, marginTop: 4 },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: palette.violet,
      paddingVertical: 13,
      paddingHorizontal: 20,
      borderRadius: 14,
    },
    primaryBtnText: { color: staticColors.white, fontSize: 14, fontWeight: '800' },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: isDark ? 'rgba(108,43,255,0.18)' : palette.violetLight,
      paddingVertical: 12,
      borderRadius: 14,
    },
    secondaryBtnText: { color: palette.violet, fontSize: 13.5, fontWeight: '800' },
    ghostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
    },
    ghostBtnText: { color: palette.textSecondary, fontSize: 13, fontWeight: '700' },
  });
