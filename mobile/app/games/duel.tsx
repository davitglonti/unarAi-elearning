import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Clock,
  Flame,
  RotateCcw,
  Share2,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react-native';

import { request } from '@/src/api/httpClient';
import { useAuth } from '@/src/context/AuthContext';
import { playSound } from '@/src/services/sounds';

interface DuelQuestion {
  id: string;
  badge: string;
  questionText: string;
  options: string[];
}

interface DuelPlayer {
  userId: string;
  displayName: string;
  score: number;
  streak: number;
  bestStreak: number;
  answeredCount: number;
  correctCount: number;
}

interface DuelRoom {
  code: string;
  status: 'waiting' | 'active' | 'finished';
  durationMinutes: number;
  remainingSeconds: number;
  players: DuelPlayer[];
  questions: DuelQuestion[];
  winnerUserId?: string | null;
  isDraw: boolean;
}

interface AnswerResult {
  isCorrect: boolean;
  correctOptionIndex: number;
  explanation: string;
  pointsAwarded: number;
  duel: DuelRoom;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function BlitzDuelScreen() {
  const { code: initialCode } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const myUserId = String(user?.id || '').toLowerCase();

  const [durationMinutes, setDurationMinutes] = useState<3 | 5>(3);
  const [joinCode, setJoinCode] = useState(String(initialCode || '').toUpperCase());
  const [duel, setDuel] = useState<DuelRoom | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [qIndex, setQIndex] = useState(0);
  const [feedback, setFeedback] = useState<(AnswerResult & { selectedIndex: number }) | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const normalizeCode = (v: string) =>
    String(v || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

  useEffect(() => {
    if (!duel?.code || duel.status === 'finished') return undefined;
    const t = setInterval(() => {
      request<DuelRoom>(`/games/duel/${encodeURIComponent(duel.code)}`)
        .then((latest) => {
          setDuel(latest);
          setRemainingSec(latest.remainingSeconds ?? 0);
        })
        .catch(() => {});
    }, 2000);
    return () => clearInterval(t);
  }, [duel?.code, duel?.status]);

  useEffect(() => {
    if (!duel || duel.status !== 'active') return undefined;
    const t = setInterval(() => setRemainingSec((p) => (p <= 0 ? 0 : p - 1)), 1000);
    return () => clearInterval(t);
  }, [duel?.status, duel?.code]);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const handleCreate = async () => {
    playSound('tap');
    setLoading(true);
    setError('');
    try {
      const created = await request<DuelRoom>('/games/duel', {
        method: 'POST',
        body: JSON.stringify({ durationMinutes }),
      });
      setDuel(created);
      setRemainingSec(created.remainingSeconds);
      setQIndex(0);
      setFeedback(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'დუელის შექმნა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    const clean = normalizeCode(joinCode);
    if (!clean) return;
    playSound('tap');
    setLoading(true);
    setError('');
    try {
      const joined = await request<DuelRoom>(`/games/duel/${encodeURIComponent(clean)}/join`, {
        method: 'POST',
      });
      setDuel(joined);
      setRemainingSec(joined.remainingSeconds);
      setQIndex(0);
      setFeedback(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'დუელში შესვლა ვერ მოხერხდა.');
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = duel?.questions?.[qIndex] || null;

  const handleAnswer = async (idx: number) => {
    if (!duel || duel.status !== 'active' || !currentQuestion || feedback) return;
    playSound('tap');
    try {
      const res = await request<AnswerResult>(`/games/duel/${encodeURIComponent(duel.code)}/answer`, {
        method: 'POST',
        body: JSON.stringify({ questionId: currentQuestion.id, selectedIndex: idx }),
      });
      setFeedback({ ...res, selectedIndex: idx });
      setDuel(res.duel);
      setRemainingSec(res.duel.remainingSeconds);
      timerRef.current = setTimeout(() => {
        setFeedback(null);
        setQIndex((p) => p + 1);
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'პასუხი ვერ გაიგზავნა.');
    }
  };

  const { me, opponent } = useMemo(() => {
    const players = duel?.players || [];
    const mine = players.find((p) => String(p.userId).toLowerCase() === myUserId) || players[0] || null;
    const opp = players.find((p) => mine && String(p.userId).toLowerCase() !== String(mine.userId).toLowerCase()) || null;
    return { me: mine, opponent: opp };
  }, [duel?.players, myUserId]);

  const isWinner =
    duel?.status === 'finished' &&
    !duel.isDraw &&
    me &&
    String(duel.winnerUserId).toLowerCase() === String(me.userId).toLowerCase();

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.pill}>
          <Swords size={13} color="#C4B5FD" />
          <Text style={styles.pillText}>1v1 Blitz Duel</Text>
        </View>
        <View style={{ width: 38 }} />
      </View>

      {!!error && (
        <View style={styles.errBox}>
          <Text style={styles.errText}>{error}</Text>
        </View>
      )}

      {!duel && (
        <View style={{ gap: 16 }}>
          <View style={styles.card}>
            <View style={styles.heroIcon}>
              <Swords size={32} color="#C4B5FD" />
            </View>
            <Text style={styles.title}>Blitz Duel — 1v1 შეჯიბრი</Text>
            <Text style={styles.sub}>
              ორივე მოთამაშეს ხვდება ერთი და იგივე კითხვები 400+ კითხვიანი ბანკიდან.
            </Text>

            <View style={styles.durRow}>
              {([3, 5] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setDurationMinutes(m)}
                  style={[styles.durBtn, durationMinutes === m && styles.durActive]}
                >
                  <Clock size={15} color={durationMinutes === m ? '#FFFFFF' : '#CBD5E1'} />
                  <Text style={styles.durText}>{m} წუთი</Text>
                </Pressable>
              ))}
            </View>

            <Pressable style={styles.primaryBtn} onPress={handleCreate} disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#0B0719" />
              ) : (
                <>
                  <Zap size={16} color="#0B0719" />
                  <Text style={styles.primaryText}>დუელის შექმნა ({durationMinutes} წთ)</Text>
                </>
              )}
            </Pressable>
          </View>

          <View style={styles.joinCard}>
            <Text style={styles.joinLabel}>გაქვს დუელის კოდი?</Text>
            <View style={styles.joinRow}>
              <TextInput
                style={styles.input}
                value={joinCode}
                onChangeText={(t) => setJoinCode(normalizeCode(t))}
                placeholder="მაგ. AB12CD"
                placeholderTextColor="#64748B"
                autoCapitalize="characters"
                maxLength={6}
              />
              <Pressable style={styles.joinBtn} onPress={handleJoin} disabled={!normalizeCode(joinCode)}>
                <Text style={styles.joinBtnText}>შესვლა</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {duel?.status === 'waiting' && (
        <View style={styles.card}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.title}>ველოდებით მეტოქეს...</Text>
          <Text style={styles.sub}>
            {duel.durationMinutes}-წუთიანი დუელი · {duel.questions.length} კითხვა
          </Text>
          <Text style={styles.bigCode}>{duel.code}</Text>
          <View style={styles.shareRow}>
            <Pressable
              style={styles.shareBtn}
              onPress={() => Share.share({ message: duel.code }).catch(() => {})}
            >
              <Text style={styles.shareText}>კოდი</Text>
            </Pressable>
            <Pressable
              style={[styles.shareBtn, { backgroundColor: 'rgba(6,182,212,0.22)' }]}
              onPress={() => Share.share({ message: `https://unarai.com/duel/${duel.code}` }).catch(() => {})}
            >
              <Share2 size={13} color="#67E8F9" />
              <Text style={[styles.shareText, { color: '#67E8F9' }]}>ბმული</Text>
            </Pressable>
          </View>
        </View>
      )}

      {duel?.status === 'active' && (
        <View style={{ gap: 14 }}>
          <View style={styles.scoreBar}>
            <View style={{ flex: 1 }}>
              <Text style={styles.pName} numberOfLines={1}>{me?.displayName || 'შენ'}</Text>
              <Text style={styles.pScore}>{me?.score ?? 0}</Text>
              <Text style={styles.pStreak}>🔥 {me?.streak ?? 0}</Text>
            </View>
            <View style={[styles.clockBox, remainingSec <= 20 && { borderColor: '#FB7185' }]}>
              <Clock size={14} color={remainingSec <= 20 ? '#FB7185' : '#FFFFFF'} />
              <Text style={styles.clockText}>{formatClock(remainingSec)}</Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={[styles.pName, { color: '#67E8F9' }]} numberOfLines={1}>
                {opponent?.displayName || 'მეტოქე'}
              </Text>
              <Text style={styles.pScore}>{opponent?.score ?? 0}</Text>
              <Text style={styles.pStreak}>🔥 {opponent?.streak ?? 0}</Text>
            </View>
          </View>

          {currentQuestion ? (
            <View style={styles.qCard}>
              <View style={styles.qMeta}>
                <Text style={styles.qBadge}>{currentQuestion.badge}</Text>
                <Text style={styles.qCount}>{qIndex + 1} / {duel.questions.length}</Text>
              </View>
              <Text style={styles.qText}>{currentQuestion.questionText}</Text>
              <View style={{ gap: 10 }}>
                {currentQuestion.options.map((opt, idx) => {
                  const selected = feedback?.selectedIndex === idx;
                  const correct = feedback?.correctOptionIndex === idx;
                  return (
                    <Pressable
                      key={idx}
                      disabled={Boolean(feedback)}
                      onPress={() => handleAnswer(idx)}
                      style={[
                        styles.optBtn,
                        feedback && correct && styles.optCorrect,
                        feedback && selected && !feedback.isCorrect && styles.optWrong,
                      ]}
                    >
                      <Text style={styles.optText}>{opt}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {feedback && (
                <Text style={styles.explain}>
                  {feedback.isCorrect ? `+${feedback.pointsAwarded} · ` : ''}
                  {feedback.explanation}
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.title}>ყველა კითხვას უპასუხე!</Text>
              <Text style={styles.sub}>ველოდებით დროის ამოწურვას...</Text>
            </View>
          )}
        </View>
      )}

      {duel?.status === 'finished' && (
        <View style={styles.card}>
          <Trophy size={42} color="#FCD34D" />
          <Text style={styles.title}>
            {duel.isDraw ? 'ფრე! 🤝' : isWinner ? 'გამარჯვება! 🏆' : 'მეტოქემ მოიგო'}
          </Text>
          <View style={styles.resRow}>
            <View style={styles.resBox}>
              <Text style={styles.pName}>{me?.displayName || 'შენ'}</Text>
              <Text style={styles.resScore}>{me?.score ?? 0}</Text>
              <Text style={styles.resMeta}>
                {me?.correctCount ?? 0}/{me?.answeredCount ?? 0} · 🔥 {me?.bestStreak ?? 0}
              </Text>
            </View>
            <View style={[styles.resBox, { borderColor: 'rgba(103,232,249,0.4)' }]}>
              <Text style={[styles.pName, { color: '#67E8F9' }]}>{opponent?.displayName || 'მეტოქე'}</Text>
              <Text style={styles.resScore}>{opponent?.score ?? 0}</Text>
              <Text style={styles.resMeta}>
                {opponent?.correctCount ?? 0}/{opponent?.answeredCount ?? 0} · 🔥 {opponent?.bestStreak ?? 0}
              </Text>
            </View>
          </View>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => { setDuel(null); setFeedback(null); setQIndex(0); }}
          >
            <RotateCcw size={16} color="#0B0719" />
            <Text style={styles.primaryText}>ახალი დუელი</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070412' },
  content: { padding: 16, paddingTop: Platform.OS === 'ios' ? 54 : 38, paddingBottom: 40 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(124,58,237,0.22)' },
  pillText: { color: '#DDD6FE', fontSize: 12, fontWeight: '800' },
  errBox: { backgroundColor: 'rgba(244,63,94,0.16)', borderWidth: 1, borderColor: 'rgba(251,113,133,0.4)', borderRadius: 14, padding: 12, marginBottom: 12 },
  errText: { color: '#FECDD3', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#110C22', borderRadius: 24, padding: 22, alignItems: 'center', gap: 14, borderWidth: 1, borderColor: 'rgba(139,92,246,0.3)' },
  heroIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: 'rgba(124,58,237,0.25)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', textAlign: 'center' },
  sub: { color: '#CBD5E1', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  durRow: { flexDirection: 'row', gap: 10 },
  durBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  durActive: { backgroundColor: '#7C3AED', borderColor: '#C4B5FD' },
  durText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  primaryBtn: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#C4B5FD', paddingVertical: 14, borderRadius: 16 },
  primaryText: { color: '#0B0719', fontWeight: '900', fontSize: 14 },
  joinCard: { backgroundColor: '#110C22', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', gap: 10 },
  joinLabel: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  joinRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.07)', color: '#FFFFFF', paddingHorizontal: 14, fontWeight: '800', letterSpacing: 2 },
  joinBtn: { height: 44, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#22D3EE', alignItems: 'center', justifyContent: 'center' },
  joinBtnText: { color: '#0B0719', fontWeight: '900', fontSize: 13 },
  bigCode: { color: '#C4B5FD', fontSize: 34, fontWeight: '900', letterSpacing: 6 },
  shareRow: { flexDirection: 'row', gap: 10 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: '#7C3AED' },
  shareText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  scoreBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#110C22', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  pName: { color: '#C4B5FD', fontSize: 11, fontWeight: '800' },
  pScore: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  pStreak: { color: '#FCD34D', fontSize: 11, fontWeight: '700' },
  clockBox: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  clockText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  qCard: { backgroundColor: '#110C22', borderRadius: 22, padding: 18, gap: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  qMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qBadge: { color: '#DDD6FE', fontSize: 11, fontWeight: '800', backgroundColor: 'rgba(124,58,237,0.25)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  qCount: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  qText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', lineHeight: 24 },
  optBtn: { padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  optCorrect: { backgroundColor: 'rgba(16,185,129,0.28)', borderColor: '#34D399' },
  optWrong: { backgroundColor: 'rgba(244,63,94,0.28)', borderColor: '#FB7185' },
  optText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  explain: { color: '#CBD5E1', fontSize: 12, lineHeight: 17, backgroundColor: 'rgba(255,255,255,0.05)', padding: 10, borderRadius: 10 },
  resRow: { flexDirection: 'row', gap: 10, width: '100%' },
  resBox: { flex: 1, backgroundColor: 'rgba(124,58,237,0.18)', borderRadius: 16, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(196,181,253,0.35)' },
  resScore: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 4 },
  resMeta: { color: '#CBD5E1', fontSize: 11, marginTop: 2 },
});
