import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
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

import { api } from '@/src/api';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import { colors as staticColors, type ThemePalette } from '@/src/theme/colors';

interface MatchPair {
  id: string;
  term: string;
  definition: string;
}

const ROUND_SECONDS = 60;
const PAIRS_PER_ROUND = 5;

const CURATED_PAIRS: MatchPair[] = [
  { id: 'c1', term: 'Prompt', definition: 'ინსტრუქცია AI მოდელისთვის' },
  { id: 'c2', term: 'API', definition: 'პროგრამების დამაკავშირებელი ხიდი' },
  { id: 'c3', term: 'RAG', definition: 'AI პასუხის გამდიდრება შენი ბაზით' },
  { id: 'c4', term: 'Git Commit', definition: 'კოდის ცვლილების შენახვის წერტილი' },
  { id: 'c5', term: 'Token', definition: 'ტექსტის მინიმალური ნაწილი AI-ში' },
  { id: 'c6', term: 'SM-2', definition: 'ჭკვიანი გამეორების ალგორითმი' },
  { id: 'c7', term: 'UI / UX', definition: 'დიზაინი და მომხმარებლის გამოცდილება' },
  { id: 'c8', term: 'JSON', definition: 'მონაცემების გაცვლის მსუბუქი ფორმატი' },
  { id: 'c9', term: 'Cache', definition: 'სწრაფი დროებითი მეხსიერება' },
  { id: 'c10', term: 'MVP', definition: 'პროდუქტის პირველი მუშა ვერსია' },
  { id: 'c11', term: 'Webhook', definition: 'ავტომატური სიგნალი მოვლენაზე' },
  { id: 'c12', term: 'Latency', definition: 'პასუხის დაგვიანების დრო' },
];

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

function shorten(value: string, maxLen: number): string {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

export default function MatchGameScreen() {
  const router = useRouter();
  const { palette, isDark, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const dueQuery = useQuery({
    queryKey: ['daily-flashcards-due'],
    queryFn: () => api.ai.getDueFlashcards(15),
    staleTime: 60_000,
    retry: 0,
  });

  const userPairs = useMemo<MatchPair[]>(() => {
    const raw = dueQuery.data?.cards || [];
    const seen = new Set<string>();
    const list: MatchPair[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const card = raw[i];
      const front = (card.question || card.front || '').trim();
      const back = (card.answer || card.back || '').trim();
      if (!front || !back) continue;
      const shortTerm = shorten(front, 34);
      const shortDef = shorten(back, 56);
      const key = `${shortTerm.toLowerCase()}::${shortDef.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: card.id || `u-${i}`,
        term: shortTerm,
        definition: shortDef,
      });
    }
    return list;
  }, [dueQuery.data?.cards]);

  const hasUserCards = userPairs.length >= 4;
  const [source, setSource] = useState<'curated' | 'flashcards'>('curated');
  const activeSource: 'curated' | 'flashcards' =
    source === 'flashcards' && hasUserCards ? 'flashcards' : 'curated';

  const buildRound = useCallback(
    (mode: 'curated' | 'flashcards') => {
      const pool = mode === 'flashcards' && userPairs.length >= 4 ? userPairs : CURATED_PAIRS;
      const picked = shuffle(pool).slice(0, Math.min(PAIRS_PER_ROUND, pool.length));
      return {
        terms: shuffle(picked),
        defs: shuffle(picked),
        total: picked.length,
      };
    },
    [userPairs]
  );

  const [round, setRound] = useState(() => buildRound('curated'));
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

  const wrongTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
    };
  }, []);

  const resetGame = useCallback(
    (nextSource?: 'curated' | 'flashcards') => {
      if (wrongTimerRef.current) clearTimeout(wrongTimerRef.current);
      const target = nextSource ?? activeSource;
      setSource(target);
      setRound(buildRound(target));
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
    },
    [activeSource, buildRound]
  );

  useEffect(() => {
    if (status !== 'playing') return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setStatus('timeout');
          playSound('wrong');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const evaluatePair = useCallback(
    (termId: string, defId: string) => {
      if (termId === defId) {
        const nextCombo = combo + 1;
        const points = 20 + Math.min(nextCombo, 5) * 5;
        const nextMatched = [...matchedIds, termId];

        setMatchedIds(nextMatched);
        setSelectedTermId(null);
        setSelectedDefId(null);
        setWrongFlash(null);
        setCombo(nextCombo);
        setBestCombo((b) => Math.max(b, nextCombo));
        setScore((s) => s + points);

        if (nextMatched.length >= round.total) {
          setStatus('won');
          playSound('complete');
          triggerHaptic('success');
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
    [combo, matchedIds, round.total, triggerHaptic]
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

  const handleShare = async () => {
    playSound('tap');
    const summary = `UnarAi · ტერმინების დაწყვილება\nშედეგი: ${matchedIds.length}/${round.total} • ${elapsedSeconds} წმ • ${score} ქულა\nსიზუსტე: ${accuracy}% • კომბო: x${bestCombo}\nსცადე შენც: https://unarai.com`;
    try {
      await Share.share({ message: summary });
    } catch {
      // user dismissed share sheet
    }
  };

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
            <Text style={styles.heroBadgeText}>60-წამიანი მინი-თამაში</Text>
          </View>
          <View style={styles.timerPill}>
            <Clock size={13} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timeLeft} წმ</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>ტერმინების დაწყვილება</Text>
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

      {/* Source Switcher */}
      {hasUserCards && (
        <View style={styles.sourceRow}>
          <Pressable
            style={[
              styles.sourceBtn,
              activeSource === 'curated' && styles.sourceBtnActive,
            ]}
            onPress={() => {
              playSound('tap');
              resetGame('curated');
            }}
          >
            <Sparkles
              size={14}
              color={activeSource === 'curated' ? staticColors.white : palette.textSecondary}
            />
            <Text
              style={[
                styles.sourceBtnText,
                activeSource === 'curated' && styles.sourceBtnTextActive,
              ]}
            >
              AI & ტექნიკა
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.sourceBtn,
              activeSource === 'flashcards' && styles.sourceBtnActive,
            ]}
            onPress={() => {
              playSound('tap');
              resetGame('flashcards');
            }}
          >
            <Layers
              size={14}
              color={activeSource === 'flashcards' ? staticColors.white : palette.textSecondary}
            />
            <Text
              style={[
                styles.sourceBtnText,
                activeSource === 'flashcards' && styles.sourceBtnTextActive,
              ]}
            >
              ჩემი ბარათები ({userPairs.length})
            </Text>
          </Pressable>
        </View>
      )}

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
            {matchedIds.length}/{round.total} წყვილი • {elapsedSeconds} წმ • {score} ქულა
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
              <Text style={styles.metricVal}>{elapsedSeconds} წმ</Text>
              <Text style={styles.metricLabel}>დრო</Text>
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
    heroTitle: { color: staticColors.white, fontSize: 19, fontWeight: '800' },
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
    sourceRow: { flexDirection: 'row', gap: 8 },
    sourceBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: palette.card,
      borderWidth: 1,
      borderColor: palette.border,
    },
    sourceBtnActive: {
      backgroundColor: palette.violet,
      borderColor: palette.violet,
    },
    sourceBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: palette.textSecondary,
    },
    sourceBtnTextActive: { color: staticColors.white },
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
      paddingVertical: 10,
    },
    ghostBtnText: { color: palette.textSecondary, fontSize: 13, fontWeight: '700' },
  });
