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
  CalendarCheck2,
  CheckCircle2,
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
  type DailyStage,
} from '@/src/hooks/usePersonalizedGameData';
import { getTodayDateKey, recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

function stageLabel(stage: DailyStage): string {
  if (stage.kind === 'quiz') return 'სწრაფი კითხვა';
  if (stage.kind === 'bug') return 'იპოვე შეცდომა';
  return 'ნაბიჯების დალაგება';
}

export default function DailyChallengeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const stages = gameData.dailyStages;
  const todayKey = getTodayDateKey();

  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [orderPick, setOrderPick] = useState<number[]>([]);
  const [orderChecked, setOrderChecked] = useState(false);
  const [done, setDone] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const stage = stages[idx] || null;

  const orderShuffled = useMemo(() => {
    if (!stage || stage.kind !== 'order') return [];
    const base = stage.data.steps.map((_, i) => i);
    const mixed = seededShuffle(base, `${todayKey}-${stage.data.id}`);
    if (mixed.length >= 2 && mixed.every((v, i) => v === i)) {
      const tmp = mixed[0];
      mixed[0] = mixed[1];
      mixed[1] = tmp;
    }
    return mixed;
  }, [stage, todayKey]);

  const stageAnswered =
    stage?.kind === 'order' ? orderChecked : pickedOpt !== null;

  const currentIsCorrect = (() => {
    if (!stage || !stageAnswered) return false;
    if (stage.kind === 'quiz') return pickedOpt === stage.data.correctIndex;
    if (stage.kind === 'bug') return pickedOpt === stage.data.bugIndex;
    return (
      orderPick.length === stage.data.steps.length &&
      orderPick.every((v, i) => v === i)
    );
  })();

  const recordAnswer = (ok: boolean) => {
    setResults((prev) => [...prev, ok]);
    if (ok) {
      playSound('correct');
      triggerHaptic('success');
    } else {
      playSound('wrong');
      triggerHaptic('medium');
    }
  };

  const handlePickChoice = (choiceIdx: number) => {
    if (!stage || stage.kind === 'order' || pickedOpt !== null) return;
    setPickedOpt(choiceIdx);
    const ok =
      stage.kind === 'quiz'
        ? choiceIdx === stage.data.correctIndex
        : choiceIdx === stage.data.bugIndex;
    recordAnswer(ok);
  };

  const handleOrderCheck = () => {
    if (!stage || stage.kind !== 'order' || orderChecked) return;
    if (orderPick.length !== stage.data.steps.length) return;
    setOrderChecked(true);
    const ok = orderPick.every((v, i) => v === i);
    recordAnswer(ok);
  };

  const handleNext = () => {
    playSound('tap');
    if (idx + 1 >= stages.length) {
      const finalCorrect = results.filter(Boolean).length;
      const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const xp = finalCorrect * 25 + 40;
      setElapsedSeconds(secs);
      setEarnedXp(xp);
      setDone(true);
      playSound('level_up');
      recordGameCompletion(user?.id, {
        game: 'daily',
        score: finalCorrect,
        total: stages.length,
        seconds: secs,
        earnedXp: xp,
        courseId: gameData.activeCourseId,
      }).catch(() => {});
    } else {
      setIdx((i) => i + 1);
      setPickedOpt(null);
      setOrderPick([]);
      setOrderChecked(false);
    }
  };

  const handleRestart = () => {
    playSound('tap');
    setIdx(0);
    setResults([]);
    setPickedOpt(null);
    setOrderPick([]);
    setOrderChecked(false);
    setDone(false);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setEarnedXp(0);
  };

  const emojiGrid = results.map((ok) => (ok ? '🟩' : '🟥')).join('');
  const correctTotal = results.filter(Boolean).length;

  const handleShare = async () => {
    playSound('tap');
    const courseLabel = gameData.activeCourse?.title || gameData.domainLabel;
    const msg = `UnarAi · დღის გამოწვევა (${todayKey})\n${emojiGrid}  ${correctTotal}/${stages.length} • ${elapsedSeconds} წმ\nკურსი: ${courseLabel}\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  if (gameData.isLoading && stages.length === 0) {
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
        colors={['#0B0719', '#1E1B4B', '#4C1D95']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <CalendarCheck2 size={13} color="#FCD34D" />
            <Text style={styles.heroBadgeText}>დღის გამოწვევა • {todayKey}</Text>
          </View>
          <Text style={styles.heroMeta}>
            {stages.length > 0 ? `${Math.min(idx + 1, stages.length)}/${stages.length}` : '0'}
          </Text>
        </View>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || gameData.domainLabel}
        </Text>
        <View style={styles.dotsRow}>
          {stages.map((_, i) => {
            const answered = i < results.length;
            const ok = results[i];
            return (
              <View
                key={`d-${i}`}
                style={[
                  styles.progressDot,
                  answered && { backgroundColor: ok ? '#10B981' : '#EF4444' },
                  !answered && i === idx && { backgroundColor: '#FCD34D' },
                ]}
              />
            );
          })}
        </View>
      </LinearGradient>

      {done ? (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: palette.emeraldBg }]}>
            <Trophy size={30} color={palette.emerald} />
          </View>
          <Text style={styles.emojiGrid}>{emojiGrid}</Text>
          <Text style={styles.resultTitle}>
            დღის გამოწვევა: {correctTotal}/{stages.length}
          </Text>
          <Text style={styles.resultSub}>
            დრო: {elapsedSeconds} წმ • +{earnedXp} პრაქტიკის XP
          </Text>
          <View style={styles.resultActions}>
            <Pressable style={styles.primaryBtn} onPress={handleShare}>
              <Share2 size={16} color={staticColors.white} />
              <Text style={styles.primaryBtnText}>შედეგის გაზიარება</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                playSound('tap');
                router.push('/games/leaderboard?gameType=daily' as never);
              }}
            >
              <Trophy size={16} color={palette.amber} />
              <Text style={[styles.secondaryBtnText, { color: palette.amber }]}>
                ლიდერბორდის ნახვა
              </Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={handleRestart}>
              <RotateCcw size={16} color={palette.violet} />
              <Text style={styles.secondaryBtnText}>თავიდან გავლა</Text>
            </Pressable>
            <Pressable
              style={styles.ghostBtn}
              onPress={() => {
                playSound('tap');
                router.back();
              }}
            >
              <Text style={styles.ghostBtnText}>პრაქტიკის ცენტრში დაბრუნება</Text>
            </Pressable>
          </View>
        </View>
      ) : stage ? (
        <View style={styles.playCard}>
          <View style={styles.tagRow}>
            <View style={styles.typePill}>
              <Text style={styles.typePillText}>{stageLabel(stage)}</Text>
            </View>
            <View style={[styles.sourcePill, stage.data.source === 'lesson' && styles.lessonPill]}>
              <Sparkles
                size={11}
                color={stage.data.source === 'lesson' ? palette.emerald : palette.violet}
              />
              <Text
                style={[
                  styles.sourcePillText,
                  stage.data.source === 'lesson' && { color: palette.emerald },
                ]}
                numberOfLines={1}
              >
                {stage.data.source === 'lesson' ? 'შენი ლექციიდან' : stage.data.sourceLabel}
              </Text>
            </View>
          </View>

          {stage.kind === 'quiz' && (
            <>
              <Text style={[styles.questionTitle, { fontSize: Math.round(17 * textScale) }]}>
                {stage.data.question}
              </Text>
              <View style={{ gap: 9 }}>
                {stage.data.options.map((opt, optIdx) => {
                  const isPicked = pickedOpt === optIdx;
                  const isRight = optIdx === stage.data.correctIndex;
                  return (
                    <Pressable
                      key={`q-${optIdx}`}
                      disabled={stageAnswered}
                      onPress={() => handlePickChoice(optIdx)}
                      style={[
                        styles.choiceBtn,
                        stageAnswered && isRight && styles.choiceRight,
                        stageAnswered && isPicked && !isRight && styles.choiceWrong,
                      ]}
                    >
                      <Text style={[styles.choiceText, { fontSize: Math.round(14 * textScale) }]}>
                        {opt}
                      </Text>
                      {stageAnswered && isRight && <CheckCircle2 size={18} color={palette.emerald} />}
                      {stageAnswered && isPicked && !isRight && <XCircle size={18} color={palette.danger} />}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {stage.kind === 'bug' && (
            <>
              <Text style={[styles.questionTitle, { fontSize: Math.round(16.5 * textScale) }]}>
                {stage.data.title}
              </Text>
              <View style={[stage.data.isCode ? styles.codeBox : { gap: 9 }]}>
                {stage.data.lines.map((line, lineIdx) => {
                  const isPicked = pickedOpt === lineIdx;
                  const isBug = lineIdx === stage.data.bugIndex;
                  return (
                    <Pressable
                      key={`b-${lineIdx}`}
                      disabled={stageAnswered}
                      onPress={() => handlePickChoice(lineIdx)}
                      style={[
                        styles.choiceBtn,
                        stage.data.isCode && styles.codeLine,
                        stageAnswered && isBug && styles.choiceRight,
                        stageAnswered && isPicked && !isBug && styles.choiceWrong,
                      ]}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          stage.data.isCode && { color: '#E2E8F0', fontFamily: 'monospace', fontSize: 12.5 },
                          stageAnswered && isBug && { color: '#065F46' },
                          stageAnswered && isPicked && !isBug && { color: '#991B1B' },
                        ]}
                      >
                        0{lineIdx + 1}  {line}
                      </Text>
                      {stageAnswered && isBug && <CheckCircle2 size={18} color={palette.emerald} />}
                      {stageAnswered && isPicked && !isBug && <XCircle size={18} color={palette.danger} />}
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {stage.kind === 'order' && (
            <>
              <Text style={[styles.questionTitle, { fontSize: Math.round(16.5 * textScale) }]}>
                {stage.data.title}
              </Text>
              <View style={{ gap: 8 }}>
                {stage.data.steps.map((_, slotPos) => {
                  const val = orderPick[slotPos];
                  const filled = val !== undefined;
                  const okSlot = orderChecked && filled && val === slotPos;
                  const badSlot = orderChecked && filled && val !== slotPos;
                  return (
                    <Pressable
                      key={`s-${slotPos}`}
                      disabled={!filled || orderChecked}
                      onPress={() => {
                        playSound('tap');
                        setOrderPick((prev) => prev.filter((_, i) => i !== slotPos));
                      }}
                      style={[
                        styles.slotRow,
                        filled && styles.slotFilled,
                        okSlot && styles.choiceRight,
                        badSlot && styles.choiceWrong,
                      ]}
                    >
                      <Text style={styles.slotNum}>{slotPos + 1}</Text>
                      <Text style={[styles.choiceText, !filled && { color: palette.textMuted }]}>
                        {filled ? stage.data.steps[val] : 'აირჩიე ქვემოდან...'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {!orderChecked && (
                <View style={{ gap: 8 }}>
                  {orderShuffled.map((origIdx) => {
                    if (orderPick.includes(origIdx)) return null;
                    return (
                      <Pressable
                        key={`p-${origIdx}`}
                        onPress={() => {
                          playSound('tap');
                          setOrderPick((prev) => [...prev, origIdx]);
                        }}
                        style={styles.choiceBtn}
                      >
                        <Text style={styles.choiceText}>{stage.data.steps[origIdx]}</Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    disabled={orderPick.length !== stage.data.steps.length}
                    onPress={handleOrderCheck}
                    style={[
                      styles.checkBtn,
                      orderPick.length !== stage.data.steps.length && { opacity: 0.45 },
                    ]}
                  >
                    <Text style={styles.checkBtnText}>შემოწმება</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}

          {stageAnswered && (
            <View
              style={[
                styles.feedbackBox,
                currentIsCorrect
                  ? { backgroundColor: palette.emeraldBg, borderColor: 'rgba(16,185,129,0.35)' }
                  : { backgroundColor: palette.amberBg, borderColor: 'rgba(245,158,11,0.35)' },
              ]}
            >
              <Text style={styles.feedbackTitle}>
                {currentIsCorrect ? 'სწორია! +25 XP' : 'გადახედე ახსნას:'}
              </Text>
              <Text style={styles.feedbackBody}>{stage.data.explanation}</Text>
              <Pressable style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.nextBtnText}>
                  {idx + 1 >= stages.length ? 'შედეგის ნახვა' : 'შემდეგი რაუნდი'}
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
      gap: 8,
      borderWidth: 1,
      borderColor: 'rgba(252,211,77,0.28)',
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    heroBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(252,211,77,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    heroBadgeText: { color: '#FCD34D', fontSize: 11, fontWeight: '800' },
    heroMeta: { color: staticColors.white, fontSize: 12.5, fontWeight: '800' },
    heroTitle: { color: staticColors.white, fontSize: 18, fontWeight: '800' },
    dotsRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
    progressDot: {
      flex: 1,
      height: 6,
      borderRadius: 999,
      backgroundColor: 'rgba(255,255,255,0.2)',
    },
    playCard: {
      backgroundColor: palette.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 16,
      gap: 13,
    },
    tagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    typePill: {
      backgroundColor: isDark ? 'rgba(245,158,11,0.2)' : palette.amberBg,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    typePillText: { fontSize: 11, fontWeight: '800', color: palette.amber },
    sourcePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: isDark ? 'rgba(124,58,237,0.2)' : palette.violetLight,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 1,
    },
    lessonPill: { backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : palette.emeraldBg },
    sourcePillText: { fontSize: 11, fontWeight: '800', color: palette.violet },
    questionTitle: { fontWeight: '800', color: palette.textPrimary, lineHeight: 23 },
    codeBox: { backgroundColor: '#0B0719', borderRadius: 16, padding: 12, gap: 8 },
    codeLine: { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)' },
    choiceBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 13,
      paddingVertical: 13,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    choiceRight: { borderColor: palette.emerald, backgroundColor: palette.emeraldBg },
    choiceWrong: {
      borderColor: palette.danger,
      backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEF2F2',
    },
    choiceText: { flex: 1, fontWeight: '700', color: palette.textPrimary, lineHeight: 19 },
    slotRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderRadius: 14,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    slotFilled: {
      borderStyle: 'solid',
      borderColor: palette.violet,
      backgroundColor: isDark ? 'rgba(124,58,237,0.16)' : palette.violetLight,
    },
    slotNum: {
      width: 22,
      height: 22,
      borderRadius: 7,
      backgroundColor: palette.violet,
      color: staticColors.white,
      textAlign: 'center',
      lineHeight: 22,
      fontSize: 12,
      fontWeight: '800',
      overflow: 'hidden',
    },
    checkBtn: {
      backgroundColor: palette.violet,
      paddingVertical: 12,
      borderRadius: 14,
      alignItems: 'center',
      marginTop: 2,
    },
    checkBtnText: { color: staticColors.white, fontSize: 14, fontWeight: '800' },
    feedbackBox: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    feedbackTitle: { fontSize: 13.5, fontWeight: '800', color: '#0B0719' },
    feedbackBody: { fontSize: 12.5, color: '#1F2937', lineHeight: 18 },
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
    },
    emojiGrid: { fontSize: 28, letterSpacing: 4, marginVertical: 4 },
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
