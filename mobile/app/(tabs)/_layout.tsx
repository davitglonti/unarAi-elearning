import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Bell, BookOpen, Compass, User } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { BrandLogo } from '@/src/components/BrandLogo';
import { UnarAvatarFrame } from '@/src/components/UnarAvatarFrame';
import { useAuth } from '@/src/context/AuthContext';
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

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: palette.violet,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: {
          backgroundColor: palette.card,
          borderTopColor: palette.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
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
          title: 'ჩემი სწავლა',
          tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'კატალოგი',
          tabBarIcon: ({ color, size }) => <Compass color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'პროფილი',
          tabBarIcon: ({ color, size }) => <User color={color} size={size - 1} />,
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
});
