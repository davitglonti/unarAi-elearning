import { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import 'react-native-reanimated';

import { api } from '@/src/api';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { DownloadsProvider } from '@/src/context/DownloadsContext';
import { ThemeProvider, useTheme } from '@/src/context/ThemeContext';
import {
  registerForPushNotificationsAsync,
  showInstantLocalNotificationAsync,
} from '@/src/services/pushNotifications';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const { palette } = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const seenNotifIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  useEffect(() => {
    if (isLoading) return;
    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login' as never);
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)' as never);
    }
  }, [isAuthenticated, isLoading, segments, router]);

  useEffect(() => {
    if (!isAuthenticated) {
      seenNotifIdsRef.current = null;
      return;
    }
    registerForPushNotificationsAsync().catch(() => {});

    const checkIncomingNotifications = async () => {
      try {
        const res = await api.notifications.list(10);
        const items = res.items || [];
        if (seenNotifIdsRef.current === null) {
          seenNotifIdsRef.current = new Set(items.map((i) => i.id));
          return;
        }
        const unseenUnread = items.filter(
          (i) => !i.isRead && !seenNotifIdsRef.current!.has(i.id)
        );
        items.forEach((i) => seenNotifIdsRef.current!.add(i.id));
        for (const n of unseenUnread.slice(0, 3)) {
          await showInstantLocalNotificationAsync({
            title: n.title,
            body: n.message,
            courseId: n.courseId,
            targetPage: n.targetPage,
          });
        }
      } catch {
        // ignore offline errors
      }
    };

    checkIncomingNotifications();
    const pollTimer = setInterval(() => {
      if (AppState.currentState === 'active') {
        checkIncomingNotifications();
      }
    }, 30_000);

    const appStateSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        checkIncomingNotifications();
      }
    });

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { courseId?: string; targetPage?: string }
        | undefined;
      if (data?.courseId) {
        router.push({
          pathname: '/player/[courseId]',
          params: { courseId: data.courseId },
        } as never);
      } else if (data?.targetPage === 'achievements') {
        router.push('/achievements' as never);
      } else if (data?.targetPage === 'certificates') {
        router.push('/certificates' as never);
      } else if (data?.targetPage && data.targetPage !== 'home') {
        router.push('/notifications' as never);
      }
    });

    return () => {
      clearInterval(pollTimer);
      appStateSub.remove();
      sub.remove();
    };
  }, [isAuthenticated, router]);

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.surface,
        }}
      >
        <ActivityIndicator size="large" color={palette.violet} />
      </View>
    );
  }

  return <>{children}</>;
}

function ThemedRootStack() {
  const { isDark, palette } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AuthGate>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: palette.card },
            headerTintColor: palette.textPrimary,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: palette.surface },
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="course/[id]"
            options={{
              title: 'კურსის დეტალები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="track/[slug]"
            options={{
              title: 'კარიერული ტრეკი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="certificates"
            options={{
              title: 'ჩემი სერტიფიკატები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="achievements"
            options={{
              title: 'მიღწევები და XP',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings"
            options={{
              title: 'პროფილის პარამეტრები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="notifications"
            options={{
              title: 'შეტყობინებები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="downloads"
            options={{
              title: 'ჩამოტვირთვები (ოფლაინ)',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="player/[courseId]"
            options={{
              title: 'კურსის პლეერი',
              headerBackTitle: 'უკან',
            }}
          />
        </Stack>
      </AuthGate>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    if (__DEV__) return;
    let active = true;
    (async () => {
      try {
        const res = await Updates.checkForUpdateAsync();
        if (active && res.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch {
        // ignore offline or unsupported runtime
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <DownloadsProvider>
            <ThemedRootStack />
          </DownloadsProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
