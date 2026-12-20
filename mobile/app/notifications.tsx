import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useTheme } from '@/src/context/ThemeContext';
import type { NotificationItem } from '@/src/types/api';

function formatDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ka-GE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { palette } = useTheme();

  const listQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.notifications.list(40),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.notifications.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.notifications.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const items = listQuery.data?.items || [];
  const unreadCount = listQuery.data?.unreadCount ?? 0;

  const handlePress = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    if (item.courseId) {
      router.push({
        pathname: '/player/[courseId]',
        params: { courseId: item.courseId },
      } as never);
      return;
    }
    if (item.targetPage === 'achievements') {
      router.push('/achievements' as never);
    } else if (item.targetPage === 'certificates') {
      router.push('/certificates' as never);
    }
  };

  const renderItem = ({ item }: { item: NotificationItem }) => (
    <Pressable
      onPress={() => handlePress(item)}
      style={[
        styles.card,
        {
          backgroundColor: item.isRead ? palette.card : palette.violetLight,
          borderColor: item.isRead ? palette.border : palette.violet,
        },
      ]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: item.isRead ? palette.mutedBg : palette.violet },
        ]}
      >
        <Bell size={16} color={item.isRead ? palette.textSecondary : palette.white} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.topRow}>
          <Text
            style={[styles.title, { color: palette.textPrimary }]}
            numberOfLines={2}
          >
            {item.title}
          </Text>
          {!item.isRead && (
            <View style={[styles.unreadDot, { backgroundColor: palette.violet }]} />
          )}
        </View>
        <Text style={[styles.message, { color: palette.textSecondary }]}>
          {item.message}
        </Text>
        <Text style={[styles.date, { color: palette.textMuted }]}>
          {formatDate(item.createdAt)}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: palette.surface }]}>
      {unreadCount > 0 && (
        <View
          style={[
            styles.toolbar,
            { backgroundColor: palette.card, borderBottomColor: palette.border },
          ]}
        >
          <Text style={[styles.toolbarText, { color: palette.textSecondary }]}>
            წაუკითხავი: {unreadCount}
          </Text>
          <Pressable
            style={[styles.markAllBtn, { backgroundColor: palette.violetLight }]}
            onPress={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            <CheckCheck size={14} color={palette.violet} />
            <Text style={[styles.markAllText, { color: palette.violet }]}>
              ყველას წაკითხვა
            </Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={listQuery.isRefetching}
            onRefresh={() => {
              listQuery.refetch();
            }}
            tintColor={palette.violet}
          />
        }
        ListEmptyComponent={
          listQuery.isLoading ? (
            <ActivityIndicator
              size="large"
              color={palette.violet}
              style={{ marginTop: 48 }}
            />
          ) : (
            <View style={styles.emptyBox}>
              <UnarFox
                mood="empty"
                size={100}
                message="შეტყობინებები ჯერ არ გაქვს. სიახლეები და მიღწევები აქ გამოჩნდება!"
              />
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  toolbarText: { fontSize: 13, fontWeight: '700' },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  markAllText: { fontSize: 12, fontWeight: '800' },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { flex: 1, fontSize: 14, fontWeight: '800' },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  message: { fontSize: 13, lineHeight: 19 },
  date: { fontSize: 11, marginTop: 2 },
  emptyBox: { paddingVertical: 56, alignItems: 'center' },
});
