import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Bell, BookOpen, Compass, Download, User } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { BrandLogo } from '@/src/components/BrandLogo';
import { UnarAvatarFrame } from '@/src/components/UnarAvatarFrame';
import { useAuth } from '@/src/context/AuthContext';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';

function HeaderRightActions() {
  const router = useRouter();
  const { user } = useAuth();
  const { isDark, palette } = useTheme();

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const unreadQuery = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: () => api.notifications.getUnreadCount(),
    refetchInterval: 60_000,
  });

  const level = statsQuery.data?.levelNumber ?? 1;
  const isPro = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);
  const avatarUri = resolveBackendUrl(user?.avatarUrl);
  const unreadCount = unreadQuery.data ?? 0;

  return (
    <View style={styles.headerActions}>
      <Pressable
        onPress={() => router.push('/notifications' as never)}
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
        onPress={() => router.push('/achievements' as never)}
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

export default function TabLayout() {
  const { isDark, palette } = useTheme();
  const { downloads } = useDownloads();
  const insets = useSafeAreaInsets();

  const dockBottom = Math.max(insets.bottom, 12) + 8;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: isDark ? '#FFFFFF' : palette.violet,
        tabBarInactiveTintColor: isDark ? '#94A3B8' : palette.textMuted,
        tabBarShowLabel: true,
        tabBarStyle: {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: dockBottom,
          height: 64,
          borderRadius: 999,
          backgroundColor: isDark
            ? 'rgba(20, 15, 38, 0.96)'
            : 'rgba(255, 255, 255, 0.96)',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: isDark
            ? 'rgba(168, 85, 247, 0.28)'
            : 'rgba(108, 43, 255, 0.14)',
          paddingHorizontal: 8,
          paddingTop: 6,
          paddingBottom: 6,
          elevation: 14,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: isDark ? 0.45 : 0.14,
          shadowRadius: 16,
        },
        tabBarItemStyle: {
          borderRadius: 999,
          marginHorizontal: 2,
          paddingVertical: Platform.OS === 'android' ? 2 : 0,
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '700',
          marginTop: 1,
        },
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
      <Tabs.Screen
        name="index"
        options={{
          title: 'სწავლა',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: isDark
                    ? 'rgba(124, 58, 237, 0.28)'
                    : 'rgba(108, 43, 255, 0.12)',
                },
              ]}
            >
              <BookOpen color={color} size={20} strokeWidth={focused ? 2.4 : 2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'კატალოგი',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: isDark
                    ? 'rgba(124, 58, 237, 0.28)'
                    : 'rgba(108, 43, 255, 0.12)',
                },
              ]}
            >
              <Compass color={color} size={20} strokeWidth={focused ? 2.4 : 2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="downloads"
        options={{
          title: 'ოფლაინ',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: isDark
                    ? 'rgba(124, 58, 237, 0.28)'
                    : 'rgba(108, 43, 255, 0.12)',
                },
              ]}
            >
              <Download color={color} size={20} strokeWidth={focused ? 2.4 : 2} />
              {downloads.length > 0 && (
                <View style={styles.dlDot}>
                  <Text style={styles.dlDotText}>
                    {downloads.length > 9 ? '9+' : downloads.length}
                  </Text>
                </View>
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'პროფილი',
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: isDark
                    ? 'rgba(124, 58, 237, 0.28)'
                    : 'rgba(108, 43, 255, 0.12)',
                },
              ]}
            >
              <User color={color} size={20} strokeWidth={focused ? 2.4 : 2} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="two" options={{ href: null }} />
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
  iconPill: {
    width: 44,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dlDot: {
    position: 'absolute',
    top: -2,
    right: 2,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  dlDotText: {
    color: '#0B0719',
    fontSize: 9,
    fontWeight: '900',
  },
});
