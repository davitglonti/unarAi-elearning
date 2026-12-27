import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { LessonConfusionHeatmap } from '@/src/types/api';

interface Props {
  heatmap: LessonConfusionHeatmap | null;
  durationSec: number;
}

/**
 * Lightweight SVG confusion wave strip rendered above the mobile player seek bar.
 */
export function ConfusionHeatmapStrip({ heatmap, durationSec }: Props) {
  const pathD = useMemo(() => {
    if (!heatmap?.isReady || !Array.isArray(heatmap.buckets) || heatmap.buckets.length === 0) {
      return '';
    }
    const safeDur = Math.max(10, Number(durationSec) || 0);
    const width = 1000;
    const height = 26;
    const points = heatmap.buckets
      .map((b) => ({
        x: Math.min(width, Math.max(0, (b.bucketStartSec / safeDur) * width)),
        y: height - (Math.max(0, Math.min(100, b.normalizedScore || 0)) / 100) * (height - 3),
      }))
      .sort((a, b) => a.x - b.x);

    if (points.length === 0) return '';
    const parts = [`M 0 ${height}`, `L ${points[0].x.toFixed(1)} ${height}`];
    points.forEach((pt, idx) => {
      if (idx === 0) {
        parts.push(`L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      } else {
        const prev = points[idx - 1];
        const midX = ((prev.x + pt.x) / 2).toFixed(1);
        parts.push(`Q ${midX} ${prev.y.toFixed(1)} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      }
    });
    const last = points[points.length - 1];
    parts.push(`L ${last.x.toFixed(1)} ${height}`, 'Z');
    return parts.join(' ');
  }, [durationSec, heatmap]);

  if (!pathD) return null;

  return (
    <View style={styles.wrap} pointerEvents="none">
      <Svg width="100%" height={20} viewBox="0 0 1000 26" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="mConfGrad" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#7B2CFF" stopOpacity="0.5" />
            <Stop offset="0.5" stopColor="#F59E0B" stopOpacity="0.68" />
            <Stop offset="1" stopColor="#F43F5E" stopOpacity="0.58" />
          </LinearGradient>
        </Defs>
        <Path d={pathD} fill="url(#mConfGrad)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 14,
    height: 20,
    overflow: 'hidden',
  },
});
