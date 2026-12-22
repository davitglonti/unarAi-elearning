import React, { useMemo, useState } from 'react';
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
  BookOpen,
  ChevronDown,
  ChevronUp,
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
import { formatBytes, type DownloadedLesson } from '@/src/services/offlineDownloads';
import { colors } from '@/src/theme/colors';

interface CourseDownloadGroup {
  courseId: string;
  courseTitle: string;
  totalBytes: number;
  totalMinutes: number;
  lessons: DownloadedLesson[];
}

export default function DownloadsScreen() {
  const router = useRouter();
  const { palette } = useTheme();
  const {
    downloads,
    totalBytes,
    removeDownload,
    removeCourseDownloads,
    clearAllDownloads,
  } = useDownloads();

  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

  const courseGroups = useMemo<CourseDownloadGroup[]>(() => {
    const map = new Map<string, CourseDownloadGroup>();
    for (const item of downloads) {
      const existing = map.get(item.courseId);
      if (existing) {
        existing.lessons.push(item);
        existing.totalBytes += item.sizeBytes || 0;
        existing.totalMinutes += item.durationMinutes || 0;
      } else {
        map.set(item.courseId, {
          courseId: item.courseId,
          courseTitle: item.courseTitle || 'კურსი',
          totalBytes: item.sizeBytes || 0,
          totalMinutes: item.durationMinutes || 0,
          lessons: [item],
        });
      }
    }
    return Array.from(map.values());
  }, [downloads]);

  const toggleCourse = (courseId: string) => {
    setExpandedCourses((prev) => ({
      ...prev,
      [courseId]: !(prev[courseId] ?? true),
    }));
  };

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

  const handleRemoveCourse = (group: CourseDownloadGroup) => {
    Alert.alert(
      'კურსის ოფლაინ ვიდეოების წაშლა',
      `წავშალოთ „${group.courseTitle}“-ის ყველა ჩამოტვირთული ვიდეო (${group.lessons.length} ლექცია, ${formatBytes(group.totalBytes)})?`,
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'კურსის წაშლა',
          style: 'destructive',
          onPress: () => {
            removeCourseDownloads(group.courseId).catch(() => {});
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
              ვიდეოები დაჯგუფებულია კურსების მიხედვით აპლიკაციის დაცულ მეხსიერებაში
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <BookOpen size={13} color="#C4B5FD" />
            <Text style={styles.statText}>{courseGroups.length} კურსი</Text>
          </View>
          <View style={styles.statPill}>
            <Download size={13} color="#6FFBBE" />
            <Text style={styles.statText}>{downloads.length} ვიდეო</Text>
          </View>
          <View style={styles.statPill}>
            <WifiOff size={13} color="#C4B5FD" />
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

      {courseGroups.length === 0 ? (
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
        <View style={{ gap: 12 }}>
          {courseGroups.map((group) => {
            const isExpanded = expandedCourses[group.courseId] ?? true;
            return (
              <View
                key={group.courseId}
                style={[
                  styles.courseCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                {/* Course Folder Header */}
                <Pressable
                  style={styles.courseHeader}
                  onPress={() => toggleCourse(group.courseId)}
                >
                  <View
                    style={[
                      styles.courseIconBox,
                      { backgroundColor: palette.violetLight },
                    ]}
                  >
                    <BookOpen size={18} color={palette.violet} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.courseTitle, { color: palette.textPrimary }]}
                      numberOfLines={2}
                    >
                      {group.courseTitle}
                    </Text>
                    <Text style={[styles.courseMeta, { color: palette.textMuted }]}>
                      {group.lessons.length} ვიდეო • {formatBytes(group.totalBytes)}
                      {group.totalMinutes > 0 ? ` • ${group.totalMinutes} წთ` : ''}
                    </Text>
                  </View>

                  <Pressable
                    style={[styles.courseDeleteBtn, { backgroundColor: palette.dangerBg }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleRemoveCourse(group);
                    }}
                    hitSlop={8}
                  >
                    <Trash2 size={15} color={palette.danger} />
                  </Pressable>

                  <View style={styles.chevronBox}>
                    {isExpanded ? (
                      <ChevronUp size={18} color={palette.textSecondary} />
                    ) : (
                      <ChevronDown size={18} color={palette.textSecondary} />
                    )}
                  </View>
                </Pressable>

                {/* Collapsible Lessons Inside This Course */}
                {isExpanded && (
                  <View
                    style={[
                      styles.lessonsWrap,
                      { borderTopColor: palette.border },
                    ]}
                  >
                    {group.lessons.map((item, idx) => (
                      <Pressable
                        key={item.lessonId}
                        style={({ pressed }) => [
                          styles.lessonRow,
                          idx > 0 && {
                            borderTopWidth: 1,
                            borderTopColor: palette.mutedBg,
                          },
                          pressed && { opacity: 0.85 },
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
                          style={[
                            styles.playBadge,
                            { backgroundColor: palette.emeraldBg },
                          ]}
                        >
                          <Play
                            size={14}
                            color={palette.emerald}
                            fill={palette.emerald}
                          />
                        </View>

                        <View style={{ flex: 1 }}>
                          <Text
                            style={[styles.lessonTitle, { color: palette.textPrimary }]}
                            numberOfLines={2}
                          >
                            {item.lessonTitle}
                          </Text>
                          <View style={styles.metaRow}>
                            <Clock size={11} color={palette.textMuted} />
                            <Text style={[styles.metaText, { color: palette.textMuted }]}>
                              {item.durationMinutes > 0
                                ? `${item.durationMinutes} წთ • `
                                : ''}
                              {formatBytes(item.sizeBytes)}
                            </Text>
                          </View>
                        </View>

                        <Pressable
                          style={[
                            styles.lessonDeleteBtn,
                            { backgroundColor: palette.surface },
                          ]}
                          onPress={(e) => {
                            e.stopPropagation();
                            handleRemoveOne(
                              item.lessonId,
                              item.lessonTitle,
                              item.sizeBytes
                            );
                          }}
                          hitSlop={8}
                        >
                          <Trash2 size={14} color={palette.danger} />
                        </Pressable>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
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
    gap: 5,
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
  courseCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 14,
  },
  courseIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseTitle: { fontSize: 14.5, fontWeight: '800', lineHeight: 19 },
  courseMeta: { fontSize: 11.5, fontWeight: '600', marginTop: 3 },
  courseDeleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonsWrap: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  playBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonTitle: { fontSize: 13.5, fontWeight: '700', lineHeight: 18 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  metaText: { fontSize: 11, fontWeight: '600' },
  lessonDeleteBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
