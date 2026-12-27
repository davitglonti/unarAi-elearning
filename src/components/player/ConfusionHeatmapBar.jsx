import React, { useMemo } from 'react';

/**
 * Translucent YouTube-style SVG confusion wave rendered right above the player seek bar.
 */
export function ConfusionHeatmapBar({ heatmap, duration }) {
  const pathD = useMemo(() => {
    if (!heatmap?.isReady || !Array.isArray(heatmap.buckets) || heatmap.buckets.length === 0) {
      return '';
    }
    const safeDur = Math.max(10, Number(duration) || 0);
    const width = 1000;
    const height = 28;
    const points = heatmap.buckets
      .map((b) => {
        const x = Math.min(width, Math.max(0, (b.bucketStartSec / safeDur) * width));
        const norm = Math.max(0, Math.min(100, b.normalizedScore || 0));
        const y = height - (norm / 100) * (height - 3);
        return { x, y };
      })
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
  }, [duration, heatmap]);

  if (!pathD) return null;

  return (
    <div
      className="pointer-events-none absolute -top-6 inset-x-0 h-6 overflow-hidden opacity-80"
      aria-hidden="true"
    >
      <svg viewBox="0 0 1000 28" preserveAspectRatio="none" className="w-full h-full block">
        <defs>
          <linearGradient id="confusionWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7B2CFF" stopOpacity="0.45" />
            <stop offset="50%" stopColor="#F59E0B" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path d={pathD} fill="url(#confusionWaveGrad)" />
      </svg>
    </div>
  );
}
