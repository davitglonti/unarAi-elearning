import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { FileText, Mail, ShieldCheck, Trash2 } from 'lucide-react-native';

import { api } from '@/src/api';
import { appAlert } from '@/src/components/AppAlertModal';
import {
  SettingsBottomSheet,
  SettingsDivider,
  SettingsGroupCard,
  SettingsNavRow,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { clearBiometricCredentials } from '@/src/services/preferences';

export default function PrivacySettingsScreen() {
  const { user, logout } = useAuth();
  const { palette } = useTheme();
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const appVersion = Constants.expoConfig?.version || '1.0.10';

  const openUrl = (url: string) => {
    WebBrowser.openBrowserAsync(url).catch(() => {
      Linking.openURL(url).catch(() => {});
    });
  };

  const handleDeleteAccount = async () => {
    const trimmedEmail = deleteConfirmEmail.trim();
    if (!trimmedEmail || trimmedEmail.toLowerCase() !== (user?.email || '').toLowerCase()) {
      appAlert(
        'დადასტურება საჭიროა',
        'გთხოვ, შეიყვანე შენი ანგარიშის ზუსტი ელ-ფოსტა წაშლის დასადასტურებლად.'
      );
      return;
    }

    appAlert(
      'ანგარიშის წაშლა',
      'თქვენი ანგარიში დაუყოვნებლივ გაითიშება და გახდება უხილავი სხვებისთვის, ხოლო საბოლოო წაშლა 7 დღის შემდეგ მოხდება. ამ 7 დღეში ნებისმიერ დროს შეგიძლიათ თავიდან შეხვიდეთ და ერთი დაჭერით აღადგინოთ ყველა მონაცემი.',
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'წაშლის დაგეგმვა',
          style: 'destructive',
          onPress: async () => {
            setDeletingAccount(true);
            try {
              const res = await api.users.deleteAccount({
                confirmEmail: trimmedEmail,
                currentPassword: deletePassword || undefined,
                reason: 'mobile_app_deletion',
              });
              setDeleteSheetOpen(false);
              setDeleteConfirmEmail('');
              setDeletePassword('');
              await clearBiometricCredentials();
              await logout();
              appAlert(
                'წაშლა დაგეგმილია',
                res?.message ||
                  'თქვენი ანგარიში გაითიშა და 7 დღეში სამუდამოდ წაიშლება. აღსადგენად ამ 7 დღის განმავლობაში თავიდან შედით.'
              );
            } catch (err) {
              appAlert(
                'შეცდომა',
                err instanceof Error ? err.message : 'ანგარიშის წაშლა ვერ მოხერხდა.'
              );
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        <SettingsGroupCard>
          <SettingsNavRow
            icon={<ShieldCheck size={18} color={palette.violet} />}
            title="კონფიდენციალურობის პოლიტიკა"
            subtitle="Privacy Policy • unarai.com"
            onPress={() => openUrl('https://unarai.com/privacy-policy')}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<FileText size={18} color={palette.violet} />}
            title="გამოყენების წესები"
            subtitle="Terms of Service • unarai.com/terms"
            onPress={() => openUrl('https://unarai.com/terms')}
          />
          <SettingsDivider />
          <SettingsNavRow
            icon={<Mail size={18} color={palette.violet} />}
            title="მხარდაჭერა"
            subtitle="support@unarai.ge"
            onPress={() => {
              Linking.openURL('mailto:support@unarai.ge?subject=UnarAi%20Support').catch(
                () => {
                  appAlert('მხარდაჭერა', 'მოგვწერე ელ-ფოსტაზე: support@unarai.ge');
                }
              );
            }}
          />
        </SettingsGroupCard>

        <SettingsGroupCard>
          <SettingsNavRow
            icon={<Trash2 size={18} color={palette.danger} />}
            title="ანგარიშის წაშლა"
            subtitle="7-დღიანი საშეღავათო პერიოდი და აღდგენის შესაძლებლობა"
            danger
            onPress={() => {
              setDeleteConfirmEmail('');
              setDeletePassword('');
              setDeleteSheetOpen(true);
            }}
          />
        </SettingsGroupCard>

        <View style={settingsStyles.versionFooter}>
          <Text style={[settingsStyles.versionText, { color: palette.textMuted }]}>
            UnarAi აპლიკაციის ვერსია: v{appVersion}
          </Text>
        </View>
      </ScrollView>

      <SettingsBottomSheet
        visible={deleteSheetOpen}
        onClose={() => setDeleteSheetOpen(false)}
        title="ანგარიშის წაშლა"
        titleColor={palette.danger}
        subtitle="ანგარიში იმ წამსვე არ ნადგურდება — ის გაითიშება და გამოვა ყველა მოწყობილობიდან, ხოლო 7 დღის შემდეგ სამუდამოდ წაიშლება. ამ 7 დღეში თავიდან შესვლით შეძლებთ ერთი დაჭერით აღდგენას (კურსები, პროგრესი, სერტიფიკატები, ფლეშქარდები)."
      >
        <View style={{ gap: 12 }}>
          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              დასადასტურებლად შეიყვანე შენი ელ-ფოსტა ({user?.email || ''})
            </Text>
            <TextInput
              style={[
                settingsStyles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={deleteConfirmEmail}
              onChangeText={setDeleteConfirmEmail}
              placeholder={user?.email || 'email@example.com'}
              placeholderTextColor={palette.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>
          <View style={settingsStyles.field}>
            <Text style={[settingsStyles.label, { color: palette.textSecondary }]}>
              პაროლი (სურვილისამებრ)
            </Text>
            <TextInput
              style={[
                settingsStyles.input,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
              value={deletePassword}
              onChangeText={setDeletePassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry
            />
          </View>
        </View>

        <View style={[styles.btnRow, { marginTop: 12 }]}>
          <Pressable
            style={[
              styles.dangerBtn,
              { backgroundColor: palette.danger },
              deletingAccount && { opacity: 0.7 },
            ]}
            onPress={handleDeleteAccount}
            disabled={deletingAccount}
          >
            {deletingAccount ? (
              <ActivityIndicator size="small" color={palette.white} />
            ) : (
              <Text style={[styles.dangerBtnText, { color: palette.white }]}>
                ანგარიშის წაშლა
              </Text>
            )}
          </Pressable>
          <Pressable
            style={[styles.cancelBtn, { borderColor: palette.border }]}
            onPress={() => setDeleteSheetOpen(false)}
            disabled={deletingAccount}
          >
            <Text style={{ color: palette.textSecondary, fontWeight: '700' }}>
              გაუქმება
            </Text>
          </Pressable>
        </View>
      </SettingsBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  btnRow: { flexDirection: 'row', gap: 8 },
  dangerBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  dangerBtnText: { fontSize: 13.5, fontWeight: '800' },
  cancelBtn: {
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
});
