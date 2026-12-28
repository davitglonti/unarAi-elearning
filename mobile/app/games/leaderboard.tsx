import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { Crown, Flame, Medal, Play, RotateCcw, Trophy, Users, WifiOff, Zap } from 'lucide-react-native';

import { api } from '@/src/api';
import { isOfflineError } from '@/src/api/httpClient';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';
import type { LeaderboardGameType, LeaderboardPeriod } from '@/src/types/api';

const GAME_TABS: { key: LeaderboardGameType; label: string; route: string }[] = [
  { key: 'blitz', label: 'ბლიცი', route: '/games/blitz' },
  { key: 'match', label: 'დაწყვილება', route: '/match-game' },
  { key: 'order', label: 'დალაგება', route: '/games/order' },
  { key: 'bug-hunter', label: 'შეცდომები', route: '/games/bug-hunter' },
  { key: 'daily', label: 'დღის', route: '/games/daily' },
];

const PERIOD_TABS: { key: LeaderboardPeriod; label: string }[] = [
  { key: 'week', label: 'კვირა' },
  { key: 'month', label: 'თვე' },
  { key: 'all', label: 'სულ დრო' },
];

function normalizeGameParam(raw?: string): LeaderboardGameType {
  const v = String(raw || '').toLowerCase();
  if (v === 'match' || v === 'order' || v === 'bug-hunter' || v === 'daily' || v === 'blitz') {
    return v;
  }
  return 'blitz';
}

