import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/src/theme/colors';

const ASSETS = {
  light: require('../../assets/images/unarai-logo-light.png'),
  dark: require('../../assets/images/unarai-logo-dark.png'),
  icon: require('../../assets/images/unarai-icon.png'),
  badge: require('../../assets/images/unarai-app-icon.png'),
} as const;

const SIZES = {
  sm: { width: 108, height: 28, icon: 28 },
  md: { width: 132, height: 34, icon: 36 },
  lg: { width: 168, height: 44, icon: 48 },
} as const;

interface BrandLogoProps {
  /** 'light' = logo for light backgrounds, 'dark' = logo for dark obsidian backgrounds */
  variant?: keyof typeof ASSETS;
  size?: keyof typeof SIZES;
  badgeLabel?: string;
}

export function BrandLogo({
  variant = 'light',
  size = 'md',
  badgeLabel,
}: BrandLogoProps) {
  const dim = SIZES[size];
  const isCompact = variant === 'icon' || variant === 'badge';
  const isDark = variant === 'dark';

  return (
    <View style={styles.row}>
      <Image
        source={ASSETS[variant]}
        style={
          isCompact
            ? { width: dim.icon, height: dim.icon, borderRadius: variant === 'badge' ? 12 : 0 }
            : { width: dim.width, height: dim.height }
        }
        resizeMode="contain"
      />
      {badgeLabel ? (
        <View
          style={[
            styles.pill,
            isDark ? styles.pillDark : styles.pillLight,
          ]}
        >
          <Text
            style={[
              styles.pillText,
              isDark ? styles.pillTextDark : styles.pillTextLight,
            ]}
          >
            {badgeLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  pillLight: {
    backgroundColor: colors.violetLight,
    borderColor: 'rgba(108, 43, 255, 0.2)',
  },
  pillDark: {
    backgroundColor: 'rgba(124, 58, 237, 0.28)',
    borderColor: 'rgba(168, 85, 247, 0.4)',
  },
  pillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  pillTextLight: {
    color: colors.violet,
  },
  pillTextDark: {
    color: '#D8B4FE',
  },
});
