import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { appAlert } from '@/src/components/AppAlertModal';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2 } from 'lucide-react-native';

import { api } from '@/src/api';
import { UnarFox } from '@/src/components/UnarFox';
import { useAuth } from '@/src/context/AuthContext';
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

async function getClearedBeforeMs(userId?: string): Promise<number> {
  if (!userId) return 0;
  const key = `unarai_notif_cleared_${userId}`;
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(key)
          : null
        : await SecureStore.getItemAsync(key);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}

async function setClearedBeforeMs(userId: string, tsMs: number): Promise<void> {
  const key = `unarai_notif_cleared_${userId}`;
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(tsMs));
      }
      return;
    }
    await SecureStore.setItemAsync(key, String(tsMs));
  } catch {
    // ignore storage errors
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { palette } = useTheme();
  const [clearedBeforeMs, setClearedBeforeState] = useState<number>(0);

  useEffect(() => {
    getClearedBeforeMs(user?.id).then(setClearedBeforeState).catch(() => {});
  }, [user?.id]);

  const listQuery = useQuery({
    queryKey: ['notifications', user?.id],
    queryFn: () => api.notifications.list(40),
    enabled: Boolean(user?.id),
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

  const userCreatedAtMs = useMemo(() => {
    if (!user?.createdAt) return 0;
    const parsed = Date.parse(user.createdAt);
    return Number.isFinite(parsed) ? parsed - 1000 : 0;
  }, [user?.createdAt]);

  const allItems = listQuery.data?.items || [];
  const visibleItems = useMemo(() => {
    const minTs = Math.max(clearedBeforeMs, userCreatedAtMs);
    if (!minTs) return allItems;
    return allItems.filter((item) => {
      const t = item.createdAt ? Date.parse(item.createdAt) : 0;
      if (!Number.isFinite(t) || t === 0) return true;
      if (userCreatedAtMs && t < userCreatedAtMs) return false;
      if (clearedBeforeMs && t <= clearedBeforeMs) return false;
      return true;
    });
  }, [allItems, clearedBeforeMs, userCreatedAtMs]);

  const unreadCount = useMemo(
    () => visibleItems.filter((i) => !i.isRead).length,
    [visibleItems]
  );

  const handleClearAll = () => {
    if (!visibleItems.length) return;
    appAlert(
      'შეტყობინებების გასუფთავება',
      'გავასუფთაოთ ყველა მიმდინარე შეტყობინება?',
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'გასუფთავება',
          style: 'destructive',
          onPress: async () => {
            const latestMs = visibleItems.reduce((max, item) => {
              const t = item.createdAt ? Date.parse(item.createdAt) : 0;
              return Number.isFinite(t) && t > max ? t : max;
            }, Date.now());
            const cutoff = Math.max(latestMs, Date.now());
            setClearedBeforeState(cutoff);
            if (user?.id) {
              await setClearedBeforeMs(user.id, cutoff);
            }
            markAllMutation.mutate();
          },
        },
      ]
    );
  };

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
        data={visibleItems}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.list,
          visibleItems.length > 0 && { paddingBottom: 96 },
        ]}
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
                message="შეტყობინებები სუფთაა. ახალი სიახლეები და მიღწევები აქ გამოჩნდება!"
              />
            </View>
          )
        }
      />

      {/* Bottom Clear All bar */}
      {visibleItems.length > 0 && (
        <View
          style={[
            styles.bottomClearBar,
            {
              backgroundColor: palette.card,
              borderTopColor: palette.border,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <Pressable
            style={[
              styles.clearAllBtn,
              {
                backgroundColor: palette.dangerBg,
                borderColor: 'rgba(220, 38, 38, 0.28)',
              },
            ]}
            onPress={handleClearAll}
            disabled={markAllMutation.isPending}
          >
            <Trash2 size={16} color={palette.danger} />
            <Text style={[styles.clearAllText, { color: palette.danger }]}>
              შეტყობინებების გასუფთავება
            </Text>
          </Pressable>
        </View>
      )}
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
  bottomClearBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  clearAllText: { fontSize: 14, fontWeight: '800' },
});
