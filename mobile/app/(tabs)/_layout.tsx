import { Pressable, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Compass, User } from 'lucide-react-native';

import { api } from '@/src/api';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { BrandLogo } from '@/src/components/BrandLogo';
import { UnarAvatarFrame } from '@/src/components/UnarAvatarFrame';
import { useAuth } from '@/src/context/AuthContext';
import { colors } from '@/src/theme/colors';

function HeaderProfileEmblem() {
  const router = useRouter();
  const { user } = useAuth();
  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const level = statsQuery.data?.levelNumber ?? 1;
  const isPro = Boolean(user?.isSubscribed || user?.hasActiveOrganizationAccess);
  const avatarUri = resolveBackendUrl(user?.avatarUrl);

  return (
    <Pressable
      onPress={() => router.push('/achievements' as never)}
      style={{ marginRight: 16, paddingVertical: 4 }}
      hitSlop={8}
    >
      <UnarAvatarFrame
        level={level}
        size={36}
        src={avatarUri}
        name={user?.fullName}
        isPro={isPro}
        showBadge
      />
    </Pressable>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.violet,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        headerStyle: {
          backgroundColor: colors.card,
        },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitle: () => (
          <View style={{ paddingLeft: 2 }}>
            <BrandLogo variant="light" size="sm" />
          </View>
        ),
        headerRight: () => <HeaderProfileEmblem />,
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
