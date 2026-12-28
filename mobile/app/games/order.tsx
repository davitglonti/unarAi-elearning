import React, { useCallback, useMemo, useRef, useState } from 'react';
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
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  Flame,
  ListOrdered,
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
import { LOCAL_ORDER_FALLBACK_BANK } from '@/src/data/orderFallbackBank';
import type { OrderChallengeItem } from '@/src/types/api';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const ROUNDS_PER_GAME = 5;
const BASE_POINTS = 30;
const WRONG_PENALTY = 10;

function pointsForStreak(streak: number): number {
  return BASE_POINTS + Math.min(Math.max(streak - 1, 0), 4) * 10;
}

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

const ORDER_CATEGORIES: { key: string; label: string }[] = [
  { key: 'all', label: 'ყველა' },
  { key: 'georgia_history', label: 'საქ. ისტორია' },
  { key: 'history', label: 'მსოფლიო ისტორია' },
  { key: 'geography', label: 'გეოგრაფია' },
  { key: 'science', label: 'მეცნიერება' },
  { key: 'general', label: 'ზოგადი' },
];

export default function OrderStepsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const activeCourseId = typeof params.courseId === 'string' ? params.courseId : null;

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [status, setStatus] = useState<'intro' | 'playing' | 'done'>('intro');
  const [isLoading, setIsLoading] = useState(false);
  const [usingDb, setUsingDb] = useState(true);
  const [totalInPool, setTotalInPool] = useState(LOCAL_ORDER_FALLBACK_BANK.length);

  const [challenges, setChallenges] = useState<OrderChallengeItem[]>([]);
  const [index, setIndex] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [lastDelta, setLastDelta] = useState<{ text: string; ok: boolean } | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const startedAtRef = useRef<number>(Date.now());

  const current = challenges[index] || null;

  const shuffledIndices = useMemo(() => {
    if (!current) return [];
    const base = current.steps.map((_, i) => i);
    const mixed = shuffle(base);
    if (mixed.length >= 2 && mixed.every((v, i) => v === i)) {
      const tmp = mixed[0];
      mixed[0] = mixed[1];
      mixed[1] = tmp;
    }
    return mixed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, shuffleSeed]);

  const drawLocalChallenges = useCallback((cat: string): OrderChallengeItem[] => {
    const filtered =
      cat === 'all'
        ? LOCAL_ORDER_FALLBACK_BANK
        : LOCAL_ORDER_FALLBACK_BANK.filter((c) => c.category === cat);
    const pool = filtered.length > 0 ? filtered : LOCAL_ORDER_FALLBACK_BANK;

    let unseen = pool.filter((c) => !seenIdsRef.current.has(c.id));
    if (unseen.length < Math.min(ROUNDS_PER_GAME, pool.length)) {
      pool.forEach((c) => seenIdsRef.current.delete(c.id));
      unseen = [...pool];
    }

    const picked = shuffle(unseen).slice(0, Math.min(ROUNDS_PER_GAME, unseen.length));
    picked.forEach((c) => seenIdsRef.current.add(c.id));
    setTotalInPool(pool.length);
    return picked;
  }, []);

  const startGame = useCallback(
    async (cat: string) => {
      setIsLoading(true);
      let loaded: OrderChallengeItem[] = [];

      try {
        const res = await api.games.getOrderChallenges({
          count: ROUNDS_PER_GAME,
          category: cat === 'all' ? undefined : cat,
          excludeIds: Array.from(seenIdsRef.current),
        });
        if (res?.challenges && res.challenges.length > 0) {
          if (res.poolReset) {
            seenIdsRef.current.clear();
          }
          res.challenges.forEach((c) => seenIdsRef.current.add(c.id));
          setTotalInPool(res.totalInPool || res.challenges.length);
          setUsingDb(true);
          loaded = res.challenges;
        }
      } catch {
        // Fallback seamlessly
      }

      if (loaded.length === 0) {
        setUsingDb(false);
        loaded = drawLocalChallenges(cat);
      }

      setChallenges(loaded);
      setIndex(0);
      setSelectedOrder([]);
      setChecked(false);
      setCorrectRounds(0);
      setStreak(0);
      setBestStreak(0);
      setScore(0);
      setLastDelta(null);
      setElapsedSeconds(0);
      setEarnedXp(0);
      setShuffleSeed((n) => n + 1);
      startedAtRef.current = Date.now();
      setIsLoading(false);
      setStatus('playing');
    },
    [drawLocalChallenges]
  );

  const isRoundCorrect =
    checked &&
    current !== null &&
    selectedOrder.length === current.steps.length &&
    selectedOrder.every((stepIdx, pos) => stepIdx === pos);

  const handleToggleAvailable = (origIdx: number) => {
    if (checked || selectedOrder.includes(origIdx)) return;
    playSound('tap');
    setSelectedOrder((prev) => [...prev, origIdx]);
  };

  const handleRemoveSlot = (slotPos: number) => {
    if (checked) return;
    playSound('tap');
    setSelectedOrder((prev) => prev.filter((_, i) => i !== slotPos));
  };

  const handleCheck = () => {
    if (!current || selectedOrder.length !== current.steps.length || checked) return;
    const allRight = selectedOrder.every((stepIdx, pos) => stepIdx === pos);
    setChecked(true);
    if (allRight) {
      const nextStreak = streak + 1;
      const pts = pointsForStreak(nextStreak);
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectRounds((c) => c + 1);
      setScore((s) => s + pts);
      setLastDelta({
        text: `+${pts} ქულა${nextStreak >= 2 ? ` • 🔥 ${nextStreak}` : ''}`,
        ok: true,
      });
      playSound(nextStreak >= 3 ? 'level_up' : 'correct');
      triggerHaptic('success');
    } else {
      const hadStreak = streak > 0;
      setStreak(0);
      setScore((s) => Math.max(0, s - WRONG_PENALTY));
      setLastDelta({
        text: hadStreak
          ? `-${WRONG_PENALTY} ქულა • სტრიკი განულდა`
          : `-${WRONG_PENALTY} ქულა`,
        ok: false,
      });
      playSound('wrong');
      triggerHaptic('medium');
    }
  };

  const handleNext = () => {
    if (!current) return;
    playSound('tap');
    if (index + 1 >= challenges.length) {
      const secs = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const xp = correctRounds * 30 + (correctRounds === challenges.length ? 30 : 0);
      setElapsedSeconds(secs);
      setEarnedXp(xp);
      setStatus('done');
      playSound(correctRounds > 0 ? 'complete' : 'wrong');
      recordGameCompletion(user?.id, {
        game: 'order',
        score,
        total: Math.max(1, challenges.length * 40),
        seconds: secs,
        earnedXp: xp,
        courseId: activeCourseId,
      }).catch(() => {});
    } else {
      setIndex((i) => i + 1);
      setSelectedOrder([]);
      setChecked(false);
      setLastDelta(null);
    }
  };

  const handleSelectCategory = (key: string) => {
    if (key === selectedCategory) return;
    playSound('tap');
    seenIdsRef.current.clear();
    setSelectedCategory(key);
  };

  const handleShare = async () => {
    playSound('tap');
    const msg = `UnarAi · ნაბიჯების დალაგება\nშედეგი: ${correctRounds}/${challenges.length} • ${score} ქულა\nმაქს. სტრიკი: 🔥 ${bestStreak} • ${elapsedSeconds} წმ • +${earnedXp} XP\nhttps://unarai.com`;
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
      <LinearGradient
        colors={['#0B1628', '#102A43', '#1D4ED8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <ListOrdered size={13} color="#93C5FD" />
            <Text style={styles.heroBadgeText}>ნაბიჯების დალაგება</Text>
          </View>
          <View style={styles.dbPill}>
            <Database size={11} color="#A7F3D0" />
            <Text style={styles.dbPillText}>{usingDb ? `ბაზა • ${totalInPool}` : `ლოკალური • ${totalInPool}`}</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>დაალაგე სწორი თანმიმდევრობით</Text>
        <Text style={styles.heroSub}>
          ქრონოლოგია, გეოგრაფია, მეცნიერება და ზოგადი პროცესები — შემთხვევითი დავალებები ბაზიდან
        </Text>
      </LinearGradient>

      {status === 'intro' ? (
        <View style={styles.introCard}>
          <View style={styles.introHeader}>
            <BookOpen size={18} color="#3B82F6" />
            <Text style={[styles.introTitle, { fontSize: Math.round(16 * textScale) }]}>
              თამაშის წესები
            </Text>
          </View>

          <View style={styles.ruleList}>
            <View style={styles.ruleRow}>
              <ListOrdered size={16} color="#3B82F6" />
              <Text style={styles.ruleText}>
                თითოეულ რაუნდში დააჭირე ნაბიჯებს სწორი რიგით (1 → ბოლომდე). არჩეულზე დაჭერით შეგიძლია უკან დააბრუნო.
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <Flame size={16} color="#F59E0B" />
              <Text style={styles.ruleText}>
                ზედიზედ სწორი დალაგება ზრდის სტრიკს და ქულას: +30 → +40 → +50 → +60 → +70.
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <AlertTriangle size={16} color="#EF4444" />
              <Text style={styles.ruleText}>
                არასწორ თანმიმდევრობაზე კარგავ -10 ქულას და სტრიკი ნულდება (ქულა 0-ზე დაბლა არ ჩამოდის).
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <Sparkles size={16} color={palette.emerald} />
              <Text style={styles.ruleText}>
                დავალებები შემთხვევით ირჩევა ბაზიდან და არ მეორდება, სანამ მთელი ბაზა არ ამოიწურება.
              </Text>
            </View>
          </View>

          <Text style={styles.catLabel}>აირჩიე კატეგორია</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {ORDER_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  onPress={() => handleSelectCategory(cat.key)}
                  style={[styles.catChip, active && styles.catChipActive]}
                >
                  <Text style={[styles.catChipText, active && styles.catChipTextActive]}>
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={styles.startBtn}
            onPress={() => {
              playSound('tap');
              startGame(selectedCategory);
            }}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={staticColors.white} />
            ) : (
              <>
                <Play size={18} color={staticColors.white} fill={staticColors.white} />
                <Text style={styles.startBtnText}>თამაშის დაწყება</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : status === 'done' ? (
        <View style={styles.resultCard}>
          <View
            style={[
              styles.resultIconBox,
              { backgroundColor: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF' },
            ]}
          >
            <Trophy size={30} color="#3B82F6" />
          </View>
          <Text style={styles.resultTitle}>
            {correctRounds}/{challenges.length} დავალება სწორად დალაგდა
          </Text>
          <Text style={styles.resultSub}>
            დრო: {elapsedSeconds} წმ • +{earnedXp} პრაქტიკის XP
          </Text>

          <View style={styles.resultStats}>
            <View style={styles.resultStatBox}>
              <Zap size={16} color="#3B82F6" />
              <Text style={styles.resultStatVal}>{score}</Text>
              <Text style={styles.resultStatLbl}>ქულა</Text>
            </View>
            <View style={styles.resultStatBox}>
              <Flame size={16} color="#F59E0B" />
              <Text style={styles.resultStatVal}>{bestStreak}</Text>
              <Text style={styles.resultStatLbl}>მაქს. სტრიკი</Text>
            </View>
          </View>

          <View style={styles.resultActions}>
            <Pressable
              style={styles.startBtn}
              onPress={() => {
                playSound('tap');
                startGame(selectedCategory);
              }}
            >
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.startBtnText}>ახალი რაუნდი</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                playSound('tap');
                router.push('/games/leaderboard?gameType=order' as never);
              }}
            >
              <Trophy size={16} color="#F59E0B" />
              <Text style={[styles.secondaryBtnText, { color: '#F59E0B' }]}>
                ლიდერბორდის ნახვა
              </Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={handleShare}>
              <Share2 size={16} color="#3B82F6" />
              <Text style={styles.secondaryBtnText}>შედეგის გაზიარება</Text>
            </Pressable>
            <Pressable
              style={styles.ghostBtn}
              onPress={() => {
                playSound('tap');
                setStatus('intro');
              }}
            >
              <Text style={styles.ghostBtnText}>წესები და კატეგორიები</Text>
            </Pressable>
          </View>
        </View>
      ) : current ? (
        <View style={styles.playCard}>
          {/* HUD */}
          <View style={styles.hud}>
            <View style={styles.sourcePill}>
              <Sparkles size={12} color="#3B82F6" />
              <Text style={styles.sourcePillText}>{current.badge}</Text>
            </View>
            <View style={styles.hudRight}>
              <View style={[styles.hudChip, streak >= 2 && styles.streakActive]}>
                <Flame size={13} color={streak >= 2 ? '#F59E0B' : palette.textMuted} />
                <Text style={[styles.hudChipText, streak >= 2 && { color: '#F59E0B' }]}>
                  {streak}x
                </Text>
              </View>
              <Text style={styles.scoreText}>
                {score} ქულა • {index + 1}/{challenges.length}
              </Text>
            </View>
          </View>

          <Text style={[styles.questionTitle, { fontSize: Math.round(16.5 * textScale) }]}>
            {current.title}
          </Text>

          {/* Selected slots */}
          <View style={styles.slotsSection}>
            <Text style={styles.sectionLabel}>შენი თანმიმდევრობა</Text>
            <View style={styles.slotsList}>
              {current.steps.map((_, slotPos) => {
                const chosenOrigIdx = selectedOrder[slotPos];
                const hasValue = chosenOrigIdx !== undefined;
                const isSlotRight = checked && hasValue && chosenOrigIdx === slotPos;
                const isSlotWrong = checked && hasValue && chosenOrigIdx !== slotPos;

                return (
                  <Pressable
                    key={`slot-${slotPos}`}
                    onPress={() => hasValue && handleRemoveSlot(slotPos)}
                    disabled={!hasValue || checked}
                    style={[
                      styles.slotBox,
                      hasValue && styles.slotFilled,
                      isSlotRight && styles.slotRight,
                      isSlotWrong && styles.slotWrong,
                    ]}
                  >
                    <View
                      style={[
                        styles.slotNum,
                        isSlotRight && { backgroundColor: palette.emerald },
                        isSlotWrong && { backgroundColor: '#EF4444' },
                      ]}
                    >
                      <Text style={styles.slotNumText}>{slotPos + 1}</Text>
                    </View>
                    <Text
                      style={[
                        styles.slotText,
                        !hasValue && { color: palette.textMuted, fontStyle: 'italic' },
                      ]}
                    >
                      {hasValue ? current.steps[chosenOrigIdx] : 'აირჩიე ნაბიჯი ქვემოდან...'}
                    </Text>
                    {isSlotRight ? <CheckCircle2 size={16} color={palette.emerald} /> : null}
                    {isSlotWrong ? <XCircle size={16} color="#EF4444" /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Available shuffled steps */}
          {!checked ? (
            <View style={styles.slotsSection}>
              <Text style={styles.sectionLabel}>ასარჩევი ნაბიჯები</Text>
              <View style={styles.poolList}>
                {shuffledIndices.map((origIdx) => {
                  const used = selectedOrder.includes(origIdx);
                  return (
                    <Pressable
                      key={`pool-${origIdx}`}
                      onPress={() => handleToggleAvailable(origIdx)}
                      disabled={used}
                      style={[styles.poolChip, used && styles.poolChipUsed]}
                    >
                      <Text style={[styles.poolChipText, used && styles.poolChipTextUsed]}>
                        {current.steps[origIdx]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.feedbackBox,
                isRoundCorrect ? styles.feedbackRight : styles.feedbackWrong,
              ]}
            >
              <View style={styles.feedbackHead}>
                <Text
                  style={[
                    styles.feedbackTitle,
                    { color: isRoundCorrect ? palette.emerald : '#EF4444' },
                  ]}
                >
                  {isRoundCorrect ? 'სწორი თანმიმდევრობაა!' : 'სწორი რიგი:'}
                </Text>
                {lastDelta ? (
                  <Text
                    style={[
                      styles.deltaText,
                      { color: lastDelta.ok ? palette.emerald : '#EF4444' },
                    ]}
                  >
                    {lastDelta.text}
                  </Text>
                ) : null}
              </View>
              {!isRoundCorrect ? (
                <Text style={styles.correctOrderText}>
                  {current.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}
                </Text>
              ) : null}
              <Text style={styles.explanationText}>{current.explanation}</Text>
            </View>
          )}

          {!checked ? (
            <Pressable
              style={[
                styles.startBtn,
                selectedOrder.length !== current.steps.length && { opacity: 0.45 },
              ]}
              onPress={handleCheck}
              disabled={selectedOrder.length !== current.steps.length}
            >
              <CheckCircle2 size={18} color={staticColors.white} />
              <Text style={styles.startBtnText}>შემოწმება</Text>
            </Pressable>
          ) : (
            <Pressable style={styles.startBtn} onPress={handleNext}>
              <Text style={styles.startBtnText}>
                {index + 1 >= challenges.length ? 'შედეგის ნახვა' : 'შემდეგი დავალება'}
              </Text>
              <ArrowRight size={18} color={staticColors.white} />
            </Pressable>
          )}

          <Pressable
            style={styles.ghostBtn}
            onPress={() => {
              playSound('tap');
              router.back();
            }}
          >
            <Text style={styles.ghostBtnText}>თამაშებზე დაბრუნება</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

function createStyles(palette: ThemePalette, isDark: boolean) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: { padding: 16, paddingBottom: 40, gap: 14 },
    hero: { borderRadius: 20, padding: 18, gap: 8 },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(59,130,246,0.28)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    heroBadgeText: { color: '#DBEAFE', fontSize: 12, fontWeight: '700' },
    dbPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(16,185,129,0.2)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    dbPillText: { color: '#A7F3D0', fontSize: 11, fontWeight: '700' },
    heroTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 2 },
    heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, lineHeight: 18 },
    introCard: {
      backgroundColor: palette.surface,
      borderRadius: 20,
      padding: 18,
      borderWidth: 1,
      borderColor: palette.border,
      gap: 14,
    },
    introHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    introTitle: { color: palette.textPrimary, fontWeight: '800' },
    ruleList: { gap: 10 },
    ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    ruleText: { flex: 1, color: palette.textSecondary, fontSize: 13, lineHeight: 19 },
    catLabel: { color: palette.textPrimary, fontSize: 13, fontWeight: '700', marginTop: 4 },
    catRow: { gap: 8, paddingVertical: 2 },
    catChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
      borderWidth: 1,
      borderColor: palette.border,
    },
    catChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
    catChipText: { color: palette.textSecondary, fontSize: 12.5, fontWeight: '600' },
    catChipTextActive: { color: '#FFFFFF' },
    startBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: '#2563EB',
      paddingVertical: 14,
      borderRadius: 14,
      marginTop: 4,
    },
    startBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#EFF6FF',
      paddingVertical: 13,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(59,130,246,0.35)' : '#BFDBFE',
    },
    secondaryBtnText: { color: '#3B82F6', fontSize: 14, fontWeight: '700' },
    ghostBtn: { alignItems: 'center', paddingVertical: 10 },
    ghostBtnText: { color: palette.textMuted, fontSize: 13, fontWeight: '600' },
    playCard: {
      backgroundColor: palette.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: palette.border,
      gap: 14,
    },
    hud: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    hudRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    sourcePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: isDark ? 'rgba(59,130,246,0.18)' : '#EFF6FF',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    sourcePillText: { color: '#3B82F6', fontSize: 11.5, fontWeight: '700' },
    hudChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 999,
    },
    streakActive: { backgroundColor: 'rgba(245,158,11,0.15)' },
    hudChipText: { color: palette.textMuted, fontSize: 12.5, fontWeight: '800' },
    scoreText: { color: palette.textSecondary, fontSize: 12.5, fontWeight: '700' },
    questionTitle: { color: palette.textPrimary, fontWeight: '800', lineHeight: 22 },
    slotsSection: { gap: 8 },
    sectionLabel: { color: palette.textMuted, fontSize: 11.5, fontWeight: '700' },
    slotsList: { gap: 8 },
    slotBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 11,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.border,
      backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC',
    },
    slotFilled: {
      borderStyle: 'solid',
      borderColor: '#3B82F6',
      backgroundColor: isDark ? 'rgba(59,130,246,0.12)' : '#EFF6FF',
    },
    slotRight: {
      borderColor: palette.emerald,
      backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
    },
    slotWrong: {
      borderColor: '#EF4444',
      backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
    },
    slotNum: {
      width: 24,
      height: 24,
      borderRadius: 8,
      backgroundColor: '#2563EB',
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotNumText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
    slotText: { flex: 1, color: palette.textPrimary, fontSize: 13.5, fontWeight: '600' },
    poolList: { gap: 8 },
    poolChip: {
      paddingVertical: 11,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
    },
    poolChipUsed: { opacity: 0.35 },
    poolChipText: { color: palette.textPrimary, fontSize: 13.5, fontWeight: '600' },
    poolChipTextUsed: { color: palette.textMuted },
    feedbackBox: { borderRadius: 14, padding: 14, gap: 6, borderWidth: 1 },
    feedbackRight: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : '#ECFDF5',
      borderColor: 'rgba(16,185,129,0.35)',
    },
    feedbackWrong: {
      backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : '#FEF2F2',
      borderColor: 'rgba(239,68,68,0.35)',
    },
    feedbackHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    feedbackTitle: { fontSize: 14, fontWeight: '800' },
    deltaText: { fontSize: 12.5, fontWeight: '800' },
    correctOrderText: { color: palette.textPrimary, fontSize: 13, lineHeight: 20, fontWeight: '600' },
    explanationText: { color: palette.textSecondary, fontSize: 12.5, lineHeight: 18 },
    resultCard: {
      backgroundColor: palette.surface,
      borderRadius: 20,
      padding: 20,
      borderWidth: 1,
      borderColor: palette.border,
      alignItems: 'center',
      gap: 12,
    },
    resultIconBox: {
      width: 64,
      height: 64,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultTitle: { color: palette.textPrimary, fontSize: 20, fontWeight: '800', textAlign: 'center' },
    resultSub: { color: palette.textSecondary, fontSize: 13.5 },
    resultStats: { flexDirection: 'row', gap: 10, width: '100%', marginVertical: 4 },
    resultStatBox: {
      flex: 1,
      alignItems: 'center',
      gap: 4,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#F8FAFC',
      borderWidth: 1,
      borderColor: palette.border,
    },
    resultStatVal: { color: palette.textPrimary, fontSize: 18, fontWeight: '800' },
    resultStatLbl: { color: palette.textMuted, fontSize: 11, fontWeight: '600' },
    resultActions: { width: '100%', gap: 10, marginTop: 4 },
  });
}
