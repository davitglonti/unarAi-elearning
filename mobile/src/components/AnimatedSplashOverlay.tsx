import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

const SPLASH_ICON_SRC = require('../../assets/images/unarai-app-icon.png');

interface AnimatedSplashOverlayProps {
  ready: boolean;
}

/**
 * Seamless single-logo animated splash:
 * Starts with the exact same centered U icon as the native splash (x=0),
 * smoothly glides it left while revealing "UnarAi" beside it, then fades out.
 */
export function AnimatedSplashOverlay({ ready }: AnimatedSplashOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const iconTranslateX = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(1)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordTranslateX = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(140),
      Animated.parallel([
        Animated.timing(iconTranslateX, {
          toValue: -74,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(iconScale, {
          toValue: 0.78,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 380,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordTranslateX, {
          toValue: 36,
          duration: 440,
          delay: 100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(300),
    ]).start(() => {
      setIntroDone(true);
    });
  }, [iconScale, iconTranslateX, wordOpacity, wordTranslateX]);

  useEffect(() => {
    if (!ready || !introDone) return;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 280,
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
        {/* Single U icon starting dead-center, then sliding left */}
        <Animated.View
          style={[
            styles.centeredAbs,
            {
              transform: [{ translateX: iconTranslateX }, { scale: iconScale }],
            },
          ]}
        >
          <Image source={SPLASH_ICON_SRC} style={styles.icon} resizeMode="contain" />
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
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredAbs: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 96,
    height: 96,
  },
  wordRow: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  wordMain: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  wordAccent: {
    color: '#A855F7',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
});
