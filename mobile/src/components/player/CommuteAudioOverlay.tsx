import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Headphones,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react-native';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SLEEP_OPTIONS = [0, 10, 20, 30]; // minutes, 0 = off

export interface CommuteAudioOverlayProps {
  visible: boolean;
  onClose: () => void;
  courseTitle: string;
  lessonTitle: string;
  isPlaying: boolean;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onSeekRelative: (deltaSeconds: number) => void;
  onSelectSpeed: (speed: number) => void;
  onPrevLesson?: () => void;
  onNextLesson?: () => void;
  onSleepPause?: () => void;
}

/**
 * OLED-friendly full-screen Audio / Commute mode controller for safe,
 * glanceable playback while walking, driving, or listening in the background.
 */
export function CommuteAudioOverlay({
  visible,
  onClose,
  courseTitle,
  lessonTitle,
  isPlaying,
  playbackSpeed,
  onTogglePlay,
  onSeekRelative,
  onSelectSpeed,
  onPrevLesson,
  onNextLesson,
  onSleepPause,
}: CommuteAudioOverlayProps) {
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepLeftSec, setSleepLeftSec] = useState(0);

  useEffect(() => {
    if (!visible || sleepLeftSec <= 0) return undefined;
    const t = setInterval(() => {
      setSleepLeftSec((prev) => {
        if (prev <= 1) {
          onSleepPause?.();
          setSleepMinutes(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [visible, sleepLeftSec, onSleepPause]);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackSpeed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    onSelectSpeed(next);
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.indexOf(sleepMinutes);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    setSleepMinutes(next);
    setSleepLeftSec(next * 60);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.modeChip}>
            <Headphones size={14} color="#6FFBBE" />
            <Text style={styles.modeText}>გზის აუდიო რეჟიმი</Text>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <X size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.centerBlock}>
          <View style={styles.artwork}>
            <Headphones size={56} color="#C4B5FD" />
          </View>
          <Text style={styles.courseTitle} numberOfLines={1}>
            {courseTitle}
          </Text>
          <Text style={styles.lessonTitle} numberOfLines={2}>
            {lessonTitle}
          </Text>
        </View>

        {/* Big Controls */}
        <View style={styles.mainControls}>
          <Pressable
            style={styles.smallCircle}
            onPress={() => onSeekRelative(-15)}
            accessibilityLabel="15 წამით უკან"
          >
            <RotateCcw size={26} color="#FFFFFF" />
            <Text style={styles.seekTag}>15</Text>
          </Pressable>

          <Pressable
            style={styles.bigPlay}
            onPress={onTogglePlay}
            accessibilityLabel={isPlaying ? 'პაუზა' : 'დაკვრა'}
          >
            {isPlaying ? (
              <Pause size={44} color="#0B0719" />
            ) : (
              <Play size={44} color="#0B0719" style={{ marginLeft: 4 }} />
            )}
          </Pressable>

          <Pressable
            style={styles.smallCircle}
            onPress={() => onSeekRelative(15)}
            accessibilityLabel="15 წამით წინ"
          >
            <RotateCw size={26} color="#FFFFFF" />
            <Text style={styles.seekTag}>15</Text>
          </Pressable>
        </View>

        {/* Secondary Row */}
        <View style={styles.secondaryRow}>
          <Pressable
            style={[styles.pillBtn, !onPrevLesson && { opacity: 0.35 }]}
            onPress={onPrevLesson}
            disabled={!onPrevLesson}
          >
            <SkipBack size={18} color="#E2E8F0" />
            <Text style={styles.pillText}>წინა</Text>
          </Pressable>

          <Pressable style={styles.pillBtn} onPress={cycleSpeed}>
            <Text style={styles.pillTextBold}>{playbackSpeed}x</Text>
          </Pressable>

          <Pressable
            style={[styles.pillBtn, sleepMinutes > 0 && styles.pillActive]}
            onPress={cycleSleep}
          >
            <Moon size={16} color={sleepMinutes > 0 ? '#0B0719' : '#C4B5FD'} />
            <Text style={[styles.pillText, sleepMinutes > 0 && { color: '#0B0719' }]}>
              {sleepMinutes > 0
                ? `${Math.ceil(sleepLeftSec / 60)} წთ`
                : 'ტაიმერი'}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.pillBtn, !onNextLesson && { opacity: 0.35 }]}
            onPress={onNextLesson}
            disabled={!onNextLesson}
          >
            <Text style={styles.pillText}>შემდეგი</Text>
            <SkipForward size={18} color="#E2E8F0" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#05030D',
    justifyContent: 'space-between',
    paddingTop: 58,
    paddingBottom: 46,
    paddingHorizontal: 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(111,251,190,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  modeText: { color: '#6FFBBE', fontSize: 12, fontWeight: '800' },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBlock: { alignItems: 'center', paddingHorizontal: 12 },
  artwork: {
    width: 148,
    height: 148,
    borderRadius: 36,
    backgroundColor: 'rgba(139,92,246,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(196,181,253,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  courseTitle: { color: '#94A3B8', fontSize: 13, fontWeight: '700', marginBottom: 6 },
  lessonTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 29,
  },
  mainControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  smallCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seekTag: { color: '#CBD5E1', fontSize: 10, fontWeight: '800', marginTop: 2 },
  bigPlay: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#C4B5FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pillBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  pillActive: { backgroundColor: '#6FFBBE' },
  pillText: { color: '#E2E8F0', fontSize: 12, fontWeight: '700' },
  pillTextBold: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
