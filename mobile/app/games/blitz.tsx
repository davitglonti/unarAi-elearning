import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Flame,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react-native';

import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { usePersonalizedGameData } from '@/src/hooks/usePersonalizedGameData';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const ROUND_SECONDS = 45;
const QUESTION_COUNT = 5;

export default function LightningBlitzScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const questions = useMemo(
    () => gameData.quizQuestions.slice(0, QUESTION_COUNT),
    [gameData.quizQuestions]
  );

  const [idx, setIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<'playing' | 'won' | 'timeout'>('playing');

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const finishGame = (
    nextStatus: 'won' | 'timeout',
    finalScore: number,
    finalCorrect: number,
    remainingSec: number
  ) => {
    setStatus(nextStatus);
    if (recordedRef.current) return;
    recordedRef.current = true;
    const elapsed = Math.max(1, ROUND_SECONDS - remainingSec);
    const xp = finalCorrect * 20 + (finalCorrect === questions.length ? 30 : 0);
    playSound(finalCorrect >= Math.ceil(questions.length / 2) ? 'complete' : 'wrong');
    recordGameCompletion(user?.id, {
      game: 'quiz',
      score: finalScore,
      total: questions.length * 35,
      seconds: elapsed,
      earnedXp: xp,
      courseId: gameData.activeCourseId,
    }).catch(() => {});
  };

  useEffect(() => {
    if (status !== 'playing' || questions.length === 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finishGame('timeout', score, correctCount, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [status, questions.length, score, correctCount]);

  const current = questions[idx] || null;

  const handleSelectOption = (optIdx: number) => {
    if (!current || selectedOpt !== null || status !== 'playing') return;
    setSelectedOpt(optIdx);
    const isCorrect = optIdx === current.correctIndex;

    const nextCombo = isCorrect ? combo + 1 : 0;
    const nextCorrect = isCorrect ? correctCount + 1 : correctCount;
    const gained = isCorrect ? 20 + Math.min(nextCombo, 5) * 5 : 0;
    const nextScore = score + gained;

    setCombo(nextCombo);
    if (nextCombo > bestCombo) setBestCombo(nextCombo);
    setCorrectCount(nextCorrect);
    setScore(nextScore);

    if (isCorrect) {
      playSound(nextCombo >= 3 ? 'level_up' : 'correct');
      triggerHaptic('success');
    } else {
      playSound('wrong');
      triggerHaptic('medium');
    }

    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(() => {
      if (idx + 1 >= questions.length) {
        finishGame('won', nextScore, nextCorrect, timeLeft);
      } else {
        setIdx((prev) => prev + 1);
        setSelectedOpt(null);
      }
    }, 750);
  };

  const handleRestart = () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    playSound('tap');
    recordedRef.current = false;
    setIdx(0);
    setSelectedOpt(null);
    setTimeLeft(ROUND_SECONDS);
    setCombo(0);
    setBestCombo(0);
    setCorrectCount(0);
    setScore(0);
    setStatus('playing');
  };

  const elapsedSeconds = Math.max(1, ROUND_SECONDS - timeLeft);
  const timerColor =
    timeLeft <= 8 ? '#FCA5A5' : timeLeft <= 18 ? '#FCD34D' : '#6FFBBE';

  const handleShare = async () => {
    playSound('tap');
    const courseLabel = gameData.activeCourse?.title || gameData.domainLabel;
    const msg = `UnarAi · სწრაფი ბლიცი\nკურსი: ${courseLabel}\nშედეგი: ${correctCount}/${questions.length} • ${score} ქულა • კომბო x${bestCombo} • ${elapsedSeconds} წმ\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  if (gameData.isLoading && questions.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={palette.violet} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={['#0B0719', '#241254', '#5B21B6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Zap size={13} color="#C4B5FD" />
            <Text style={styles.heroBadgeText}>სწრაფი ბლიცი</Text>
          </View>
          <View style={styles.timerPill}>
            <Clock size={13} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft} წმ</Text>
          </View>
        </View>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || gameData.domainLabel}
        </Text>
        <View style={styles.pillsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>
              კითხვა {Math.min(idx + 1, questions.length)}/{questions.length}
            </Text>
          </View>
          <View style={styles.statPill}>
            <Flame size={12} color="#FCD34D" />
            <Text style={styles.statPillText}>კომბო x{combo}</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>{score} ქულა</Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${questions.length > 0 ? ((idx + (status === 'won' ? 1 : 0)) / questions.length) * 100 : 0}%`,
              },
            ]}
          />
        </View>
      </LinearGradient>

      {status !== 'playing' ? (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: palette.violetLight }]}>
            <Trophy size={30} color={palette.violet} />
          </View>
          <Text style={styles.resultTitle}>
            {status === 'won' ? 'ბლიცი დასრულებულია!' : 'დრო ამოიწურა'}
          </Text>
          <Text style={styles.resultSub}>
            {correctCount}/{questions.length} სწორი • {score} ქულა • {elapsedSeconds} წმ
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
              <Text style={styles.metricVal}>{elapsedSeconds} წმ</Text>
              <Text style={styles.metricLabel}>დრო</Text>
            </View>
          </View>
          <View style={styles.resultActions}>
            <Pressable style={styles.primaryBtn} onPress={handleRestart}>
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
          <View style={[styles.sourcePill, current.source === 'lesson' && styles.lessonPill]}>
            <Sparkles
              size={12}
              color={current.source === 'lesson' ? palette.emerald : palette.violet}
            />
            <Text
              style={[
                styles.sourcePillText,
                current.source === 'lesson' && { color: palette.emerald },
              ]}
              numberOfLines={1}
            >
              {current.source === 'lesson'
                ? `შენი ლექციიდან: ${current.sourceLabel}`
                : `${current.badge} • ${gameData.difficultyLabel}`}
            </Text>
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
        </View>
      ) : null}
    </ScrollView>
  );
}

const createStyles = (palette: ThemePalette, isDark: boolean) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 48, gap: 14 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surface },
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
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    statPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    statPillText: { color: staticColors.white, fontSize: 11.5, fontWeight: '700' },
    progressTrack: {
      height: 6,
      borderRadius: 999,
      backgroundColor: 'rgba(255,255,255,0.16)',
      overflow: 'hidden',
      marginTop: 2,
    },
    progressFill: { height: '100%', backgroundColor: '#6FFBBE', borderRadius: 999 },
    playCard: {
      backgroundColor: palette.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 16,
      gap: 14,
    },
    sourcePill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: isDark ? 'rgba(124,58,237,0.2)' : palette.violetLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      maxWidth: '100%',
    },
    lessonPill: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : palette.emeraldBg,
    },
    sourcePillText: { fontSize: 11.5, fontWeight: '800', color: palette.violet, flexShrink: 1 },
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
  });
