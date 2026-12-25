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
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Infinity as InfinityIcon,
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
import { usePersonalizedGameData } from '@/src/hooks/usePersonalizedGameData';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const SPEED_ROUND_SECONDS = 45;
const BATCH_SIZE = 15;
const PREFETCH_THRESHOLD = 5;

interface PlayableQuestion {
  id: string;
  badge: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: 'db' | 'lesson' | 'domain';
}

const BLITZ_CATEGORIES: { key: string; label: string }[] = [
  { key: 'all', label: 'ყველა' },
  { key: 'flags', label: 'დროშები 🏳️' },
  { key: 'georgia_history', label: 'საქ. ისტორია' },
  { key: 'geography', label: 'გეოგრაფია' },
  { key: 'general', label: 'ზოგადი' },
  { key: 'science', label: 'მეცნიერება' },
  { key: 'logic', label: 'ლოგიკა' },
  { key: 'ai', label: 'AI' },
  { key: 'programming', label: 'IT / კოდი' },
];

export default function LightningBlitzScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const [mode, setMode] = useState<'speed' | 'endless'>('speed');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [queue, setQueue] = useState<PlayableQuestion[]>([]);
  const [totalInDbPool, setTotalInDbPool] = useState<number>(0);
  const [isFetchingBatch, setIsFetchingBatch] = useState<boolean>(false);
  const [usingDb, setUsingDb] = useState<boolean>(true);
  const [initialLoaded, setInitialLoaded] = useState<boolean>(false);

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
  const [answeredCount, setAnsweredCount] = useState(0);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<'playing' | 'done'>('playing');
  const [lastBonusToast, setLastBonusToast] = useState<string | null>(null);

  const fetchMoreQuestions = useCallback(
    async (replace = false, categoryOverride?: string) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      setIsFetchingBatch(true);
      try {
        const excludeList = replace ? [] : Array.from(seenIdsRef.current);
        const cat = categoryOverride ?? selectedCategory;
        const res = await api.games.getBlitzQuestions({
          count: BATCH_SIZE,
          category: cat === 'all' ? 'all' : cat,
          difficulty: cat === 'all' ? undefined : gameData.difficulty || 'beginner',
          excludeIds: excludeList,
        });

        if (res.poolReset) {
          seenIdsRef.current.clear();
        }
        setTotalInDbPool(res.totalInPool || 0);

        if (Array.isArray(res.questions) && res.questions.length > 0) {
          setUsingDb(true);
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
          // Graceful fallback to local bank if DB pool is empty
          setUsingDb(false);
          const fallback: PlayableQuestion[] = gameData.quizQuestions.map((q) => ({
            id: `${q.id}-${Date.now()}`,
            badge: q.badge,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            source: q.source,
          }));
          setQueue((prev) => (replace ? fallback : [...prev, ...fallback]));
        }
      } catch {
        // Offline / unreachable backend fallback
        setUsingDb(false);
        const fallback: PlayableQuestion[] = gameData.quizQuestions.map((q, i) => ({
          id: `${q.id}-${i}-${replace ? 'r' : Date.now()}`,
          badge: q.badge,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          source: q.source,
        }));
        if (fallback.length > 0) {
          setQueue((prev) => (replace ? fallback : [...prev, ...fallback]));
        }
      } finally {
        fetchingRef.current = false;
        setIsFetchingBatch(false);
        setInitialLoaded(true);
      }
    },
    [gameData.difficulty, gameData.quizQuestions, selectedCategory]
  );

  useEffect(() => {
    if (gameData.isLoading) return;
    if (initialLoaded) return;
    fetchMoreQuestions(true);
  }, [fetchMoreQuestions, gameData.isLoading, initialLoaded]);

  // Automatically prefetch more questions before the player reaches the end of the queue
  useEffect(() => {
    if (!initialLoaded || status !== 'playing') return;
    if (queue.length - idx <= PREFETCH_THRESHOLD) {
      fetchMoreQuestions(false);
    }
  }, [fetchMoreQuestions, idx, initialLoaded, queue.length, status]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const finishGame = useCallback(
    (finalScore: number, finalCorrect: number, finalAnswered: number) => {
      setStatus('done');
      if (recordedRef.current) return;
      recordedRef.current = true;
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const xp = finalCorrect * 15 + (bestCombo >= 3 ? 25 : 0);
      playSound(finalCorrect >= 3 ? 'complete' : 'wrong');
      recordGameCompletion(user?.id, {
        game: 'quiz',
        score: finalScore,
        total: Math.max(1, finalAnswered * 35),
        seconds: elapsed,
        earnedXp: xp,
        courseId: gameData.activeCourseId,
      }).catch(() => {});
    },
    [bestCombo, gameData.activeCourseId, user?.id]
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

  const current = queue[idx] || null;

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedOpt !== null || status !== 'playing') return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === current.correctIndex;

    const nextCombo = isCorrect ? combo + 1 : 0;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const nextAnswered = answeredCount + 1;
    const gained = isCorrect ? 20 + Math.min(nextCombo, 5) * 5 : 0;
    const nextScore = score + gained;

    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);
    setCorrectCount(nextCorrect);
    setAnsweredCount(nextAnswered);
    setScore(nextScore);

    if (isCorrect) {
      if (mode === 'speed' && nextCombo >= 3 && nextCombo % 3 === 0) {
        setTimeLeft((t) => Math.min(99, t + 4));
        setLastBonusToast('+4 წმ ბონუსი! 🔥');
        playSound('level_up');
      } else {
        setLastBonusToast(null);
        playSound(nextCombo >= 3 ? 'level_up' : 'correct');
      }
      triggerHaptic('success');
    } else {
      setLastBonusToast(null);
      playSound('wrong');
      triggerHaptic('medium');
    }

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(() => {
      setIdx((prev) => prev + 1);
      setSelectedOpt(null);
      setLastBonusToast(null);
    }, isCorrect ? 650 : 1200);
  };

  const resetSession = (
    nextMode: 'speed' | 'endless' = mode,
    nextCategory: string = selectedCategory
  ) => {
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
    setAnsweredCount(0);
    setScore(0);
    setLastBonusToast(null);
    setStatus('playing');
    fetchMoreQuestions(true, nextCategory);
  };

  const elapsedSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
  const timerColor =
    timeLeft <= 8 ? '#FCA5A5' : timeLeft <= 18 ? '#FCD34D' : '#6FFBBE';

  const handleShare = async () => {
    playSound('tap');
    const label = mode === 'endless' ? 'უსასრულო ბლიცი' : 'სწრაფი ბლიცი (45 წმ)';
    const msg = `UnarAi · ${label}\nშედეგი: ${correctCount}/${answeredCount} სწორი • ${score} ქულა • კომბო x${bestCombo}\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  if (!initialLoaded && queue.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={palette.violet} />
        <Text style={styles.loadingText}>ვტვირთავთ კითხვებს ბაზიდან...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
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
          {mode === 'speed' ? (
            <View style={styles.timerPill}>
              <Clock size={13} color={timerColor} />
              <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft} წმ</Text>
            </View>
          ) : (
            <View style={styles.timerPill}>
              <InfinityIcon size={14} color="#6FFBBE" />
              <Text style={[styles.timerText, { color: '#6FFBBE' }]}>∞</Text>
            </View>
          )}
        </View>

        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || 'ზოგადი ბლიცი'}
        </Text>

        <View style={styles.pillsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>
              #{idx + 1} • {correctCount} სწორი
            </Text>
          </View>
          <View style={styles.statPill}>
            <Flame size={12} color="#FCD34D" />
            <Text style={styles.statPillText}>x{combo}</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>{score} ქულა</Text>
          </View>
          {usingDb && totalInDbPool > 0 && (
            <View style={styles.statPill}>
              <Database size={11} color="#6FFBBE" />
              <Text style={styles.statPillText}>ბაზა: {totalInDbPool}</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      {/* Mode Switcher */}
      <View style={styles.modeRow}>
        <Pressable
          style={[styles.modeBtn, mode === 'speed' && styles.modeBtnActive]}
          onPress={() => resetSession('speed')}
        >
          <Clock
            size={14}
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
          onPress={() => resetSession('endless')}
        >
          <InfinityIcon
            size={15}
            color={mode === 'endless' ? staticColors.white : palette.textSecondary}
          />
          <Text
            style={[
              styles.modeBtnText,
              mode === 'endless' && styles.modeBtnTextActive,
            ]}
          >
            უსასრულო
          </Text>
        </Pressable>
      </View>

      {/* Category Filter Chips */}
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
              style={[
                styles.catChip,
                active && styles.catChipActive,
              ]}
              onPress={() => resetSession(mode, cat.key)}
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

      {status === 'done' ? (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: palette.violetLight }]}>
            <Trophy size={30} color={palette.violet} />
          </View>
          <Text style={styles.resultTitle}>
            {mode === 'endless' ? 'სესია დასრულდა!' : 'დრო ამოიწურა!'}
          </Text>
          <Text style={styles.resultSub}>
            {correctCount}/{answeredCount} სწორი • {score} ქულა • {elapsedSeconds} წმ
          </Text>
          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{score}</Text>
              <Text style={styles.metricLabel}>ქულა</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>x{bestCombo}</Text>
              <Text style={styles.metricLabel}>საუკ. კომბო</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{correctCount}</Text>
              <Text style={styles.metricLabel}>სწორი</Text>
            </View>
          </View>
          <View style={styles.resultActions}>
            <Pressable style={styles.primaryBtn} onPress={() => resetSession(mode)}>
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.primaryBtnText}>თავიდან თამაში</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={handleShare}>
              <Share2 size={16} color={palette.violet} />
              <Text style={styles.secondaryBtnText}>შედეგის გაზიარება</Text>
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
      ) : current ? (
        <View style={styles.playCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.sourcePill}>
              <Sparkles size={12} color={palette.violet} />
              <Text style={styles.sourcePillText} numberOfLines={1}>
                {current.badge}
                {usingDb ? ' • ბაზიდან' : ' • ოფლაინი'}
              </Text>
            </View>
            {lastBonusToast && (
              <Text style={styles.bonusToast}>{lastBonusToast}</Text>
            )}
          </View>

          <Text
            style={[
              styles.questionText,
              { fontSize: Math.round(17.5 * textScale), lineHeight: Math.round(25 * textScale) },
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
                  {revealed && isRight && <CheckCircle2 size={18} color={palette.emerald} />}
                  {revealed && isSelected && !isRight && <XCircle size={18} color={palette.danger} />}
                </Pressable>
              );
            })}
          </View>

          {selectedOpt !== null && selectedOpt !== current.correctIndex && current.explanation ? (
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
            <ActivityIndicator size="large" color={palette.violet} />
          ) : (
            <Pressable style={styles.primaryBtn} onPress={() => fetchMoreQuestions(true)}>
              <Text style={styles.primaryBtnText}>კითხვების ჩატვირთვა</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (palette: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 48, gap: 13 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.surface,
      gap: 10,
      padding: 24,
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
    heroTitle: { color: staticColors.white, fontSize: 18, fontWeight: '800' },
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
    statPillText: { color: staticColors.white, fontSize: 11.5, fontWeight: '700' },
    modeRow: { flexDirection: 'row', gap: 8 },
    modeBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    modeBtnActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    modeBtnText: { fontSize: 12.5, fontWeight: '800', color: palette.textSecondary },
    modeBtnTextActive: { color: staticColors.white },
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
    bonusToast: { fontSize: 12, fontWeight: '800', color: palette.emerald },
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
      paddingVertical: 10,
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
    resultTitle: { fontSize: 20, fontWeight: '800', color: palette.textPrimary, textAlign: 'center' },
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
    ghostBtn: { alignItems: 'center', paddingVertical: 10 },
    ghostBtnText: { color: palette.textSecondary, fontSize: 13, fontWeight: '700' },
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
    catChipText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: palette.textSecondary,
    },
    catChipTextActive: {
      color: staticColors.white,
    },
  });
