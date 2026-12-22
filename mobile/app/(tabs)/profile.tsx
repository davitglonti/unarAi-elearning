import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  Building2,
  ChevronRight,
  Crown,
  Download,
  Gift,
  Globe,
  Layers,
  LogOut,
  Moon,
  Newspaper,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { BrandLogo } from '@/src/components/BrandLogo';
import {
  UnarAvatarFrame,
  getAvatarFrameMeta,
} from '@/src/components/UnarAvatarFrame';
import { useAuth } from '@/src/context/AuthContext';
import { useDownloads } from '@/src/context/DownloadsContext';
import { useTheme } from '@/src/context/ThemeContext';
import { resolveBackendUrl } from '@/src/api/httpClient';
import { formatBytes } from '@/src/services/offlineDownloads';
import { colors } from '@/src/theme/colors';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { downloads, totalBytes } = useDownloads();
  const { isDark, palette, toggleDarkMode } = useTheme();
  const avatarUri = resolveBackendUrl(user?.avatarUrl);

  const statsQuery = useQuery({
    queryKey: ['student-watch-stats'],
    queryFn: () => api.learning.getStudentWatchStats(),
  });

  const certsQuery = useQuery({
    queryKey: ['my-certificates'],
    queryFn: () => api.certificates.getMyCertificates(),
  });

  const stats = statsQuery.data;
  const certsCount = certsQuery.data?.length || 0;
  const levelNumber = stats?.levelNumber ?? 1;
  const frameMeta = getAvatarFrameMeta(levelNumber);

  const hasB2BAccess = Boolean(user?.hasActiveOrganizationAccess);
  const hasProAccess = Boolean(user?.isSubscribed || hasB2BAccess);

  const handleLogout = () => {
    Alert.alert('გასვლა', 'დარწმუნებული ხარ, რომ გინდა ანგარიშიდან გასვლა?', [
      { text: 'გაუქმება', style: 'cancel' },
      { text: 'გასვლა', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.surface }]}
      contentContainerStyle={styles.content}
    >
      {/* UnarAi Obsidian Profile Header with 5-Tier Level Emblem */}
      <LinearGradient
        colors={['#0B0719', '#1D1044', '#3E1599']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <Pressable
          style={{ marginBottom: 14, marginTop: 4 }}
          onPress={() => router.push('/achievements' as never)}
        >
          <UnarAvatarFrame
            level={levelNumber}
            size={88}
            src={avatarUri}
            name={user?.fullName}
            isPro={hasProAccess}
            dark
            showBadge
          />
        </Pressable>

        <Text style={styles.name}>{user?.fullName || 'სტუდენტი'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <Text style={styles.levelCaption}>
          დონე {levelNumber} • {stats?.levelTitle || frameMeta.name}
        </Text>

        <View style={styles.badgesRow}>
          {hasB2BAccess ? (
            <View style={styles.proBadge}>
              <Building2 size={13} color="#FCD34D" />
              <Text style={styles.proText}>
                {user?.activeOrganizationName
                  ? `${user.activeOrganizationName} • PRO`
                  : 'UnarAi Business • PRO'}
              </Text>
            </View>
          ) : hasProAccess ? (
            <View style={styles.proBadge}>
              <Crown size={13} color="#FCD34D" />
              <Text style={styles.proText}>
                {user?.subscriptionPlan || 'UnarAi Pro'}
              </Text>
            </View>
          ) : (
            <View style={styles.freeBadge}>
              <Text style={styles.freeText}>სტანდარტული გეგმა</Text>
            </View>
          )}
          {(user?.hasAiSubscription || hasB2BAccess) && (
            <View style={styles.aiBadge}>
              <Sparkles size={13} color="#6FFBBE" />
              <Text style={styles.aiText}>AI Studio</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      {/* Quick Student Hub Links: Achievements, Certificates, Settings & Dark Mode */}
      <View
        style={[
          styles.menuCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/achievements' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.amberBg }]}>
            <Trophy size={18} color={palette.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              მიღწევები და XP
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              დონე {levelNumber} ({stats?.levelTitle || frameMeta.name}) •{' '}
              {stats?.totalXp ?? 0} XP
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/certificates' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.emeraldBg }]}>
            <Award size={18} color={palette.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              ჩემი სერტიფიკატები
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              {certsCount} მოპოვებული სერტიფიკატი
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/downloads' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.violetLight }]}>
            <Download size={18} color={palette.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              ჩამოტვირთვები (ოფლაინ)
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              {downloads.length > 0
                ? `${downloads.length} ვიდეო • ${formatBytes(totalBytes)}`
                : 'ჩამოტვირთე ლექციები უინტერნეტოდ საყურებლად'}
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/flashcards-review' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.emeraldBg }]}>
            <Layers size={18} color={palette.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              დღის AI ფლეშქარდები (SM-2)
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              5-წუთიანი ჭკვიანი გამეორება შენი კურსებიდან
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/blog' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.amberBg }]}>
            <Newspaper size={18} color={palette.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              UnarAi ბლოგი და სტატიები
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              EdTech სიახლეები, კვლევები და სასწავლო რჩევები
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <Pressable
          style={styles.menuRow}
          onPress={() => router.push('/settings' as never)}
        >
          <View style={[styles.menuIcon, { backgroundColor: palette.violetLight }]}>
            <Settings size={18} color={palette.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              პროფილის პარამეტრები
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              სახელი, ბიო, კვირის მიზანი, შეტყობინებები და პაროლი
            </Text>
          </View>
          <ChevronRight size={18} color={palette.textMuted} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <View style={styles.menuRow}>
          <View style={[styles.menuIcon, { backgroundColor: palette.violetLight }]}>
            {isDark ? (
              <Moon size={18} color={palette.violet} />
            ) : (
              <Sun size={18} color={palette.violet} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, { color: palette.textPrimary }]}>
              მუქი თემა (Dark Mode)
            </Text>
            <Text style={[styles.menuSub, { color: palette.textSecondary }]}>
              {isDark ? 'Obsidian მუქი რეჟიმი ჩართულია' : 'ღია რეჟიმი ჩართულია'}
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleDarkMode}
            trackColor={{ false: palette.border, true: palette.violet }}
            thumbColor={palette.white}
          />
        </View>
      </View>

      {/* Referral Invite Card */}
      {user?.referralCode ? (
        <LinearGradient
          colors={['#0B0719', '#1E1148', '#4C1D95']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.referralCard}
        >
          <View style={styles.referralTop}>
            <View style={styles.referralIcon}>
              <Gift size={18} color="#6FFBBE" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.referralTitle}>მოიწვიე მეგობარი და მიიღე ბონუსი</Text>
              <Text style={styles.referralSub}>
                შენი კოდი: {user.referralCode}
              </Text>
            </View>
          </View>
          <Pressable
            style={styles.referralBtn}
            onPress={() => {
              const url = `https://unarai.com/register?ref=${encodeURIComponent(user.referralCode!)}`;
              Share.share({
                message: `შემომიერთდი UnarAi-ზე ჩემი მოწვევის კოდით (${user.referralCode}) და ისწავლე AI მენტორთან ერთად!\n${url}`,
                url,
              }).catch(() => {});
            }}
          >
            <Share2 size={15} color="#0B0719" />
            <Text style={styles.referralBtnText}>ბმულის გაზიარება</Text>
          </Pressable>
        </LinearGradient>
      ) : null}

      {/* Account Info Card */}
      <View
        style={[
          styles.infoCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
          ანგარიშის დეტალები
        </Text>

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <ShieldCheck size={16} color={palette.violet} />
            <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>
              როლი
            </Text>
          </View>
          <Text style={[styles.rowValue, { color: palette.textPrimary }]}>
            {user?.role || 'Student'}
          </Text>
        </View>

        {user?.activeOrganizationName ? (
          <>
            <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />
            <View style={styles.row}>
              <View style={styles.rowLeft}>
                <Building2 size={16} color={palette.violet} />
                <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>
                  ორგანიზაცია (B2B)
                </Text>
              </View>
              <Text style={[styles.rowValue, { color: palette.textPrimary }]}>
                {user.activeOrganizationName}
              </Text>
            </View>
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: palette.mutedBg }]} />

        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Globe size={16} color={palette.violet} />
            <Text style={[styles.rowLabel, { color: palette.textSecondary }]}>
              პლატფორმა
            </Text>
          </View>
          <Text style={[styles.rowValue, { color: palette.textPrimary }]}>
            unarai.com
          </Text>
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.logoutBtn,
          { backgroundColor: palette.dangerBg },
          pressed && { opacity: 0.85 },
        ]}
        onPress={handleLogout}
      >
        <LogOut size={18} color={palette.danger} />
        <Text style={[styles.logoutText, { color: palette.danger }]}>
          ანგარიშიდან გასვლა
        </Text>
      </Pressable>

      <View style={styles.footerBrand}>
        <BrandLogo variant={isDark ? 'dark' : 'light'} size="sm" badgeLabel="MOBILE" />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, gap: 14, paddingBottom: 112 },
  heroCard: {
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#0B0719',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  name: { fontSize: 21, fontWeight: '800', color: colors.white },
  email: { fontSize: 13.5, color: 'rgba(255,255,255,0.72)', marginTop: 3 },
  levelCaption: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D8B4FE',
    marginTop: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245,158,11,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.45)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  proText: { fontSize: 12, fontWeight: '800', color: '#FCD34D' },
  freeBadge: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  freeText: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,200,150,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(111,251,190,0.35)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  aiText: { fontSize: 12, fontWeight: '800', color: '#6FFBBE' },
  menuCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontSize: 14.5, fontWeight: '700', color: colors.textPrimary },
  menuSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  infoCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { fontSize: 13.5, color: colors.textSecondary, fontWeight: '500' },
  rowValue: { fontSize: 13.5, fontWeight: '700', color: colors.textPrimary },
  divider: { height: 1, backgroundColor: colors.mutedBg, marginVertical: 6 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: 'rgba(220,38,38,0.18)',
    paddingVertical: 15,
    borderRadius: 16,
  },
  logoutText: { fontSize: 15, fontWeight: '800', color: colors.danger },
  footerBrand: {
    alignItems: 'center',
    marginTop: 12,
    opacity: 0.85,
  },
  referralCard: {
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
  },
  referralTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  referralIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(111, 251, 190, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  referralTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  referralSub: { color: '#C4B5FD', fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  referralBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#6FFBBE',
    paddingVertical: 11,
    borderRadius: 12,
  },
  referralBtnText: { color: '#0B0719', fontSize: 13.5, fontWeight: '800' },
});
