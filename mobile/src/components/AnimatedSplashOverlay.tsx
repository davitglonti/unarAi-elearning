import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const ICON_SRC = require('../../assets/images/unarai-icon.png');

interface AnimatedSplashOverlayProps {
  /** Wait until auth/initial state finishes loading before starting the exit fade */
  ready: boolean;
}

/**
 * Seamless 60fps animated intro overlay that picks up right from the native #060113 splash,
 * smoothly reveals the UnarAi brandmark, tagline, and emerald-violet progress shimmer,
 * then gracefully fades into the app.
 */
export function AnimatedSplashOverlay({ ready }: AnimatedSplashOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const iconScale = useRef(new Animated.Value(0.86)).current;
  const glowOpacity = useRef(new Animated.Value(0.25)).current;
  const glowScale = useRef(new Animated.Value(0.7)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordTranslateY = useRef(new Animated.Value(14)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineTranslateY = useRef(new Animated.Value(10)).current;
  const barScaleX = useRef(new Animated.Value(0)).current;

  // Stage 1: Play entrance animation immediately on mount
  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(glowOpacity, {
          toValue: 0.85,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(glowScale, {
          toValue: 1.15,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordTranslateY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(barScaleX, {
          toValue: 1,
          duration: 520,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(taglineTranslateY, {
          toValue: 0,
          duration: 320,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(240),
    ]).start(() => {
      setIntroDone(true);
    });
  }, [
    barScaleX,
    glowOpacity,
    glowScale,
    iconScale,
    taglineOpacity,
    taglineTranslateY,
    wordOpacity,
    wordTranslateY,
  ]);

  // Stage 2: Smoothly fade & zoom out once both intro animation & app bootstrap are ready
  useEffect(() => {
    if (!ready || !introDone) return;
    Animated.parallel([
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(containerScale, {
        toValue: 1.06,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [ready, introDone, containerOpacity, containerScale]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <LinearGradient
        colors={['#060113', '#0D0624', '#16093A']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        style={styles.bg}
      >
        {/* Ambient Purple Glow behind Icon */}
        <Animated.View
          style={[
            styles.glowRing,
            {
              opacity: glowOpacity,
              transform: [{ scale: glowScale }],
            },
          ]}
        />

        {/* Animated Brand Mark */}
        <Animated.View
          style={[
            styles.iconWrap,
            {
              transform: [{ scale: iconScale }],
            },
          ]}
        >
          <Image source={ICON_SRC} style={styles.icon} resizeMode="contain" />
        </Animated.View>

        {/* Animated UnarAi Wordmark */}
        <Animated.View
          style={[
            styles.wordRow,
            {
              opacity: wordOpacity,
              transform: [{ translateY: wordTranslateY }],
            },
          ]}
        >
          <Text style={styles.wordMain}>Unar</Text>
          <Text style={styles.wordAccent}>Ai</Text>
        </Animated.View>

        {/* Glowing Gradient Shimmer Line */}
        <View style={styles.barTrack}>
          <Animated.View
            style={[
              styles.barFillWrap,
              {
                transform: [{ scaleX: barScaleX }],
              },
            ]}
          >
            <LinearGradient
              colors={['#00C896', '#6C2BFF', '#C084FC']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.barFill}
            />
          </Animated.View>
        </View>

        {/* Tagline */}
        <Animated.Text
          style={[
            styles.tagline,
            {
              opacity: taglineOpacity,
              transform: [{ translateY: taglineTranslateY }],
            },
          ]}
        >
          AI-ით გაძლიერებული აკადემია
        </Animated.Text>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 99999,
    elevation: 999,
  },
  bg: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  glowRing: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(108, 43, 255, 0.28)',
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 48,
  },
  iconWrap: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  icon: {
    width: 92,
    height: 92,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordMain: {
    color: '#FFFFFF',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  wordAccent: {
    color: '#A855F7',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  barTrack: {
    width: 136,
    height: 3.5,
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    marginTop: 14,
  },
  barFillWrap: {
    width: '100%',
    height: '100%',
  },
  barFill: {
    width: '100%',
    height: '100%',
    borderRadius: 99,
  },
  tagline: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginTop: 12,
  },
});
