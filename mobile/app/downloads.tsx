import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Clock,
  Download,
  HardDrive,
  Play,
  Trash2,
  WifiOff,
} from 'lucide-react-native';

import { UnarFox } from '@/src/components/UnarFox';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';
import { formatBytes } from '@/src/services/offlineDownloads';
import { colors } from '@/src/theme/colors';

export default function DownloadsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const { downloads, totalBytes, removeDownload, clearAllDownloads } = useDownloads();

  const handleRemoveOne = (lessonId: string, lessonTitle: string, sizeBytes: number) => {
    Alert.alert(
      'ვიდეოს წაშლა',
      `წავშალოთ „${lessonTitle}“ (${formatBytes(sizeBytes)}) ოფლაინ მეხსიერებიდან?`,
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'წაშლა',
          style: 'destructive',
          onPress: () => {
            removeDownload(lessonId).catch(() => {});
          },
        },
      ]
    );
  };

  const handleClearAll = () => {
    if (!downloads.length) return;
    Alert.alert(
      'ყველა ჩამოტვირთვის წაშლა',
      `წავშალოთ ყველა ჩამოტვირთული ვიდეო (${downloads.length} ლექცია, ${formatBytes(totalBytes)})?`,
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'ყველას წაშლა',
          style: 'destructive',
          onPress: () => {
            clearAllDownloads().catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.surface }]}
      contentContainerStyle={styles.content}
    >
      {/* Storage Summary Banner */}
      <LinearGradient
        colors={['#0B0719', '#1D0F42', '#3B178A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.heroIcon}>
            <HardDrive size={22} color="#6FFBBE" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>ოფლაინ ბიბლიოთეკა</Text>
            <Text style={styles.heroSub}>
              ვიდეოები ინახება მხოლოდ აპლიკაციის დაცულ მეხსიერებაში
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Download size={14} color="#6FFBBE" />
            <Text style={styles.statText}>{downloads.length} ვიდეო</Text>
          </View>
          <View style={styles.statPill}>
            <WifiOff size={14} color="#C4B5FD" />
            <Text style={styles.statText}>{formatBytes(totalBytes)}</Text>
          </View>

          {downloads.length > 0 && (
            <Pressable style={styles.clearBtn} onPress={handleClearAll}>
              <Trash2 size={13} color="#FCA5A5" />
              <Text style={styles.clearBtnText}>გასუფთავება</Text>
            </Pressable>
          )}
        </View>
      </LinearGradient>

      {downloads.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <UnarFox
            mood="empty"
            size={112}
            message="ჩამოტვირთული ვიდეოები ჯერ არ გაქვს. გახსენი ნებისმიერი კურსის პლეერი და დააჭირე ჩამოტვირთვის ღილაკს ოფლაინ ყურებისთვის."
          />
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {downloads.map((item) => (
            <Pressable
              key={item.lessonId}
              style={({ pressed }) => [
                styles.itemCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                },
                pressed && { opacity: 0.9 },
              ]}
              onPress={() =>
                router.push({
                  pathname: '/player/[courseId]',
                  params: {
                    courseId: item.courseId,
                    title: item.courseTitle,
                    lessonId: item.lessonId,
                  },
                } as never)
              }
            >
              <View
                style={[styles.playBadge, { backgroundColor: palette.violetLight }]}
              >
                <Play size={16} color={palette.violet} fill={palette.violet} />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={[styles.courseLabel, { color: palette.violet }]}
                  numberOfLines={1}
                >
                  {item.courseTitle}
                </Text>
                <Text
                  style={[styles.lessonTitle, { color: palette.textPrimary }]}
                  numberOfLines={2}
                >
                  {item.lessonTitle}
                </Text>
                <View style={styles.metaRow}>
                  <Clock size={11} color={palette.textMuted} />
                  <Text style={[styles.metaText, { color: palette.textMuted }]}>
                    {item.durationMinutes > 0 ? `${item.durationMinutes} წთ • ` : ''}
                    {formatBytes(item.sizeBytes)}
                  </Text>
                </View>
              </View>

              <Pressable
                style={[styles.deleteBtn, { backgroundColor: palette.dangerBg }]}
                onPress={(e) => {
                  e.stopPropagation();
                  handleRemoveOne(item.lessonId, item.lessonTitle, item.sizeBytes);
                }}
                hitSlop={8}
              >
                <Trash2 size={16} color={palette.danger} />
              </Pressable>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, gap: 14, paddingBottom: 112 },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(111, 251, 190, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(111, 251, 190, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  heroSub: { color: '#CBD5E1', fontSize: 12, marginTop: 2, lineHeight: 17 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  clearBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  clearBtnText: { color: '#FCA5A5', fontSize: 11.5, fontWeight: '700' },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
  },
  playBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseLabel: { fontSize: 11, fontWeight: '800', marginBottom: 2 },
  lessonTitle: { fontSize: 14, fontWeight: '700', lineHeight: 19 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  metaText: { fontSize: 11.5, fontWeight: '600' },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
