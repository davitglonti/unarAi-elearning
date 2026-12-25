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
  Layers,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { LOCAL_MATCH_FALLBACK_BANK } from '@/src/data/matchFallbackBank';
import type { MatchPairItem } from '@/src/types/api';
import { recordGameCompletion } from '@/src/services/gameProgress';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

const ROUND_SECONDS = 60;
const PAIRS_PER_ROUND = 5;
const BASE_POINTS = 20;
const WRONG_PENALTY = 5;

function pointsForStreak(streak: number): number {
  return BASE_POINTS + Math.min(Math.max(streak - 1, 0), 4) * 5;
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

const MATCH_CATEGORIES: { key: string; label: string }[] = [
  { key: 'all', label: 'ყველა' },
  { key: 'flags', label: 'დროშები/დედაქალაქები' },
  { key: 'georgia_history', label: 'საქ. ისტორია' },
  { key: 'geography', label: 'გეოგრაფია' },
  { key: 'science', label: 'მეცნიერება' },
  { key: 'general', label: 'ზოგადი' },
];

export default function MatchGameScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ courseId?: string }>();
  const { user } = useAuth();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const activeCourseId = typeof params.courseId === 'string' ? params.courseId : null;

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [status, setStatus] = useState<'intro' | 'playing' | 'won' | 'timeout'>('intro');
  const [isLoadingRound, setIsLoadingRound] = useState(false);
  const [usingDb, setUsingDb] = useState(true);
  const [totalInPool, setTotalInPool] = useState(LOCAL_MATCH_FALLBACK_BANK.length);

  const [round, setRound] = useState<{
    terms: MatchPairItem[];
    defs: MatchPairItem[];
    total: number;
  }>({ terms: [], defs: [], total: 0 });

  const [selectedTermId, setSelectedTermId] = useState<string | null>(null);
  const [selectedDefId, setSelectedDefId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongFlash, setWrongFlash] = useState<{ termId: string; defId: string } | null>(null);
  const [feedbackPill, setFeedbackPill] = useState<{ text: string; ok: boolean } | null>(null);

  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState(0);
  const [earnedXp, setEarnedXp] = useState(0);

  const seenIdsRef = useRef<Set<string>>(new Set());
  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pillTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recordedRef = useRef(false);

  const drawLocalPairs = useCallback((cat: string): MatchPairItem[] => {
    const filtered =
      cat === 'all'
        ? LOCAL_MATCH_FALLBACK_BANK
        : LOCAL_MATCH_FALLBACK_BANK.filter((p) => p.category === cat);
    const pool = filtered.length >= PAIRS_PER_ROUND ? filtered : LOCAL_MATCH_FALLBACK_BANK;

    let unseen = pool.filter((p) => !seenIdsRef.current.has(p.id));
    if (unseen.length < PAIRS_PER_ROUND) {
      pool.forEach((p) => seenIdsRef.current.delete(p.id));
      unseen = [...pool];
    }

    const picked: MatchPairItem[] = [];
    const usedTerms = new Set<string>();
    for (const item of shuffle(unseen)) {
      if (picked.length >= PAIRS_PER_ROUND) break;
      const key = item.term.toLowerCase();
      if (usedTerms.has(key)) continue;
      usedTerms.add(key);
      picked.push(item);
      seenIdsRef.current.add(item.id);
    }

    setTotalInPool(pool.length);
    return picked;
  }, []);

  const fetchRoundPairs = useCallback(
    async (cat: string): Promise<MatchPairItem[]> => {
      try {
        const res = await api.games.getMatchPairs({
          count: PAIRS_PER_ROUND,
          category: cat === 'all' ? undefined : cat,
          excludeIds: Array.from(seenIdsRef.current),
        });
        if (res?.pairs && res.pairs.length >= 3) {
          if (res.poolReset) {
            seenIdsRef.current.clear();
          }
          res.pairs.forEach((p) => seenIdsRef.current.add(p.id));
          setTotalInPool(res.totalInPool || res.pairs.length);
          setUsingDb(true);
          return res.pairs;
        }
      } catch {
        // Fallback seamlessly to full local mirror
      }
      setUsingDb(false);
      return drawLocalPairs(cat);
    },
    [drawLocalPairs]
  );

  const showPill = useCallback((text: string, ok: boolean) => {
    setFeedbackPill({ text, ok });
    if (pillTimerRef.current) clearTimeout(pillTimerRef.current);
    pillTimerRef.current = setTimeout(() => {
      setFeedbackPill(null);
    }, 1100);
  }, []);

  const startNewRound = useCallback(
    async (cat: string) => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
      setIsLoadingRound(true);
      setSelectedTermId(null);
      setSelectedDefId(null);
      setMatchedIds([]);
      setWrongFlash(null);
      setFeedbackPill(null);
      setCombo(0);
      setBestCombo(0);
      setMistakes(0);
      setScore(0);
      setEarnedXp(0);
      setTimeLeft(ROUND_SECONDS);
      recordedRef.current = false;

      const pairs = await fetchRoundPairs(cat);
      setRound({
        terms: shuffle(pairs),
        defs: shuffle(pairs),
        total: pairs.length,
      });
      setIsLoadingRound(false);
      setStatus('playing');
    },
    [fetchRoundPairs]
  );

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
      if (pillTimerRef.current) clearTimeout(pillTimerRef.current);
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
        courseId: activeCourseId,
      }).catch(() => {});
    },
    [activeCourseId, round.total, user?.id]
  );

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
        const points = pointsForStreak(nextCombo);
        const nextMatched = [...matchedIds, termId];
        const nextScore = score + points;

        setMatchedIds(nextMatched);
        setSelectedTermId(null);
        setSelectedDefId(null);
        setWrongFlash(null);
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        setScore(nextScore);
        showPill(`+${points} ქულა${nextCombo >= 2 ? ` • 🔥 ${nextCombo}` : ''}`, true);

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
        const lostStreak = combo > 0;
        setMistakes((m) => m + 1);
        setCombo(0);
        setScore((s) => Math.max(0, s - WRONG_PENALTY));
        setWrongFlash({ termId, defId });
        showPill(
          lostStreak ? `-${WRONG_PENALTY} ქულა • სტრიკი განულდა` : `-${WRONG_PENALTY} ქულა`,
          false
        );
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
    [combo, finishRound, matchedIds, round.total, score, showPill, timeLeft, triggerHaptic]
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

  const handleSelectCategory = (key: string) => {
    if (key === selectedCategory) return;
    playSound('tap');
    seenIdsRef.current.clear();
    setSelectedCategory(key);
  };

  const handleShare = async () => {
    playSound('tap');
    const msg = `UnarAi · ტერმინების დაწყვილება\nშედეგი: ${matchedIds.length}/${round.total} • ${score} ქულა\nმაქს. სტრიკი: 🔥 ${bestCombo} • +${earnedXp} XP\nhttps://unarai.com`;
    try {
      await Share.share({ message: msg });
    } catch {
      // dismissed
    }
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeft / ROUND_SECONDS));
  const isUrgent = status === 'playing' && timeLeft <= 12;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={['#0F172A', '#1E1B4B', '#4C1D95']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <Layers size={13} color="#C4B5FD" />
            <Text style={styles.heroBadgeText}>ტერმინების დაწყვილება</Text>
          </View>
          <View style={styles.dbPill}>
            <Database size={11} color="#A7F3D0" />
            <Text style={styles.dbPillText}>{usingDb ? `ბაზა • ${totalInPool}` : `ლოკალური • ${totalInPool}`}</Text>
          </View>
        </View>
        <Text style={styles.heroTitle}>დააწყვილე ზოგადი ცოდნით</Text>
        <Text style={styles.heroSub}>
          დროშები, დედაქალაქები, საქართველოს ისტორია, გეოგრაფია და მეცნიერება — ყოველ რაუნდში შემთხვევითი წყვილები
        </Text>
      </LinearGradient>

      {status === 'intro' ? (
        <View style={styles.introCard}>
          <View style={styles.introHeader}>
            <BookOpen size={18} color={palette.violet} />
            <Text style={[styles.introTitle, { fontSize: Math.round(16 * textScale) }]}>
              თამაშის წესები
            </Text>
          </View>

          <View style={styles.ruleList}>
            <View style={styles.ruleRow}>
              <Clock size={16} color={palette.violet} />
              <Text style={styles.ruleText}>
                60 წამში დააწყვილე მარცხენა და მარჯვენა სვეტების 5 სწორი წყვილი.
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <Flame size={16} color="#F59E0B" />
              <Text style={styles.ruleText}>
                ზედიზედ სწორი პასუხები ზრდის სტრიკს და ქულებს: +20 → +25 → +30 → +35 → +40.
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <AlertTriangle size={16} color="#EF4444" />
              <Text style={styles.ruleText}>
                არასწორ წყვილზე კარგავ -5 ქულას და სტრიკი ნულდება (ქულა 0-ზე დაბლა არ ჩამოდის).
              </Text>
            </View>
            <View style={styles.ruleRow}>
              <Sparkles size={16} color={palette.emerald} />
              <Text style={styles.ruleText}>
                წყვილები შემთხვევით ირჩევა ბაზიდან და არ მეორდება, სანამ მთელი ბაზა არ ამოიწურება.
              </Text>
            </View>
          </View>

          <Text style={styles.catLabel}>აირჩიე კატეგორია</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {MATCH_CATEGORIES.map((cat) => {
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
              startNewRound(selectedCategory);
            }}
            disabled={isLoadingRound}
          >
            {isLoadingRound ? (
              <ActivityIndicator color={staticColors.white} />
            ) : (
              <>
                <Play size={18} color={staticColors.white} fill={staticColors.white} />
                <Text style={styles.startBtnText}>თამაშის დაწყება</Text>
              </>
            )}
          </Pressable>
        </View>
      ) : status === 'won' || status === 'timeout' ? (
        <View style={styles.resultCard}>
          <View
            style={[
              styles.resultIconBox,
              { backgroundColor: status === 'won' ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.16)' },
            ]}
          >
            <Trophy size={32} color={status === 'won' ? palette.emerald : '#F59E0B'} />
          </View>
          <Text style={styles.resultTitle}>
            {status === 'won' ? 'შესანიშნავია!' : 'დრო ამოიწურა'}
          </Text>
          <Text style={styles.resultSub}>
            დაწყვილდა {matchedIds.length}/{round.total} • შეცდომა: {mistakes} • +{earnedXp} XP
          </Text>

          <View style={styles.resultStats}>
            <View style={styles.resultStatBox}>
              <Zap size={16} color={palette.violet} />
              <Text style={styles.resultStatVal}>{score}</Text>
              <Text style={styles.resultStatLbl}>ქულა</Text>
            </View>
            <View style={styles.resultStatBox}>
              <Flame size={16} color="#F59E0B" />
              <Text style={styles.resultStatVal}>{bestCombo}</Text>
              <Text style={styles.resultStatLbl}>მაქს. სტრიკი</Text>
            </View>
            <View style={styles.resultStatBox}>
              <Clock size={16} color={palette.emerald} />
              <Text style={styles.resultStatVal}>{ROUND_SECONDS - timeLeft}წმ</Text>
              <Text style={styles.resultStatLbl}>დრო</Text>
            </View>
          </View>

          <View style={styles.resultActions}>
            <Pressable
              style={styles.startBtn}
              onPress={() => {
                playSound('tap');
                startNewRound(selectedCategory);
              }}
            >
              <RotateCcw size={16} color={staticColors.white} />
              <Text style={styles.startBtnText}>ახალი რაუნდი</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={handleShare}>
              <Share2 size={16} color={palette.violet} />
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
      ) : (
        <View style={styles.playWrap}>
          {/* HUD */}
          <View style={styles.hud}>
            <View style={styles.hudItem}>
              <Clock size={14} color={isUrgent ? '#EF4444' : palette.violet} />
              <Text style={[styles.hudVal, isUrgent && { color: '#EF4444' }]}>{timeLeft} წმ</Text>
            </View>
            <View style={styles.hudItem}>
              <Zap size={14} color={palette.emerald} />
              <Text style={styles.hudVal}>{score}</Text>
            </View>
            <View style={[styles.hudItem, combo >= 2 && styles.streakActive]}>
              <Flame size={14} color={combo >= 2 ? '#F59E0B' : palette.textMuted} />
              <Text style={[styles.hudVal, combo >= 2 && { color: '#F59E0B' }]}>
                {combo}x
              </Text>
            </View>
            <Text style={styles.progressText}>
              {matchedIds.length}/{round.total}
            </Text>
          </View>

          <View style={styles.timerTrack}>
            <View
              style={[
                styles.timerFill,
                {
                  width: `${Math.round(timeRatio * 100)}%`,
                  backgroundColor: isUrgent ? '#EF4444' : palette.violet,
                },
              ]}
            />
          </View>

          {feedbackPill ? (
            <View
              style={[
                styles.feedbackPill,
                { backgroundColor: feedbackPill.ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)' },
              ]}
            >
              <Text
                style={[
                  styles.feedbackPillText,
                  { color: feedbackPill.ok ? palette.emerald : '#EF4444' },
                ]}
              >
                {feedbackPill.text}
              </Text>
            </View>
          ) : null}

          <View style={styles.columns}>
            {/* Terms Column */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>ტერმინი</Text>
              {round.terms.map((item) => {
                const matched = matchedIds.includes(item.id);
                const selected = selectedTermId === item.id;
                const wrong = wrongFlash?.termId === item.id;
                return (
                  <Pressable
                    key={`t-${item.id}`}
                    onPress={() => handleTapTerm(item.id)}
                    style={[
                      styles.card,
                      selected && styles.cardSelected,
                      matched && styles.cardMatched,
                      wrong && styles.cardWrong,
                    ]}
                  >
                    <Text style={styles.cardBadge} numberOfLines={1}>
                      {item.badge}
                    </Text>
                    <Text
                      style={[
                        styles.cardText,
                        { fontSize: Math.round(13.5 * textScale) },
                        matched && styles.cardTextMatched,
                      ]}
                      numberOfLines={3}
                    >
                      {item.term}
                    </Text>
                    {matched ? (
                      <CheckCircle2 size={14} color={palette.emerald} style={styles.cardCheck} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {/* Definitions Column */}
            <View style={styles.column}>
              <Text style={styles.colHeader}>შესაბამისი</Text>
              {round.defs.map((item) => {
                const matched = matchedIds.includes(item.id);
                const selected = selectedDefId === item.id;
                const wrong = wrongFlash?.defId === item.id;
                return (
                  <Pressable
                    key={`d-${item.id}`}
                    onPress={() => handleTapDef(item.id)}
                    style={[
                      styles.card,
                      selected && styles.cardSelected,
                      matched && styles.cardMatched,
                      wrong && styles.cardWrong,
                    ]}
                  >
                    <Text
                      style={[
                        styles.cardText,
                        { fontSize: Math.round(12.5 * textScale) },
                        matched && styles.cardTextMatched,
                      ]}
                      numberOfLines={4}
                    >
                      {item.definition}
                    </Text>
                    {matched ? (
                      <CheckCircle2 size={14} color={palette.emerald} style={styles.cardCheck} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            style={styles.ghostBtn}
            onPress={() => {
              playSound('tap');
              setStatus('intro');
            }}
          >
            <Text style={styles.ghostBtnText}>წესებზე დაბრუნება</Text>
          </Pressable>
        </View>
      )}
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
      backgroundColor: 'rgba(139,92,246,0.28)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    heroBadgeText: { color: '#EDE9FE', fontSize: 12, fontWeight: '700' },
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
    catChipActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    catChipText: { color: palette.textSecondary, fontSize: 12.5, fontWeight: '600' },
    catChipTextActive: { color: '#FFFFFF' },
    startBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: palette.violet,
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
      backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : '#F5F3FF',
      paddingVertical: 13,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(139,92,246,0.35)' : '#DDD6FE',
    },
    secondaryBtnText: { color: palette.violet, fontSize: 14, fontWeight: '700' },
    ghostBtn: { alignItems: 'center', paddingVertical: 10 },
    ghostBtnText: { color: palette.textMuted, fontSize: 13, fontWeight: '600' },
    playWrap: { gap: 12 },
    hud: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: palette.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: palette.border,
    },
    hudItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 6,
      paddingVertical: 3,
      borderRadius: 999,
    },
    streakActive: { backgroundColor: 'rgba(245,158,11,0.15)' },
    hudVal: { color: palette.textPrimary, fontSize: 14, fontWeight: '800' },
    progressText: { color: palette.textMuted, fontSize: 13, fontWeight: '700' },
    timerTrack: {
      height: 6,
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0',
      overflow: 'hidden',
    },
    timerFill: { height: '100%', borderRadius: 999 },
    feedbackPill: {
      alignSelf: 'center',
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 999,
    },
    feedbackPillText: { fontSize: 12.5, fontWeight: '800' },
    columns: { flexDirection: 'row', gap: 10 },
    column: { flex: 1, gap: 8 },
    colHeader: {
      color: palette.textMuted,
      fontSize: 11.5,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 2,
    },
    card: {
      minHeight: 76,
      backgroundColor: palette.surface,
      borderRadius: 14,
      padding: 10,
      borderWidth: 1.5,
      borderColor: palette.border,
      justifyContent: 'center',
      gap: 3,
    },
    cardSelected: {
      borderColor: palette.violet,
      backgroundColor: isDark ? 'rgba(139,92,246,0.2)' : '#F5F3FF',
    },
    cardMatched: {
      borderColor: palette.emerald,
      backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5',
      opacity: 0.72,
    },
    cardWrong: {
      borderColor: '#EF4444',
      backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEF2F2',
    },
    cardBadge: { color: palette.textMuted, fontSize: 10, fontWeight: '700' },
    cardText: { color: palette.textPrimary, fontWeight: '700', lineHeight: 17 },
    cardTextMatched: { color: palette.emerald },
    cardCheck: { position: 'absolute', top: 7, right: 7 },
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
    resultTitle: { color: palette.textPrimary, fontSize: 22, fontWeight: '800' },
    resultSub: { color: palette.textSecondary, fontSize: 13.5, textAlign: 'center' },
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
