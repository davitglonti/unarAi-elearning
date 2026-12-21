import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Code2,
  Layers,
  Lightbulb,
  RotateCw,
  Sparkles,
  XCircle,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';
import type {
  FlashcardItem,
  LessonAiAnalysis,
  LessonCheatSheet,
  LessonStudyMaterials,
} from '@/src/types/api';

interface StudyMaterialsTabProps {
  lessonId: string;
  contentText?: string | null;
}

export function StudyMaterialsTab({
  lessonId,
  contentText,
}: StudyMaterialsTabProps) {
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});

  const bundleQuery = useQuery({
    queryKey: ['lesson-ai-bundle', lessonId],
    queryFn: async () => {
      const [analysisRes, studyRes, cheatRes, cardsRes] = await Promise.allSettled([
        api.ai.getLessonAnalysis(lessonId),
        api.ai.getLessonStudyMaterials(lessonId),
        api.ai.getLessonCheatSheet(lessonId),
        api.ai.getLessonFlashcards(lessonId),
      ]);

      const analysis: LessonAiAnalysis | null =
        analysisRes.status === 'fulfilled' ? analysisRes.value : null;
      const studyMaterials: LessonStudyMaterials | null =
        (studyRes.status === 'fulfilled' ? studyRes.value : null) ||
        analysis?.studyMaterials ||
        null;
      const cheatSheet: LessonCheatSheet | null =
        (cheatRes.status === 'fulfilled' ? cheatRes.value : null) ||
        analysis?.cheatSheet ||
        null;
      const flashcards: FlashcardItem[] =
        cardsRes.status === 'fulfilled' && Array.isArray(cardsRes.value)
          ? cardsRes.value
          : [];

      return { analysis, studyMaterials, cheatSheet, flashcards };
    },
    enabled: Boolean(lessonId),
    retry: 0,
  });

  const generateCardsMutation = useMutation({
    mutationFn: () => api.ai.generateLessonFlashcards(lessonId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-ai-bundle', lessonId] });
    },
  });

  if (bundleQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.violet} />
        <Text style={styles.loadingText}>იტვირთება AI მასალები და მაგალითები...</Text>
      </View>
    );
  }

  const { analysis, studyMaterials, cheatSheet, flashcards } = bundleQuery.data || {
    analysis: null,
    studyMaterials: null,
    cheatSheet: null,
    flashcards: [],
  };

  const examples = studyMaterials?.examples || [];
  const pitfalls = studyMaterials?.commonPitfalls || [];
  const keyTerms = studyMaterials?.keyTerms || [];
  const keyItems = cheatSheet?.keyItems || [];
  const quickRules = cheatSheet?.quickRules || [];
  const timestamps = analysis?.keyTimestamps || [];

  const hasAnything = Boolean(
    contentText ||
      analysis?.summary ||
      analysis?.topicsAndKeyPoints ||
      analysis?.practiceConcept ||
      examples.length ||
      pitfalls.length ||
      keyTerms.length ||
      keyItems.length ||
      quickRules.length ||
      timestamps.length ||
      flashcards.length
  );

  if (!hasAnything) {
    return (
      <View style={styles.center}>
        <UnarFox
          mood="mentor"
          size={64}
          message="ამ გაკვეთილისთვის AI კონსპექტი და მაგალითები ჯერ არ არის დაგენერირებული."
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {/* 1. Lesson Summary / Content Text */}
      {(analysis?.summary || contentText) && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Sparkles size={17} color={colors.violet} />
            <Text style={styles.cardTitle}>ლექციის შეჯამება</Text>
          </View>
          <Text style={styles.bodyText}>{analysis?.summary || contentText}</Text>
          {analysis?.topicsAndKeyPoints ? (
            <View style={styles.subBox}>
              <Text style={styles.subBoxLabel}>მთავარი თემები</Text>
              <Text style={styles.bodyText}>{analysis.topicsAndKeyPoints}</Text>
            </View>
          ) : null}
          {analysis?.practiceConcept ? (
            <View style={styles.subBox}>
              <Text style={styles.subBoxLabel}>პრაქტიკული გამოყენება</Text>
              <Text style={styles.bodyText}>{analysis.practiceConcept}</Text>
            </View>
          ) : null}
        </View>
      )}

      {/* 2. Practical Examples (Code / Comparison / Steps / Case) */}
      {examples.length > 0 && (
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <Code2 size={17} color={colors.violet} />
            <Text style={styles.sectionTitle}>
              პრაქტიკული მაგალითები ({examples.length})
            </Text>
          </View>
          {examples.map((ex, idx) => (
            <View key={idx} style={styles.card}>
              <View style={styles.exampleTop}>
                <Text style={styles.exampleTitle}>{ex.title}</Text>
                {ex.kind ? (
                  <View style={styles.kindPill}>
                    <Text style={styles.kindText}>{ex.kind}</Text>
                  </View>
                ) : null}
              </View>

              {ex.summary ? <Text style={styles.bodyText}>{ex.summary}</Text> : null}

              {ex.codeSnippet ? (
                <View style={styles.codeBlock}>
                  {ex.codeLanguage ? (
                    <Text style={styles.codeLang}>{ex.codeLanguage}</Text>
                  ) : null}
                  <Text style={styles.codeText}>{ex.codeSnippet}</Text>
                </View>
              ) : null}

              {(ex.badExample || ex.goodExample) && (
                <View style={styles.compareWrap}>
                  {ex.badExample ? (
                    <View style={styles.badBox}>
                      <View style={styles.compareHeader}>
                        <XCircle size={14} color={colors.danger} />
                        <Text style={[styles.compareLabel, { color: colors.danger }]}>
                          არასწორი
                        </Text>
                      </View>
                      <Text style={styles.compareText}>{ex.badExample}</Text>
                    </View>
                  ) : null}
                  {ex.goodExample ? (
                    <View style={styles.goodBox}>
                      <View style={styles.compareHeader}>
                        <CheckCircle2 size={14} color={colors.emerald} />
                        <Text style={[styles.compareLabel, { color: colors.emerald }]}>
                          სწორი
                        </Text>
                      </View>
                      <Text style={styles.compareText}>{ex.goodExample}</Text>
                    </View>
                  ) : null}
                </View>
              )}

              {ex.steps && ex.steps.length > 0 && (
                <View style={{ gap: 6 }}>
                  {ex.steps.map((step, sIdx) => (
                    <View key={sIdx} style={styles.stepRow}>
                      <View style={styles.stepNum}>
                        <Text style={styles.stepNumText}>{sIdx + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              )}

              {ex.answerOrResult ? (
                <View style={styles.resultBox}>
                  <Text style={styles.resultLabel}>შედეგი</Text>
                  <Text style={styles.bodyText}>{ex.answerOrResult}</Text>
                </View>
              ) : null}

              {ex.explanation ? (
                <Text style={styles.explanationText}>{ex.explanation}</Text>
              ) : null}
            </View>
          ))}
        </View>
      )}

      {/* 3. Cheat-Sheet (Key Items & Quick Rules) */}
      {(keyItems.length > 0 || quickRules.length > 0) && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <BookOpenCheck size={17} color={colors.violet} />
            <Text style={styles.cardTitle}>
              {cheatSheet?.title || 'AI Cheat-Sheet / კონსპექტი'}
            </Text>
          </View>
          {keyItems.map((item, idx) => (
            <View key={idx} style={styles.cheatItem}>
              <Text style={styles.cheatLabel}>{item.label}</Text>
              <Text style={styles.bodyText}>{item.description}</Text>
            </View>
          ))}
          {quickRules.length > 0 && (
            <View style={styles.subBox}>
              <Text style={styles.subBoxLabel}>სწრაფი წესები</Text>
              {quickRules.map((rule, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{rule}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* 4. Common Pitfalls */}
      {pitfalls.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <AlertTriangle size={17} color={colors.amber} />
            <Text style={styles.cardTitle}>ხშირი შეცდომები ({pitfalls.length})</Text>
          </View>
          {pitfalls.map((p, idx) => (
            <View key={idx} style={styles.pitfallBox}>
              <Text style={styles.pitfallMistake}>✕ {p.mistake}</Text>
              <Text style={styles.pitfallFix}>✓ {p.fix}</Text>
            </View>
          ))}
        </View>
      )}

      {/* 5. Key Terms */}
      {keyTerms.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <BookOpen size={17} color={colors.violet} />
            <Text style={styles.cardTitle}>მთავარი ტერმინები ({keyTerms.length})</Text>
          </View>
          {keyTerms.map((t, idx) => (
            <View key={idx} style={styles.termRow}>
              <Text style={styles.termTitle}>{t.term}</Text>
              <Text style={styles.bodyText}>{t.explanation}</Text>
            </View>
          ))}
        </View>
      )}

      {/* 6. Key Video Timestamps */}
      {timestamps.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Clock size={17} color={colors.violet} />
            <Text style={styles.cardTitle}>მნიშვნელოვანი მომენტები</Text>
          </View>
          {timestamps.map((ts, idx) => (
            <View key={idx} style={styles.tsRow}>
              <View style={styles.tsBadge}>
                <Text style={styles.tsBadgeText}>{ts.timestamp}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tsTitle}>{ts.title}</Text>
                {ts.note ? <Text style={styles.tsNote}>{ts.note}</Text> : null}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* 7. Interactive Flashcards */}
      <View style={styles.sectionGroup}>
        <View style={styles.sectionHeader}>
          <Layers size={17} color={colors.violet} />
          <Text style={styles.sectionTitle}>
            Flashcards {flashcards.length > 0 ? `(${flashcards.length})` : ''}
          </Text>
        </View>
        {flashcards.length === 0 ? (
          <Pressable
            style={styles.genBtn}
            onPress={() => generateCardsMutation.mutate()}
            disabled={generateCardsMutation.isPending}
          >
            {generateCardsMutation.isPending ? (
              <ActivityIndicator color={colors.violet} size="small" />
            ) : (
              <>
                <Lightbulb size={16} color={colors.violet} />
                <Text style={styles.genBtnText}>
                  AI Flashcards-ის დაგენერირება
                </Text>
              </>
            )}
          </Pressable>
        ) : (
          flashcards.map((fc, idx) => {
            const isFlipped = Boolean(flipped[idx]);
            const front = fc.front || fc.question || '';
            const back = fc.back || fc.answer || '';
            return (
              <Pressable
                key={fc.id || idx}
                style={[styles.flashCard, isFlipped && styles.flashCardFlipped]}
                onPress={() =>
                  setFlipped((prev) => ({ ...prev, [idx]: !prev[idx] }))
                }
              >
                <View style={styles.flashTop}>
                  <Text
                    style={[
                      styles.flashLabel,
                      isFlipped && { color: colors.emerald },
                    ]}
                  >
                    {isFlipped ? 'პასუხი' : `ბარათი #${idx + 1} • დააჭირე`}
                  </Text>
                  <RotateCw
                    size={14}
                    color={isFlipped ? colors.emerald : colors.violet}
                  />
                </View>
                <Text style={styles.flashText}>{isFlipped ? back : front}</Text>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  loadingText: { fontSize: 13, color: colors.textSecondary },
  scroll: { padding: 14, gap: 14, paddingBottom: 36 },
  sectionGroup: { gap: 10 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  bodyText: { fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 },
  subBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 11,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  subBoxLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.violet,
    textTransform: 'uppercase',
  },
  exampleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  exampleTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  kindPill: {
    backgroundColor: colors.violetLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  kindText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.violet,
    textTransform: 'uppercase',
  },
  codeBlock: {
    backgroundColor: colors.obsidian,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  codeLang: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A78BFA',
    textTransform: 'uppercase',
  },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#F4F4F6',
    lineHeight: 18,
  },
  compareWrap: { gap: 8 },
  badBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 12,
    padding: 11,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.2)',
  },
  goodBox: {
    backgroundColor: colors.emeraldBg,
    borderRadius: 12,
    padding: 11,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.25)',
  },
  compareHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  compareLabel: { fontSize: 11.5, fontWeight: '800' },
  compareText: { fontSize: 13, color: colors.textPrimary, lineHeight: 19 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: colors.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 11.5, fontWeight: '800', color: colors.violet },
  stepText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 19 },
  resultBox: {
    backgroundColor: colors.emeraldBg,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  resultLabel: { fontSize: 11, fontWeight: '800', color: colors.emerald },
  explanationText: { fontSize: 12.5, color: colors.textMuted, lineHeight: 18 },
  cheatItem: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 11,
    gap: 3,
  },
  cheatLabel: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.violet,
    marginTop: 7,
  },
  bulletText: { flex: 1, fontSize: 13, color: colors.textPrimary, lineHeight: 19 },
  pitfallBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 11,
    gap: 5,
    borderLeftWidth: 3,
    borderLeftColor: colors.amber,
  },
  pitfallMistake: { fontSize: 13, fontWeight: '700', color: colors.danger },
  pitfallFix: { fontSize: 13, fontWeight: '600', color: colors.emerald },
  termRow: {
    borderBottomWidth: 1,
    borderBottomColor: colors.mutedBg,
    paddingBottom: 8,
    gap: 3,
  },
  termTitle: { fontSize: 13.5, fontWeight: '800', color: colors.violet },
  tsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  tsBadge: {
    backgroundColor: colors.violetLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  tsBadgeText: { fontSize: 11.5, fontWeight: '800', color: colors.violet },
  tsTitle: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  tsNote: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.violetLight,
    borderWidth: 1,
    borderColor: 'rgba(108,43,255,0.25)',
    paddingVertical: 13,
    borderRadius: 14,
  },
  genBtnText: { fontSize: 13.5, fontWeight: '800', color: colors.violet },
  flashCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(108, 43, 255, 0.25)',
    gap: 8,
  },
  flashCardFlipped: {
    backgroundColor: colors.emeraldBg,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  flashTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flashLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.violet,
    textTransform: 'uppercase',
  },
  flashText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary, lineHeight: 21 },
});
