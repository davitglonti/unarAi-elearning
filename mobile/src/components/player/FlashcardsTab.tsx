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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Lightbulb,
  RotateCw,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';
import type { FlashcardItem } from '@/src/types/api';

interface FlashcardsTabProps {
  lessonId: string;
}

export function FlashcardsTab({ lessonId }: FlashcardsTabProps) {
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const cardsQuery = useQuery({
    queryKey: ['lesson-flashcards', lessonId],
    queryFn: () => api.ai.getLessonFlashcards(lessonId),
    enabled: Boolean(lessonId),
    retry: 0,
  });

  const generateMutation = useMutation({
    mutationFn: () => api.ai.generateLessonFlashcards(lessonId),
    onSuccess: () => {
      setCurrentIdx(0);
      setIsFlipped(false);
      queryClient.invalidateQueries({ queryKey: ['lesson-flashcards', lessonId] });
    },
    onError: (err) => {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'ფლეშქარდების გენერაცია ვერ მოხერხდა.'
      );
    },
  });

  if (cardsQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.violet} />
        <Text style={styles.loadingText}>იტვირთება ფლეშქარდები...</Text>
      </View>
    );
  }

  const cards: FlashcardItem[] = Array.isArray(cardsQuery.data) ? cardsQuery.data : [];

  if (cards.length === 0) {
    return (
      <ScrollView contentContainerStyle={styles.emptyWrap}>
        <UnarFox
          mood="mentor"
          size={86}
          message="ამ გაკვეთილისთვის AI ფლეშქარდები ჯერ არ შექმნილა. დააგენერირე ერთი დაჭერით სწრაფი გამეორებისთვის!"
        />
        <Pressable
          style={styles.genBtn}
          onPress={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
        >
          {generateMutation.isPending ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <>
              <Lightbulb size={16} color={colors.white} />
              <Text style={styles.genBtnText}>AI ფლეშქარდების გენერაცია</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    );
  }

  const safeIdx = Math.min(currentIdx, cards.length - 1);
  const activeCard = cards[safeIdx];
  const front = activeCard.front || activeCard.question || '';
  const back = activeCard.back || activeCard.answer || '';

  const goTo = (next: number) => {
    setIsFlipped(false);
    setCurrentIdx(Math.max(0, Math.min(cards.length - 1, next)));
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {/* Deck Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Layers size={16} color={colors.violet} />
          <Text style={styles.headerTitle}>ფლეშქარდები</Text>
        </View>
        <View style={styles.counterPill}>
          <Text style={styles.counterText}>
            {safeIdx + 1} / {cards.length}
          </Text>
        </View>
      </View>

      {/* Progress Dots */}
      <View style={styles.dotsRow}>
        {cards.map((_, i) => (
          <Pressable
            key={i}
            style={[
              styles.dot,
              i === safeIdx && styles.dotActive,
            ]}
            onPress={() => goTo(i)}
          />
        ))}
      </View>

      {/* Interactive Flip Card */}
      <Pressable
        style={[styles.card, isFlipped && styles.cardFlipped]}
        onPress={() => setIsFlipped((prev) => !prev)}
      >
        <View style={styles.cardTop}>
          <Text style={[styles.cardBadge, isFlipped && { color: colors.emerald }]}>
            {isFlipped ? 'პასუხი' : 'კითხვა • დააჭირე გადასაბრუნებლად'}
          </Text>
          <RotateCw size={15} color={isFlipped ? colors.emerald : colors.violet} />
        </View>

        <View style={styles.cardBody}>
          <Text style={styles.cardText}>{isFlipped ? back : front}</Text>
        </View>

        <Text style={styles.flipHint}>
          {isFlipped ? 'დააჭირე კითხვაზე დასაბრუნებლად' : 'დააჭირე პასუხის სანახავად'}
        </Text>
      </Pressable>

      {/* Prev / Next Navigation */}
      <View style={styles.navRow}>
        <Pressable
          style={[styles.navBtn, styles.sideBtn, safeIdx === 0 && styles.navBtnDisabled]}
          onPress={() => goTo(safeIdx - 1)}
          disabled={safeIdx === 0}
        >
          <ChevronLeft size={16} color={colors.textPrimary} />
          <Text style={styles.navBtnText} numberOfLines={1}>
            წინა
          </Text>
        </Pressable>

        <Pressable
          style={[styles.navBtn, styles.flipBtn]}
          onPress={() => setIsFlipped((prev) => !prev)}
        >
          <RotateCw size={14} color={colors.violet} />
          <Text
            style={[styles.navBtnText, { color: colors.violet }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            გადაბრუნება
          </Text>
        </Pressable>

        <Pressable
          style={[styles.navBtn, styles.sideBtn, safeIdx === cards.length - 1 && styles.navBtnDisabled]}
          onPress={() => goTo(safeIdx + 1)}
          disabled={safeIdx === cards.length - 1}
        >
          <Text style={styles.navBtnText} numberOfLines={1}>
            შემდეგი
          </Text>
          <ChevronRight size={16} color={colors.textPrimary} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
    loadingText: { fontSize: 13, color: colors.textSecondary },
    emptyWrap: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 16,
    },
    genBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.violet,
      paddingHorizontal: 20,
      paddingVertical: 13,
      borderRadius: 14,
    },
    genBtnText: { color: colors.white, fontSize: 14, fontWeight: '800' },
    scroll: { padding: 16, gap: 14, paddingBottom: 36 },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textPrimary },
    counterPill: {
      backgroundColor: colors.violetLight,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
    },
    counterText: { color: colors.violet, fontSize: 12, fontWeight: '800' },
    dotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
    },
    dotActive: {
      width: 22,
      backgroundColor: colors.violet,
    },
    card: {
      minHeight: 230,
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.violet,
      padding: 18,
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
      paddingVertical: 10,
    },
    cardText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
      lineHeight: 24,
      textAlign: 'center',
    },
    flipHint: {
      fontSize: 11.5,
      color: colors.textMuted,
      textAlign: 'center',
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    navBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 12,
    },
    sideBtn: {
      flex: 0.9,
    },
    flipBtn: {
      flex: 1.45,
      gap: 5,
      paddingHorizontal: 10,
      backgroundColor: colors.violetLight,
      borderColor: colors.violet,
    },
    navBtnDisabled: { opacity: 0.45 },
    navBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary },
  });
