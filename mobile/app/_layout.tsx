import { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import 'react-native-reanimated';

import { AnimatedSplashOverlay } from '@/src/components/AnimatedSplashOverlay';
import { AppAlertHost } from '@/src/components/AppAlertModal';
import { BiometricGate } from '@/src/components/BiometricGate';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { DownloadsProvider } from '@/src/context/DownloadsContext';
import { ThemeProvider, useTheme } from '@/src/context/ThemeContext';
import { registerForPushNotificationsAsync } from '@/src/services/pushNotifications';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
try {
  SplashScreen.setOptions({ duration: 0, fade: false });
} catch {
  // ignore on unsupported platforms
}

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
    if (!isAuthenticated) return;
    registerForPushNotificationsAsync().catch(() => {});

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { courseId?: string; lessonId?: string; targetPage?: string }
        | undefined;
      if (data?.courseId) {
        router.push({
          pathname: '/player/[courseId]',
          params: {
            courseId: data.courseId,
            ...(data.lessonId ? { lessonId: data.lessonId } : {}),
          },
        } as never);
      } else if (data?.targetPage === 'achievements') {
        router.push('/achievements' as never);
      } else if (data?.targetPage === 'certificates') {
        router.push('/certificates' as never);
      } else if (data?.targetPage === 'galaxy') {
        router.push('/galaxy' as never);
      } else if (data?.targetPage === 'unarhire') {
        router.push('/unarhire' as never);
      } else if (data?.targetPage && data.targetPage !== 'home') {
        router.push('/notifications' as never);
      }
    });

    return () => sub.remove();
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
  const { isDark, palette, reducedMotion } = useTheme();
  const { isLoading } = useAuth();
  const startupPlayedRef = useRef(false);

  useEffect(() => {
    if (startupPlayedRef.current) return;
    startupPlayedRef.current = true;
    import('@/src/services/sounds')
      .then((m) => m.initSoundService())
      .catch(() => {});
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AuthGate>
        <BiometricGate>
          <Stack
          screenOptions={{
            animation: reducedMotion ? 'none' : 'default',
            headerStyle: { backgroundColor: palette.card },
            headerTintColor: palette.textPrimary,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: palette.surface },
          }}
        >
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="second-screen"
            options={{ title: 'მეორე ეკრანი' }}
          />
          <Stack.Screen
            name="profile"
            options={{
              title: 'პროფილი და პარამეტრები',
              headerBackTitle: 'უკან',
            }}
          />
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
            name="settings/index"
            options={{
              title: 'პროფილის პარამეტრები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/learning"
            options={{
              title: 'სწავლა',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/notifications"
            options={{
              title: 'შეტყობინებები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/security"
            options={{
              title: 'უსაფრთხოება',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/sessions"
            options={{
              title: 'აქტიური სესიები',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/appearance"
            options={{
              title: 'ინტერფეისი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="settings/privacy"
            options={{
              title: 'კონფიდენციალურობა და დახმარება',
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
            name="flashcards-review"
            options={{
              title: 'დღის ფლეშქარდები (SM-2)',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="match-game"
            options={{
              title: 'ტერმინების დაწყვილება',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="games/index"
            options={{
              title: 'ჭკვიანი პრაქტიკა',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="galaxy"
            options={{
              title: 'ცოდნის გალაქტიკა',
              headerBackTitle: 'უკან',
              headerStyle: { backgroundColor: '#060214' },
              headerTintColor: '#FFFFFF',
            }}
          />
          <Stack.Screen
            name="study-party/[code]"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="unarhire"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="games/leaderboard"
            options={{
              title: 'ლიდერბორდი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="games/bug-hunter"
            options={{
              title: 'იპოვე შეცდომა',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="games/blitz"
            options={{
              title: 'სწრაფი ბლიცი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="games/duel"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="games/order"
            options={{
              title: 'ნაბიჯების დალაგება',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="games/daily"
            options={{
              title: 'დღის გამოწვევა',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="instructor/[id]"
            options={{
              title: 'ინსტრუქტორი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="blog/index"
            options={{
              title: 'UnarAi ბლოგი',
              headerBackTitle: 'უკან',
            }}
          />
          <Stack.Screen
            name="blog/[slug]"
            options={{
              title: 'სტატია',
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
        </BiometricGate>
      </AuthGate>
      <AnimatedSplashOverlay ready={!isLoading} />
    </View>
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
          <AppAlertHost />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
