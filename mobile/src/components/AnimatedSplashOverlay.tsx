import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';

const SPLASH_ICON_SRC = require('../../assets/images/unarai-app-icon.png');

interface AnimatedSplashOverlayProps {
  ready: boolean;
}

/**
 * Seamless single-logo animated splash:
 * 1. Paints an opaque #060113 screen with the exact same centered U icon as Android's native splash.
 * 2. Immediately hides the native splash (with duration: 0) on first layout so there is zero double-logo or ghost fade.
 * 3. Only THEN smoothly glides that single U icon left while revealing "UnarAi" beside it, then fades into the app.
 */
export function AnimatedSplashOverlay({ ready }: AnimatedSplashOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const startedRef = useRef(false);
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const iconTranslateX = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(1)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordTranslateX = useRef(new Animated.Value(12)).current;

  const startHandoffAndAnimate = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    // Hide native splash immediately (0ms fade) now that our identical centered U is on screen
    SplashScreen.hideAsync().catch(() => {});

    Animated.sequence([
      Animated.delay(100),
      Animated.parallel([
        Animated.timing(iconTranslateX, {
          toValue: -68,
          duration: 560,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(iconScale, {
          toValue: 0.72,
          duration: 560,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 440,
          delay: 160,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordTranslateX, {
          toValue: 28,
          duration: 520,
          delay: 100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(540),
    ]).start(() => {
      setIntroDone(true);
    });
  }, [iconScale, iconTranslateX, wordOpacity, wordTranslateX]);

  // Safety fallback in case onLoadEnd / onLayout fires late
  useEffect(() => {
    const t = setTimeout(() => {
      startHandoffAndAnimate();
    }, 180);
    return () => clearTimeout(t);
  }, [startHandoffAndAnimate]);

  useEffect(() => {
    if (!ready || !introDone) return;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setVisible(false);
    });
  }, [ready, introDone, containerOpacity]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      <View style={styles.stage}>
        {/* Single U icon starting dead-center (matching native splash), then sliding left */}
        <Animated.View
          style={[
            styles.centeredAbs,
            {
              transform: [{ translateX: iconTranslateX }, { scale: iconScale }],
            },
          ]}
        >
          <Image
            source={SPLASH_ICON_SRC}
            style={styles.icon}
            resizeMode="contain"
            fadeDuration={0}
            onLoadEnd={startHandoffAndAnimate}
          />
        </Animated.View>

        {/* UnarAi wordmark emerging right beside the glided icon */}
        <Animated.View
          style={[
            styles.wordRow,
            {
              opacity: wordOpacity,
              transform: [{ translateX: wordTranslateX }],
            },
          ]}
        >
          <Text style={styles.wordMain}>Unar</Text>
          <Text style={styles.wordAccent}>Ai</Text>
        </Animated.View>
      </View>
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
    backgroundColor: '#060113',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    width: 280,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredAbs: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 112,
    height: 112,
  },
  wordRow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordMain: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  wordAccent: {
    color: '#A855F7',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
});
