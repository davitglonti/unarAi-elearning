import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Laptop, LogOut, Smartphone, Trash2 } from 'lucide-react-native';

import { api } from '@/src/api';
import { appAlert } from '@/src/components/AppAlertModal';
import {
  SettingsDivider,
  SettingsGroupCard,
  SettingsGroupLabel,
  settingsStyles,
} from '@/src/components/settings/SettingsUI';
import { useTheme } from '@/src/context/ThemeContext';

type DeviceItem = {
  id: string;
  deviceId?: string;
  deviceName?: string;
  browser?: string;
  osName?: string;
  deviceType?: string;
  lastIpAddress?: string;
  firstSeenAt?: string;
  lastActiveAt?: string;
  isCurrentDevice?: boolean;
};

function formatDeviceTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ka-GE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ActiveSessionsScreen() {
  const { palette, triggerHaptic } = useTheme();
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [maxDevices, setMaxDevices] = useState(4);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  useEffect(() => {
    let mounted = true;
    api.users
      .getDevices()
      .then((overview) => {
        if (!mounted) return;
        setDevices(overview.devices);
        setMaxDevices(overview.maxDevices || 4);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleRevoke = (device: DeviceItem) => {
    appAlert(
      'მოწყობილობის გათიშვა',
      `ნამდვილად გინდა "${device.deviceName || 'ამ მოწყობილობის'}" გათიშვა?`,
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'გათიშვა',
          style: 'destructive',
          onPress: async () => {
            setRevokingId(device.id);
            try {
              const updated = await api.users.revokeDevice(device.id);
              setDevices(updated.devices);
              setMaxDevices(updated.maxDevices || 4);
              triggerHaptic('success');
            } catch (err) {
              appAlert(
                'შეცდომა',
                err instanceof Error ? err.message : 'მოწყობილობის გათიშვა ვერ მოხერხდა.'
              );
            } finally {
              setRevokingId(null);
            }
          },
        },
      ]
    );
  };

  const handleLogoutAll = () => {
    appAlert(
      'ყველა მოწყობილობიდან გასვლა',
      'ყველა სხვა აქტიური სესია გაუქმდება. ამ მოწყობილობაზე დარჩები ავტორიზებული.',
      [
        { text: 'გაუქმება', style: 'cancel' },
        {
          text: 'გასვლა ყველაგან',
          style: 'destructive',
          onPress: async () => {
            setLoggingOutAll(true);
            try {
              const res = await api.users.logoutAllDevices();
              const updated = await api.users.getDevices().catch(() => null);
              if (updated) {
                setDevices(updated.devices);
              } else {
                setDevices((prev) => prev.filter((d) => d.isCurrentDevice));
              }
              triggerHaptic('success');
              appAlert(
                'წარმატებით შესრულდა',
                res?.message || 'ყველა სხვა მოწყობილობა გამოვიდა ანგარიშიდან.'
              );
            } catch (err) {
              appAlert(
                'შეცდომა',
                err instanceof Error ? err.message : 'სესიების გაუქმება ვერ მოხერხდა.'
              );
            } finally {
              setLoggingOutAll(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[settingsStyles.root, { backgroundColor: palette.surface }]}>
      <ScrollView contentContainerStyle={settingsStyles.scroll}>
        <SettingsGroupLabel
          label={`დაკავშირებულია ${devices.length} / ${maxDevices} მოწყობილობა`}
        />
        <SettingsGroupCard>
          {loading ? (
            <View style={{ padding: 28, alignItems: 'center', gap: 10 }}>
              <ActivityIndicator size="small" color={palette.violet} />
              <Text style={{ fontSize: 13, color: palette.textMuted }}>
                მოწყობილობები იტვირთება...
              </Text>
            </View>
          ) : devices.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ fontSize: 13.5, color: palette.textMuted }}>
                აქტიური მოწყობილობები არ მოიძებნა.
              </Text>
            </View>
          ) : (
            devices.map((device, index) => {
              const isMobile =
                (device.deviceType || '').toLowerCase().includes('mobile') ||
                (device.deviceType || '').toLowerCase().includes('phone') ||
                (device.osName || '').toLowerCase().includes('android') ||
                (device.osName || '').toLowerCase().includes('ios');
              const label =
                device.deviceName ||
                [device.browser, device.osName].filter(Boolean).join(' • ') ||
                'უცნობი მოწყობილობა';
              const meta = [
                device.osName && device.browser
                  ? `${device.browser} • ${device.osName}`
                  : device.osName || device.browser || '',
                device.lastActiveAt ? formatDeviceTime(device.lastActiveAt) : '',
              ]
                .filter(Boolean)
                .join(' • ');

              return (
                <React.Fragment key={device.id}>
                  {index > 0 && <SettingsDivider />}
                  <View style={settingsStyles.row}>
                    <View
                      style={[
                        settingsStyles.rowIcon,
                        {
                          backgroundColor: device.isCurrentDevice
                            ? palette.emeraldBg
                            : palette.surface,
                        },
                      ]}
                    >
                      {isMobile ? (
                        <Smartphone
                          size={18}
                          color={
                            device.isCurrentDevice ? palette.emerald : palette.violet
                          }
                        />
                      ) : (
                        <Laptop
                          size={18}
                          color={
                            device.isCurrentDevice ? palette.emerald : palette.violet
                          }
                        />
                      )}
                    </View>
                    <View style={settingsStyles.rowBody}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        <Text
                          style={[
                            settingsStyles.rowTitle,
                            { color: palette.textPrimary },
                          ]}
                          numberOfLines={1}
                        >
                          {label}
                        </Text>
                        {device.isCurrentDevice && (
                          <View
                            style={{
                              backgroundColor: palette.emeraldBg,
                              paddingHorizontal: 8,
                              paddingVertical: 2,
                              borderRadius: 999,
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 10.5,
                                fontWeight: '800',
                                color: palette.emerald,
                              }}
                            >
                              ეს მოწყობილობა
                            </Text>
                          </View>
                        )}
                      </View>
                      {meta ? (
                        <Text
                          style={[
                            settingsStyles.rowSub,
                            { color: palette.textMuted },
                          ]}
                          numberOfLines={2}
                        >
                          {meta}
                        </Text>
                      ) : null}
                    </View>
                    {!device.isCurrentDevice && (
                      <Pressable
                        onPress={() => handleRevoke(device)}
                        disabled={revokingId === device.id}
                        hitSlop={8}
                        style={{
                          padding: 9,
                          borderRadius: 11,
                          backgroundColor: palette.dangerBg,
                        }}
                      >
                        {revokingId === device.id ? (
                          <ActivityIndicator size="small" color={palette.danger} />
                        ) : (
                          <Trash2 size={16} color={palette.danger} />
                        )}
                      </Pressable>
                    )}
                  </View>
                </React.Fragment>
              );
            })
          )}
        </SettingsGroupCard>

        <SettingsGroupCard>
          <Pressable
            style={({ pressed }) => [settingsStyles.row, pressed && { opacity: 0.78 }]}
            onPress={handleLogoutAll}
            disabled={loggingOutAll}
          >
            <View style={[settingsStyles.rowIcon, { backgroundColor: palette.dangerBg }]}>
              <LogOut size={18} color={palette.danger} />
            </View>
            <View style={settingsStyles.rowBody}>
              <Text style={[settingsStyles.rowTitle, { color: palette.danger }]}>
                ყველა მოწყობილობიდან გასვლა
              </Text>
              <Text style={[settingsStyles.rowSub, { color: palette.textMuted }]}>
                გააუქმე ყველა სხვა აქტიური სესია
              </Text>
            </View>
            {loggingOutAll && <ActivityIndicator size="small" color={palette.danger} />}
          </Pressable>
        </SettingsGroupCard>
      </ScrollView>
    </View>
  );
}
