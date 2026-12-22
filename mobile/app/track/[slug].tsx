import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, Compass, Play } from 'lucide-react-native';

import { api } from '@/src/api';
import { useTheme } from '@/src/context/ThemeContext';
import type { ThemePalette } from '@/src/theme/colors';

export default function TrackDetailScreen() {
  const { slug, title } = useLocalSearchParams<{ slug: string; title?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette: colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const trackQuery = useQuery({
    queryKey: ['career-track', slug],
    queryFn: () => api.tracks.getBySlug(slug),
    enabled: Boolean(slug),
  });

  const startMutation = useMutation({
    mutationFn: () => api.tracks.start(trackQuery.data!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career-track', slug] });
      queryClient.invalidateQueries({ queryKey: ['career-tracks'] });
      appAlert('წარმატება', 'კარიერული ტრეკი გააქტიურდა!');
    },
    onError: (err) => {
      appAlert(
        'შეცდომა',
        err instanceof Error ? err.message : 'ტრეკის დაწყება ვერ მოხერხდა.'
      );
    },
  });

  const track = trackQuery.data;

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: track?.title || title || 'კარიერული ტრეკი' }} />
      {trackQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.violet} />
        </View>
      ) : trackQuery.isError || !track ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>
            {(trackQuery.error as Error)?.message || 'ტრეკი ვერ ჩაიტვირთა.'}
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          <LinearGradient
            colors={['#0B0719', '#1D1044', '#3E1599']}
            style={styles.hero}
          >
            <View style={styles.rolePill}>
              <Compass size={13} color="#6FFBBE" />
              <Text style={styles.roleText}>{track.targetRole || track.level}</Text>
            </View>
            <Text style={styles.title}>{track.title}</Text>
            {track.subtitle ? <Text style={styles.subtitle}>{track.subtitle}</Text> : null}
            <Text style={styles.meta}>
              {track.coursesCount} კურსი • {track.estimatedHours} სთ • პროგრესი:{' '}
              {track.progressPercentage}%
            </Text>

            {!track.isEnrolled && (
              <Pressable
                style={styles.startBtn}
                onPress={() => startMutation.mutate()}
                disabled={startMutation.isPending}
              >
                {startMutation.isPending ? (
                  <ActivityIndicator color={colors.obsidian} />
                ) : (
                  <Text style={styles.startBtnText}>ტრეკის დაწყება</Text>
                )}
              </Pressable>
            )}
          </LinearGradient>

          <Text style={styles.sectionTitle}>სასწავლო ეტაპები</Text>
          {(track.steps || []).map((step) => (
            <Pressable
              key={step.courseId}
              style={styles.stepCard}
              onPress={() =>
                router.push({
                  pathname: step.hasAccess ? '/player/[courseId]' : '/course/[id]',
                  params: step.hasAccess
                    ? { courseId: step.courseId, title: step.title }
                    : { id: step.courseId, title: step.title },
                } as never)
              }
            >
              <View
                style={[
                  styles.stepNum,
                  step.isCompleted && { backgroundColor: colors.emeraldBg },
                ]}
              >
                {step.isCompleted ? (
                  <CheckCircle2 size={18} color={colors.emerald} />
                ) : (
                  <Text style={styles.stepNumText}>{step.stepOrder}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                <View style={styles.stepMetaRow}>
                  <Clock size={11} color={colors.textMuted} />
                  <Text style={styles.stepMeta}>
                    {step.totalDurationMinutes} წთ • {step.progressPercentage}%
                  </Text>
                </View>
              </View>
              <Play size={16} color={colors.violet} />
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: ThemePalette) =>
  StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  errorText: { color: colors.danger, fontSize: 14 },
  scroll: { padding: 16, gap: 12, paddingBottom: 32 },
  hero: { borderRadius: 24, padding: 20, gap: 8 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: { color: '#6FFBBE', fontSize: 11, fontWeight: '800' },
  title: { color: colors.white, fontSize: 21, fontWeight: '800', lineHeight: 27 },
  subtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13.5, lineHeight: 19 },
  meta: { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 4 },
  startBtn: {
    backgroundColor: '#6FFBBE',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  startBtnText: { color: colors.obsidian, fontWeight: '800', fontSize: 14 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 6,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepNum: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 14, fontWeight: '800', color: colors.violet },
  stepTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  stepMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  stepMeta: { fontSize: 11.5, color: colors.textMuted },
});
