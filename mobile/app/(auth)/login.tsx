import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Award,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  Video,
} from 'lucide-react-native';

import { BrandLogo } from '@/src/components/BrandLogo';
import { useAuth } from '@/src/context/AuthContext';
import { colors } from '@/src/theme/colors';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login, register } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async () => {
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

      if (res.requiresEmailVerification) {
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

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        {/* Obsidian-Violet Hero matching UnarAi Web */}
        <LinearGradient
          colors={['#0B0719', '#1A0E3D', '#3E1599']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: Math.max(insets.top + 22, 46) }]}
        >
          <View style={styles.heroGlow} />
          <BrandLogo variant="dark" size="lg" badgeLabel="STUDENT" />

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
        </LinearGradient>

        {/* Elevated Auth Card */}
        <View style={styles.cardContainer}>
          <View style={styles.card}>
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
                  />
                </View>
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>ელფოსტა</Text>
              <View style={styles.inputRow}>
                <Mail size={18} color={colors.textMuted} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="student@unarai.com"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>პაროლი</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color={colors.textMuted} />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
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
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitWrap,
                (submitting || pressed) && { opacity: 0.9 },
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

            <View style={styles.trustRow}>
              <ShieldCheck size={14} color={colors.emerald} />
              <Text style={styles.trustText}>
                უსაფრთხო JWT ავტორიზაცია • unarai.com
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  hero: {
    paddingHorizontal: 22,
    paddingBottom: 54,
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
    fontSize: 25,
    fontWeight: '800',
    color: colors.white,
    marginTop: 22,
    lineHeight: 32,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.78)',
    marginTop: 8,
    lineHeight: 20,
  },
  featurePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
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
    marginTop: -30,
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
    marginBottom: 18,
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
  field: { marginBottom: 14 },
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
});
