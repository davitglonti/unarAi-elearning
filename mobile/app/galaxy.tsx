import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Svg, { Circle, Defs, Line, RadialGradient, Stop, Text as SvgText } from 'react-native-svg';
import {
  AlertCircle,
  CheckCircle2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react-native';

import { api } from '@/src/api';
import { useTheme } from '@/src/context/ThemeContext';
import { playSound } from '@/src/services/sounds';
import { syncGalaxyRescueReminderAsync } from '@/src/services/pushNotifications';
import type { GalaxyConstellation, GalaxyStar } from '@/src/types/api';

const BG = '#060214';
const VIOLET = '#7B2CFF';
const EMERALD = '#00C896';
const AMBER = '#F59E0B';
const UNSTARTED = '#2A2438';

const CANVAS_W = 1000;
const CANVAS_H = 820;
const CX = CANVAS_W / 2;
const CY = CANVAS_H / 2;

const STATUS_META = {
  solid: { color: EMERALD, label: 'მყარი ცოდნა' },
  fading: { color: AMBER, label: 'ბჟუტავს · გამეორება სჯობს' },
  dimmed: { color: '#F43F5E', label: 'ჩამქრალი · გადარჩენა სჭირდება' },
  unstarted: { color: '#64748B', label: 'ჯერ არ გაგივლია' },
} as const;

interface PlacedStar extends GalaxyStar {
  x: number;
  y: number;
}

interface PlacedConstellation extends Omit<GalaxyConstellation, 'stars'> {
  anchorX: number;
  anchorY: number;
  stars: PlacedStar[];
}

function computeLayout(constellations: GalaxyConstellation[]): PlacedConstellation[] {
  const count = Math.max(1, constellations.length);
  return constellations.map((c, ci) => {
    const baseAngle = (ci / count) * Math.PI * 2 - Math.PI / 2;
    const baseDist = count === 1 ? 185 : 215;
    const anchorX = CX + Math.cos(baseAngle) * baseDist;
    const anchorY = CY + Math.sin(baseAngle) * baseDist * 0.92;
    const total = Math.max(1, c.stars.length);

    const stars: PlacedStar[] = c.stars.map((star, si) => {
      const spread = baseAngle + (si - (total - 1) / 2) * 0.44;
      const dist = 68 + (si % 3) * 42;
      return {
        ...star,
        x: anchorX + Math.cos(spread) * dist * (si === 0 ? 0.35 : 0.9),
        y: anchorY + Math.sin(spread) * dist * (si === 0 ? 0.35 : 0.8),
      };
    });

    return { ...c, anchorX, anchorY, stars };
  });
}

function generateBgDust(count = 56) {
  const list: { x: number; y: number; r: number; o: number }[] = [];
  for (let i = 0; i < count; i++) {
    const s1 = (i * 9301 + 49297) % 233280;
    const s2 = (i * 4129 + 12347) % 233280;
    list.push({
      x: (s1 / 233280) * CANVAS_W,
      y: (s2 / 233280) * CANVAS_H,
      r: ((i * 13) % 8) * 0.16 + 0.8,
      o: ((i * 19) % 7) * 0.08 + 0.2,
    });
  }
  return list;
}

export default function KnowledgeGalaxyScreen() {
  const { reducedMotion } = useTheme();
  const queryClient = useQueryClient();
  const { width: screenW, height: screenH } = Dimensions.get('window');

  const galaxyQuery = useQuery({
    queryKey: ['knowledge-galaxy'],
    queryFn: () => api.learning.getKnowledgeGalaxy(),
  });

  const galaxy = galaxyQuery.data;
  const constellations = useMemo(
    () => computeLayout(galaxy?.constellations || []),
    [galaxy?.constellations]
  );
  const bgDust = useMemo(() => generateBgDust(56), []);

  const [selectedStar, setSelectedStar] = useState<PlacedStar | null>(null);
  const [zoom, setZoom] = useState(1);
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const panOffset = useRef({ x: 0, y: 0 });

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        pan.setOffset({ x: panOffset.current.x, y: panOffset.current.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        panOffset.current.x += g.dx;
        panOffset.current.y += g.dy;
        pan.flattenOffset();
      },
    })
  ).current;

  const resetView = () => {
    setZoom(1);
    panOffset.current = { x: 0, y: 0 };
    pan.setValue({ x: 0, y: 0 });
  };

  // Automatically schedule/clear local Rescue Blitz notification when dimmed stars change
  useEffect(() => {
    if (!galaxy) return;
    syncGalaxyRescueReminderAsync(galaxy.dimmedStarsCount > 0, galaxy.dimmedStarsCount).catch(() => {});
  }, [galaxy?.dimmedStarsCount]);

  // Rescue Blitz state
  const [rescueOpen, setRescueOpen] = useState(false);
  const [rescueIndex, setRescueIndex] = useState(0);
  const [rescueCorrect, setRescueCorrect] = useState(0);
  const [rescuePicked, setRescuePicked] = useState<number | null>(null);
  const [rescueTimeLeft, setRescueTimeLeft] = useState(45);
  const [rescueMessage, setRescueMessage] = useState<string | null>(null);
  const [rescueSuccess, setRescueSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!rescueOpen || rescueMessage !== null || rescueTimeLeft <= 0) return undefined;
    const t = setInterval(() => {
      setRescueTimeLeft((p) => (p <= 1 ? 0 : p - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [rescueOpen, rescueMessage, rescueTimeLeft]);

  const openRescue = useCallback(() => {
    if (!selectedStar) return;
    playSound('tap');
    setRescueIndex(0);
    setRescueCorrect(0);
    setRescuePicked(null);
    setRescueTimeLeft(45);
    setRescueMessage(null);
    setRescueSuccess(false);
    setRescueOpen(true);
  }, [selectedStar]);

  const handlePickOption = useCallback(
    async (optIdx: number) => {
      if (rescuePicked !== null || rescueMessage !== null || !selectedStar) return;
      const qs = selectedStar.rescueQuestions || [];
      const current = qs[rescueIndex];
      if (!current) return;

      const isCorrect = optIdx === current.correctIndex;
      playSound(isCorrect ? 'correct' : 'wrong');
      const nextCorrect = rescueCorrect + (isCorrect ? 1 : 0);
      setRescuePicked(optIdx);
      setRescueCorrect(nextCorrect);

      setTimeout(async () => {
        if (rescueIndex + 1 < qs.length) {
          setRescueIndex((i) => i + 1);
          setRescuePicked(null);
        } else {
          setSubmitting(true);
          try {
            const res = await api.learning.submitKnowledgeGalaxyRescue({
              courseId: selectedStar.courseId,
              sectionId: selectedStar.sectionId,
              correctCount: nextCorrect,
              totalCount: qs.length,
            });
            setRescueSuccess(res.rescued);
            setRescueMessage(res.message);
            if (res.rescued) {
              playSound('level_up');
              setSelectedStar((prev) =>
                prev
                  ? { ...prev, strengthPercent: 100, status: 'solid', daysSinceReview: 0 }
                  : null
              );
              queryClient.invalidateQueries({ queryKey: ['knowledge-galaxy'] });
            }
          } catch {
            const ok = nextCorrect >= 2;
            setRescueSuccess(ok);
            setRescueMessage(ok ? 'ვარსკვლავი გადარჩენილია! ✨' : 'სცადე კიდევ ერთხელ.');
          } finally {
            setSubmitting(false);
          }
        }
      }, 600);
    },
    [rescuePicked, rescueMessage, selectedStar, rescueIndex, rescueCorrect, queryClient]
  );

  const handleShare = async () => {
    if (!galaxy) return;
    playSound('tap');
    try {
      await Share.share({
        message: `ჩემს UnarAi ცოდნის გალაქტიკაში ${galaxy.litStarsCount} ვარსკვლავი ანთებულია! ✨ (დონე ${galaxy.levelNumber} · ${galaxy.totalXp} XP) — unarai.com`,
      });
    } catch {
      // ignore cancelled share
    }
  };

  const litRatio = galaxy?.totalStarsCount
    ? Math.min(1, galaxy.litStarsCount / galaxy.totalStarsCount)
    : 0;
  const initials =
    (galaxy?.userDisplayName || 'U')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'U';

  return (
    <View style={styles.container}>
      {/* Top Status Strip */}
      <View style={styles.topBar}>
        <View style={{ flex: 1 }}>
          <View style={styles.badge}>
            <Sparkles size={12} color={EMERALD} />
            <Text style={styles.badgeText}>ცოცხალი გალაქტიკა</Text>
          </View>
          <Text style={styles.summaryTitle}>
            {galaxy
              ? `${galaxy.litStarsCount}/${galaxy.totalStarsCount} ანთებულია · დონე ${galaxy.levelNumber}`
              : 'იტვირთება...'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleShare}
          disabled={!galaxy}
          style={[styles.shareBtn, !galaxy && { opacity: 0.45 }]}
          activeOpacity={0.85}
        >
          <Share2 size={14} color="#FFFFFF" />
          <Text style={styles.shareText}>გაზიარება</Text>
        </TouchableOpacity>
      </View>

      {/* Legend */}
      {galaxy && (
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: EMERALD }]} />
            <Text style={styles.legendText}>{galaxy.solidStarsCount} მყარი</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: AMBER }]} />
            <Text style={styles.legendText}>{galaxy.fadingStarsCount} ბჟუტავს</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: '#F43F5E' }]} />
            <Text style={styles.legendText}>{galaxy.dimmedStarsCount} ჩამქრალი</Text>
          </View>
        </View>
      )}

      {/* Interactive 2D SVG Map */}
      {galaxyQuery.isLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={VIOLET} />
          <Text style={styles.stateText}>გალაქტიკა იხატება...</Text>
        </View>
      ) : constellations.length === 0 ? (
        <View style={styles.centerState}>
          <Sparkles size={36} color={VIOLET} />
          <Text style={styles.stateText}>დაიწყე პირველი კურსი, რომ შენი ვარსკვლავები აენთოს</Text>
        </View>
      ) : (
        <View style={styles.canvasWrap} {...panResponder.panHandlers}>
          <Animated.View
            style={{
              transform: [
                { translateX: pan.x },
                { translateY: pan.y },
                { scale: zoom },
              ],
            }}
          >
            <Svg
              width={Math.max(screenW, 420)}
              height={Math.max(screenH - 220, 520)}
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            >
              <Defs>
                <RadialGradient id="mCoreGlow" cx="50%" cy="50%" r="50%">
                  <Stop offset="0%" stopColor={EMERALD} stopOpacity={0.35 + litRatio * 0.45} />
                  <Stop offset="50%" stopColor={VIOLET} stopOpacity={0.28 + litRatio * 0.25} />
                  <Stop offset="100%" stopColor={BG} stopOpacity="0" />
                </RadialGradient>
              </Defs>

              {bgDust.map((d, i) => (
                <Circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#FFFFFF" opacity={d.o} />
              ))}

              <Circle
                cx={CX}
                cy={CY}
                r={150}
                fill="none"
                stroke="rgba(123,44,255,0.16)"
                strokeDasharray="4,8"
              />
              <Circle cx={CX} cy={CY} r={105 + litRatio * 75} fill="url(#mCoreGlow)" />

              {/* Spokes from central core */}
              {constellations.map((c) => {
                const first = c.stars[0];
                if (!first) return null;
                return (
                  <Line
                    key={`sp-${c.courseId}`}
                    x1={CX}
                    y1={CY}
                    x2={first.x}
                    y2={first.y}
                    stroke={VIOLET}
                    strokeOpacity={0.38}
                    strokeWidth={1.6}
                    strokeDasharray={first.status === 'unstarted' ? '5,7' : undefined}
                  />
                );
              })}

              {/* Constellation connections */}
              {constellations.map((c) =>
                c.stars.map((s, idx) => {
                  const next = c.stars[idx + 1];
                  if (!next) return null;
                  const bothLit = s.status !== 'unstarted' && next.status !== 'unstarted';
                  return (
                    <Line
                      key={`ln-${s.sectionId}-${next.sectionId}`}
                      x1={s.x}
                      y1={s.y}
                      x2={next.x}
                      y2={next.y}
                      stroke={bothLit ? EMERALD : VIOLET}
                      strokeOpacity={bothLit ? 0.65 : 0.35}
                      strokeWidth={bothLit ? 2.2 : 1.5}
                      strokeDasharray={bothLit ? undefined : '5,6'}
                    />
                  );
                })
              )}

              {/* Stars */}
              {constellations.flatMap((c) =>
                c.stars.map((star) => {
                  const color =
                    star.status === 'unstarted'
                      ? UNSTARTED
                      : STATUS_META[star.status]?.color || UNSTARTED;
                  const isSel = selectedStar?.sectionId === star.sectionId;
                  return (
                    <React.Fragment key={star.sectionId}>
                      {star.status === 'fading' && !reducedMotion && (
                        <Circle
                          cx={star.x}
                          cy={star.y}
                          r={18}
                          fill="none"
                          stroke={AMBER}
                          strokeWidth={2}
                          opacity={0.5}
                        />
                      )}
                      {isSel && (
                        <Circle
                          cx={star.x}
                          cy={star.y}
                          r={22}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={2}
                        />
                      )}
                      <Circle
                        cx={star.x}
                        cy={star.y}
                        r={star.status === 'solid' ? 13 : 11}
                        fill={color}
                        stroke={star.status === 'unstarted' ? '#4B4163' : '#FFFFFF'}
                        strokeWidth={1.6}
                        onPress={() => {
                          playSound('tap');
                          setSelectedStar(star);
                        }}
                      />
                      <SvgText
                        x={star.x}
                        y={star.y + 28}
                        textAnchor="middle"
                        fill={star.status === 'unstarted' ? 'rgba(255,255,255,0.45)' : '#FFFFFF'}
                        fontSize={12}
                        fontWeight="600"
                        onPress={() => {
                          playSound('tap');
                          setSelectedStar(star);
                        }}
                      >
                        {star.title.length > 16 ? `${star.title.slice(0, 16)}…` : star.title}
                      </SvgText>
                    </React.Fragment>
                  );
                })
              )}

              {/* Central Core */}
              <Circle
                cx={CX}
                cy={CY}
                r={44}
                fill="#130A2C"
                stroke={EMERALD}
                strokeWidth={2.5}
              />
              <SvgText
                x={CX}
                y={CY - 2}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize={18}
                fontWeight="800"
              >
                {initials}
              </SvgText>
              <SvgText
                x={CX}
                y={CY + 16}
                textAnchor="middle"
                fill={EMERALD}
                fontSize={11}
                fontWeight="800"
              >
                {`LVL ${galaxy?.levelNumber ?? 1}`}
              </SvgText>
            </Svg>
          </Animated.View>
        </View>
      )}

      {/* Floating Zoom Controls */}
      <View style={styles.zoomBar}>
        <TouchableOpacity
          onPress={() => setZoom((z) => Math.max(0.65, Number((z - 0.2).toFixed(2))))}
          style={styles.zoomBtn}
        >
          <ZoomOut size={16} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.zoomLabel}>{Math.round(zoom * 100)}%</Text>
        <TouchableOpacity
          onPress={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
          style={styles.zoomBtn}
        >
          <ZoomIn size={16} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity onPress={resetView} style={styles.zoomBtn}>
          <RotateCcw size={14} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Bottom Sheet for Selected Star */}
      {selectedStar && (
        <View style={styles.bottomSheet}>
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetCourse} numberOfLines={1}>
                {selectedStar.courseTitle}
              </Text>
              <Text style={styles.sheetTitle}>{selectedStar.title}</Text>
            </View>
            <TouchableOpacity onPress={() => setSelectedStar(null)} style={styles.closeBtn}>
              <X size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.strengthRow}>
            <Text style={styles.strengthLabel}>
              {STATUS_META[selectedStar.status]?.label || 'ჯერ არ გაგივლია'}
            </Text>
            <Text style={styles.strengthVal}>{selectedStar.strengthPercent}%</Text>
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(4, selectedStar.strengthPercent)}%`,
                  backgroundColor: STATUS_META[selectedStar.status]?.color || '#64748B',
                },
              ]}
            />
          </View>
          <Text style={styles.metaText}>
            {selectedStar.completedLessons}/{selectedStar.totalLessons} ლექცია გავლილია
            {selectedStar.daysSinceReview != null
              ? ` · ${selectedStar.daysSinceReview === 0 ? 'დღეს გამეორებულია' : `${selectedStar.daysSinceReview} დღეა არ გაგიმეორებია`}`
              : ''}
          </Text>

          <TouchableOpacity onPress={openRescue} style={styles.rescueBtn} activeOpacity={0.85}>
            <Zap size={16} color="#FFFFFF" />
            <Text style={styles.rescueBtnText}>გადარჩენის ბლიცი (45 წმ)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              playSound('tap');
              router.push(`/player/${selectedStar.courseId}`);
            }}
            style={styles.lessonBtn}
            activeOpacity={0.85}
          >
            <Play size={14} color="#FFFFFF" />
            <Text style={styles.lessonBtnText}>გაკვეთილზე დაბრუნება</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Rescue Blitz Modal */}
      <Modal visible={rescueOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalEyebrow}>გადარჩენის ბლიცი · 3 კითხვა</Text>
                <Text style={styles.modalTitle} numberOfLines={2}>
                  {selectedStar?.title}
                </Text>
              </View>
              {!rescueMessage && <Text style={styles.timerPill}>{rescueTimeLeft}წმ</Text>}
              <TouchableOpacity onPress={() => setRescueOpen(false)} style={styles.closeBtn}>
                <X size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {submitting ? (
              <View style={{ paddingVertical: 28, alignItems: 'center', gap: 10 }}>
                <ActivityIndicator size="large" color={EMERALD} />
                <Text style={styles.metaText}>შედეგი ინახება...</Text>
              </View>
            ) : rescueMessage ? (
              <View style={{ paddingVertical: 20, alignItems: 'center', gap: 12 }}>
                {rescueSuccess ? (
                  <CheckCircle2 size={46} color={EMERALD} />
                ) : (
                  <AlertCircle size={46} color={AMBER} />
                )}
                <Text style={styles.resultTitle}>{rescueMessage}</Text>
                <Text style={styles.metaText}>
                  სწორი: {rescueCorrect}/{(selectedStar?.rescueQuestions || []).length}
                </Text>
                <TouchableOpacity
                  onPress={() => setRescueOpen(false)}
                  style={[styles.rescueBtn, { backgroundColor: EMERALD, marginTop: 6, width: '100%' }]}
                >
                  <Text style={[styles.rescueBtnText, { color: BG }]}>გალაქტიკაში დაბრუნება</Text>
                </TouchableOpacity>
              </View>
            ) : (
              (() => {
                const qs = selectedStar?.rescueQuestions || [];
                const q = qs[rescueIndex];
                if (!q) return null;
                return (
                  <View style={{ gap: 12 }}>
                    <Text style={styles.metaText}>
                      კითხვა {rescueIndex + 1}/{qs.length} · სწორი: {rescueCorrect}
                    </Text>
                    <Text style={styles.questionText}>{q.questionText}</Text>
                    {q.options.map((opt, idx) => {
                      const picked = rescuePicked === idx;
                      const correct = idx === q.correctIndex;
                      let bg = 'rgba(255,255,255,0.06)';
                      let border = 'rgba(255,255,255,0.12)';
                      if (rescuePicked !== null) {
                        if (correct) {
                          bg = 'rgba(0,200,150,0.22)';
                          border = EMERALD;
                        } else if (picked) {
                          bg = 'rgba(244,63,94,0.22)';
                          border = '#F43F5E';
                        }
                      }
                      return (
                        <Pressable
                          key={idx}
                          disabled={rescuePicked !== null}
                          onPress={() => handlePickOption(idx)}
                          style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
                        >
                          <Text style={styles.optionText}>{opt}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })()
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(123,44,255,0.2)',
    borderColor: 'rgba(123,44,255,0.45)',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { color: '#C4B5FD', fontSize: 10, fontWeight: '700' },
  summaryTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', marginTop: 4 },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: VIOLET,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  shareText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 8,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '600' },
  canvasWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  stateText: { color: 'rgba(255,255,255,0.7)', fontSize: 13, textAlign: 'center', fontWeight: '600' },
  zoomBar: {
    position: 'absolute',
    left: 14,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(13,8,36,0.9)',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  zoomBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomLabel: { color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '700', minWidth: 34, textAlign: 'center' },
  bottomSheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 16,
    backgroundColor: '#120A2C',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    gap: 10,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  sheetCourse: { color: '#C4B5FD', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  sheetTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 2 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  strengthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  strengthLabel: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  strengthVal: { color: EMERALD, fontSize: 13, fontWeight: '800' },
  track: { height: 7, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
  metaText: { color: 'rgba(255,255,255,0.62)', fontSize: 11, fontWeight: '500' },
  rescueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: VIOLET,
    paddingVertical: 12,
    borderRadius: 14,
  },
  rescueBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  lessonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 11,
    borderRadius: 14,
  },
  lessonBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#130B2D',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    gap: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalEyebrow: { color: EMERALD, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  modalTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 2 },
  timerPill: {
    color: '#FCD34D',
    backgroundColor: 'rgba(245,158,11,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    fontSize: 12,
    fontWeight: '800',
  },
  questionText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', lineHeight: 22 },
  optionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  resultTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', textAlign: 'center' },
});
