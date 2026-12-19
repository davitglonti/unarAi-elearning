import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/src/theme/colors';

const FOX_ASSETS = {
  welcome: require('../../assets/fox/welcome_head.webp'),
  celebrate: require('../../assets/fox/celebrate_head.webp'),
  empty: require('../../assets/fox/empty_head.webp'),
  mentor: require('../../assets/fox/mentor_head.webp'),
} as const;

interface UnarFoxProps {
  mood?: keyof typeof FOX_ASSETS;
  size?: number;
  message?: string;
}

export function UnarFox({ mood = 'welcome', size = 76, message }: UnarFoxProps) {
  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.circle,
          { width: size + 16, height: size + 16, borderRadius: (size + 16) / 2 },
        ]}
      >
        <Image
          source={FOX_ASSETS[mood]}
          style={{ width: size, height: size }}
          resizeMode="contain"
        />
      </View>
      {message ? <Text style={styles.msg}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  circle: {
    backgroundColor: colors.violetLight,
    borderWidth: 2,
    borderColor: 'rgba(108, 43, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  msg: {
    fontSize: 13.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
});
