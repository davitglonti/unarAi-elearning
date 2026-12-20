import { Platform } from 'react-native';
import { api } from '@/src/api';

const DEFAULT_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  '662534465204-nnp6e25e8gtqapg8oqkr00r4j58g813t.apps.googleusercontent.com';

let configuredClientId: string | null = null;

async function resolveWebClientId(): Promise<string> {
  try {
    const cfg = await api.auth.getAuthConfig();
    if (cfg?.googleClientId?.trim()) {
      return cfg.googleClientId.trim();
    }
  } catch {
    // fallback to default web client id
  }
  return DEFAULT_WEB_CLIENT_ID;
}

/**
 * Triggers native Google Sign-In and returns a verified Google ID Token
 * whose audience matches the backend's Web Client ID.
 * Returns null if the user cancelled.
 */
export async function signInWithGoogleNative(): Promise<string | null> {
  if (Platform.OS === 'web') {
    throw new Error('Google ავტორიზაცია მობილურ აპლიკაციაში მუშაობს (Android / iOS).');
  }

  let GoogleSigninModule: typeof import('@react-native-google-signin/google-signin');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    GoogleSigninModule = require('@react-native-google-signin/google-signin');
  } catch {
    throw new Error(
      'Google-ით შესვლა მუშაობს დაყენებულ აპლიკაციაში (APK / Development Build) და არა Expo Go-ში.'
    );
  }

  const { GoogleSignin, statusCodes, isSuccessResponse, isCancelledResponse } =
    GoogleSigninModule;

  const webClientId = await resolveWebClientId();
  if (configuredClientId !== webClientId) {
    GoogleSignin.configure({
      webClientId,
      offlineAccess: false,
      scopes: ['profile', 'email'],
    });
    configuredClientId = webClientId;
  }

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Sign out previous Google session so the user can always pick an account cleanly
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();

    if (typeof isCancelledResponse === 'function' && isCancelledResponse(response)) {
      return null;
    }

    const idToken =
      typeof isSuccessResponse === 'function' && isSuccessResponse(response)
        ? response.data?.idToken
        : (response as { data?: { idToken?: string }; idToken?: string })?.data?.idToken ||
          (response as { idToken?: string })?.idToken;

    if (!idToken) {
      throw new Error('Google ID ტოკენი ვერ მოიძებნა. გადაამოწმე Google OAuth კონფიგურაცია.');
    }

    return idToken;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (
      code === statusCodes?.SIGN_IN_CANCELLED ||
      code === 'SIGN_IN_CANCELLED'
    ) {
      return null;
    }
    if (code === statusCodes?.IN_PROGRESS) {
      return null;
    }
    if (code === statusCodes?.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Google Play Services მიუწვდომელია ამ მოწყობილობაზე.');
    }
    if (code === 'DEVELOPER_ERROR' || String(code) === '10') {
      throw new Error(
        'Google Sign-In კონფიგურაცია დასასრულებელია: Google Cloud Console-ში დაამატე Android OAuth Client ID (com.unarai.student + SHA-1).'
      );
    }
    throw err;
  }
}