export default function GameLeaderboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ gameType?: string }>();
  const { palette, isDark } = useTheme();
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [gameType, setGameType] = useState<LeaderboardGameType>(() =>
    normalizeGameParam(params.gameType)
  );
  const [period, setPeriod] = useState<LeaderboardPeriod>('week');

  const leaderboardQuery = useQuery({
    queryKey: ['game-leaderboard', gameType, period],
    queryFn: () => api.games.getLeaderboard(gameType, period, 10),
  });

  const data = leaderboardQuery.data;
  const entries = data?.entries || [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const myEntry = data?.myEntry;
  const activeTab = GAME_TABS.find((t) => t.key === gameType) || GAME_TABS[0];

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={leaderboardQuery.isRefetching}
            onRefresh={() => {
              void leaderboardQuery.refetch();
            }}
            tintColor={palette.violet}
          />
        }
      >
        {/* Hero */}
        <LinearGradient
          colors={['#0F172A', '#1E1B4B', '#5B21B6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <View style={styles.badge}>
              <Trophy size={13} color="#FCD34D" />
              <Text style={styles.badgeText}>ლიდერბორდი</Text>
            </View>
            {data ? (
              <View style={styles.countPill}>
                <Users size={11} color="#DDD6FE" />
                <Text style={styles.countText}>{data.totalPlayers} მოთამაშე</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.heroTitle}>{activeTab.label} · ტოპ 10</Text>
          <Text style={styles.heroSub}>
            თითოეულ მოთამაშეს ეთვლება მხოლოდ მისი საუკეთესო შედეგი
          </Text>
        </LinearGradient>

        {/* Game Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.gameRow}
        >
          {GAME_TABS.map((tab) => {
            const active = gameType === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.85}
                onPress={() => {
                  playSound('tap');
                  setGameType(tab.key);
                }}
                style={[styles.gameChip, active && styles.gameChipActive]}
              >
                <Text style={[styles.gameChipText, active && styles.gameChipTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Period Segmented Control */}
        <View style={styles.periodWrap}>
          {PERIOD_TABS.map((p) => {
            const active = period === p.key;
            return (
              <TouchableOpacity
                key={p.key}
                activeOpacity={0.85}
                onPress={() => {
                  playSound('tap');
                  setPeriod(p.key);
                }}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
              >
                <Text style={[styles.periodText, active && styles.periodTextActive]}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {leaderboardQuery.isLoading ? (
          <ActivityIndicator size="large" color={palette.violet} style={{ marginTop: 40 }} />
        ) : leaderboardQuery.isError ? (
          <View style={styles.emptyCard}>
            <WifiOff size={36} color={palette.violet} />
            <Text style={styles.emptyTitle}>
              {isOfflineError(leaderboardQuery.error)
                ? 'ინტერნეტთან კავშირი არ არის'
                : 'ლიდერბორდი ვერ ჩაიტვირთა'}
            </Text>
            <Text style={styles.emptySub}>
              {isOfflineError(leaderboardQuery.error)
                ? 'რეიტინგის სანახავად შეამოწმე Wi-Fi ან მობილური ინტერნეტი და სცადე თავიდან.'
                : (leaderboardQuery.error as Error)?.message || 'სცადე თავიდან.'}
            </Text>
            <TouchableOpacity
              style={styles.playNowBtn}
              activeOpacity={0.88}
              onPress={() => {
                playSound('tap');
                void leaderboardQuery.refetch();
              }}
            >
              <RotateCcw size={16} color="#FFFFFF" />
              <Text style={styles.playNowText}>თავიდან ცდა</Text>
            </TouchableOpacity>
          </View>
        ) : entries.length === 0 ? (
          <View style={styles.emptyCard}>
            <Trophy size={36} color={palette.violet} />
            <Text style={styles.emptyTitle}>ამ პერიოდში რეიტინგი ჯერ ცარიელია</Text>
            <Text style={styles.emptySub}>
              იყავი პირველი, ვინც დაიკავებს #1 ადგილს!
            </Text>
            <TouchableOpacity
              style={styles.playNowBtn}
              activeOpacity={0.88}
              onPress={() => {
                playSound('tap');
                router.push(activeTab.route as any);
              }}
            >
              <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.playNowText}>თამაშის დაწყება</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Top 3 Podium */}
            <View style={styles.podiumRow}>
              {[1, 0, 2].map((idx) => {
                const entry = top3[idx];
                if (!entry) return <View key={`empty-${idx}`} style={{ flex: 1 }} />;
                const isFirst = idx === 0;
                const accent = idx === 0 ? '#F59E0B' : idx === 1 ? '#94A3B8' : '#CD7F32';
                return (
                  <View
                    key={`${entry.rank}-${entry.playerName}`}
                    style={[
                      styles.podiumCard,
                      isFirst && styles.podiumFirst,
                      entry.isMine && styles.podiumMine,
                    ]}
                  >
                    {isFirst ? (
                      <Crown size={20} color={accent} />
                    ) : (
                      <Medal size={17} color={accent} />
                    )}
                    <View style={[styles.avatar, { borderColor: accent }]}>
                      <Text style={styles.avatarText}>{entry.initials}</Text>
                    </View>
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {entry.isMine ? 'შენ' : entry.playerName}
                    </Text>
                    <Text style={[styles.podiumScore, { color: accent }]}>
                      {entry.score}
                    </Text>
                    {entry.bestStreak >= 2 ? (
                      <View style={styles.streakTiny}>
                        <Flame size={10} color="#F59E0B" />
                        <Text style={styles.streakTinyText}>{entry.bestStreak}</Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {/* Ranks 4..10 */}
            {rest.length > 0 ? (
              <View style={styles.listCard}>
                {rest.map((entry, idx) => (
                  <View
                    key={`${entry.rank}-${entry.playerName}`}
                    style={[
                      styles.row,
                      idx > 0 && styles.rowBorder,
                      entry.isMine && styles.rowMine,
                    ]}
                  >
                    <Text style={styles.rankText}>#{entry.rank}</Text>
                    <View style={styles.rowAvatar}>
                      <Text style={styles.rowAvatarText}>{entry.initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowName, entry.isMine && { color: palette.violet }]}>
                        {entry.isMine ? `${entry.playerName} (შენ)` : entry.playerName}
                      </Text>
                      {entry.bestStreak >= 2 ? (
                        <Text style={styles.rowMeta}>სტრიკი: 🔥 {entry.bestStreak}</Text>
                      ) : null}
                    </View>
                    <View style={styles.scorePill}>
                      <Zap size={12} color={palette.emerald} />
                      <Text style={styles.scoreText}>{entry.score}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Sticky My Position Bar */}
      <View style={styles.myBar}>
        {myEntry ? (
          <View style={styles.myBarInner}>
            <View style={styles.myRankBadge}>
              <Text style={styles.myRankText}>#{myEntry.rank}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.myBarTitle}>შენი პოზიცია · {myEntry.score} ქულა</Text>
              <Text style={styles.myBarSub}>
                {myEntry.rank <= 10
                  ? 'ტოპ 10-ში ხარ! გააგრძელე ასე 🔥'
                  : data?.pointsToTop10
                  ? `ტოპ 10-მდე დაგრჩა ${data.pointsToTop10} ქულა`
                  : `მაქს. სტრიკი: ${myEntry.bestStreak}`}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.myPlayBtn}
              onPress={() => {
                playSound('tap');
                router.push(activeTab.route as any);
              }}
            >
              <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.myBarInner}>
            <View style={{ flex: 1 }}>
              <Text style={styles.myBarTitle}>ჯერ არ ხარ ამ რეიტინგში</Text>
              <Text style={styles.myBarSub}>ითამაშე ერთი რაუნდი და დაიკავე ადგილი</Text>
            </View>
            <TouchableOpacity
              style={styles.myPlayBtn}
              onPress={() => {
                playSound('tap');
                router.push(activeTab.route as any);
              }}
            >
              <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

function createStyles(palette: ThemePalette, isDark: boolean) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: palette.surface },
    container: { flex: 1 },
    content: { padding: 16, paddingBottom: 110, gap: 14 },
    hero: { borderRadius: 20, padding: 18, gap: 8 },
    heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(245,158,11,0.22)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    badgeText: { color: '#FDE68A', fontSize: 12, fontWeight: '700' },
    countPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.12)',
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
    },
    countText: { color: '#DDD6FE', fontSize: 11, fontWeight: '700' },
    heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
    heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5 },
    gameRow: { gap: 8, paddingVertical: 2 },
    gameChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
      borderWidth: 1,
      borderColor: palette.border,
    },
    gameChipActive: { backgroundColor: palette.violet, borderColor: palette.violet },
    gameChipText: { color: palette.textSecondary, fontSize: 12.5, fontWeight: '700' },
    gameChipTextActive: { color: '#FFFFFF' },
    periodWrap: {
      flexDirection: 'row',
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
      borderRadius: 14,
      padding: 4,
      gap: 4,
    },
    periodBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
    periodBtnActive: { backgroundColor: palette.card },
    periodText: { color: palette.textMuted, fontSize: 12.5, fontWeight: '700' },
    periodTextActive: { color: palette.violet },
    podiumRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4 },
    podiumCard: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: palette.card,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 8,
      borderWidth: 1,
      borderColor: palette.border,
      gap: 6,
    },
    podiumFirst: { paddingVertical: 18, borderColor: 'rgba(245,158,11,0.55)' },
    podiumMine: { borderColor: palette.violet, borderWidth: 1.5 },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      borderWidth: 2,
      backgroundColor: isDark ? 'rgba(139,92,246,0.2)' : '#F5F3FF',
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: palette.textPrimary, fontSize: 14, fontWeight: '800' },
    podiumName: { color: palette.textPrimary, fontSize: 12, fontWeight: '700' },
    podiumScore: { fontSize: 16, fontWeight: '800' },
    streakTiny: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    streakTinyText: { color: '#F59E0B', fontSize: 10.5, fontWeight: '700' },
    listCard: {
      backgroundColor: palette.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    rowBorder: { borderTopWidth: 1, borderTopColor: palette.border },
    rowMine: { backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : '#F5F3FF' },
    rankText: { color: palette.textMuted, fontSize: 13, fontWeight: '800', width: 28 },
    rowAvatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowAvatarText: { color: palette.textPrimary, fontSize: 12, fontWeight: '800' },
    rowName: { color: palette.textPrimary, fontSize: 13.5, fontWeight: '700' },
    rowMeta: { color: palette.textMuted, fontSize: 11, marginTop: 1 },
    scorePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: isDark ? 'rgba(16,185,129,0.15)' : '#ECFDF5',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    scoreText: { color: palette.emerald, fontSize: 13, fontWeight: '800' },
    emptyCard: {
      backgroundColor: palette.card,
      borderRadius: 20,
      padding: 26,
      borderWidth: 1,
      borderColor: palette.border,
      alignItems: 'center',
      gap: 10,
    },
    emptyTitle: { color: palette.textPrimary, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptySub: { color: palette.textSecondary, fontSize: 13, textAlign: 'center' },
    playNowBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: palette.violet,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 14,
      marginTop: 4,
    },
    playNowText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
    myBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      padding: 12,
      paddingBottom: 20,
      backgroundColor: palette.card,
      borderTopWidth: 1,
      borderTopColor: palette.border,
    },
    myBarInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    myRankBadge: {
      minWidth: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: isDark ? 'rgba(139,92,246,0.22)' : '#F5F3FF',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    myRankText: { color: palette.violet, fontSize: 15, fontWeight: '800' },
    myBarTitle: { color: palette.textPrimary, fontSize: 13.5, fontWeight: '800' },
    myBarSub: { color: palette.textSecondary, fontSize: 11.5, marginTop: 1 },
    myPlayBtn: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: palette.violet,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
