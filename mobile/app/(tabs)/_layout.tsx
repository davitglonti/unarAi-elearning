import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Bell, BookOpen, Compass, Home } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { BrandLogo } from '@/src/components/BrandLogo';
import { UnarAvatarFrame } from '@/src/components/UnarAvatarFrame';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';

const VISIBLE_TABS = new Set(['index', 'explore', 'my-courses']);

function HeaderRightActions() {
  const router = useRouter();
  const { user } = useAuth();
  const { isDark, palette } = useTheme();

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread', user?.id],
    queryFn: () => api.notifications.getUnreadCount(),
    enabled: Boolean(user?.id),
    refetchInterval: 60_000,
  });

  const level = statsQuery.data?.levelNumber ?? 1;
  const isPro = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);
  const avatarUri = resolveBackendUrl(user?.avatarUrl);
  const unreadCount = unreadQuery.data ?? 0;

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={() => {
          playSound('tap');
          router.push('/notifications' as never);
        }}
        style={[
          styles.bellBtn,
          { backgroundColor: palette.mutedBg, borderColor: palette.border },
        ]}
        hitSlop={8}
      >
        <Bell size={18} color={palette.textPrimary} />
        {unreadCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>

      <Pressable
        accessibilityLabel="პროფილი და პარამეტრები"
        onPress={() => {
          playSound('tap');
          router.push('/profile' as never);
        }}
        style={{ paddingVertical: 4 }}
        hitSlop={8}
      >
        <UnarAvatarFrame
          level={level}
          size={36}
          src={avatarUri}
          name={user?.fullName}
          isPro={isPro}
          dark={isDark}
          showBadge
        />
      </Pressable>
    </View>
  );
}

interface CustomTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string; params?: object }[];
  };
  descriptors: Record<string, { options: { title?: string } }>;
  navigation: {
    emit: (event: {
      type: string;
      target?: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented?: boolean };
    navigate: (name: string, params?: object) => void;
  };
}

function FloatingPillTabBar({ state, descriptors, navigation }: CustomTabBarProps) {
  const router = useRouter();
  const { isDark, palette } = useTheme();
  const insets = useSafeAreaInsets();
  const dockBottom = Math.max(insets.bottom, 12) + 8;

  const routes = state.routes.filter((r) => VISIBLE_TABS.has(r.name));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockWrapper, { bottom: dockBottom }]}
    >
      <View
        style={[
          styles.dockPill,
          {
            backgroundColor: isDark
              ? 'rgba(20, 15, 38, 0.96)'
              : 'rgba(255, 255, 255, 0.96)',
            borderColor: isDark
              ? 'rgba(168, 85, 247, 0.28)'
              : 'rgba(108, 43, 255, 0.14)',
          },
        ]}
      >
        {routes.map((route) => {
          const routeIdx = state.routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIdx;
          const { options } = descriptors[route.key];
          const label =
            typeof options.title === 'string' ? options.title : route.name;
          const tint = isFocused
            ? isDark
              ? '#FFFFFF'
              : palette.violet
            : isDark
              ? '#94A3B8'
              : palette.textMuted;

          const onPress = () => {
            if (isFocused) return;
            playSound('tap');
            try {
              const event = navigation?.emit?.({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (event?.defaultPrevented) return;
            } catch {
              // ignore if navigation.emit signature differs
            }

            if (route.name === 'index') {
              router.navigate('/(tabs)' as never);
            } else if (route.name === 'explore') {
              router.navigate('/(tabs)/explore' as never);
            } else if (route.name === 'my-courses') {
              router.navigate('/(tabs)/my-courses' as never);
            } else if (navigation?.navigate) {
              navigation.navigate(route.name, route.params);
            }
          };

          const renderIcon = () => {
            if (route.name === 'index') {
              return <Home size={22} color={tint} strokeWidth={isFocused ? 2.4 : 2} />;
            }
            if (route.name === 'explore') {
              return <Compass size={22} color={tint} strokeWidth={isFocused ? 2.4 : 2} />;
            }
            return <BookOpen size={22} color={tint} strokeWidth={isFocused ? 2.4 : 2} />;
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              style={[
                styles.dockItem,
                isFocused && {
                  backgroundColor: isDark
                    ? 'rgba(124, 58, 237, 0.34)'
                    : 'rgba(108, 43, 255, 0.12)',
                },
              ]}
            >
              {renderIcon()}
              <Text
                style={[
                  styles.dockLabel,
                  { color: tint },
                  isFocused && { fontWeight: '800' },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { isDark, palette } = useTheme();

  return (
    <Tabs
      tabBar={(props) => (
        <FloatingPillTabBar {...(props as unknown as CustomTabBarProps)} />
      )}
      screenOptions={{
        headerStyle: {
          backgroundColor: palette.card,
        },
        headerTintColor: palette.textPrimary,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitle: () => (
          <View style={{ paddingLeft: 2 }}>
            <BrandLogo variant={isDark ? 'dark' : 'light'} size="sm" />
          </View>
        ),
        headerRight: () => <HeaderRightActions />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'მთავარი' }} />
      <Tabs.Screen name="explore" options={{ title: 'კატალოგი' }} />
      <Tabs.Screen name="my-courses" options={{ title: 'ჩემი კურსები' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 16,
  },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '900',
  },
  dockWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
    elevation: 20,
  },
  dockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 326,
    height: 66,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    elevation: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  dockItem: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 6,
  },
  dockLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
});
