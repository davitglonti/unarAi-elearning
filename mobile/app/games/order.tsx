import React, { useMemo, useState } from 'react';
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
  ArrowRight,
  CheckCircle2,
  ListOrdered,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react-native';

import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import {
  seededShuffle,
  usePersonalizedGameData,
} from '@/src/hooks/usePersonalizedGameData';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const MAX_ROUNDS = 3;

export default function OrderStepsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const challenges = useMemo(
    () => gameData.orderChallenges.slice(0, MAX_ROUNDS),
    [gameData.orderChallenges]
  );

  const [index, setIndex] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [done, setDone] = useState(false);
  const [roundNonce, setRoundNonce] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const current = challenges[index] || null;

  const shuffledIndices = useMemo(() => {
    if (!current) return [];
    const base = current.steps.map((_, i) => i);
    const mixed = seededShuffle(base, `${current.id}-${roundNonce}`);
    // Ensure it doesn't start already solved when possible
    const same = mixed.every((val, i) => val === i);
    if (same && mixed.length >= 2) {
      const tmp = mixed[0];
      mixed[0] = mixed[1];
      mixed[1] = tmp;
    }
    return mixed;
  }, [current, roundNonce]);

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
      setCorrectRounds((c) => c + 1);
      playSound('correct');
      triggerHaptic('success');
    } else {
      playSound('wrong');
      triggerHaptic('medium');
    }
  };

  const handleNext = () => {
    if (!current) return;
    playSound('tap');
    if (index + 1 >= challenges.length) {
      const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const xp = correctRounds * 30 + (correctRounds === challenges.length ? 30 : 0);
      setElapsedSeconds(secs);
      setEarnedXp(xp);
      setDone(true);
      playSound(correctRounds > 0 ? 'level_up' : 'complete');
      recordGameCompletion(user?.id, {
        game: 'order',
        score: correctRounds * 30,
        total: challenges.length * 30,
        seconds: secs,
        earnedXp: xp,
        courseId: gameData.activeCourseId,
      }).catch(() => {});
    } else {
      setIndex((i) => i + 1);
      setSelectedOrder([]);
      setChecked(false);
    }
  };

  const handleRestart = () => {
    playSound('tap');
    setIndex(0);
    setSelectedOrder([]);
    setChecked(false);
    setCorrectRounds(0);
    setDone(false);
    setRoundNonce((n) => n + 1);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setEarnedXp(0);
  };

  const handleShare = async () => {
    playSound('tap');
    const courseLabel = gameData.activeCourse?.title || gameData.domainLabel;
    const msg = `UnarAi · ნაბიჯების დალაგება\nკურსი: ${courseLabel}\nშედეგი: ${correctRounds}/${challenges.length} • ${elapsedSeconds} წმ • +${earnedXp} XP\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  if (gameData.isLoading && challenges.length === 0) {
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
          <Text style={styles.heroMeta}>
            {gameData.difficultyLabel} • {challenges.length > 0 ? `${Math.min(index + 1, challenges.length)}/${challenges.length}` : '0'}
          </Text>
        </View>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || gameData.domainLabel}
        </Text>
        <Text style={styles.heroSub}>
          დააჭირე ნაბიჯებს სწორი თანმიმდევრობით (1 → {current?.steps.length ?? 4})
        </Text>
      </LinearGradient>

      {done ? (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF' }]}>
            <Trophy size={30} color="#3B82F6" />
          </View>
          <Text style={styles.resultTitle}>
            {correctRounds}/{challenges.length} პროცესი სწორად დალაგდა
          </Text>
          <Text style={styles.resultSub}>
            დრო: {elapsedSeconds} წმ • +{earnedXp} პრაქტიკის XP
          </Text>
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
          <View style={styles.tagRow}>
            <View style={[styles.sourcePill, current.source === 'lesson' && styles.lessonPill]}>
              <Sparkles
                size={12}
                color={current.source === 'lesson' ? palette.emerald : '#3B82F6'}
              />
              <Text
                style={[
                  styles.sourcePillText,
                  current.source === 'lesson' && { color: palette.emerald },
                ]}
                numberOfLines={1}
              >
                {current.source === 'lesson' ? 'შენი ლექციიდან' : current.badge}
              </Text>
            </View>
            <Text style={styles.scoreText}>სწორი: {correctRounds}</Text>
          </View>

          <Text
            style={[
              styles.questionTitle,
              { fontSize: Math.round(16.5 * textScale) },
            ]}
          >
            {current.title}
          </Text>

          {/* Ordered Slots */}
          <View style={styles.slotsBox}>
            <Text style={styles.subLabel}>შენი თანმიმდევრობა (დაჭერით ამოიღე)</Text>
            {current.steps.map((_, slotPos) => {
              const chosenIdx = selectedOrder[slotPos];
              const hasVal = chosenIdx !== undefined;
              const isSlotRight = checked && hasVal && chosenIdx === slotPos;
              const isSlotWrong = checked && hasVal && chosenIdx !== slotPos;

              return (
                <Pressable
                  key={`slot-${slotPos}`}
                  disabled={!hasVal || checked}
                  onPress={() => handleRemoveSlot(slotPos)}
                  style={[
                    styles.slotRow,
                    hasVal && styles.slotRowFilled,
                    isSlotRight && styles.slotRowRight,
                    isSlotWrong && styles.slotRowWrong,
                  ]}
                >
                  <View
                    style={[
                      styles.slotNum,
                      isSlotRight && { backgroundColor: palette.emerald },
                      isSlotWrong && { backgroundColor: palette.danger },
                    ]}
                  >
                    <Text style={styles.slotNumText}>{slotPos + 1}</Text>
                  </View>
                  <Text
                    style={[
                      styles.slotText,
                      !hasVal && { color: palette.textMuted, fontStyle: 'italic' },
                      { fontSize: Math.round(13.5 * textScale) },
                    ]}
                    numberOfLines={2}
                  >
                    {hasVal ? current.steps[chosenIdx] : 'აირჩიე ნაბიჯი ქვემოდან...'}
                  </Text>
                  {isSlotRight && <CheckCircle2 size={18} color={palette.emerald} />}
                  {isSlotWrong && <XCircle size={18} color={palette.danger} />}
                </Pressable>
              );
            })}
          </View>

          {/* Available Shuffled Steps */}
          {!checked && (
            <View style={styles.poolBox}>
              <Text style={styles.subLabel}>ხელმისაწვდომი ნაბიჯები</Text>
              <View style={styles.poolList}>
                {shuffledIndices.map((origIdx) => {
                  const used = selectedOrder.includes(origIdx);
                  if (used) return null;
                  return (
                    <Pressable
                      key={`pool-${origIdx}`}
                      onPress={() => handleToggleAvailable(origIdx)}
                      style={({ pressed }) => [
                        styles.poolChip,
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.poolChipText,
                          { fontSize: Math.round(13.5 * textScale) },
                        ]}
                      >
                        {current.steps[origIdx]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {!checked ? (
            <Pressable
              disabled={selectedOrder.length !== current.steps.length}
              onPress={handleCheck}
              style={({ pressed }) => [
                styles.checkBtn,
                selectedOrder.length !== current.steps.length && { opacity: 0.45 },
                pressed && { opacity: 0.9 },
              ]}
            >
              <Text style={styles.checkBtnText}>შემოწმება</Text>
            </Pressable>
          ) : (
            <View
              style={[
                styles.feedbackBox,
                isRoundCorrect
                  ? { backgroundColor: palette.emeraldBg, borderColor: 'rgba(16,185,129,0.35)' }
                  : { backgroundColor: palette.amberBg, borderColor: 'rgba(245,158,11,0.35)' },
              ]}
            >
              <Text style={styles.feedbackTitle}>
                {isRoundCorrect ? 'იდეალური თანმიმდევრობა!' : 'სწორი რიგი:'}
              </Text>
              {!isRoundCorrect && (
                <View style={{ gap: 3 }}>
                  {current.steps.map((s, i) => (
                    <Text key={`corr-${i}`} style={styles.correctOrderLine}>
                      {i + 1}. {s}
                    </Text>
                  ))}
                </View>
              )}
              <Text style={styles.feedbackBody}>{current.explanation}</Text>
              <Pressable style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.nextBtnText}>
                  {index + 1 >= challenges.length ? 'შედეგის ნახვა' : 'შემდეგი'}
                </Text>
                <ArrowRight size={16} color={staticColors.white} />
              </Pressable>
            </View>
          )}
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
      gap: 6,
      borderWidth: 1,
      borderColor: 'rgba(147,197,253,0.3)',
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(147,197,253,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroBadgeText: { color: '#BFDBFE', fontSize: 11, fontWeight: '800' },
    heroMeta: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '700' },
    heroTitle: { color: staticColors.white, fontSize: 18, fontWeight: '800' },
    heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 12 },
    playCard: {
      backgroundColor: palette.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 16,
      gap: 14,
    },
    tagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    sourcePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: isDark ? 'rgba(59,130,246,0.2)' : '#EFF6FF',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 1,
    },
    lessonPill: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : palette.emeraldBg,
    },
    sourcePillText: { fontSize: 11.5, fontWeight: '800', color: '#3B82F6' },
    scoreText: { fontSize: 12.5, fontWeight: '800', color: palette.textSecondary },
    questionTitle: { fontWeight: '800', color: palette.textPrimary, lineHeight: 23 },
    subLabel: { fontSize: 11.5, fontWeight: '700', color: palette.textMuted, marginBottom: 2 },
    slotsBox: { gap: 8 },
    slotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 11,
      paddingVertical: 11,
      borderRadius: 14,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    slotRowFilled: {
      borderStyle: 'solid',
      borderColor: palette.violet,
      backgroundColor: isDark ? 'rgba(124,58,237,0.16)' : palette.violetLight,
    },
    slotRowRight: {
      borderStyle: 'solid',
      borderColor: palette.emerald,
      backgroundColor: palette.emeraldBg,
    },
    slotRowWrong: {
      borderStyle: 'solid',
      borderColor: palette.danger,
      backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEF2F2',
    },
    slotNum: {
      width: 24,
      height: 24,
      borderRadius: 8,
      backgroundColor: palette.violet,
      alignItems: 'center',
      justifyContent: 'center',
    },
    slotNumText: { color: staticColors.white, fontSize: 12, fontWeight: '800' },
    slotText: { flex: 1, fontWeight: '700', color: palette.textPrimary, lineHeight: 19 },
    poolBox: { gap: 8, marginTop: 2 },
    poolList: { gap: 8 },
    poolChip: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    poolChipText: { fontWeight: '700', color: palette.textPrimary, lineHeight: 19 },
    checkBtn: {
      backgroundColor: '#2563EB',
      paddingVertical: 13,
      borderRadius: 14,
      alignItems: 'center',
    },
    checkBtnText: { color: staticColors.white, fontSize: 14.5, fontWeight: '800' },
    feedbackBox: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    feedbackTitle: { fontSize: 13.5, fontWeight: '800', color: '#0B0719' },
    correctOrderLine: { fontSize: 12.5, fontWeight: '700', color: '#1F2937' },
    feedbackBody: { fontSize: 12.5, color: '#374151', lineHeight: 18 },
    nextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#0B0719',
      paddingVertical: 11,
      borderRadius: 12,
    },
    nextBtnText: { color: staticColors.white, fontSize: 13.5, fontWeight: '800' },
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
    resultActions: { width: '100%', gap: 10, marginTop: 6 },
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
