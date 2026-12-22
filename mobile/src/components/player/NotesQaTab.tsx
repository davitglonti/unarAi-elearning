import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  Plus,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';

function formatTimestamp(sec?: number | null): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface NotesQaTabProps {
  lessonId: string;
  courseId: string;
  currentTimestampSeconds: number;
  initialRating?: number | null;
}

export function NotesQaTab({
  lessonId,
  courseId,
  currentTimestampSeconds,
  initialRating,
}: NotesQaTabProps) {
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [subTab, setSubTab] = useState<'notes' | 'qa'>('notes');
  const [noteInput, setNoteInput] = useState('');
  const [qaInput, setQaInput] = useState('');
  const [selectedRating, setSelectedRating] = useState<number>(initialRating || 0);

  const notesQuery = useQuery({
    queryKey: ['lesson-notes', lessonId],
    queryFn: () => api.learning.getLessonNotes(lessonId),
    enabled: Boolean(lessonId),
  });

  const qaQuery = useQuery({
    queryKey: ['lesson-questions', lessonId],
    queryFn: () => api.learning.getLessonQuestions(lessonId),
    enabled: Boolean(lessonId),
  });

  const addNoteMutation = useMutation({
    mutationFn: (content: string) =>
      api.learning.addLessonNote(lessonId, currentTimestampSeconds, content),
    onSuccess: () => {
      setNoteInput('');
      queryClient.invalidateQueries({ queryKey: ['lesson-notes', lessonId] });
    },
    onError: (err) =>
      appAlert('შეცდომა', err instanceof Error ? err.message : 'ჩანაწერი ვერ შეინახა.'),
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: string) => api.learning.deleteLessonNote(lessonId, noteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lesson-notes', lessonId] });
    },
  });

  const addQaMutation = useMutation({
    mutationFn: (content: string) =>
      api.learning.addLessonQuestion(lessonId, content, currentTimestampSeconds),
    onSuccess: () => {
      setQaInput('');
      queryClient.invalidateQueries({ queryKey: ['lesson-questions', lessonId] });
    },
    onError: (err) =>
      appAlert('შეცდომა', err instanceof Error ? err.message : 'კითხვა ვერ გაიგზავნა.'),
  });

  const rateMutation = useMutation({
    mutationFn: (rating: number) => api.learning.rateLesson(lessonId, rating),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-learn', courseId] });
    },
  });

  const handleRate = (star: number) => {
    setSelectedRating(star);
    rateMutation.mutate(star);
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      {/* Lesson Star Rating Card */}
      <View style={styles.ratingCard}>
        <Text style={styles.ratingTitle}>შეაფასე ეს გაკვეთილი</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Pressable key={star} onPress={() => handleRate(star)} hitSlop={6}>
              <Star
                size={24}
                color={star <= selectedRating ? colors.amber : colors.border}
                fill={star <= selectedRating ? colors.amber : 'transparent'}
              />
            </Pressable>
          ))}
        </View>
      </View>

      {/* Sub-tab switch */}
      <View style={styles.switchRow}>
        <Pressable
          style={[styles.switchBtn, subTab === 'notes' && styles.switchBtnActive]}
          onPress={() => setSubTab('notes')}
        >
          <StickyNote
            size={14}
            color={subTab === 'notes' ? colors.violet : colors.textSecondary}
          />
          <Text
            style={[styles.switchText, subTab === 'notes' && styles.switchTextActive]}
          >
            ჩანაწერები ({notesQuery.data?.length || 0})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.switchBtn, subTab === 'qa' && styles.switchBtnActive]}
          onPress={() => setSubTab('qa')}
        >
          <MessageSquare
            size={14}
            color={subTab === 'qa' ? colors.violet : colors.textSecondary}
          />
          <Text
            style={[styles.switchText, subTab === 'qa' && styles.switchTextActive]}
          >
            Q&A ({qaQuery.data?.length || 0})
          </Text>
        </Pressable>
      </View>

      {subTab === 'notes' ? (
        <View style={{ gap: 10 }}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder={`ჩანაწერი (${formatTimestamp(currentTimestampSeconds)})...`}
              placeholderTextColor={colors.textMuted}
            />
            <Pressable
              style={styles.addBtn}
              disabled={!noteInput.trim() || addNoteMutation.isPending}
              onPress={() => addNoteMutation.mutate(noteInput.trim())}
            >
              {addNoteMutation.isPending ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <Plus size={18} color={colors.white} />
              )}
            </Pressable>
          </View>

          {(notesQuery.data || []).length === 0 ? (
            <Text style={styles.empty}>ჩანაწერები ჯერ არ გაქვს.</Text>
          ) : (
            (notesQuery.data || []).map((n) => (
              <View key={n.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <View style={styles.timeBadge}>
                    <Text style={styles.timeBadgeText}>
                      {formatTimestamp(n.videoTimestampSeconds)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => deleteNoteMutation.mutate(n.id)}
                    hitSlop={8}
                  >
                    <Trash2 size={15} color={colors.textMuted} />
                  </Pressable>
                </View>
                <Text style={styles.itemText}>{n.content}</Text>
              </View>
            ))
          )}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={qaInput}
              onChangeText={setQaInput}
              placeholder="დასვი შეკითხვა ინსტრუქტორთან..."
              placeholderTextColor={colors.textMuted}
            />
            <Pressable
              style={styles.addBtn}
              disabled={!qaInput.trim() || addQaMutation.isPending}
              onPress={() => addQaMutation.mutate(qaInput.trim())}
            >
              {addQaMutation.isPending ? (
                <ActivityIndicator color={colors.white} size="small" />
              ) : (
                <Plus size={18} color={colors.white} />
              )}
            </Pressable>
          </View>

          {(qaQuery.data || []).length === 0 ? (
            <Text style={styles.empty}>კითხვები ჯერ არ არის დასმული.</Text>
          ) : (
            (qaQuery.data || []).map((q) => (
              <View key={q.id} style={styles.itemCard}>
                <View style={styles.itemTop}>
                  <Text style={styles.authorName}>
                    {q.userName || q.authorName || 'სტუდენტი'}
                  </Text>
                  {q.videoTimestampSeconds !== null &&
                  q.videoTimestampSeconds !== undefined ? (
                    <View style={styles.timeBadge}>
                      <Text style={styles.timeBadgeText}>
                        {formatTimestamp(q.videoTimestampSeconds)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.itemText}>{q.content}</Text>
                {(q.replies || []).map((r) => (
                  <View key={r.id} style={styles.replyBox}>
                    <Text style={styles.replyAuthor}>
                      {r.userName || r.authorName || 'ინსტრუქტორი'}
                    </Text>
                    <Text style={styles.replyText}>{r.content}</Text>
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 32 },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ratingTitle: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  starsRow: { flexDirection: 'row', gap: 6 },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: colors.mutedBg,
    borderRadius: 12,
    padding: 4,
  },
  switchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  switchBtnActive: { backgroundColor: colors.card },
  switchText: { fontSize: 12.5, fontWeight: '600', color: colors.textSecondary },
  switchTextActive: { color: colors.violet, fontWeight: '700' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 16,
  },
  itemCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeBadge: {
    backgroundColor: colors.violetLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  timeBadgeText: { fontSize: 11, fontWeight: '700', color: colors.violet },
  authorName: { fontSize: 12.5, fontWeight: '700', color: colors.textPrimary },
  itemText: { fontSize: 13.5, color: colors.textPrimary, lineHeight: 20 },
  replyBox: {
    backgroundColor: colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: colors.violet,
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  replyAuthor: { fontSize: 11.5, fontWeight: '700', color: colors.violet },
  replyText: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2 },
});
