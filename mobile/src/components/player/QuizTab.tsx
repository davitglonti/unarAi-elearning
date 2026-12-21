import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';
import type { QuizSubmitResult } from '@/src/types/api';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface QuizTabProps {
  courseId: string;
  lessonId: string;
}

export function QuizTab({ courseId, lessonId }: QuizTabProps) {
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizSubmitResult | null>(null);

  const quizQuery = useQuery({
    queryKey: ['lesson-quiz', lessonId],
    queryFn: () => api.quizzes.getByLesson(lessonId),
    enabled: Boolean(lessonId),
  });

  const submitMutation = useMutation({
    mutationFn: () => api.quizzes.submit(quizQuery.data!.id, answers),
    onSuccess: (res) => {
      setResult(res);
      if (res.passed || res.lessonCompleted) {
        queryClient.invalidateQueries({ queryKey: ['course-learn', courseId] });
        queryClient.invalidateQueries({ queryKey: ['my-courses'] });
      }
    },
    onError: (err) => {
      Alert.alert(
        'შეცდომა',
        err instanceof Error ? err.message : 'ტესტის გაგზავნა ვერ მოხერხდა.'
      );
    },
  });

  if (quizQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.violet} />
      </View>
    );
  }

  const quiz = quizQuery.data;
  if (!quiz || !quiz.questions?.length) {
    return (
      <View style={styles.center}>
        <UnarFox
          mood="empty"
          size={64}
          message="ამ გაკვეთილს ტესტი ჯერ არ აქვს დამატებული."
        />
      </View>
    );
  }

  const totalCount = quiz.questions.length;
  const answeredCount = Object.keys(answers).length;
  const safeIndex = Math.min(currentIndex, totalCount - 1);
  const currentQuestion = quiz.questions[safeIndex];
  const isLast = safeIndex === totalCount - 1;
  const currentSelected = answers[currentQuestion.id];

  // After submission: show result summary + review of each question
  if (result) {
    return (
      <ScrollView contentContainerStyle={styles.scroll}>
        <View
          style={[
            styles.resultCard,
            {
              backgroundColor: result.passed ? colors.emeraldBg : colors.dangerBg,
              borderColor: result.passed
                ? 'rgba(16,185,129,0.35)'
                : 'rgba(220,38,38,0.3)',
            },
          ]}
        >
          <UnarFox mood={result.passed ? 'celebrate' : 'mentor'} size={62} />
          <Text
            style={[
              styles.resultScore,
              { color: result.passed ? colors.emerald : colors.danger },
            ]}
          >
            {result.scorePercentage}% ({result.correctAnswersCount}/{result.totalQuestions})
          </Text>
          <Text style={styles.resultMsg}>
            {result.feedbackMessage ||
              (result.passed
                ? 'გილოცავ! ტესტი წარმატებით ჩააბარე.'
                : 'სცადე კიდევ ერთხელ!')}
          </Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => {
              setResult(null);
              setAnswers({});
              setCurrentIndex(0);
            }}
          >
            <RotateCcw size={14} color={colors.violet} />
            <Text style={styles.retryText}>თავიდან გავლა</Text>
          </Pressable>
        </View>

        {quiz.questions.map((q, qIdx) => {
          const feedback = result.questionFeedbacks?.find((f) => f.questionId === q.id);
          const selectedOptionId = answers[q.id];
          return (
            <View key={q.id} style={styles.qCard}>
              <Text style={styles.qTitle}>
                {qIdx + 1}. {q.questionText}
              </Text>
              <View style={styles.optionsList}>
                {q.options.map((opt, optIdx) => {
                  const isSelected = selectedOptionId === opt.id;
                  const isCorrectOpt = feedback?.correctOptionId === opt.id;
                  const isWrongSelected = isSelected && !feedback?.isCorrect;
                  return (
                    <View
                      key={opt.id}
                      style={[
                        styles.optBtn,
                        isCorrectOpt && styles.optCorrect,
                        isWrongSelected && styles.optWrong,
                      ]}
                    >
                      <View style={styles.letterBox}>
                        <Text style={styles.letterText}>
                          {OPTION_LETTERS[optIdx] || optIdx + 1}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.optText,
                          isCorrectOpt && { color: colors.emerald, fontWeight: '700' },
                          isWrongSelected && { color: colors.danger, fontWeight: '700' },
                        ]}
                      >
                        {opt.optionText}
                      </Text>
                      {isCorrectOpt && <CheckCircle2 size={16} color={colors.emerald} />}
                      {isWrongSelected && <XCircle size={16} color={colors.danger} />}
                    </View>
                  );
                })}
              </View>
              {feedback?.explanation ? (
                <Text style={styles.explanation}>{feedback.explanation}</Text>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    );
  }

  // One-question-at-a-time stepper view (matching web UnarAi Quiz UX)
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {/* Stepper Header & Progress Bar */}
      <View style={styles.stepperCard}>
        <View style={styles.headerRow}>
          <HelpCircle size={17} color={colors.violet} />
          <Text style={styles.title} numberOfLines={1}>
            {quiz.title || 'ლექციის ტესტი'}
          </Text>
          <View style={styles.counterPill}>
            <Text style={styles.counterText}>
              {safeIndex + 1} / {totalCount}
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(((safeIndex + 1) / totalCount) * 100)}%` },
            ]}
          />
        </View>

        {/* Clickable Question Dots */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dotsRow}
        >
          {quiz.questions.map((q, idx) => {
            const isActive = idx === safeIndex;
            const isAnswered = Boolean(answers[q.id]);
            return (
              <Pressable
                key={q.id}
                style={[
                  styles.dotBtn,
                  isAnswered && styles.dotAnswered,
                  isActive && styles.dotActive,
                ]}
                onPress={() => setCurrentIndex(idx)}
              >
                <Text
                  style={[
                    styles.dotText,
                    (isActive || isAnswered) && { color: colors.white },
                  ]}
                >
                  {idx + 1}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Single Active Question Card */}
      <View style={styles.qCard}>
        <Text style={styles.qIndexLabel}>კითხვა {safeIndex + 1}</Text>
        <Text style={styles.qTitle}>{currentQuestion.questionText}</Text>

        <View style={styles.optionsList}>
          {currentQuestion.options.map((opt, optIdx) => {
            const isSelected = currentSelected === opt.id;
            return (
              <Pressable
                key={opt.id}
                style={[styles.optBtn, isSelected && styles.optSelected]}
                onPress={() =>
                  setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt.id }))
                }
              >
                <View
                  style={[
                    styles.letterBox,
                    isSelected && { backgroundColor: colors.violet },
                  ]}
                >
                  <Text
                    style={[
                      styles.letterText,
                      isSelected && { color: colors.white },
                    ]}
                  >
                    {OPTION_LETTERS[optIdx] || optIdx + 1}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.optText,
                    isSelected && { color: colors.violet, fontWeight: '700' },
                  ]}
                >
                  {opt.optionText}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Previous / Next / Submit Navigation */}
      <View style={styles.navRow}>
        <Pressable
          style={[styles.prevBtn, safeIndex === 0 && { opacity: 0.45 }]}
          disabled={safeIndex === 0}
          onPress={() => setCurrentIndex((i) => Math.max(0, i - 1))}
        >
          <ChevronLeft size={18} color={colors.textPrimary} />
          <Text style={styles.prevText}>წინა</Text>
        </Pressable>

        {!isLast ? (
          <Pressable
            style={[styles.nextBtn, !currentSelected && { opacity: 0.65 }]}
            onPress={() => setCurrentIndex((i) => Math.min(totalCount - 1, i + 1))}
          >
            <Text style={styles.nextText}>შემდეგი</Text>
            <ChevronRight size={18} color={colors.white} />
          </Pressable>
        ) : (
          <Pressable
            style={[
              styles.nextBtn,
              { backgroundColor: colors.emerald },
              (answeredCount < totalCount || submitMutation.isPending) && {
                opacity: 0.6,
              },
            ]}
            disabled={answeredCount < totalCount || submitMutation.isPending}
            onPress={() => submitMutation.mutate()}
          >
            {submitMutation.isPending ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <Text style={styles.nextText}>
                შემოწმება ({answeredCount}/{totalCount})
              </Text>
            )}
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  stepperCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  counterPill: {
    backgroundColor: colors.violetLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  counterText: { fontSize: 11.5, fontWeight: '800', color: colors.violet },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: colors.mutedBg,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.violet,
    borderRadius: 99,
  },
  dotsRow: { gap: 6 },
  dotBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: colors.mutedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotAnswered: { backgroundColor: colors.emerald },
  dotActive: { backgroundColor: colors.violet },
  dotText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  qCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  qIndexLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.violet,
    textTransform: 'uppercase',
  },
  qTitle: { fontSize: 15.5, fontWeight: '700', color: colors.textPrimary, lineHeight: 22 },
  optionsList: { gap: 9 },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1.3,
    borderColor: colors.border,
  },
  optSelected: {
    borderColor: colors.violet,
    backgroundColor: colors.violetLight,
  },
  optCorrect: {
    borderColor: colors.emerald,
    backgroundColor: colors.emeraldBg,
  },
  optWrong: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBg,
  },
  letterBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.mutedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: { fontSize: 12, fontWeight: '800', color: colors.textSecondary },
  optText: { flex: 1, fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  explanation: {
    fontSize: 12.5,
    color: colors.textSecondary,
    backgroundColor: colors.mutedBg,
    padding: 10,
    borderRadius: 10,
  },
  navRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prevText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.violet,
  },
  nextText: { fontSize: 14.5, fontWeight: '800', color: colors.white },
  resultCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  resultScore: { fontSize: 24, fontWeight: '800' },
  resultMsg: { fontSize: 13.5, color: colors.textPrimary, textAlign: 'center' },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    marginTop: 4,
  },
  retryText: { fontSize: 13, fontWeight: '700', color: colors.violet },
});
