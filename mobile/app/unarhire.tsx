import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as WebBrowser from 'expo-web-browser';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ExternalLink,
  FileText,
  Mic,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import type { ThemePalette } from '@/src/theme/colors';

const RUBRIC_ITEMS = [
  { label: 'ტექნიკური სიზუსტე', color: '#8B5CF6' },
  { label: 'არქიტექტურა & ლოგიკა', color: '#06B6D4' },
  { label: 'კომუნიკაციის სიცხადე', color: '#10B981' },
  { label: 'პრაქტიკული გამოცდილება', color: '#F59E0B' },
];

export default function UnarHireScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const interviewsQuery = useQuery({
    queryKey: ['unarhire-my-interviews'],
    queryFn: () => api.unarHire.getMyInterviews(),
    retry: 0,
  });

  const interviews = interviewsQuery.data || [];

  const openStudio = () => {
    playSound('tap');
    WebBrowser.openBrowserAsync('https://unarai.com/unarhire').catch(() => {});
  };

  const shareUnarPass = async (slug?: string | null) => {
    playSound('tap');
    const url = slug
      ? `https://unarai.com/unarpass/${encodeURIComponent(slug)}`
      : 'https://unarai.com/unarhire';
    await Share.share({
      message: `ნახე ჩემი UnarHire / UnarPass შეფასება UnarAi-ზე!\n${url}`,
    }).catch(() => {});
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <ChevronLeft size={20} color={palette.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>UnarHire • კარიერული AI</Text>
        <View style={{ width: 38 }} />
      </View>

      <LinearGradient
        colors={['#0B0719', '#1E1148', '#4C1D95']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.badge}>
          <Sparkles size={12} color="#6FFBBE" />
          <Text style={styles.badgeText}>LIVE ქართული AI გასაუბრება</Text>
        </View>
        <Text style={styles.heroTitle}>მოემზადე რეალური ტექნიკური ინტერვიუსთვის</Text>
        <Text style={styles.heroSub}>
          ატვირთე CV, გაიარე ცოცხალი ხმოვანი გასაუბრება ქართულად და მიიღე
          ვერიფიცირებული UnarPass ბმული დამსაქმებლებისთვის.
        </Text>

        <View style={styles.heroActions}>
          <Pressable style={styles.primaryBtn} onPress={openStudio}>
            <Mic size={16} color="#0B0719" />
            <Text style={styles.primaryBtnText}>სტუდიის გახსნა</Text>
            <ExternalLink size={13} color="#0B0719" />
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={() => shareUnarPass()}>
            <Share2 size={15} color="#FFFFFF" />
            <Text style={styles.secondaryBtnText}>გაზიარება</Text>
          </Pressable>
        </View>
      </LinearGradient>

      {/* 4 Criteria */}
      <Text style={styles.sectionTitle}>შეფასების 4 კრიტერიუმი</Text>
      <View style={styles.rubricGrid}>
        {RUBRIC_ITEMS.map((item) => (
          <View key={item.label} style={styles.rubricCard}>
            <View style={[styles.rubricDot, { backgroundColor: item.color }]} />
            <Text style={styles.rubricLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* Quick Capabilities */}
      <Text style={styles.sectionTitle}>როგორ მუშაობს</Text>
      <View style={styles.stepsCard}>
        <View style={styles.stepRow}>
          <FileText size={16} color="#C4B5FD" />
          <Text style={styles.stepText}>1. CV ანალიზი (PDF / DOCX) და როლის შერჩევა</Text>
        </View>
        <View style={styles.stepRow}>
          <Mic size={16} color="#6FFBBE" />
          <Text style={styles.stepText}>2. ხმოვანი AI გასაუბრება ქართულ ენაზე</Text>
        </View>
        <View style={styles.stepRow}>
          <ShieldCheck size={16} color="#FCD34D" />
          <Text style={styles.stepText}>3. Scorecard და ვერიფიცირებული UnarPass</Text>
        </View>
        <View style={styles.stepRow}>
          <TrendingUp size={16} color="#38BDF8" />
          <Text style={styles.stepText}>4. პარტნიორი კომპანიების ვაკანსიები (Opt-in)</Text>
        </View>
      </View>

      {/* Interview History */}
      <Text style={styles.sectionTitle}>ჩემი გასაუბრებები</Text>
      {interviewsQuery.isLoading ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator color={palette.violet} />
        </View>
      ) : interviews.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>ჯერ არ გაქვს გავლილი გასაუბრება</Text>
          <Text style={styles.emptySub}>
            დაიწყე პირველი საცდელი AI ინტერვიუ და მიიღე შენი UnarPass ქულა.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {interviews.map((item) => (
            <View key={item.id} style={styles.historyCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.historyRole}>
                  {item.roleTitle || item.courseTitle || 'AI გასაუბრება'}
                </Text>
                <Text style={styles.historyMeta}>
                  {item.status || 'დასრულებული'}
                  {typeof item.overallScore === 'number'
                    ? ` · ქულა: ${item.overallScore}/100`
                    : ''}
                </Text>
              </View>
              <Pressable
                style={styles.shareSmallBtn}
                onPress={() => shareUnarPass(item.shareSlug)}
              >
                <Share2 size={14} color={palette.violet} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function createStyles(palette: ThemePalette) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.surface },
    content: {
      paddingHorizontal: 16,
      paddingTop: Platform.OS === 'ios' ? 54 : 38,
      paddingBottom: 40,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: palette.card,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
    },
    topTitle: { color: palette.textPrimary, fontSize: 15, fontWeight: '800' },
    hero: { borderRadius: 22, padding: 20, marginBottom: 20 },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: 'rgba(111,251,190,0.14)',
      marginBottom: 12,
    },
    badgeText: { color: '#6FFBBE', fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
    heroTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', lineHeight: 27, marginBottom: 8 },
    heroSub: { color: '#CBD5E1', fontSize: 13, lineHeight: 19, marginBottom: 16 },
    heroActions: { flexDirection: 'row', gap: 10 },
    primaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: '#C4B5FD',
      paddingVertical: 12,
      borderRadius: 14,
    },
    primaryBtnText: { color: '#0B0719', fontSize: 13, fontWeight: '800' },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      backgroundColor: 'rgba(255,255,255,0.08)',
    },
    secondaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
    sectionTitle: {
      color: palette.textPrimary,
      fontSize: 15,
      fontWeight: '800',
      marginBottom: 10,
      marginTop: 4,
    },
    rubricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 },
    rubricCard: {
      width: '48%',
      backgroundColor: palette.card,
      borderRadius: 14,
      padding: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: palette.border,
    },
    rubricDot: { width: 10, height: 10, borderRadius: 5 },
    rubricLabel: { color: palette.textPrimary, fontSize: 12, fontWeight: '700', flex: 1 },
    stepsCard: {
      backgroundColor: palette.card,
      borderRadius: 16,
      padding: 14,
      gap: 12,
      borderWidth: 1,
      borderColor: palette.border,
      marginBottom: 18,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    stepText: { color: palette.textSecondary, fontSize: 13, fontWeight: '600', flex: 1 },
    emptyCard: {
      backgroundColor: palette.card,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: palette.border,
      alignItems: 'center',
    },
    emptyTitle: { color: palette.textPrimary, fontSize: 14, fontWeight: '800', marginBottom: 4 },
    emptySub: { color: palette.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
    historyCard: {
      backgroundColor: palette.card,
      borderRadius: 14,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: palette.border,
    },
    historyRole: { color: palette.textPrimary, fontSize: 14, fontWeight: '800' },
    historyMeta: { color: palette.textSecondary, fontSize: 12, marginTop: 2 },
    shareSmallBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: palette.violetLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
