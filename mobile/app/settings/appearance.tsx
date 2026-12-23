import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Monitor,
  Moon,
  Sparkles,
  Sun,
  Type,
  Volume2,
} from 'lucide-react-native';

import {
  SettingsDivider,
  SettingsGroupCard,
  SettingsGroupLabel,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { type ThemeMode, useTheme } from '@/src/context/ThemeContext';
import type { TextSizePref } from '@/src/services/preferences';

const THEME_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Monitor }[] = [
  { value: 'system', label: 'სისტემური', Icon: Monitor },
  { value: 'light', label: 'ღია', Icon: Sun },
  { value: 'dark', label: 'მუქი', Icon: Moon },
];

const TEXT_SIZE_OPTIONS: { value: TextSizePref; label: string }[] = [
  { value: 'standard', label: 'სტანდარტული' },
  { value: 'large', label: 'დიდი' },
];

export default function AppearanceSettingsScreen() {
  const {
    mode,
    setMode,
    palette,
    isDark,
    textSize,
    setTextSize,
    hapticsEnabled,
    setHaptics,
    reducedMotion,
    setReducedMotion,
    triggerHaptic,
  } = useTheme();

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        <SettingsGroupLabel label="თემის რეჟიმი" />
        <SettingsGroupCard>
          <View style={styles.segmentWrap}>
            {THEME_OPTIONS.map(({ value, label, Icon }) => {
              const active = mode === value;
              return (
                <Pressable
                  key={value}
                  style={[
                    styles.segmentBtn,
                    {
                      backgroundColor: active ? palette.violet : palette.surface,
                      borderColor: active ? palette.violet : palette.border,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('light');
                    setMode(value);
                  }}
                >
                  <Icon
                    size={16}
                    color={active ? palette.white : palette.textSecondary}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      { color: active ? palette.white : palette.textPrimary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SettingsGroupCard>

        <SettingsGroupLabel label="წაკითხვა და მოძრაობა" />
        <SettingsGroupCard>
          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Type size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ტექსტის ზომა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                კონსპექტებისა და ფლეშქარდებისთვის
              </Text>
            </View>
          </View>
          <View style={styles.sizeRow}>
            {TEXT_SIZE_OPTIONS.map((opt) => {
              const active = textSize === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  style={[
                    styles.sizeBtn,
                    {
                      backgroundColor: active
                        ? palette.violetLight
                        : palette.surface,
                      borderColor: active ? palette.violet : palette.border,
                    },
                  ]}
                  onPress={() => {
                    triggerHaptic('light');
                    setTextSize(opt.value);
                  }}
                >
                  <Text
                    style={[
                      styles.sizeText,
                      {
                        color: active
                          ? isDark
                            ? palette.white
                            : palette.violet
                          : palette.textSecondary,
                      },
                      opt.value === 'large' && { fontSize: 15.5 },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <SettingsDivider />

          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Volume2 size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                ხმები და ვიბრაცია
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                აპის გახსნის, ღილაკების, ფლეშქარდისა და ქვიზის ხმები
              </Text>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={(val) => setHaptics(val)}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>

          <SettingsDivider />

          <View style={settingsStyles.row}>
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.violetLight }]}>
              <Sparkles size={18} color={palette.violet} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.textPrimary }]}>
                შემცირებული ანიმაციები
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                ითიშება აპლიკაციის ყველა ანიმაცია და გადასვლა
              </Text>
            </View>
            <Switch
              value={reducedMotion}
              onValueChange={(val) => {
                triggerHaptic('light');
                setReducedMotion(val);
              }}
              trackColor={{ false: palette.border, true: palette.violet }}
              thumbColor={palette.white}
            />
          </View>
        </SettingsGroupCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  segmentWrap: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  sizeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  sizeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  sizeText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
});
