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
  Flame,
  Gamepad2,
  Layers,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react-native';

import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  usePersonalizedGameData,
} from '@/src/hooks/usePersonalizedGameData';
import type { SmartMatchPair } from '@/src/data/domainGameBank';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const ROUND_SECONDS = 60;
const PAIRS_PER_ROUND = 5;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export default function MatchGameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const buildRound = useCallback((pool: SmartMatchPair[]) => {
    const picked = shuffle(pool).slice(0, Math.min(PAIRS_PER_ROUND, pool.length));
    return {
      terms: shuffle(picked),
      defs: shuffle(picked),
      total: picked.length,
    };
  }, []);

  const [round, setRound] = useState<{
    terms: SmartMatchPair[];
    defs: SmartMatchPair[];
    total: number;
  }>({ terms: [], defs: [], total: 0 });
  const [initializedForKey, setInitializedForKey] = useState<string | null>(null);

  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [selectedDefId, setSelectedDefId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState<{ termId: string; defId: string } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SECONDS);
  const [status, setStatus] = useState<'playing' | 'won' | 'timeout'>('playing');
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef(false);

  const dataKey = `${gameData.activeCourseId || 'none'}|${gameData.matchPairs.length}|${gameData.realMatchCount}`;

  useEffect(() => {
    if (gameData.isLoading && gameData.matchPairs.length === 0) return;
    if (initializedForKey === dataKey && round.total > 0) return;
    if (gameData.matchPairs.length === 0) return;

    // Prefer lesson/flashcard items first, topped up by domain pairs
    const lessonItems = gameData.matchPairs.filter((p) => p.source === 'lesson');
    const domainItems = gameData.matchPairs.filter((p) => p.source === 'domain');
    const prioritized = [...lessonItems, ...domainItems].slice(0, 12);

    setRound(buildRound(prioritized));
    setInitializedForKey(dataKey);
    setSelectedTermId(null);
    setSelectedDefId(null);
    setMatchedIds([]);
    setWrongFlash(null);
    setTimeLeft(ROUND_SECONDS);
    setStatus('playing');
    setCombo(0);
    setBestCombo(0);
    setMistakes(0);
    setScore(0);
    setEarnedXp(0);
    recordedRef.current = false;
  }, [buildRound, dataKey, gameData.isLoading, gameData.matchPairs, initializedForKey, round.total]);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    };
  }, []);

  const finishRound = useCallback(
    (nextStatus: 'won' | 'timeout', finalScore: number, finalMatched: number, remSec: number) => {
      setStatus(nextStatus);
      if (recordedRef.current) return;
      recordedRef.current = true;
      const secs = Math.max(1, ROUND_SECONDS - remSec);
      const xp = finalMatched * 15 + (nextStatus === 'won' ? 25 : 0);
      setEarnedXp(xp);
      recordGameCompletion(user?.id, {
        game: 'match',
        score: finalScore,
        total: Math.max(1, round.total * 35),
        seconds: secs,
        earnedXp: xp,
        courseId: gameData.activeCourseId,
      }).catch(() => {});
    },
    [gameData.activeCourseId, round.total, user?.id]
  );

  const resetGame = useCallback(() => {
    if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    const lessonItems = gameData.matchPairs.filter((p) => p.source === 'lesson');
    const domainItems = gameData.matchPairs.filter((p) => p.source === 'domain');
    const pool = [...lessonItems, ...domainItems].slice(0, 12);
    setRound(buildRound(pool.length > 0 ? pool : gameData.matchPairs));
    setSelectedTermId(null);
    setSelectedDefId(null);
    setMatchedIds([]);
    setWrongFlash(null);
    setTimeLeft(ROUND_SECONDS);
    setStatus('playing');
    setCombo(0);
    setBestCombo(0);
    setMistakes(0);
    setScore(0);
    setEarnedXp(0);
    recordedRef.current = false;
  }, [buildRound, gameData.matchPairs]);

  useEffect(() => {
    if (status !== 'playing' || round.total === 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          playSound('wrong');
          finishRound('timeout', score, matchedIds.length, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [finishRound, matchedIds.length, round.total, score, status]);

  const evaluatePair = useCallback(
    (termId: string, defId: string) => {
      if (termId === defId) {
        const nextCombo = combo + 1;
        const points = 20 + Math.min(nextCombo, 5) * 5;
        const nextMatched = [...matchedIds, termId];
        const nextScore = score + points;

        setMatchedIds(nextMatched);
        setSelectedTermId(null);
        setSelectedDefId(null);
        setWrongFlash(null);
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        setScore(nextScore);

        if (nextMatched.length >= round.total) {
          playSound('complete');
          triggerHaptic('success');
          finishRound('won', nextScore, nextMatched.length, timeLeft);
        } else if (nextCombo >= 3) {
          playSound('level_up');
          triggerHaptic('success');
        } else {
          playSound('correct');
          triggerHaptic('success');
        }
      } else {
        setMistakes((m) => m + 1);
        setCombo(0);
        setWrongFlash({ termId, defId });
        playSound('wrong');
        triggerHaptic('medium');

        if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = setTimeout(() => {
          setWrongFlash(null);
          setSelectedTermId(null);
          setSelectedDefId(null);
        }, 420);
      }
    },
    [combo, finishRound, matchedIds, round.total, score, timeLeft, triggerHaptic]
  );

  const handleTapTerm = (id: string) => {
    if (status !== 'playing' || matchedIds.includes(id) || wrongFlash) return;
    playSound('tap');
    if (selectedTermId === id) {
      setSelectedTermId(null);
      return;
    }
    setSelectedTermId(id);
    if (selectedDefId) {
      evaluatePair(id, selectedDefId);
    }
  };

  const handleTapDef = (id: string) => {
    if (status !== 'playing' || matchedIds.includes(id) || wrongFlash) return;
    playSound('tap');
    if (selectedDefId === id) {
      setSelectedDefId(null);
      return;
    }
    setSelectedDefId(id);
    if (selectedTermId) {
      evaluatePair(selectedTermId, id);
    }
  };

  const elapsedSeconds = Math.max(1, ROUND_SECONDS - timeLeft);
  const attempts = matchedIds.length + mistakes;
  const accuracy = attempts > 0 ? Math.round((matchedIds.length / attempts) * 100) : 100;
  const timerColor =
    timeLeft <= 10 ? palette.danger : timeLeft <= 20 ? palette.amber : '#6FFBBE';
  const lessonPairCount = round.terms.filter((t) => t.source === 'lesson').length;

  const handleShare = async () => {
    playSound('tap');
    const courseLabel = gameData.activeCourse?.title || gameData.domainLabel;
    const summary = `UnarAi · ტერმინების დაწყვილება\nკურსი: ${courseLabel}\nშედეგი: ${matchedIds.length}/${round.total} • ${elapsedSeconds} წმ • ${score} ქულა\nსიზუსტე: ${accuracy}% • კომბო: x${bestCombo}\nhttps://unarai.com`;
    try {
      await Share.share({ message: summary });
    } catch {
      // dismissed
    }
  };

  if (gameData.isLoading && round.total === 0) {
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
      {/* Hero Status Header */}
      <LinearGradient
        colors={['#0B0719', '#1B0E42', '#3B168A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Gamepad2 size={14} color="#6FFBBE" />
            <Text style={styles.heroBadgeText}>
              {lessonPairCount > 0
                ? `${lessonPairCount} შენი ლექციებიდან`
                : `${gameData.domainLabel} • ${gameData.difficultyLabel}`}
            </Text>
          </View>
          <View style={styles.timerPill}>
            <Clock size={13} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft} წმ</Text>
          </View>
        </View>

        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || 'ტერმინების დაწყვილება'}
        </Text>
        <Text style={styles.heroSub}>
          აირჩიე ტერმინი მარცხნიდან და მისი ზუსტი განმარტება მარჯვნიდან
        </Text>

        <View style={styles.statsBar}>
          <View style={styles.statPill}>
            <CheckCircle2 size={13} color="#6FFBBE" />
            <Text style={styles.statPillText}>
              {matchedIds.length}/{round.total}
            </Text>
          </View>
          <View style={styles.statPill}>
            <Flame size={13} color="#FCD34D" />
            <Text style={styles.statPillText}>კომბო x{combo}</Text>
          </View>
          <View style={styles.statPill}>
            <Zap size={13} color="#C4B5FD" />
            <Text style={styles.statPillText}>{score} ქულა</Text>
          </View>
        </View>
      </LinearGradient>

      {status === 'playing' ? (
        <View style={styles.board}>
          <View style={styles.col}>
            <Text style={styles.colHeader}>ტერმინი</Text>
            {round.terms.map((item) => {
              const matched = matchedIds.includes(item.id);
              const selected = selectedTermId === item.id;
              const isWrong = wrongFlash?.termId === item.id;
              return (
                <Pressable
                  key={`t-${item.id}`}
                  disabled={matched}
                  onPress={() => handleTapTerm(item.id)}
                  style={({ pressed }) => [
                    styles.tile,
                    selected && styles.tileSelected,
                    isWrong && styles.tileWrong,
                    matched && styles.tileMatched,
                    pressed && !matched && { opacity: 0.88 },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileTermText,
                      { fontSize: Math.round(13.5 * textScale) },
                      selected && { color: palette.violet },
                      isWrong && { color: palette.danger },
                      matched && { color: palette.emerald },
                    ]}
                    numberOfLines={3}
                  >
                    {item.term}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.col}>
            <Text style={styles.colHeader}>განმარტება</Text>
            {round.defs.map((item) => {
              const matched = matchedIds.includes(item.id);
              const selected = selectedDefId === item.id;
              const isWrong = wrongFlash?.defId === item.id;
              return (
                <Pressable
                  key={`d-${item.id}`}
                  disabled={matched}
                  onPress={() => handleTapDef(item.id)}
                  style={({ pressed }) => [
                    styles.tile,
                    selected && styles.tileSelected,
                    isWrong && styles.tileWrong,
                    matched && styles.tileMatched,
                    pressed && !matched && { opacity: 0.88 },
                  ]}
                >
                  <Text
                    style={[
                      styles.tileDefText,
                      { fontSize: Math.round(12 * textScale) },
                      selected && { color: palette.violet },
                      isWrong && { color: palette.danger },
                      matched && { color: palette.emerald },
                    ]}
                    numberOfLines={3}
                  >
                    {item.definition}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.resultCard}>
          <View
            style={[
              styles.resultIconBox,
              {
                backgroundColor:
                  status === 'won' ? palette.emeraldBg : palette.amberBg,
              },
            ]}
          >
            <Trophy
              size={30}
              color={status === 'won' ? palette.emerald : palette.amber}
            />
          </View>

          <Text style={styles.resultTitle}>
            {status === 'won' ? 'ბრავო! რაუნდი დასრულდა' : 'დრო ამოიწურა'}
          </Text>
          <Text style={styles.resultSub}>
            {matchedIds.length}/{round.total} წყვილი • {elapsedSeconds} წმ • +{earnedXp} პრაქტიკის XP
          </Text>

          <View style={styles.resultMetrics}>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{accuracy}%</Text>
              <Text style={styles.metricLabel}>სიზუსტე</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>x{bestCombo}</Text>
              <Text style={styles.metricLabel}>საუკ. კომბო</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricVal}>{score}</Text>
              <Text style={styles.metricLabel}>ქულა</Text>
            </View>
          </View>

          <View style={styles.resultActions}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => {
                playSound('tap');
                resetGame();
              }}
            >
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.primaryBtnText}>თავიდან თამაში</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.88 },
              ]}
              onPress={handleShare}
            >
              <Share2 size={16} color={palette.violet} />
              <Text style={styles.secondaryBtnText}>შედეგის გაზიარება</Text>
            </Pressable>

            <Pressable
              style={styles.ghostBtn}
              onPress={() => {
                playSound('tap');
                router.push('/games' as never);
              }}
            >
              <Sparkles size={15} color={palette.textSecondary} />
              <Text style={styles.ghostBtnText}>ყველა ჭკვიანი თამაში</Text>
            </Pressable>

            <Pressable
              style={styles.ghostBtn}
              onPress={() => {
                playSound('tap');
                router.push('/flashcards-review' as never);
              }}
            >
              <Layers size={15} color={palette.textSecondary} />
              <Text style={styles.ghostBtnText}>ფლეშქარდების ტრენაჟორი (SM-2)</Text>
            </Pressable>
          </View>
        </View>
      )}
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
      gap: 8,
      borderWidth: 1,
      borderColor: 'rgba(168,85,247,0.3)',
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 1,
    },
    heroBadgeText: { color: staticColors.white, fontSize: 11, fontWeight: '700' },
    timerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(11,7,25,0.55)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    timerText: { fontSize: 12.5, fontWeight: '800' },
    heroTitle: { color: staticColors.white, fontSize: 18, fontWeight: '800' },
    heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12.5, lineHeight: 18 },
    statsBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    statPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.1)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    statPillText: { color: staticColors.white, fontSize: 12, fontWeight: '700' },
    board: { flexDirection: 'row', gap: 10 },
    col: { flex: 1, gap: 10 },
    colHeader: {
      fontSize: 11.5,
      fontWeight: '800',
      color: palette.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      paddingHorizontal: 4,
    },
    tile: {
      minHeight: 74,
      paddingHorizontal: 11,
      paddingVertical: 10,
      borderRadius: 16,
      backgroundColor: palette.card,
      borderWidth: 1.5,
      borderColor: palette.border,
      justifyContent: 'center',
    },
    tileSelected: {
      borderColor: palette.violet,
      backgroundColor: isDark ? 'rgba(124,58,237,0.22)' : palette.violetLight,
    },
    tileWrong: {
      borderColor: palette.danger,
      backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEF2F2',
    },
    tileMatched: {
      borderColor: palette.emerald,
      backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : palette.emeraldBg,
      opacity: 0.65,
    },
    tileTermText: {
      fontWeight: '800',
      color: palette.textPrimary,
      textAlign: 'center',
      lineHeight: 18,
    },
    tileDefText: {
      fontWeight: '600',
      color: palette.textSecondary,
      textAlign: 'center',
      lineHeight: 16.5,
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
    resultSub: {
      fontSize: 13.5,
      fontWeight: '600',
      color: palette.textSecondary,
      textAlign: 'center',
    },
    resultMetrics: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
      marginVertical: 8,
    },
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
    ghostBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
    },
    ghostBtnText: { color: palette.textSecondary, fontSize: 13, fontWeight: '700' },
  });
