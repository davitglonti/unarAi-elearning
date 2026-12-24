import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  ArrowRight,
  Award,
  Eye,
  EyeOff,
  Fingerprint,
  Lock,
  Mail,
  ScanFace,
  ShieldCheck,
  Sparkles,
  User,
  Video,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { signInWithGoogleNative } from '@/src/auth/googleSignIn';
import { BrandLogo } from '@/src/components/BrandLogo';
import { useAuth } from '@/src/context/AuthContext';
import {
  getBiometricCredentials,
  getBiometricLockEnabled,
} from '@/src/services/preferences';
import { colors } from '@/src/theme/colors';

function GoogleLogoIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </Svg>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, register, googleLogin, verifyTwoFactorLogin, restoreAccount } = useAuth();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [restoreToken, setRestoreToken] = useState<string | null>(null);
  const [restoreScheduledFor, setRestoreScheduledFor] = useState<string | null>(null);
  const [restoringAccount, setRestoringAccount] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [biometricSubmitting, setBiometricSubmitting] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);
  const [hasFaceId, setHasFaceId] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    (async () => {
      try {
        const [hasHw, enrolled, types, creds, lockEnabled] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
          LocalAuthentication.supportedAuthenticationTypesAsync(),
          getBiometricCredentials(),
          getBiometricLockEnabled(),
        ]);
        if (!mounted) return;
        setHasFaceId(
          types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        );
        setBiometricReady(Boolean(hasHw && enrolled && creds && lockEnabled));
      } catch {
        if (mounted) setBiometricReady(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const scrollFormIntoView = () => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 120, animated: true });
    }, 120);
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('შეიყვანე ელფოსტა და პაროლი.');
      return;
    }
    if (mode === 'register' && !fullName.trim()) {
      setError('შეიყვანე სახელი და გვარი.');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await login(email, password)
          : await register(fullName, email, password);

      if (res.requiresDeletionRestore && res.restoreToken) {
        setRestoreToken(res.restoreToken);
        setRestoreScheduledFor(res.deletionScheduledFor || null);
        setError(null);
        setNotice(null);
      } else if (res.requiresTwoFactor && res.twoFactorToken) {
        setTwoFactorToken(res.twoFactorToken);
        setTwoFactorCode('');
        setNotice(
          res.message ||
            'შეიყვანე 6-ნიშნა კოდი Authenticator აპლიკაციიდან ან ერთჯერადი Recovery კოდი.'
        );
      } else if (res.requiresEmailVerification) {
        setNotice(
          res.message ||
            'გთხოვ დაადასტურო ელფოსტა გაგზავნილი ბმულით და შემდეგ შეხვიდე.'
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ავტორიზაცია ვერ მოხერხდა.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricLogin = async () => {
    if (Platform.OS === 'web') return;
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    setBiometricSubmitting(true);
    try {
      const creds = await getBiometricCredentials();
      if (!creds) {
        setBiometricReady(false);
        setError('ჯერ შედი ელფოსტითა და პაროლით, რათა სახის სკანირებით შესვლა გააქტიურდეს.');
        return;
      }
      const auth = await LocalAuthentication.authenticateAsync({
        promptMessage: hasFaceId
          ? 'შესვლა სახის სკანირებით (Face ID)'
          : 'ბიომეტრიული შესვლა',
        cancelLabel: 'გაუქმება',
        fallbackLabel: 'ტელეფონის კოდი',
        disableDeviceFallback: false,
      });
      if (!auth.success) {
        setError('ბიომეტრიული დადასტურება გაუქმდა.');
        return;
      }
      const res = await login(creds.email, creds.password);
      if (res.requiresDeletionRestore && res.restoreToken) {
        setRestoreToken(res.restoreToken);
        setRestoreScheduledFor(res.deletionScheduledFor || null);
        setError(null);
        setNotice(null);
      } else if (res.requiresTwoFactor && res.twoFactorToken) {
        setTwoFactorToken(res.twoFactorToken);
        setTwoFactorCode('');
        setNotice(
          res.message ||
            'შეიყვანე 6-ნიშნა კოდი Authenticator აპლიკაციიდან ან ერთჯერადი Recovery კოდი.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'სახის სკანირებით შესვლა ვერ მოხერხდა.'
      );
    } finally {
      setBiometricSubmitting(false);
    }
  };

  const handleForgotSubmit = async () => {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    if (!resetEmail.trim()) {
      setError('შეიყვანე ელფოსტა.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.auth.forgotPassword(resetEmail.trim());
      setResetSent(true);
      setNotice(
        res?.message || 'აღდგენის ბმული გამოგზავნილია მეილზე.'
      );
    } catch (err) {
      setResetSent(false);
      setError(
        err instanceof Error
          ? err.message
          : 'მოცემული ელფოსტა რეგისტრირებული არ არის.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReset = async () => {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    if (!resetToken.trim() || resetNewPass.length < 6) {
      setError('შეიყვანე აღდგენის კოდი/ტოკენი და მინიმუმ 6-სიმბოლოიანი ახალი პაროლი.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.auth.resetPassword(resetToken, resetNewPass);
      setForgotMode(false);
      setResetSent(false);
      setResetToken('');
      setResetNewPass('');
      setNotice(res?.message || 'პაროლი წარმატებით შეიცვალა. შეგიძლია შეხვიდე.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'პაროლის შეცვლა ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTwoFactor = async () => {
    if (!twoFactorToken) return;
    Keyboard.dismiss();
    setError(null);
    if (!twoFactorCode.trim()) {
      setError('შეიყვანე 6-ნიშნა კოდი ან Recovery კოდი.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyTwoFactorLogin(twoFactorToken, twoFactorCode.trim());
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'კოდი არასწორია ან ვადაგასულია.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreAccount = async () => {
    if (!restoreToken || restoringAccount) return;
    setError(null);
    setNotice(null);
    setRestoringAccount(true);
    try {
      await restoreAccount(restoreToken);
      setRestoreToken(null);
      setRestoreScheduledFor(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ანგარიშის აღდგენა ვერ მოხერხდა.';
      setError(message);
    } finally {
      setRestoringAccount(false);
    }
  };

  const handleGoogleAuth = async () => {
    Keyboard.dismiss();
    setError(null);
    setNotice(null);
    setGoogleSubmitting(true);
    try {
      const idToken = await signInWithGoogleNative();
      if (!idToken) return;
      const res = await googleLogin(idToken);
      if (res.requiresDeletionRestore && res.restoreToken) {
        setRestoreToken(res.restoreToken);
        setRestoreScheduledFor(res.deletionScheduledFor || null);
        setError(null);
        setNotice(null);
      } else if (res.requiresTwoFactor && res.twoFactorToken) {
        setTwoFactorToken(res.twoFactorToken);
        setTwoFactorCode('');
        setNotice(
          res.message ||
            'შეიყვანე 6-ნიშნა კოდი Authenticator აპლიკაციიდან ან ერთჯერადი Recovery კოდი.'
        );
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Google-ით ავტორიზაცია ვერ მოხერხდა.';
      setError(message);
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const safeTop = Math.max(
    insets.top + 14,
    (StatusBar.currentHeight || 28) + 14
  );

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: keyboardVisible ? 120 : 36 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Obsidian-Violet Hero (compacts smoothly when keyboard opens so Password field stays fully visible) */}
        <LinearGradient
          colors={['#0B0719', '#1A0E3D', '#3E1599']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.hero,
            {
              paddingTop: safeTop,
              paddingBottom: keyboardVisible ? 38 : 54,
            },
          ]}
        >
          <View style={styles.heroGlow} />
          <BrandLogo variant="dark" size={keyboardVisible ? 'md' : 'lg'} badgeLabel="STUDENT" />

          {!keyboardVisible && (
            <>
              <Text style={styles.heroTitle}>
                {mode === 'login'
                  ? 'კეთილი იყოს შენი დაბრუნება'
                  : 'შემოუერთდი UnarAi-ს'}
              </Text>
              <Text style={styles.heroSubtitle}>
                ისწავლე პრაქტიკული კურსები, გამოიყენე AI მენტორი და ააშენე კარიერა
                ერთ სივრცეში.
              </Text>

              <View style={styles.featurePills}>
                <View style={styles.featurePill}>
                  <Video size={13} color="#A78BFA" />
                  <Text style={styles.featurePillText}>HD კურსები</Text>
                </View>
                <View style={styles.featurePill}>
                  <Sparkles size={13} color="#6FFBBE" />
                  <Text style={styles.featurePillText}>AI მენტორი</Text>
                </View>
                <View style={styles.featurePill}>
                  <Award size={13} color="#FCD34D" />
                  <Text style={styles.featurePillText}>სერტიფიკატი</Text>
                </View>
              </View>
            </>
          )}
        </LinearGradient>

        {/* Elevated Auth Card */}
        <View style={styles.cardContainer}>
          <View style={styles.card}>
            {restoreToken ? (
              <View style={{ gap: 14 }}>
                <View style={styles.twoFaHeader}>
                  <View style={[styles.twoFaIconBox, { backgroundColor: '#FEF3C7' }]}>
                    <ShieldCheck size={24} color="#B45309" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.twoFaTitle}>
                      თქვენი ანგარიში წაშლაზეა დაგეგმილი — გსურთ აღდგენა?
                    </Text>
                    <Text style={styles.twoFaSub}>
                      ერთი დაჭერით დაგიბრუნდებათ ყველა კურსი, პროგრესი, სერტიფიკატი და ფლეშქარდი.
                      {restoreScheduledFor
                        ? `\nსაბოლოო წაშლის თარიღი: ${new Date(restoreScheduledFor).toLocaleDateString('ka-GE')}`
                        : ''}
                    </Text>
                  </View>
                </View>

                {error && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <Pressable
                  style={({ pressed }) => [
                    styles.submitWrap,
                    (pressed || restoringAccount) && { opacity: 0.9 },
                  ]}
                  onPress={handleRestoreAccount}
                  disabled={restoringAccount}
                >
                  <LinearGradient
                    colors={[colors.violet, colors.violetDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitBtn}
                  >
                    {restoringAccount ? (
                      <ActivityIndicator color={colors.white} />
                    ) : (
                      <>
                        <Text style={styles.submitText}>ანგარიშის აღდგენა</Text>
                        <ArrowRight size={18} color={colors.white} />
                      </>
                    )}
                  </LinearGradient>
                </Pressable>

                <Pressable
                  style={styles.backToLoginBtn}
                  onPress={() => {
                    setRestoreToken(null);
                    setRestoreScheduledFor(null);
                    setError(null);
                    setNotice(null);
                  }}
                >
                  <Text style={styles.backToLoginText}>გაუქმება</Text>
                </Pressable>
              </View>
            ) : twoFactorToken ? (
              <View style={{ gap: 14 }}>
                <View style={styles.twoFaHeader}>
                  <View style={styles.twoFaIconBox}>
                    <ShieldCheck size={24} color={colors.violet} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.twoFaTitle}>2FA დადასტურება</Text>
                    <Text style={styles.twoFaSub}>
                      შეიყვანე 6-ნიშნა კოდი Authenticator აპიდან ან Recovery კოდი
                    </Text>
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>დადასტურების კოდი</Text>
                  <View style={styles.inputRow}>
                    <Lock size={18} color={colors.textMuted} />
                    <TextInput
                      style={[
                        styles.input,
                        { letterSpacing: 2, fontWeight: '700', fontSize: 16 },
                      ]}
                      value={twoFactorCode}
                      onChangeText={setTwoFactorCode}
                      placeholder="123456 ან XXXX-XXXX"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      returnKeyType="done"
                      onFocus={scrollFormIntoView}
                      onSubmitEditing={handleVerifyTwoFactor}
                    />
                  </View>
                </View>

                {error && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <Pressable
                  style={({ pressed }) => [
                    styles.submitWrap,
                    (pressed || submitting) && { opacity: 0.9 },
                  ]}
                  onPress={handleVerifyTwoFactor}
                  disabled={submitting}
                >
                  <LinearGradient
                    colors={[colors.violet, colors.violetDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitBtn}
                  >
                    {submitting ? (
                      <ActivityIndicator color={colors.white} />
                    ) : (
                      <>
                        <Text style={styles.submitText}>დადასტურება და შესვლა</Text>
                        <ArrowRight size={18} color={colors.white} />
                      </>
                    )}
                  </LinearGradient>
                </Pressable>

                <Pressable
                  style={styles.backToLoginBtn}
                  onPress={() => {
                    setTwoFactorToken(null);
                    setTwoFactorCode('');
                    setError(null);
                    setNotice(null);
                  }}
                >
                  <Text style={styles.backToLoginText}>უკან დაბრუნება</Text>
                </Pressable>
              </View>
            ) : forgotMode ? (
              <View style={{ gap: 14 }}>
                <View style={styles.twoFaHeader}>
                  <View style={styles.twoFaIconBox}>
                    <Lock size={22} color={colors.violet} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.twoFaTitle}>პაროლის აღდგენა</Text>
                    <Text style={styles.twoFaSub}>
                      შეიყვანე შენი ელფოსტა და გამოგიგზავნით აღდგენის ბმულს
                    </Text>
                  </View>
                </View>

                {resetSent ? (
                  <>
                    <View style={styles.noticeBox}>
                      <Text style={styles.noticeText}>
                        {notice || 'აღდგენის ბმული გამოგზავნილია მეილზე.'}
                      </Text>
                    </View>

                    <Pressable
                      style={({ pressed }) => [
                        styles.submitWrap,
                        pressed && { opacity: 0.9 },
                      ]}
                      onPress={() => {
                        setForgotMode(false);
                        setResetSent(false);
                        setError(null);
                        setNotice(null);
                      }}
                    >
                      <LinearGradient
                        colors={[colors.violet, colors.violetDeep]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.submitBtn}
                      >
                        <Text style={styles.submitText}>ავტორიზაციაზე დაბრუნება</Text>
                      </LinearGradient>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <View style={styles.field}>
                      <Text style={styles.label}>ელფოსტა</Text>
                      <View style={styles.inputRow}>
                        <Mail size={18} color={colors.textMuted} />
                        <TextInput
                          style={styles.input}
                          value={resetEmail}
                          onChangeText={setResetEmail}
                          placeholder="student@unarai.com"
                          placeholderTextColor={colors.textMuted}
                          autoCapitalize="none"
                          keyboardType="email-address"
                          returnKeyType="done"
                          onSubmitEditing={handleForgotSubmit}
                        />
                      </View>
                    </View>

                    {error && (
                      <View style={styles.errorBox}>
                        <Text style={styles.errorText}>{error}</Text>
                      </View>
                    )}

                    <Pressable
                      style={({ pressed }) => [
                        styles.submitWrap,
                        (pressed || submitting) && { opacity: 0.9 },
                      ]}
                      onPress={handleForgotSubmit}
                      disabled={submitting}
                    >
                      <LinearGradient
                        colors={[colors.violet, colors.violetDeep]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.submitBtn}
                      >
                        {submitting ? (
                          <ActivityIndicator color={colors.white} />
                        ) : (
                          <Text style={styles.submitText}>აღდგენის ბმულის გაგზავნა</Text>
                        )}
                      </LinearGradient>
                    </Pressable>

                    <Pressable
                      style={styles.backToLoginBtn}
                      onPress={() => {
                        setForgotMode(false);
                        setResetSent(false);
                        setError(null);
                        setNotice(null);
                      }}
                    >
                      <Text style={styles.backToLoginText}>შესვლაზე დაბრუნება</Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : (
            <>
            <View style={styles.tabsRow}>
              <Pressable
                style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
                onPress={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'login' && styles.tabTextActive,
                  ]}
                >
                  შესვლა
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.tabBtn,
                  mode === 'register' && styles.tabBtnActive,
                ]}
                onPress={() => {
                  setMode('register');
                  setError(null);
                  setNotice(null);
                }}
              >
                <Text
                  style={[
                    styles.tabText,
                    mode === 'register' && styles.tabTextActive,
                  ]}
                >
                  რეგისტრაცია
                </Text>
              </Pressable>
            </View>

            {mode === 'register' && (
              <View style={styles.field}>
                <Text style={styles.label}>სახელი და გვარი</Text>
                <View style={styles.inputRow}>
                  <User size={18} color={colors.textMuted} />
                  <TextInput
                    style={styles.input}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="გიორგი ბერიძე"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="words"
                    returnKeyType="next"
                    onSubmitEditing={() => emailRef.current?.focus()}
                  />
                </View>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>ელფოსტა</Text>
              <View style={styles.inputRow}>
                <Mail size={18} color={colors.textMuted} />
                <TextInput
                  ref={emailRef}
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="student@unarai.com"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>პაროლი</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color={colors.textMuted} />
                <TextInput
                  ref={passwordRef}
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  returnKeyType="done"
                  onFocus={scrollFormIntoView}
                  onSubmitEditing={handleSubmit}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                >
                  {showPassword ? (
                    <EyeOff size={18} color={colors.textMuted} />
                  ) : (
                    <Eye size={18} color={colors.textMuted} />
                  )}
                </Pressable>
              </View>
              {mode === 'login' && (
                <Pressable
                  style={{ alignSelf: 'flex-end', marginTop: 6 }}
                  onPress={() => {
                    setForgotMode(true);
                    setResetEmail(email);
                    setResetSent(false);
                    setError(null);
                    setNotice(null);
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.violet }}>
                    დაგავიწყდა პაროლი?
                  </Text>
                </Pressable>
              )}
            </View>

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {notice && (
              <View style={styles.noticeBox}>
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            )}

            <Pressable
              onPress={handleSubmit}
              disabled={submitting || googleSubmitting}
              style={({ pressed }) => [
                styles.submitWrap,
                (submitting || googleSubmitting || pressed) && { opacity: 0.9 },
              ]}
            >
              <LinearGradient
                colors={[colors.violet, colors.violetDeep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitBtn}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <>
                    <Text style={styles.submitText}>
                      {mode === 'login' ? 'ანგარიშში შესვლა' : 'ანგარიშის შექმნა'}
                    </Text>
                    <ArrowRight size={18} color={colors.white} />
                  </>
                )}
              </LinearGradient>
            </Pressable>

            {/* Divider */}
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>ან</Text>
              <View style={styles.orLine} />
            </View>

            {/* Google Sign-In / Sign-Up Button */}
            <Pressable
              onPress={handleGoogleAuth}
              disabled={submitting || googleSubmitting}
              style={({ pressed }) => [
                styles.googleBtn,
                (submitting || googleSubmitting || pressed) && { opacity: 0.85 },
              ]}
            >
              {googleSubmitting ? (
                <ActivityIndicator color={colors.textPrimary} />
              ) : (
                <>
                  <GoogleLogoIcon />
                  <Text style={styles.googleBtnText}>
                    {mode === 'login'
                      ? 'Google-ით შესვლა'
                      : 'Google-ით რეგისტრაცია'}
                  </Text>
                </>
              )}
            </Pressable>

            {mode === 'login' && biometricReady && (
              <Pressable
                onPress={handleBiometricLogin}
                disabled={submitting || googleSubmitting || biometricSubmitting}
                style={({ pressed }) => [
                  styles.biometricBtn,
                  (submitting || googleSubmitting || biometricSubmitting || pressed) && {
                    opacity: 0.85,
                  },
                ]}
              >
                {biometricSubmitting ? (
                  <ActivityIndicator color={colors.violet} />
                ) : (
                  <>
                    {hasFaceId ? (
                      <ScanFace size={19} color={colors.violet} />
                    ) : (
                      <Fingerprint size={19} color={colors.violet} />
                    )}
                    <Text style={styles.biometricBtnText}>
                      {hasFaceId
                        ? 'სახის სკანირებით შესვლა'
                        : 'ბიომეტრიით შესვლა'}
                    </Text>
                  </>
                )}
              </Pressable>
            )}

            <View style={styles.trustRow}>
              <ShieldCheck size={14} color={colors.emerald} />
              <Text style={styles.trustText}>
                უსაფრთხო JWT ავტორიზაცია • unarai.com
              </Text>
            </View>
            </>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  scroll: { flexGrow: 1 },
  hero: {
    paddingHorizontal: 22,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.white,
    marginTop: 18,
    lineHeight: 30,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.78)',
    marginTop: 6,
    lineHeight: 20,
  },
  featurePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  featurePillText: {
    color: colors.white,
    fontSize: 11.5,
    fontWeight: '600',
  },
  cardContainer: {
    paddingHorizontal: 18,
    marginTop: -26,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 6,
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.mutedBg,
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 11,
  },
  tabBtnActive: {
    backgroundColor: colors.card,
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.violet,
    fontWeight: '700',
  },
  field: { marginBottom: 13 },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1.2,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.18)',
  },
  errorText: { color: colors.danger, fontSize: 13, lineHeight: 18 },
  noticeBox: {
    backgroundColor: colors.emeraldBg,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  noticeText: { color: colors.emerald, fontSize: 13, lineHeight: 18 },
  submitWrap: {
    marginTop: 4,
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: colors.violet,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 5,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
  },
  submitText: {
    color: colors.white,
    fontSize: 15.5,
    fontWeight: '800',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 14,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  orText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderWidth: 1.3,
    borderColor: colors.border,
    borderRadius: 14,
    paddingVertical: 13,
  },
  googleBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
  },
  trustText: {
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '500',
  },
  twoFaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 2,
  },
  twoFaIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.violetLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoFaTitle: { fontSize: 17, fontWeight: '800', color: colors.textPrimary },
  twoFaSub: { fontSize: 12.5, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  backToLoginBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  backToLoginText: { fontSize: 13.5, fontWeight: '700', color: colors.textSecondary },
  biometricBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: colors.violetLight,
    borderWidth: 1,
    borderColor: 'rgba(108, 43, 255, 0.28)',
  },
  biometricBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.violet,
  },
});
