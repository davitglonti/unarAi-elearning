import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Crown } from 'lucide-react-native';
import { colors } from '@/src/theme/colors';

export const AVATAR_FRAME_LEVELS = [
  {
    level: 1,
    name: 'დამწყები მკვლევარი',
    ringColors: ['#E2E8F0', '#94A3B8', '#7C3AED'] as [string, string, string],
    accent: '#7C3AED',
  },
  {
    level: 2,
    name: 'აქტიური სტუდენტი',
    ringColors: ['#60A5FA', '#2563EB', '#4F46E5'] as [string, string, string],
    accent: '#2563EB',
  },
  {
    level: 3,
    name: 'პრაქტიკოსი',
    ringColors: ['#34D399', '#059669', '#0284C7'] as [string, string, string],
    accent: '#059669',
  },
  {
    level: 4,
    name: 'პროფესიონალი',
    ringColors: ['#FDE68A', '#D97706', '#6D28D9'] as [string, string, string],
    accent: '#D97706',
  },
  {
    level: 5,
    name: 'UnarAi ექსპერტი',
    ringColors: ['#7C3AED', '#EA580C', '#F59E0B'] as [string, string, string],
    accent: '#EA580C',
  },
] as const;

export function getAvatarFrameMeta(level = 1) {
  const lvl = Math.min(5, Math.max(1, Number(level) || 1));
  return AVATAR_FRAME_LEVELS[lvl - 1];
}

function getInitials(name?: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface UnarAvatarFrameProps {
  level?: number;
  size?: number;
  src?: string | null;
  name?: string;
  isPro?: boolean;
  dark?: boolean;
  showBadge?: boolean;
}

export function UnarAvatarFrame({
  level = 1,
  size = 84,
  src,
  name = 'U',
  isPro = false,
  dark = false,
  showBadge = true,
}: UnarAvatarFrameProps) {
  const meta = getAvatarFrameMeta(level);
  const ringThickness = size <= 44 ? 2.5 : 4;
  const innerSize = size - ringThickness * 2;
  const isCompact = size <= 44;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {isPro && (
        <View
          style={[
            styles.crownWrap,
            {
              top: isCompact ? -7 : -11,
              paddingHorizontal: isCompact ? 3 : 6,
              paddingVertical: isCompact ? 1.5 : 3,
            },
          ]}
        >
          <Crown
            size={isCompact ? 10 : 14}
            color="#FCD34D"
            fill="#FCD34D"
          />
        </View>
      )}

      <LinearGradient
        colors={meta.ringColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            padding: ringThickness,
          },
        ]}
      >
        <View
          style={[
            styles.inner,
            {
              width: innerSize,
              height: innerSize,
              borderRadius: innerSize / 2,
              backgroundColor: dark ? '#271252' : colors.violetLight,
            },
          ]}
        >
          {src ? (
            <Image
              source={{ uri: src }}
              style={{
                width: innerSize,
                height: innerSize,
                borderRadius: innerSize / 2,
              }}
              resizeMode="cover"
            />
          ) : (
            <Text
              style={[
                styles.initials,
                {
                  fontSize: Math.max(12, Math.round(size * 0.3)),
                  color: dark ? colors.white : colors.violet,
                },
              ]}
            >
              {getInitials(name)}
            </Text>
          )}
        </View>
      </LinearGradient>

      {showBadge && (
        <LinearGradient
          colors={meta.ringColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.levelBadge,
            {
              bottom: isCompact ? -4 : -6,
              borderColor: dark ? '#0B0719' : colors.card,
              paddingHorizontal: isCompact ? 5 : 8,
              paddingVertical: isCompact ? 1 : 2.5,
            },
          ]}
        >
          <Text
            style={[
              styles.levelText,
              { fontSize: isCompact ? 8.5 : 10.5 },
            ]}
          >
            LV {meta.level}
          </Text>
        </LinearGradient>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crownWrap: {
    position: 'absolute',
    zIndex: 10,
    backgroundColor: '#0B0719',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(252,211,77,0.55)',
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontWeight: '800',
  },
  levelBadge: {
    position: 'absolute',
    zIndex: 10,
    borderRadius: 999,
    borderWidth: 2,
  },
  levelText: {
    color: colors.white,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});
