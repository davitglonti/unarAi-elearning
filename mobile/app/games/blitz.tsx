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
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Infinity as InfinityIcon,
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
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const SPEED_ROUND_SECONDS = 45;
const BATCH_SIZE = 15;
const PREFETCH_THRESHOLD = 5;
const BASE_POINTS = 10;
const WRONG_PENALTY = 5;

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
  { key: 'geography', label: 'გეოგრაფია' },
  { key: 'general', label: 'ზოგადი' },
  { key: 'science', label: 'მეცნიერება' },
  { key: 'history', label: 'ისტორია' },
  { key: 'logic', label: 'ლოგიკა' },
];

export default function LightningBlitzScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const activeCourseId = typeof params.courseId === 'string' ? params.courseId : null;

  const [mode, setMode] = useState<'speed' | 'endless'>('speed');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [status, setStatus] = useState<'intro' | 'playing' | 'done'>('intro');

  const [queue, setQueue] = useState<PlayableQuestion[]>([]);
  const [totalInDbPool, setTotalInDbPool] = useState<number>(0);
  const [isFetchingBatch, setIsFetchingBatch] = useState<boolean>(false);
  const [usingDb, setUsingDb] = useState<boolean>(true);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const fetchingRef = useRef<boolean>(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(Date.now());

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

    // Fisher-Yates shuffle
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

  // Preload pool size & first batch while user reads the rules (timer stays paused!)
  useEffect(() => {
    fetchMoreQuestions(true, 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically prefetch more questions before the player reaches the end of the queue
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
    (finalScore: number, finalCorrect: number, finalAnswered: number) => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      setStatus('done');
      if (recordedRef.current) return;
      recordedRef.current = true;
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const xp = Math.max(10, finalCorrect * 10 + (bestCombo >= 3 ? 25 : 0));
      playSound(finalCorrect >= 3 ? 'complete' : 'wrong');
      recordGameCompletion(user?.id, {
        game: 'quiz',
        score: finalScore,
        total: Math.max(1, finalAnswered * 25),
        seconds: elapsed,
        earnedXp: xp,
        courseId: activeCourseId,
      }).catch(() => {});
    },
    [activeCourseId, bestCombo, user?.id]
  );

  useEffect(() => {
    if (status !== 'playing' || mode !== 'speed' || queue.length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finishGame(score, correctCount, answeredCount);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [answeredCount, correctCount, finishGame, mode, queue.length, score, status]);

  const startGame = (nextMode: 'speed' | 'endless' = mode, nextCategory: string = selectedCategory) => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    playSound('tap');
    recordedRef.current = false;
    startedAtRef.current = Date.now();
    seenIdsRef.current.clear();
    setMode(nextMode);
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
      const gotTimeBonus = mode === 'speed' && nextCombo >= 3 && nextCombo % 3 === 0;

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
    const label = mode === 'endless' ? 'უსასრულო ბლიცი' : 'სწრაფი ბლიცი (45 წმ)';
    const catObj = BLITZ_CATEGORIES.find((c) => c.key === selectedCategory);
    const msg = `UnarAi · ${label}\nკატეგორია: ${catObj?.label || 'ყველა'}\nშედეგი: ${score} ქულა • ${correctCount}/${answeredCount} სწორი (${accuracy}%)\nსაუკეთესო სტრიკი: 🔥 x${bestCombo}\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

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
            <Text style={styles.heroBadgeText}>
              {mode === 'endless' ? 'უსასრულო ბლიცი' : 'სწრაფი ბლიცი'}
            </Text>
          </View>
          {status === 'playing' ? (
            mode === 'speed' ? (
              <View style={styles.timerPill}>
                <Clock size={13} color={timerColor} />
                <Text style={[styles.timerText, { color: timerColor }]}>
                  {timeLeft} წმ
                </Text>
              </View>
            ) : (
              <View style={styles.timerPill}>
                <InfinityIcon size={14} color="#6FFBBE" />
                <Text style={[styles.timerText, { color: '#6FFBBE' }]}>∞</Text>
              </View>
            )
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
            დროშები, საქართველოს ისტორია, გეოგრაფია, მეცნიერება და ლოგიკა — ბაზიდან ამოუწურავად
          </Text>
        )}
      </LinearGradient>

      {/* INTRO / RULES SCREEN */}
      {status === 'intro' && (
        <View style={{ gap: 13 }}>
          {/* Mode Picker */}
          <View style={styles.modeRow}>
            <Pressable
              style={[styles.modeBtn, mode === 'speed' && styles.modeBtnActive]}
              onPress={() => {
                playSound('tap');
                setMode('speed');
              }}
            >
              <Clock
                size={15}
                color={mode === 'speed' ? staticColors.white : palette.textSecondary}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  mode === 'speed' && styles.modeBtnTextActive,
                ]}
              >
                45 წმ ბლიცი
              </Text>
            </Pressable>
            <Pressable
              style={[styles.modeBtn, mode === 'endless' && styles.modeBtnActive]}
              onPress={() => {
                playSound('tap');
                setMode('endless');
              }}
            >
              <InfinityIcon
                size={16}
                color={mode === 'endless' ? staticColors.white : palette.textSecondary}
              />
              <Text
                style={[
                  styles.modeBtnText,
                  mode === 'endless' && styles.modeBtnTextActive,
                ]}
              >
                უსასრულო (∞)
              </Text>
            </Pressable>
          </View>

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
                <Text style={styles.ruleBold}>დროის ბონუსი:</Text> 45-წამიან რეჟიმში
                ყოველ მე-3 ზედიზედ სწორ პასუხზე გემატება <Text style={styles.ruleBold}>+4 წამი</Text>.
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

          {/* Primary Start Button */}
          <Pressable
            style={({ pressed }) => [
              styles.startBtn,
              pressed && { opacity: 0.92 },
            ]}
            onPress={() => startGame(mode, selectedCategory)}
          >
            <LinearGradient
              colors={['#6C2BFF', '#4F46E5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.startBtnInner}
            >
              <Play size={18} color={staticColors.white} fill={staticColors.white} />
              <Text style={styles.startBtnText}>თამაშის დაწყება</Text>
            </LinearGradient>
          </Pressable>
        </View>
      )}

      {/* RESULT SCREEN */}
      {status === 'done' && (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: palette.violetLight }]}>
            <Trophy size={30} color={palette.violet} />
          </View>
          <Text style={styles.resultTitle}>
            {mode === 'endless' ? 'სესია დასრულდა!' : 'დრო ამოიწურა!'}
          </Text>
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
              style={styles.primaryBtn}
              onPress={() => startGame(mode, selectedCategory)}
            >
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.primaryBtnText}>თავიდან თამაში</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                playSound('tap');
                setStatus('intro');
              }}
            >
              <BookOpen size={16} color={palette.violet} />
              <Text style={styles.secondaryBtnText}>წესები და კატეგორია</Text>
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

            {mode === 'endless' && answeredCount > 0 && (
              <Pressable
                style={styles.finishBtn}
                onPress={() => finishGame(score, correctCount, answeredCount)}
              >
                <Text style={styles.finishBtnText}>დასრულება და შედეგის ნახვა</Text>
              </Pressable>
            )}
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
    sectionLabel: {
      fontSize: 12.5,
      fontWeight: '800',
      color: palette.textSecondary,
      paddingHorizontal: 2,
    },
    modeRow: { flexDirection: 'row', gap: 8 },
    modeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 11,
      borderRadius: 14,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    modeBtnActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    modeBtnText: { fontSize: 13, fontWeight: '800', color: palette.textSecondary },
    modeBtnTextActive: { color: staticColors.white },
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
    finishBtn: {
      alignItems: 'center',
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: isDark ? 'rgba(124,58,237,0.15)' : palette.violetLight,
    },
    finishBtnText: { fontSize: 13, fontWeight: '800', color: palette.violet },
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
      backgroundColor: palette.violetLight,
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
