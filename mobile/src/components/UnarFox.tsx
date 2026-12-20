import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors } from '@/src/theme/colors';

type FoxMood = 'welcome' | 'celebrate' | 'empty' | 'mentor' | 'thinking';

interface FoxLayers {
  tail: ImageSourcePropType;
  torso: ImageSourcePropType;
  limbs?: ImageSourcePropType[];
  head: ImageSourcePropType;
  float?: ImageSourcePropType;
}

const FOX_VARIANTS: Record<FoxMood, FoxLayers> = {
  welcome: {
    tail: require('../../assets/fox/welcome_tail.webp'),
    torso: require('../../assets/fox/welcome_torso.webp'),
    limbs: [require('../../assets/fox/welcome_arm_r.webp')],
    head: require('../../assets/fox/welcome_head.webp'),
  },
  celebrate: {
    tail: require('../../assets/fox/celebrate_tail.webp'),
    torso: require('../../assets/fox/celebrate_torso.webp'),
    limbs: [
      require('../../assets/fox/celebrate_arm_l.webp'),
      require('../../assets/fox/celebrate_arm_r.webp'),
    ],
    head: require('../../assets/fox/celebrate_head.webp'),
    float: require('../../assets/fox/celebrate_float.webp'),
  },
  empty: {
    tail: require('../../assets/fox/empty_tail.webp'),
    torso: require('../../assets/fox/empty_torso.webp'),
    head: require('../../assets/fox/empty_head.webp'),
  },
  mentor: {
    tail: require('../../assets/fox/mentor_tail.webp'),
    torso: require('../../assets/fox/mentor_torso.webp'),
    limbs: [require('../../assets/fox/mentor_book.webp')],
    head: require('../../assets/fox/mentor_head.webp'),
  },
  thinking: {
    tail: require('../../assets/fox/thinking_tail.webp'),
    torso: require('../../assets/fox/thinking_torso.webp'),
    limbs: [require('../../assets/fox/thinking_arm_r.webp')],
    head: require('../../assets/fox/thinking_head.webp'),
    float: require('../../assets/fox/thinking_float.webp'),
  },
};

interface UnarFoxProps {
  mood?: FoxMood;
  size?: number;
  message?: string;
}

/**
 * Full-body layered UnarFox mascot matching UnarAi Web (tail -> torso -> limbs -> head -> float).
 */
export function UnarFox({ mood = 'welcome', size = 110, message }: UnarFoxProps) {
  const layers = FOX_VARIANTS[mood] || FOX_VARIANTS.welcome;
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: -4,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [bob]);

  // Scale up slightly when callers pass small legacy sizes so full-body mascot stays crisp
  const renderSize = Math.max(size, 96);

  return (
    <View style={styles.wrap}>
      <Animated.View
        style={[
          styles.stage,
          {
            width: renderSize,
            height: renderSize,
            transform: [{ translateY: bob }],
          },
        ]}
      >
        <Image source={layers.tail} style={[styles.layer, { zIndex: 1 }]} resizeMode="contain" />
        <Image source={layers.torso} style={[styles.layer, { zIndex: 2 }]} resizeMode="contain" />
        {(layers.limbs || []).map((limbSrc, idx) => (
          <Image
            key={idx}
            source={limbSrc}
            style={[styles.layer, { zIndex: 3 }]}
            resizeMode="contain"
          />
        ))}
        <Image source={layers.head} style={[styles.layer, { zIndex: 4 }]} resizeMode="contain" />
        {layers.float ? (
          <Image source={layers.float} style={[styles.layer, { zIndex: 5 }]} resizeMode="contain" />
        ) : null}
      </Animated.View>

      {message ? <Text style={styles.msg}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  stage: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  msg: {
    fontSize: 13.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 280,
  },
});
