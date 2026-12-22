import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { api } from '../api';

const DAILY_REMINDER_ID_PREFIX = 'unarai-daily-study';

// Display system push notifications cleanly even while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationChannelAsync(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'UnarAi შეტყობინებები',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 220, 180, 220],
    lightColor: '#6C2BFF',
    sound: 'default',
  }).catch(() => {});
}

export async function requestNotificationPermissionAsync(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await ensureNotificationChannelAsync();

  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;

  if (finalStatus !== 'granted') {
    const req = await Notifications.requestPermissionsAsync();
    finalStatus = req.status;
  }

  return finalStatus === 'granted';
}

/**
 * Requests notification permission, obtains the Expo Push Token, and registers it
 * on the backend so server notifications arrive as native system Push alerts.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return null;
  }

  try {
    const granted = await requestNotificationPermissionAsync();
    if (!granted) return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId ||
      'dd928fab-d0ec-4dff-9070-6c2fecc81d6a';

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenRes?.data;
    if (pushToken) {
      await api.notifications.registerPushToken(pushToken).catch(() => {});
      return pushToken;
    }
    return null;
  } catch {
    // Gracefully ignore when FCM/Play Services is unavailable on emulator/dev device
    return null;
  }
}

export async function diagnoseAndRegisterPushAsync(): Promise<{
  ok: boolean;
  token?: string;
  error?: string;
}> {
  if (Platform.OS === 'web') {
    return { ok: false, error: 'ვებ ვერსიაზე Push არ მუშაობს.' };
  }
  try {
    const granted = await requestNotificationPermissionAsync();
    if (!granted) {
      return {
        ok: false,
        error: 'შეტყობინებების ნებართვა გამორთულია. ჩართე Settings → Apps → UnarAi → Notifications.',
      };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId ||
      'dd928fab-d0ec-4dff-9070-6c2fecc81d6a';

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenRes?.data;
    if (!pushToken) {
      return { ok: false, error: 'Expo Push ტოკენი ვერ შეიქმნა.' };
    }

    await api.notifications.registerPushToken(pushToken);
    await showInstantLocalNotificationAsync({
      title: 'UnarAi Push ჩართულია ✅',
      body: 'სისტემური შეტყობინებები წარმატებით დაკავშირდა!',
    });

    return { ok: true, token: pushToken };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Immediately displays a native system notification banner on the device
 * for a newly arrived server notification (works even without FCM setup).
 */
export async function showInstantLocalNotificationAsync(params: {
  title: string;
  body: string;
  courseId?: string | null;
  targetPage?: string | null;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await ensureNotificationChannelAsync();
    const perm = await Notifications.getPermissionsAsync();
    if (perm.status !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        sound: 'default',
        data: {
          courseId: params.courseId || undefined,
          targetPage: params.targetPage || 'notifications',
        },
      },
      trigger: null,
    });
  } catch {
    // ignore
  }
}

/**
 * Schedules or cancels a local daily 20:00 study reminder notification.
 */
export async function syncDailyStudyReminderAsync(enabled: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      if (
        item.identifier === DAILY_REMINDER_ID_PREFIX ||
        (item.content?.data as { kind?: string } | undefined)?.kind === 'daily-study'
      ) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    if (!enabled) return false;

    const granted = await requestNotificationPermissionAsync();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'დროა UnarAi-ზე სწავლა გააგრძელო! 🔥',
        body: 'შეინარჩუნე ყოველდღიური სტრიქი და გაიარე დღევანდელი ლექცია.',
        sound: 'default',
        data: { kind: 'daily-study', targetPage: 'home' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 20,
        minute: 0,
      },
    });
    return true;
  } catch {
    return false;
  }
}
