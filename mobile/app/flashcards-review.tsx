import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  Layers,
  RotateCw,
  Sparkles,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import {
  cacheDueFlashcards,
  enqueueOfflineFlashcardReview,
  flushPendingFlashcardReviews,
  loadCachedDueFlashcards,
} from '@/src/services/offlinePractice';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';

export default function FlashcardsReviewScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette: colors, textScale, triggerHaptic } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [flipped, setFlipped] = useState(false);
  const [completedInSession, setCompletedInSession] = useState(0);
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const dueQuery = useQuery({
    queryKey: ['daily-flashcards-due'],
    queryFn: async () => {
      try {
        await flushPendingFlashcardReviews().catch(() => {});
        const live = await api.ai.getDueFlashcards(15);
        await cacheDueFlashcards(live).catch(() => {});
        setIsOfflineMode(false);
        return live;
      } catch (err) {
        const cached = await loadCachedDueFlashcards();
        if (cached?.data) {
          setIsOfflineMode(true);
          return cached.data;
        }
        throw err;
      }
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ id, quality }: { id: string; quality: 'again' | 'hard' | 'easy' }) => {
      try {
        await api.ai.reviewFlashcard(id, quality);
        return { offline: false };
      } catch {
        await enqueueOfflineFlashcardReview(id, quality);
        setIsOfflineMode(true);
        return { offline: true };
      }
    },
    onSuccess: (res, vars) => {
      setFlipped(false);
      setCompletedInSession((c) => c + 1);
      setReviewedIds((prev) => [...prev, vars.id]);
      if (!res?.offline) {
        queryClient.invalidateQueries({ queryKey: ['student-watch-stats'] });
      }
    },
    onError: (err) => {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'შეფასება ვერ შეინახა.'
      );
    },
  });

  const data = dueQuery.data;
  const remainingCards = (data?.cards || []).filter(
    (c) => c.id && !reviewedIds.includes(c.id)
  );
  const activeCard = remainingCards[0] || null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Hero Summary */}
      {isOfflineMode && (
        <View
          style={{
            marginBottom: 12,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 12,
            backgroundColor: 'rgba(245,158,11,0.14)',
            borderWidth: 1,
            borderColor: 'rgba(245,158,11,0.4)',
          }}
        >
          <Text style={{ color: '#FCD34D', fontSize: 12, fontWeight: '700' }}>
            ოფლაინ რეჟიმი — ბარათები იტვირთება ქეშიდან და პასუხები ავტომატურად სინქრონდება ინტერნეტის დაბრუნებისას.
          </Text>
        </View>
      )}
      <LinearGradient
        colors={['#0B0719', '#1E1148', '#4C1D95']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}>
            <Layers size={20} color="#6FFBBE" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>დღის SM-2 ტრენაჟორი</Text>
            <Text style={styles.heroSub}>
              ჭკვიანი გამეორება შენი კურსებიდან და ტესტებიდან
            </Text>
          </View>
        </View>

        <View style={styles.pillsRow}>
          <View style={styles.pill}>
            <Sparkles size={13} color="#6FFBBE" />
            <Text style={styles.pillText}>
              დღეს: {(data?.reviewedTodayCount ?? 0) + completedInSession}/
              {data?.dailyGoalCount ?? 5}
            </Text>
          </View>
          <View style={styles.pill}>
            <Flame size={13} color="#FCD34D" />
            <Text style={styles.pillText}>
              {data?.streakDays ?? 0} დღე სტრიქი
            </Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              დარჩა: {remainingCards.length}
            </Text>
          </View>
        </View>
      </LinearGradient>

      {/* Smart Practice Mini-Games Hub */}
      <Pressable
        style={({ pressed }) => [
          styles.matchBanner,
          pressed && { opacity: 0.9 },
        ]}
        onPress={() => {
          playSound('tap');
          router.push('/games' as never);
        }}
      >
        <View style={styles.matchIconBox}>
          <Gamepad2 size={18} color={colors.emerald} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.matchTitle}>ჭკვიანი მინი-თამაშები (5 რეჟიმი)</Text>
          <Text style={styles.matchSub}>
            დაწყვილება, შეცდომის პოვნა, ბლიცი და ნაბიჯები — შენს კურსზე მორგებული
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </Pressable>

      {dueQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.violet} />
        </View>
      ) : !activeCard ? (
        <View style={styles.emptyCard}>
          <UnarFox
            mood={completedInSession > 0 ? 'celebrate' : 'mentor'}
            size={108}
            message={
              completedInSession > 0
                ? `ბრავო! დღეს ${completedInSession} ფლეშბარათი გაიმეორე. დაბრუნდი ხვალ მეხსიერების გასამყარებლად!`
                : 'დღეისთვის გასამეორებელი ფლეშბარათები დასრულებულია ან ჯერ არ შექმნილა. გაიარე ლექციები და ტესტები!'
            }
          />
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
          >
            <Text style={styles.backBtnText}>უკან დაბრუნება</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {/* Source Course / Lesson Tag */}
          {(activeCard.courseTitle || activeCard.topicTag) && (
            <View style={styles.sourceTag}>
              <Text style={styles.sourceTagText} numberOfLines={1}>
                {activeCard.courseTitle || activeCard.topicTag}
                {activeCard.lessonTitle ? ` • ${activeCard.lessonTitle}` : ''}
              </Text>
            </View>
          )}

          {/* Interactive Flip Card */}
          <Pressable
            style={[styles.card, flipped && styles.cardFlipped]}
            onPress={() => {
              playSound('flip');
              setFlipped((prev) => !prev);
            }}
          >
            <View style={styles.cardTop}>
              <Text style={[styles.cardBadge, flipped && { color: colors.emerald }]}>
                {flipped ? 'პასუხი' : 'კითხვა • დააჭირე პასუხის სანახავად'}
              </Text>
              <RotateCw
                size={15}
                color={flipped ? colors.emerald : colors.violet}
              />
            </View>

            <View style={styles.cardBody}>
              <Text
                style={[
                  styles.cardText,
                  {
                    fontSize: Math.round(19 * textScale),
                    lineHeight: Math.round(28 * textScale),
                  },
                ]}
              >
                {flipped
                  ? activeCard.answer || activeCard.back || ''
                  : activeCard.question || activeCard.front || ''}
              </Text>
              {flipped && activeCard.explanation ? (
                <Text
                  style={[
                    styles.explanation,
                    {
                      fontSize: Math.round(13.5 * textScale),
                      lineHeight: Math.round(20 * textScale),
                    },
                  ]}
                >
                  {activeCard.explanation}
                </Text>
              ) : null}
            </View>

            <Text style={styles.hint}>
              {flipped
                ? 'შეაფასე რამდენად მარტივად გაიხსენე ქვემოთ'
                : 'დააჭირე ბარათს გადასაბრუნებლად'}
            </Text>
          </Pressable>

          {/* SM-2 Rating Controls */}
          {flipped ? (
            <View style={styles.ratingRow}>
              <Pressable
                style={[styles.rateBtn, styles.rateAgain]}
                disabled={reviewMutation.isPending}
                onPress={() => {
                  triggerHaptic('medium');
                  if (activeCard.id) {
                    reviewMutation.mutate({ id: activeCard.id, quality: 'again' });
                  }
                }}
              >
                <Text style={[styles.rateTitle, { color: colors.danger }]}>თავიდან</Text>
                <Text style={styles.rateSub}>ვერ გავიხსენე</Text>
              </Pressable>

              <Pressable
                style={[styles.rateBtn, styles.rateHard]}
                disabled={reviewMutation.isPending}
                onPress={() => {
                  triggerHaptic('light');
                  if (activeCard.id) {
                    reviewMutation.mutate({ id: activeCard.id, quality: 'hard' });
                  }
                }}
              >
                <Text style={[styles.rateTitle, { color: colors.amber }]}>რთული</Text>
                <Text style={styles.rateSub}>მალე შემახსენე</Text>
              </Pressable>

              <Pressable
                style={[styles.rateBtn, styles.rateEasy]}
                disabled={reviewMutation.isPending}
                onPress={() => {
                  triggerHaptic('success');
                  if (activeCard.id) {
                    reviewMutation.mutate({ id: activeCard.id, quality: 'easy' });
                  }
                }}
              >
                <CheckCircle2 size={14} color={colors.emerald} />
                <Text style={[styles.rateTitle, { color: colors.emerald }]}>მარტივი</Text>
                <Text style={styles.rateSub}>კარგად ვიცი</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={styles.showAnswerBtn}
              onPress={() => setFlipped(true)}
            >
              <Text style={styles.showAnswerText}>პასუხის ჩვენება</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    content: { padding: 16, gap: 14, paddingBottom: 40 },
    center: { paddingVertical: 56, alignItems: 'center' },
    hero: { borderRadius: 20, padding: 18, gap: 12 },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    heroIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: 'rgba(111, 251, 190, 0.14)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
    heroSub: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.12)',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
    },
    pillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    emptyCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
      alignItems: 'center',
      gap: 16,
    },
    backBtn: {
      backgroundColor: colors.violet,
      paddingHorizontal: 22,
      paddingVertical: 12,
      borderRadius: 12,
    },
    backBtnText: { color: colors.white, fontSize: 14, fontWeight: '800' },
    sourceTag: {
      alignSelf: 'flex-start',
      backgroundColor: colors.violetLight,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
    },
    sourceTagText: { color: colors.violet, fontSize: 11.5, fontWeight: '800' },
    card: {
      minHeight: 260,
      backgroundColor: colors.card,
      borderRadius: 22,
      borderWidth: 1.5,
      borderColor: colors.violet,
      padding: 20,
      justifyContent: 'space-between',
      gap: 14,
    },
    cardFlipped: {
      backgroundColor: colors.emeraldBg,
      borderColor: colors.emerald,
    },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardBadge: {
      fontSize: 11.5,
      fontWeight: '800',
      color: colors.violet,
      textTransform: 'uppercase',
    },
    cardBody: {
      flex: 1,
      justifyContent: 'center',
      gap: 10,
      paddingVertical: 10,
    },
    cardText: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.textPrimary,
      textAlign: 'center',
      lineHeight: 25,
    },
    explanation: {
      fontSize: 13,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 19,
    },
    hint: { fontSize: 11.5, color: colors.textMuted, textAlign: 'center' },
    showAnswerBtn: {
      backgroundColor: colors.violet,
      paddingVertical: 15,
      borderRadius: 14,
      alignItems: 'center',
    },
    showAnswerText: { color: colors.white, fontSize: 15, fontWeight: '800' },
    ratingRow: { flexDirection: 'row', gap: 8 },
    rateBtn: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      paddingVertical: 12,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 3,
    },
    rateAgain: {
      backgroundColor: colors.dangerBg,
      borderColor: 'rgba(220,38,38,0.35)',
    },
    rateHard: {
      backgroundColor: colors.amberBg,
      borderColor: 'rgba(245,158,11,0.35)',
    },
    rateEasy: {
      backgroundColor: colors.emeraldBg,
      borderColor: 'rgba(16,185,129,0.35)',
    },
    rateTitle: { fontSize: 13.5, fontWeight: '900' },
    rateSub: { fontSize: 10.5, color: colors.textMuted, textAlign: 'center' },
    matchBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
    },
    matchIconBox: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.emeraldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    matchTitle: {
      fontSize: 13.5,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    matchSub: {
      fontSize: 11.5,
      color: colors.textMuted,
      marginTop: 1,
    },
  });
