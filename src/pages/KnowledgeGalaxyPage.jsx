import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Compass,
  Loader2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';

const BG_COLOR = '#060214';
const VIOLET = '#7B2CFF';
const EMERALD = '#00C896';
const AMBER = '#F59E0B';
const UNSTARTED = '#2A2438';

const CENTER_X = 600;
const CENTER_Y = 420;

const STATUS_META = {
  solid: {
    color: EMERALD,
    ring: 'rgba(0, 200, 150, 0.35)',
    label: 'მყარი ცოდნა',
    badgeClass: 'bg-[#00C896]/15 text-[#00C896] border-[#00C896]/40',
  },
  fading: {
    color: AMBER,
    ring: 'rgba(245, 158, 11, 0.38)',
    label: 'ბჟუტავს · გამეორება სჯობს',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/40',
  },
  dimmed: {
    color: '#F43F5E',
    ring: 'rgba(244, 63, 94, 0.35)',
    label: 'ჩამქრალი · გადარჩენა სჭირდება',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
  },
  unstarted: {
    color: '#64748B',
    ring: 'rgba(100, 116, 139, 0.2)',
    label: 'ჯერ არ გაგივლია',
    badgeClass: 'bg-white/5 text-white/60 border-white/15',
  },
};

function computeLayout(constellations) {
  const placed = [];
  const count = Math.max(1, constellations.length);

  constellations.forEach((c, ci) => {
    const baseAngle = (ci / count) * Math.PI * 2 - Math.PI / 2;
    const baseDist = count === 1 ? 210 : count === 2 ? 235 : 245;
    const anchorX = CENTER_X + Math.cos(baseAngle) * baseDist;
    const anchorY = CENTER_Y + Math.sin(baseAngle) * baseDist * 0.88;

    const stars = (c.stars || []).map((star, si) => {
      const total = Math.max(1, c.stars.length);
      const spreadAngle = baseAngle + ((si - (total - 1) / 2) * 0.42);
      const radiusStep = 75 + (si % 3) * 46;
      const x = anchorX + Math.cos(spreadAngle) * radiusStep * (si === 0 ? 0.35 : 0.9);
      const y = anchorY + Math.sin(spreadAngle) * radiusStep * (si === 0 ? 0.35 : 0.78);
      return { ...star, x, y };
    });

    placed.push({
      ...c,
      anchorX,
      anchorY,
      stars,
    });
  });

  return placed;
}

function generateBgDust(count = 75) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const seed2 = (i * 4129 + 12347) % 233280;
    const r = ((i * 17) % 10) * 0.14 + 0.7;
    const opacity = ((i * 23) % 7) * 0.08 + 0.18;
    list.push({
      x: (seed / 233280) * 1400 - 100,
      y: (seed2 / 233280) * 1040 - 100,
      r,
      opacity,
    });
  }
  return list;
}

