import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import { Fingerprint, ScanFace } from 'lucide-react-native';

import { BrandLogo } from '@/src/components/BrandLogo';
import { useAuth } from '@/src/context/AuthContext';
import { getBiometricLockEnabled } from '@/src/services/preferences';

export function BiometricGate({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [locked, setLocked] = useState(false);
  const [hasFaceId, setHasFaceId] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const backgroundAtRef = useRef<number | null>(null);
  const promptingRef = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    LocalAuthentication.supportedAuthenticationTypesAsync()
      .then((types) => {
        setHasFaceId(
          types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        );
      })
      .catch(() => {});
  }, []);

  const promptUnlock = useCallback(async () => {
    if (Platform.OS === 'web' || promptingRef.current) return;
    promptingRef.current = true;
    setErrorText(null);
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) {
        setLocked(false);
        return;
      }

      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: hasFaceId
          ? 'გახსენი UnarAi სახის სკანირებით'
          : 'გახსენი UnarAi',
        cancelLabel: 'გაუქმება',
        fallbackLabel: 'ტელეფონის კოდი',
        disableDeviceFallback: false,
      });

      if (res.success) {
        setLocked(false);
      } else {
        setErrorText('ავთენტიფიკაცია გაუქმდა. სცადე თავიდან.');
      }
    } catch {
      setLocked(false);
    } finally {
      promptingRef.current = false;
    }
  }, [hasFaceId]);

  // Lock on cold start when biometric lock is enabled
  useEffect(() => {
    if (Platform.OS === 'web' || !isAuthenticated) {
      setLocked(false);
      return;
    }
    let mounted = true;
    getBiometricLockEnabled()
      .then((enabled) => {
        if (mounted && enabled) {
          setLocked(true);
          promptUnlock();
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, promptUnlock]);

  // Re-lock when returning from background after > 4 seconds
  useEffect(() => {
    if (Platform.OS === 'web' || !isAuthenticated) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background') {
        backgroundAtRef.current = Date.now();
      } else if (nextState === 'active' && backgroundAtRef.current) {
        const awayMs = Date.now() - backgroundAtRef.current;
        backgroundAtRef.current = null;
        if (awayMs > 4000) {
          getBiometricLockEnabled()
            .then((enabled) => {
              if (enabled) {
                setLocked(true);
                promptUnlock();
              }
            })
            .catch(() => {});
        }
      }
    });
    return () => sub.remove();
  }, [isAuthenticated, promptUnlock]);

  const AuthIcon = hasFaceId ? ScanFace : Fingerprint;

  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked && isAuthenticated && (
        <LinearGradient
          colors={['#0B0719', '#1A0D3D', '#3B178A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.overlay}
        >
          <BrandLogo variant="dark" size="lg" />
          <View style={styles.iconCircle}>
            <AuthIcon size={44} color="#6FFBBE" />
          </View>
          <Text style={styles.title}>აპლიკაცია დაბლოკილია</Text>
          <Text style={styles.sub}>
            გასახსნელად გამოიყენე სახის სკანირება (Face ID) ან თითის ანაბეჭდი
          </Text>
          {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
          <Pressable style={styles.btn} onPress={promptUnlock}>
            <AuthIcon size={18} color="#0B0719" />
            <Text style={styles.btnText}>
              {hasFaceId ? 'სახის სკანირებით განბლოკვა' : 'განბლოკვა'}
            </Text>
          </Pressable>
        </LinearGradient>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 99,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(111, 251, 190, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(111, 251, 190, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  sub: { color: '#CBD5E1', fontSize: 13.5, textAlign: 'center', lineHeight: 20 },
  error: { color: '#FCA5A5', fontSize: 12.5, textAlign: 'center', fontWeight: '700' },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#6FFBBE',
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  btnText: { color: '#0B0719', fontSize: 15, fontWeight: '800' },
});
