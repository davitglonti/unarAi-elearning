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

/**
 * Schedules or cancels a local daily study reminder notification at a chosen time (default 20:00).
 */
export async function syncDailyStudyReminderAsync(
  enabled: boolean,
  hour = 20,
  minute = 0
): Promise<boolean> {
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
        hour: Math.max(0, Math.min(23, Math.floor(hour))),
        minute: Math.max(0, Math.min(59, Math.floor(minute))),
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedules or cancels a local daily flashcards & streak reminder notification.
 */
export async function syncFlashcardsReminderAsync(
  enabled: boolean,
  hour = 19,
  minute = 0
): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      if (
        (item.content?.data as { kind?: string } | undefined)?.kind === 'flashcards-streak'
      ) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    if (!enabled) return false;

    const granted = await requestNotificationPermissionAsync();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'დღის ფლეშქარდები და სტრიქი გელოდება 🧠🔥',
        body: 'დაუთმე 5 წუთი ჭკვიან გამეორებას და არ დაკარგო სტრიქი!',
        sound: 'default',
        data: { kind: 'flashcards-streak', targetPage: 'home' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.max(0, Math.min(23, Math.floor(hour))),
        minute: Math.max(0, Math.min(59, Math.floor(minute))),
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedules a smart one-shot reminder when stars in the user's Knowledge Galaxy dim,
 * encouraging a 60-second Rescue Blitz session.
 */
export async function syncGalaxyRescueReminderAsync(
  enabled: boolean,
  dimmedCount: number,
  hour = 21,
  minute = 15
): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of existing) {
      if ((item.content?.data as { kind?: string } | undefined)?.kind === 'galaxy-rescue') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }

    if (!enabled || dimmedCount <= 0) return false;

    const granted = await requestNotificationPermissionAsync();
    if (!granted) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `გალაქტიკაში ${dimmedCount} ვარსკვლავი ჩაქრა ✨`,
        body: 'გაიარე 60-წამიანი Rescue Blitz და დააბრუნე შენი ცოდნის ბრწყინვალება!',
        sound: 'default',
        data: { kind: 'galaxy-rescue', targetPage: 'galaxy' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.max(0, Math.min(23, Math.floor(hour))),
        minute: Math.max(0, Math.min(59, Math.floor(minute))),
      },
    });
    return true;
  } catch {
    return false;
  }
}