export default function KnowledgeGalaxyPage({ currentUser, setActivePage, onSelectCourseToPlay }) {
  const [galaxy, setGalaxy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedStar, setSelectedStar] = useState(null);
  const [burstStarId, setBurstStarId] = useState(null);

  // Pan & Zoom state (lightweight transform, 60 FPS GPU-composited)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // Rescue Blitz state
  const [rescueOpen, setRescueOpen] = useState(false);
  const [rescueIndex, setRescueIndex] = useState(0);
  const [rescueCorrect, setRescueCorrect] = useState(0);
  const [rescuePicked, setRescuePicked] = useState(null);
  const [rescueTimeLeft, setRescueTimeLeft] = useState(45);
  const [rescueResult, setRescueResult] = useState(null);
  const [submittingRescue, setSubmittingRescue] = useState(false);

  const [shareToast, setShareToast] = useState('');

  const reducedMotion = useMemo(() => {
    try {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    } catch {
      return false;
    }
  }, []);

  const bgDust = useMemo(() => generateBgDust(78), []);

  const loadGalaxy = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.learning.getKnowledgeGalaxy();
      setGalaxy(data);
    } catch {
      setGalaxy(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGalaxy();
  }, [loadGalaxy]);

  // 45-second timer for Rescue Blitz
  useEffect(() => {
    if (!rescueOpen || rescueResult || rescueTimeLeft <= 0) return undefined;
    const t = window.setInterval(() => {
      setRescueTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [rescueOpen, rescueResult, rescueTimeLeft]);

  const constellations = useMemo(
    () => computeLayout(galaxy?.constellations || []),
    [galaxy?.constellations]
  );

  const handlePointerDown = (e) => {
    if (e.target?.closest?.('[data-galaxy-star="true"]')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    setZoom((prev) => Math.min(2.2, Math.max(0.55, Number((prev - e.deltaY * 0.001).toFixed(2)))));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const openRescueBlitz = () => {
    if (!selectedStar) return;
    setRescueIndex(0);
    setRescueCorrect(0);
    setRescuePicked(null);
    setRescueTimeLeft(45);
    setRescueResult(null);
    setRescueOpen(true);
  };

  const handlePickRescueOption = async (optIndex) => {
    if (rescuePicked !== null || rescueResult || !selectedStar) return;
    const questions = selectedStar.rescueQuestions || [];
    const currentQ = questions[rescueIndex];
    if (!currentQ) return;

    const isCorrect = optIndex === currentQ.correctIndex;
    const nextCorrect = rescueCorrect + (isCorrect ? 1 : 0);
    setRescuePicked(optIndex);
    setRescueCorrect(nextCorrect);

    window.setTimeout(async () => {
      if (rescueIndex + 1 < questions.length) {
        setRescueIndex((i) => i + 1);
        setRescuePicked(null);
      } else {
        setSubmittingRescue(true);
        try {
          const res = await api.learning.submitKnowledgeGalaxyRescue({
            courseId: selectedStar.courseId,
            sectionId: selectedStar.sectionId,
            correctCount: nextCorrect,
            totalCount: questions.length,
          });
          setRescueResult(res);
          if (res?.rescued) {
            setBurstStarId(selectedStar.sectionId);
            window.setTimeout(() => setBurstStarId(null), 1600);
            setGalaxy((prev) => {
              if (!prev) return prev;
              const updatedConstellations = prev.constellations.map((c) => ({
                ...c,
                stars: c.stars.map((s) =>
                  s.sectionId === selectedStar.sectionId
                    ? { ...s, strengthPercent: 100, status: 'solid', daysSinceReview: 0 }
                    : s
                ),
              }));
              const allStars = updatedConstellations.flatMap((c) => c.stars);
              return {
                ...prev,
                totalXp: prev.totalXp + (res.xpAwarded || 0),
                litStarsCount: allStars.filter((s) => s.status !== 'unstarted').length,
                solidStarsCount: allStars.filter((s) => s.status === 'solid').length,
                fadingStarsCount: allStars.filter((s) => s.status === 'fading').length,
                dimmedStarsCount: allStars.filter((s) => s.status === 'dimmed').length,
                constellations: updatedConstellations,
              };
            });
            setSelectedStar((prev) =>
              prev ? { ...prev, strengthPercent: 100, status: 'solid', daysSinceReview: 0 } : null
            );
          }
        } catch {
          setRescueResult({
            rescued: nextCorrect >= 2,
            message: nextCorrect >= 2 ? 'ვარსკვლავი გადარჩენილია! ✨' : 'სცადე კიდევ ერთხელ.',
          });
        } finally {
          setSubmittingRescue(false);
        }
      }
    }, 650);
  };

  const handleOpenLesson = () => {
    if (!selectedStar) return;
    if (onSelectCourseToPlay) {
      onSelectCourseToPlay({ id: selectedStar.courseId, title: selectedStar.courseTitle });
    } else {
      setActivePage('course-player', { id: selectedStar.courseId, title: selectedStar.courseTitle });
    }
  };

  const handleShareStoryCard = () => {
    if (!galaxy) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');

      const grad = ctx.createRadialGradient(540, 860, 80, 540, 960, 1080);
      grad.addColorStop(0, '#241052');
      grad.addColorStop(0.55, '#0D0622');
      grad.addColorStop(1, '#060214');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Decorative cosmic dots
      for (let i = 0; i < 90; i++) {
        const x = ((i * 9301 + 49297) % 1080);
        const y = ((i * 4129 + 12347) % 1920);
        const r = (i % 3) + 1;
        ctx.fillStyle = i % 5 === 0 ? 'rgba(0,200,150,0.65)' : 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Central core ring
      ctx.strokeStyle = 'rgba(123,44,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(540, 820, 190, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0,200,150,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(540, 820, 290, 0, Math.PI * 2);
      ctx.stroke();

      // Core glow
      const coreGrad = ctx.createRadialGradient(540, 820, 10, 540, 820, 130);
      coreGrad.addColorStop(0, '#00C896');
      coreGrad.addColorStop(0.45, '#7B2CFF');
      coreGrad.addColorStop(1, 'rgba(123,44,255,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(540, 820, 130, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = 'bold 54px sans-serif';
      ctx.fillText('UNARAI · ცოდნის გალაქტიკა', 540, 260);

      ctx.fillStyle = '#C4B5FD';
      ctx.font = '600 42px sans-serif';
      ctx.fillText(galaxy.userDisplayName || currentUser?.fullName || 'სტუდენტი', 540, 340);

      ctx.fillStyle = '#00C896';
      ctx.font = 'bold 148px sans-serif';
      ctx.fillText(`${galaxy.litStarsCount}`, 540, 850);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText('ვარსკვლავი ანთებულია', 540, 930);

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '600 36px sans-serif';
      ctx.fillText(`დონე ${galaxy.levelNumber}  ·  ${galaxy.totalXp} XP`, 540, 1320);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '500 32px sans-serif';
      ctx.fillText('unarai.com', 540, 1740);

      const link = document.createElement('a');
      link.download = `unarai-galaxy-${galaxy.litStarsCount}-stars.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      setShareToast('9:16 Story ბარათი ჩამოიტვირთა!');
      window.setTimeout(() => setShareToast(''), 2800);
    } catch {
      setShareToast('გაზიარების ბარათის შექმნა ვერ მოხერხდა.');
      window.setTimeout(() => setShareToast(''), 2800);
    }
  };

  const litRatio = galaxy?.totalStarsCount
    ? Math.min(1, galaxy.litStarsCount / galaxy.totalStarsCount)
    : 0;
  const userInitials = (galaxy?.userDisplayName || currentUser?.fullName || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';

  return (
    <div
      className="min-h-screen text-white flex flex-col relative overflow-hidden select-none"
      style={{ backgroundColor: BG_COLOR }}
    >
      {/* Inline subtle pulse animation (respects reduced motion) */}
      {!reducedMotion && (
        <style>{`
          @keyframes galaxyPulse {
            0%, 100% { transform: scale(1); opacity: 0.55; }
            50% { transform: scale(1.38); opacity: 0.12; }
          }
          .galaxy-pulse-ring {
            transform-box: fill-box;
            transform-origin: center;
            animation: galaxyPulse 2.8s ease-in-out infinite;
          }
          @keyframes galaxyBurst {
            0% { transform: scale(0.8); opacity: 0.95; }
            100% { transform: scale(3.2); opacity: 0; }
          }
          .galaxy-burst-ring {
            transform-box: fill-box;
            transform-origin: center;
            animation: galaxyBurst 1.1s ease-out forwards;
          }
        `}</style>
      )}

      {/* Top Glass Header */}
      <header className="relative z-20 px-4 sm:px-6 py-3.5 bg-[#0A051D]/85 backdrop-blur-md border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActivePage('achievements')}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#7B2CFF]/25 border border-[#7B2CFF]/45 text-[#C4B5FD] text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                ცოცხალი ცოდნის გალაქტიკა
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-bold truncate mt-0.5">
              {galaxy
                ? `${galaxy.litStarsCount}/${galaxy.totalStarsCount} ვარსკვლავი ანთებულია · დონე ${galaxy.levelNumber}`
                : 'შენი კოსმოსური სასწავლო რუკა'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {galaxy && (
            <div className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[11px] font-semibold">
              <span className="flex items-center gap-1 text-[#00C896]">
                <span className="w-2 h-2 rounded-full bg-[#00C896]" />
                {galaxy.solidStarsCount} მყარი
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                {galaxy.fadingStarsCount} ბჟუტავს
              </span>
              <span className="flex items-center gap-1 text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {galaxy.dimmedStarsCount} ჩამქრალი
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleShareStoryCard}
            disabled={!galaxy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7B2CFF] to-[#00C896] hover:opacity-95 text-white text-xs font-bold transition-opacity cursor-pointer disabled:opacity-40"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>გააზიარე გალაქტიკა</span>
          </button>
        </div>
      </header>

      {shareToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#00C896] text-[#060214] text-xs font-extrabold shadow-xl">
          {shareToast}
        </div>
      )}

      {/* Main Cosmic Canvas */}
      <div
        className="flex-1 relative cursor-grab active:cursor-grabbing overflow-hidden"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
      >
        {loading ? (
          <div className="h-[75vh] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-9 h-9 text-[#7B2CFF] animate-spin" />
            <p className="text-xs font-semibold text-white/65">გალაქტიკა იხატება...</p>
          </div>
        ) : !galaxy || constellations.length === 0 ? (
          <div className="h-[75vh] flex flex-col items-center justify-center gap-4 px-6 text-center">
            <Compass className="w-12 h-12 text-[#7B2CFF]" />
            <p className="text-base font-bold">დაიწყე პირველი კურსი, რომ შენი გალაქტიკა აენთოს</p>
            <button
              type="button"
              onClick={() => setActivePage('courses')}
              className="px-5 py-2.5 rounded-xl bg-[#7B2CFF] hover:bg-[#6D28D9] text-white text-sm font-bold cursor-pointer"
            >
              კურსების ნახვა
            </button>
          </div>
        ) : (
          <svg
            viewBox="0 0 1200 840"
            className="w-full h-[calc(100vh-76px)] block"
            style={{ touchAction: 'none' }}
          >
            <defs>
              <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={EMERALD} stopOpacity={0.35 + litRatio * 0.45} />
                <stop offset="45%" stopColor={VIOLET} stopOpacity={0.28 + litRatio * 0.25} />
                <stop offset="100%" stopColor={BG_COLOR} stopOpacity="0" />
              </radialGradient>
              <radialGradient id="emeraldGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={EMERALD} stopOpacity="0.65" />
                <stop offset="100%" stopColor={EMERALD} stopOpacity="0" />
              </radialGradient>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) translate(${CENTER_X}, ${CENTER_Y}) scale(${zoom}) translate(${-CENTER_X}, ${-CENTER_Y})`}>
              {/* Background dust stars */}
              {bgDust.map((d, i) => (
                <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#FFFFFF" opacity={d.opacity} />
              ))}

              {/* Soft orbital guides */}
              <circle cx={CENTER_X} cy={CENTER_Y} r={160} fill="none" stroke="rgba(123,44,255,0.14)" strokeDasharray="4 8" />
              <circle cx={CENTER_X} cy={CENTER_Y} r={260} fill="none" stroke="rgba(0,200,150,0.10)" strokeDasharray="4 10" />

              {/* Core ambient glow scaled by litRatio */}
              <circle cx={CENTER_X} cy={CENTER_Y} r={115 + litRatio * 80} fill="url(#coreGlow)" />

              {/* Constellation spokes from central core to first star */}
              {constellations.map((c) => {
                const first = c.stars[0];
                if (!first) return null;
                return (
                  <line
                    key={`spoke-${c.courseId}`}
                    x1={CENTER_X}
                    y1={CENTER_Y}
                    x2={first.x}
                    y2={first.y}
                    stroke={VIOLET}
                    strokeOpacity={0.35}
                    strokeWidth={1.6}
                    strokeDasharray={first.status === 'unstarted' ? '5 7' : undefined}
                  />
                );
              })}

              {/* Constellation edges between sequential module stars */}
              {constellations.map((c) =>
                c.stars.map((star, idx) => {
                  const next = c.stars[idx + 1];
                  if (!next) return null;
                  const bothLit = star.status !== 'unstarted' && next.status !== 'unstarted';
                  return (
                    <line
                      key={`edge-${star.sectionId}-${next.sectionId}`}
                      x1={star.x}
                      y1={star.y}
                      x2={next.x}
                      y2={next.y}
                      stroke={bothLit ? EMERALD : VIOLET}
                      strokeOpacity={bothLit ? 0.65 : 0.35}
                      strokeWidth={bothLit ? 2.2 : 1.5}
                      strokeDasharray={bothLit ? undefined : '5 6'}
                    />
                  );
                })
              )}

              {/* Constellation course labels */}
              {constellations.map((c) => (
                <text
                  key={`label-${c.courseId}`}
                  x={c.anchorX}
                  y={c.anchorY - 125}
                  textAnchor="middle"
                  fill="#C4B5FD"
                  fontSize="13"
                  fontWeight="700"
                  opacity="0.88"
                >
                  {c.title.length > 26 ? `${c.title.slice(0, 26)}…` : c.title}
                </text>
              ))}

              {/* Stars (Modules) */}
              {constellations.flatMap((c) =>
                c.stars.map((star) => {
                  const meta = STATUS_META[star.status] || STATUS_META.unstarted;
                  const isSelected = selectedStar?.sectionId === star.sectionId;
                  const isBursting = burstStarId === star.sectionId;
                  const fill = star.status === 'unstarted' ? UNSTARTED : meta.color;
                  return (
                    <g
                      key={star.sectionId}
                      data-galaxy-star="true"
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStar(star);
                      }}
                    >
                      {star.status === 'solid' && (
                        <circle cx={star.x} cy={star.y} r={24} fill="url(#emeraldGlow)" />
                      )}
                      {star.status === 'fading' && (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={18}
                          fill="none"
                          stroke={AMBER}
                          strokeWidth={2}
                          className={!reducedMotion ? 'galaxy-pulse-ring' : undefined}
                        />
                      )}
                      {star.status === 'dimmed' && (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={16}
                          fill="none"
                          stroke="#F43F5E"
                          strokeWidth={1.6}
                          strokeDasharray="3 3"
                          opacity={0.75}
                        />
                      )}
                      {isBursting && (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={20}
                          fill="none"
                          stroke={EMERALD}
                          strokeWidth={4}
                          className="galaxy-burst-ring"
                        />
                      )}
                      {isSelected && (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={21}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth={2}
                          opacity={0.9}
                        />
                      )}
                      <circle
                        cx={star.x}
                        cy={star.y}
                        r={star.status === 'solid' ? 11.5 : star.status === 'unstarted' ? 8.5 : 10}
                        fill={fill}
                        stroke={star.status === 'unstarted' ? '#4B4163' : '#FFFFFF'}
                        strokeWidth={star.status === 'unstarted' ? 1.2 : 1.5}
                      />
                      <text
                        x={star.x}
                        y={star.y + 27}
                        textAnchor="middle"
                        fill={star.status === 'unstarted' ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.88)'}
                        fontSize="11"
                        fontWeight="600"
                      >
                        {star.title.length > 20 ? `${star.title.slice(0, 20)}…` : star.title}
                      </text>
                    </g>
                  );
                })
              )}

              {/* Central Student Core */}
              <g>
                <circle
                  cx={CENTER_X}
                  cy={CENTER_Y}
                  r={46}
                  fill="#130A2C"
                  stroke={EMERALD}
                  strokeWidth={2.5}
                  strokeOpacity={0.7}
                />
                <circle
                  cx={CENTER_X}
                  cy={CENTER_Y}
                  r={38}
                  fill={VIOLET}
                  fillOpacity={0.28}
                />
                <text
                  x={CENTER_X}
                  y={CENTER_Y - 2}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="18"
                  fontWeight="800"
                >
                  {userInitials}
                </text>
                <text
                  x={CENTER_X}
                  y={CENTER_Y + 17}
                  textAnchor="middle"
                  fill={EMERALD}
                  fontSize="10.5"
                  fontWeight="800"
                >
                  LVL {galaxy.levelNumber}
                </text>
              </g>
            </g>
          </svg>
        )}

        {/* Zoom Controls */}
        <div className="fixed bottom-5 left-5 z-20 flex items-center gap-1.5 bg-[#0D0824]/90 backdrop-blur-md border border-white/10 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.18).toFixed(2))))}
            className="w-8 h-8 rounded-xl hover:bg-white/10 flex items-center justify-center cursor-pointer"
            title="დაპატარავება"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-bold px-1.5 text-white/70 min-w-[40px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.18).toFixed(2))))}
            className="w-8 h-8 rounded-xl hover:bg-white/10 flex items-center justify-center cursor-pointer"
            title="გადიდება"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="w-8 h-8 rounded-xl hover:bg-white/10 flex items-center justify-center cursor-pointer"
            title="ცენტრირება"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Selected Star Panel (Desktop Side Panel / Mobile Bottom Sheet) */}
        {selectedStar && (
          <aside className="fixed bottom-0 left-0 right-0 lg:bottom-auto lg:left-auto lg:top-20 lg:right-5 lg:w-[340px] z-30 rounded-t-3xl lg:rounded-3xl bg-[#110A29]/95 backdrop-blur-xl border border-white/15 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="text-[10px] font-bold text-[#C4B5FD] uppercase tracking-wider">
                  {selectedStar.courseTitle}
                </span>
                <h2 className="text-base font-extrabold text-white leading-snug">
                  {selectedStar.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStar(null)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={`px-2.5 py-1 rounded-full border text-[10px] ${(STATUS_META[selectedStar.status] || STATUS_META.unstarted).badgeClass}`}>
                  {(STATUS_META[selectedStar.status] || STATUS_META.unstarted).label}
                </span>
                <span className="text-white">{selectedStar.strengthPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(4, selectedStar.strengthPercent)}%`,
                    backgroundColor: (STATUS_META[selectedStar.status] || STATUS_META.unstarted).color,
                  }}
                />
              </div>
              <p className="text-[11px] text-white/60">
                {selectedStar.completedLessons}/{selectedStar.TotalLessons ?? selectedStar.totalLessons} ლექცია გავლილია
                {selectedStar.daysSinceReview != null
                  ? ` · ${selectedStar.daysSinceReview === 0 ? 'დღეს გამეორებულია' : `${selectedStar.daysSinceReview} დღეა არ გაგიმეორებია`}`
                  : ''}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={openRescueBlitz}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#7B2CFF] to-[#9333EA] hover:opacity-95 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>გადარჩენის ბლიცი (45 წმ)</span>
              </button>
              <button
                type="button"
                onClick={handleOpenLesson}
                className="w-full py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>გაკვეთილზე დაბრუნება</span>
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Rescue Blitz Modal */}
      {rescueOpen && selectedStar && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-3xl bg-[#130B2D] border border-white/15 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#00C896]">
                  გადარჩენის ბლიცი · 3 კითხვა
                </span>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  {selectedStar.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {!rescueResult && (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-300 text-xs font-mono font-bold">
                    {rescueTimeLeft}წმ
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setRescueOpen(false)}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {submittingRescue ? (
              <div className="py-10 flex flex-col items-center gap-3">
                <Loader2 className="w-8 h-8 text-[#00C896] animate-spin" />
                <p className="text-xs text-white/70">შედეგი ინახება...</p>
              </div>
            ) : rescueResult ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center">
                  {rescueResult.rescued ? (
                    <CheckCircle2 className="w-9 h-9 text-[#00C896]" />
                  ) : (
                    <AlertCircle className="w-9 h-9 text-amber-400" />
                  )}
                </div>
                <h4 className="text-lg font-extrabold">{rescueResult.message}</h4>
                <p className="text-xs text-white/65">
                  სწორი პასუხები: {rescueCorrect}/{(selectedStar.rescueQuestions || []).length}
                </p>
                <button
                  type="button"
                  onClick={() => setRescueOpen(false)}
                  className="px-6 py-2.5 rounded-xl bg-[#00C896] text-[#060214] text-sm font-extrabold cursor-pointer"
                >
                  გალაქტიკაში დაბრუნება
                </button>
              </div>
            ) : (
              (() => {
                const qs = selectedStar.rescueQuestions || [];
                const q = qs[rescueIndex];
                if (!q) return null;
                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-white/60 font-semibold">
                      <span>კითხვა {rescueIndex + 1} / {qs.length}</span>
                      <span>სწორი: {rescueCorrect}</span>
                    </div>
                    <p className="text-sm sm:text-base font-bold leading-relaxed text-white">
                      {q.questionText}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, idx) => {
                        const isPicked = rescuePicked === idx;
                        const isCorrect = idx === q.correctIndex;
                        let style = 'bg-white/5 border-white/10 hover:bg-white/10 text-white';
                        if (rescuePicked !== null) {
                          if (isCorrect) style = 'bg-[#00C896]/25 border-[#00C896] text-[#6FFBBE]';
                          else if (isPicked) style = 'bg-rose-500/25 border-rose-400 text-rose-200';
                          else style = 'bg-white/5 border-white/5 text-white/40';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={rescuePicked !== null}
                            onClick={() => handlePickRescueOption(idx)}
                            className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
