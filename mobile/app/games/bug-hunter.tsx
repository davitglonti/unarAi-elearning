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
  Bug,
  CheckCircle2,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react-native';

import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { usePersonalizedGameData } from '@/src/hooks/usePersonalizedGameData';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const MAX_ROUNDS = 4;

export default function BugHunterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const gameData = usePersonalizedGameData(
    typeof params.courseId === 'string' ? params.courseId : null
  );

  const challenges = useMemo(
    () => gameData.bugChallenges.slice(0, MAX_ROUNDS),
    [gameData.bugChallenges]
  );

  const [index, setIndex] = useState(0);
  const [pickedLine, setPickedLine] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const current = challenges[index] || null;

  const handlePick = (lineIdx: number) => {
    if (!current || pickedLine !== null || done) return;
    setPickedLine(lineIdx);
    const isCorrect = lineIdx === current.bugIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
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
      const xp = correctCount * 25 + (correctCount === challenges.length ? 30 : 0);
      setElapsedSeconds(secs);
      setEarnedXp(xp);
      setDone(true);
      playSound(correctCount >= Math.ceil(challenges.length / 2) ? 'level_up' : 'complete');
      recordGameCompletion(user?.id, {
        game: 'bug',
        score: correctCount * 25,
        total: challenges.length * 25,
        seconds: secs,
        earnedXp: xp,
        courseId: gameData.activeCourseId,
      }).catch(() => {});
    } else {
      setIndex((i) => i + 1);
      setPickedLine(null);
    }
  };

  const handleRestart = () => {
    playSound('tap');
    setIndex(0);
    setPickedLine(null);
    setCorrectCount(0);
    setDone(false);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setEarnedXp(0);
  };

  const handleShare = async () => {
    playSound('tap');
    const courseLabel = gameData.activeCourse?.title || gameData.domainLabel;
    const msg = `UnarAi · იპოვე შეცდომა (Bug Hunter)\nკურსი: ${courseLabel}\nშედეგი: ${correctCount}/${challenges.length} • ${elapsedSeconds} წმ • +${earnedXp} XP\nhttps://unarai.com`;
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
      {/* Hero */}
      <LinearGradient
        colors={['#1F1206', '#3B1D0A', '#78350F']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Bug size={13} color="#FCD34D" />
            <Text style={styles.heroBadgeText}>იპოვე შეცდომა</Text>
          </View>
          <Text style={styles.heroMeta}>
            {gameData.difficultyLabel} • {challenges.length > 0 ? `${Math.min(index + 1, challenges.length)}/${challenges.length}` : '0'}
          </Text>
        </View>
        <Text style={styles.heroTitle} numberOfLines={1}>
          {gameData.activeCourse?.title || gameData.domainLabel}
        </Text>
        <Text style={styles.heroSub}>
          {current?.source === 'lesson'
            ? `შენი გავლილი ლექციიდან: ${current.sourceLabel}`
            : `მორგებული თემა: ${gameData.domainLabel} • ${gameData.difficultyLabel}`}
        </Text>
      </LinearGradient>

      {done ? (
        <View style={styles.resultCard}>
          <View style={[styles.resultIconBox, { backgroundColor: palette.amberBg }]}>
            <Trophy size={30} color={palette.amber} />
          </View>
          <Text style={styles.resultTitle}>
            {correctCount}/{challenges.length} შეცდომა ნაპოვნია
          </Text>
          <Text style={styles.resultSub}>
            დრო: {elapsedSeconds} წმ • +{earnedXp} პრაქტიკის XP
          </Text>
          <View style={styles.resultActions}>
            <Pressable style={styles.primaryBtn} onPress={handleRestart}>
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.primaryBtnText}>თავიდან</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                playSound('tap');
                router.push('/games/leaderboard?gameType=bug-hunter' as never);
              }}
            >
              <Trophy size={16} color={palette.amber} />
              <Text style={[styles.secondaryBtnText, { color: palette.amber }]}>
                ლიდერბორდის ნახვა
              </Text>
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
                color={current.source === 'lesson' ? palette.emerald : palette.violet}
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
            <Text style={styles.scoreText}>ქულა: {correctCount}</Text>
          </View>

          <Text
            style={[
              styles.questionTitle,
              { fontSize: Math.round(17 * textScale) },
            ]}
          >
            {current.title}
          </Text>

          <View style={[styles.linesBox, current.isCode && styles.codeBox]}>
            {current.lines.map((line, i) => {
              const isPicked = pickedLine === i;
              const isBug = i === current.bugIndex;
              const revealed = pickedLine !== null;

              let borderColor = current.isCode ? 'rgba(255,255,255,0.12)' : palette.border;
              let bgColor = current.isCode ? 'rgba(255,255,255,0.05)' : palette.surface;
              let textColor = current.isCode ? '#E2E8F0' : palette.textPrimary;

              if (revealed) {
                if (isBug) {
                  borderColor = '#10B981';
                  bgColor = current.isCode ? 'rgba(16,185,129,0.22)' : palette.emeraldBg;
                  textColor = current.isCode ? '#A7F3D0' : '#065F46';
                } else if (isPicked) {
                  borderColor = '#EF4444';
                  bgColor = current.isCode ? 'rgba(239,68,68,0.22)' : '#FEF2F2';
                  textColor = current.isCode ? '#FECACA' : '#991B1B';
                } else {
                  bgColor = current.isCode ? 'rgba(255,255,255,0.02)' : palette.surface;
                  textColor = current.isCode ? '#94A3B8' : palette.textMuted;
                }
              }

              return (
                <Pressable
                  key={`${current.id}-${i}`}
                  disabled={revealed}
                  onPress={() => handlePick(i)}
                  style={({ pressed }) => [
                    styles.lineItem,
                    { borderColor, backgroundColor: bgColor },
                    pressed && !revealed && { opacity: 0.85 },
                  ]}
                >
                  <Text style={[styles.lineNum, current.isCode && { color: 'rgba(255,255,255,0.42)' }]}>
                    0{i + 1}
                  </Text>
                  <Text
                    style={[
                      styles.lineText,
                      current.isCode && styles.monoText,
                      { color: textColor, fontSize: Math.round((current.isCode ? 12.5 : 13.5) * textScale) },
                    ]}
                  >
                    {line}
                  </Text>
                  {revealed && isBug && <CheckCircle2 size={18} color="#10B981" />}
                  {revealed && isPicked && !isBug && <XCircle size={18} color="#EF4444" />}
                </Pressable>
              );
            })}
          </View>

          {pickedLine !== null && (
            <View
              style={[
                styles.feedbackBox,
                pickedLine === current.bugIndex
                  ? { backgroundColor: palette.emeraldBg, borderColor: 'rgba(16,185,129,0.35)' }
                  : { backgroundColor: palette.amberBg, borderColor: 'rgba(245,158,11,0.35)' },
              ]}
            >
              <Text style={styles.feedbackTitle}>
                {pickedLine === current.bugIndex ? 'ზუსტად იპოვე!' : 'სწორი პასუხი მწვანედ არის მონიშნული'}
              </Text>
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
      borderColor: 'rgba(252,211,77,0.28)',
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
    heroMeta: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' },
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
      backgroundColor: isDark ? 'rgba(124,58,237,0.2)' : palette.violetLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      flexShrink: 1,
    },
    lessonPill: {
      backgroundColor: isDark ? 'rgba(16,185,129,0.2)' : palette.emeraldBg,
    },
    sourcePillText: { fontSize: 11.5, fontWeight: '800', color: palette.violet },
    scoreText: { fontSize: 12.5, fontWeight: '800', color: palette.textSecondary },
    questionTitle: { fontWeight: '800', color: palette.textPrimary, lineHeight: 24 },
    linesBox: { gap: 9 },
    codeBox: {
      backgroundColor: '#0B0719',
      borderRadius: 16,
      padding: 12,
      gap: 8,
    },
    lineItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 13,
      borderRadius: 14,
      borderWidth: 1.5,
    },
    lineNum: {
      fontSize: 11.5,
      fontWeight: '800',
      color: palette.textMuted,
      width: 22,
    },
    lineText: { flex: 1, fontWeight: '600', lineHeight: 20 },
    monoText: { fontFamily: 'monospace' },
    feedbackBox: {
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
      gap: 8,
    },
    feedbackTitle: { fontSize: 13.5, fontWeight: '800', color: '#0B0719' },
    feedbackBody: { fontSize: 13, color: '#1F2937', lineHeight: 19, fontWeight: '500' },
    nextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#0B0719',
      paddingVertical: 11,
      borderRadius: 12,
      marginTop: 2,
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
