import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text } from 'react-native';

const ICON_SRC = require('../../assets/images/unarai-icon.png');

interface AnimatedSplashOverlayProps {
  ready: boolean;
}

/**
 * Clean, minimal animated splash overlay:
 * Purple U logo + smooth horizontal "UnarAi" reveal right next to it.
 */
export function AnimatedSplashOverlay({ ready }: AnimatedSplashOverlayProps) {
  const [visible, setVisible] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const iconScale = useRef(new Animated.Value(0.92)).current;
  const wordOpacity = useRef(new Animated.Value(0)).current;
  const wordTranslateX = useRef(new Animated.Value(-14)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(iconScale, {
          toValue: 1,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }),
        Animated.timing(wordOpacity, {
          toValue: 1,
          duration: 420,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordTranslateX, {
          toValue: 0,
          duration: 420,
          delay: 140,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(280),
    ]).start(() => {
      setIntroDone(true);
    });
  }, [iconScale, wordOpacity, wordTranslateX]);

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
      <Animated.View style={styles.row}>
        <Animated.View style={{ transform: [{ scale: iconScale }] }}>
          <Image source={ICON_SRC} style={styles.icon} resizeMode="contain" />
        </Animated.View>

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
      </Animated.View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 58,
    height: 58,
  },
  wordRow: {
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
