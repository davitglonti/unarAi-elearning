import React from "react";

/**
 * UnarFox — Production React Component for UnarAi (Vite/React)
 * Loads only ~25-35 KB of WebP layers for the active variant (no JS bundle bloat!).
 *
 * Setup:
 *   1. Copy `public/assets/fox/` into your project's `public/assets/fox/`
 *   2. Copy this file to `src/components/UnarFox.jsx`
 *   3. Use: <UnarFox variant="welcome" size={160} />
 *
 * Variants: "welcome" | "thinking" | "celebrate" | "mentor" | "404" | "empty"
 */

const STYLES = `.ufx {
  position: relative;
  display: inline-block;
  user-select: none;
  -webkit-user-drag: none;
  flex-shrink: 0;
  overflow: visible;
}
.ufx-stage {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 90%;
  will-change: transform;
}
.ufx-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
  -webkit-user-drag: none;
}
.ufx-tail { z-index: 1; will-change: transform; }
.ufx-torso { z-index: 2; }
.ufx-limb { z-index: 3; will-change: transform; }
.ufx-head-wrap {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 4;
  pointer-events: none;
  will-change: transform;
}
.ufx-float { z-index: 5; will-change: transform, opacity; }
.ufx-fx {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 6;
  pointer-events: none;
  overflow: visible;
}

/* Blinking Eyelids (inside head-wrap so they move WITH the head!) */
.ufx-blink {
  transform-box: fill-box;
  transform-origin: 50% 0%;
  animation: ufx-blink-anim 4.2s ease-in-out infinite;
}
.ufx--empty .ufx-blink {
  animation: ufx-sleepy-blink 4.8s ease-in-out infinite;
}
@keyframes ufx-blink-anim {
  0%, 91%, 100% { transform: scaleY(0); opacity: 0; }
  93% { opacity: 1; }
  95.5% { transform: scaleY(1); opacity: 1; }
  98% { transform: scaleY(0); opacity: 0; }
}
@keyframes ufx-sleepy-blink {
  0%, 76%, 100% { transform: scaleY(0); opacity: 0; }
  80% { opacity: 1; }
  88% { transform: scaleY(1); opacity: 1; }
  96% { transform: scaleY(0); opacity: 0; }
}

/* ================= 1. WELCOME (Waving arm + happy head tilt + brisk tail wag) ================= */
.ufx--welcome .ufx-stage {
  animation: ufx-welcome-body 2.4s ease-in-out infinite;
}
.ufx--welcome .ufx-head-wrap {
  animation: ufx-welcome-head 2.4s ease-in-out infinite;
}
.ufx--welcome .ufx-limb--arm_r {
  animation: ufx-welcome-wave 0.72s ease-in-out infinite;
}
.ufx--welcome .ufx-tail {
  animation: ufx-tail-left-fast 0.95s ease-in-out infinite;
}
.ufx--welcome .ufx-spark {
  transform-box: fill-box;
  transform-origin: center;
  animation: ufx-spark-pop 1.8s ease-in-out infinite;
}
@keyframes ufx-welcome-body {
  0%, 100% { transform: translateY(0) scaleY(1); }
  50% { transform: translateY(-2.4%) scaleY(1.015); }
}
@keyframes ufx-welcome-head {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  25% { transform: rotate(4.2deg) translateY(-1.2%); }
  75% { transform: rotate(-3.2deg) translateY(-0.6%); }
}
@keyframes ufx-welcome-wave {
  0%, 100% { transform: rotate(-6deg); }
  50% { transform: rotate(15deg); }
}

/* ================= 2. THINKING (Curious head tilt + raised paw gesture + glowing stars) ================= */
.ufx--thinking .ufx-stage {
  animation: ufx-thinking-body 3.6s ease-in-out infinite;
}
.ufx--thinking .ufx-head-wrap {
  animation: ufx-thinking-head 3.6s ease-in-out infinite;
}
.ufx--thinking .ufx-limb--arm_r {
  animation: ufx-thinking-paw 2.2s ease-in-out infinite;
}
.ufx--thinking .ufx-tail {
  animation: ufx-tail-left-slow 2.4s ease-in-out infinite;
}
.ufx--thinking .ufx-float {
  transform-origin: 76% 18%;
  animation: ufx-thinking-stars 2.4s ease-in-out infinite;
}
.ufx--thinking .ufx-aura {
  transform-box: fill-box;
  transform-origin: center;
  animation: ufx-aura-pulse 2.4s ease-in-out infinite;
}
@keyframes ufx-thinking-body {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-1.6%); }
}
@keyframes ufx-thinking-head {
  0%, 100% { transform: rotate(0deg); }
  40% { transform: rotate(-5.2deg) translateY(-0.8%); }
  78% { transform: rotate(2.8deg); }
}
@keyframes ufx-thinking-paw {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(10deg) translateY(-1%); }
}
@keyframes ufx-thinking-stars {
  0%, 100% { transform: translateY(0) scale(1) rotate(0deg); filter: drop-shadow(0 0 6px rgba(253, 224, 71, 0.5)); }
  50% { transform: translateY(-3.5%) scale(1.1) rotate(6deg); filter: drop-shadow(0 0 16px rgba(253, 224, 71, 0.9)); }
}
@keyframes ufx-aura-pulse {
  0%, 100% { opacity: 0.16; transform: scale(0.85); }
  50% { opacity: 0.55; transform: scale(1.22); }
}

/* ================= 3. CELEBRATE (Victory hop + BOTH arms pumping + joyful head + falling confetti) ================= */
.ufx--celebrate .ufx-stage {
  animation: ufx-celebrate-body 1.35s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
}
.ufx--celebrate .ufx-head-wrap {
  animation: ufx-celebrate-head 1.35s ease-in-out infinite;
}
.ufx--celebrate .ufx-limb--arm_l {
  animation: ufx-celebrate-arm-l 0.68s ease-in-out infinite;
}
.ufx--celebrate .ufx-limb--arm_r {
  animation: ufx-celebrate-arm-r 0.68s ease-in-out infinite;
}
.ufx--celebrate .ufx-tail {
  animation: ufx-tail-right-fast 0.72s ease-in-out infinite;
}
.ufx--celebrate .ufx-float {
  transform-origin: 50% 35%;
  animation: ufx-confetti-drift 2.0s ease-in-out infinite;
}
.ufx--celebrate .ufx-c1 { animation: ufx-fall 2.4s linear infinite; }
.ufx--celebrate .ufx-c2 { animation: ufx-fall 2.8s linear 0.5s infinite; }
.ufx--celebrate .ufx-c3 { animation: ufx-fall 2.2s linear 1.0s infinite; }
.ufx--celebrate .ufx-c4 { animation: ufx-fall 2.6s linear 1.5s infinite; }
.ufx--celebrate .ufx-c5 { animation: ufx-fall 3.0s linear 0.2s infinite; }
.ufx--celebrate .ufx-c6 { animation: ufx-fall 2.5s linear 0.9s infinite; }
@keyframes ufx-celebrate-body {
  0%, 100% { transform: translateY(0) scale(1, 1); }
  18% { transform: translateY(1.5%) scale(1.03, 0.96); }
  50% { transform: translateY(-6.5%) scale(0.98, 1.03); }
  84% { transform: translateY(1%) scale(1.02, 0.98); }
}
@keyframes ufx-celebrate-head {
  0%, 100% { transform: rotate(0deg); }
  30% { transform: rotate(-4.5deg) translateY(-1.5%); }
  70% { transform: rotate(4.5deg) translateY(-1.5%); }
}
@keyframes ufx-celebrate-arm-l {
  0%, 100% { transform: rotate(4deg); }
  50% { transform: rotate(-14deg); }
}
@keyframes ufx-celebrate-arm-r {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(14deg); }
}
@keyframes ufx-confetti-drift {
  0%, 100% { transform: translateY(0) scale(1); }
  50% { transform: translateY(-3.5%) scale(1.04); }
}
@keyframes ufx-fall {
  0% { transform: translateY(-20px) rotate(0deg); opacity: 0; }
  15% { opacity: 0.95; }
  85% { opacity: 0.9; }
  100% { transform: translateY(85px) rotate(220deg); opacity: 0; }
}

/* ================= 4. MENTOR (Reading head nod + gentle book bob + glasses glint) ================= */
.ufx--mentor .ufx-stage {
  animation: ufx-mentor-body 3.2s ease-in-out infinite;
}
.ufx--mentor .ufx-head-wrap {
  animation: ufx-mentor-head 3.2s ease-in-out infinite;
}
.ufx--mentor .ufx-limb--book {
  animation: ufx-mentor-book 3.2s ease-in-out infinite;
}
.ufx--mentor .ufx-tail {
  animation: ufx-tail-left-slow 2.4s ease-in-out infinite;
}
.ufx--mentor .ufx-glint {
  animation: ufx-glint-sweep 4.0s ease-in-out infinite;
}
@keyframes ufx-mentor-body {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-1.4%); }
}
@keyframes ufx-mentor-head {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  35% { transform: rotate(3.2deg) translateY(1.2%); }
  70% { transform: rotate(-2.5deg) translateY(0.4%); }
}
@keyframes ufx-mentor-book {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  50% { transform: rotate(-3.5deg) translateY(-1.8%); }
}

/* ================= 5. 404 (Magnifying glass scanning + searching head tilt + droopy tail) ================= */
.ufx--404 .ufx-stage {
  animation: ufx-404-body 3.4s ease-in-out infinite;
}
.ufx--404 .ufx-head-wrap {
  animation: ufx-404-head 3.4s ease-in-out infinite;
}
.ufx--404 .ufx-limb--mag {
  animation: ufx-404-mag 2.4s ease-in-out infinite;
}
.ufx--404 .ufx-tail {
  animation: ufx-tail-right-slow 2.8s ease-in-out infinite;
}
.ufx--404 .ufx-glint {
  animation: ufx-glint-sweep 3.2s ease-in-out infinite;
}
@keyframes ufx-404-body {
  0%, 100% { transform: translateX(0); }
  50% { transform: translateX(-1.2%); }
}
@keyframes ufx-404-head {
  0%, 100% { transform: rotate(0deg); }
  30% { transform: rotate(-5.5deg) translateY(0.8%); }
  72% { transform: rotate(4.2deg) translateY(-0.5%); }
}
@keyframes ufx-404-mag {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  45% { transform: rotate(-13deg) translateY(-2.4%); }
  75% { transform: rotate(6deg) translateY(0.8%); }
}

/* ================= 6. EMPTY (Cozy sleepy nod + heavy blinks + warm rising steam + slow tail) ================= */
.ufx--empty .ufx-stage {
  animation: ufx-empty-body 4.2s ease-in-out infinite;
}
.ufx--empty .ufx-head-wrap {
  animation: ufx-empty-head 4.2s ease-in-out infinite;
}
.ufx--empty .ufx-tail {
  animation: ufx-tail-right-slow 3.2s ease-in-out infinite;
}
.ufx--empty .ufx-steam-1 { animation: ufx-steam 3.0s ease-out infinite; }
.ufx--empty .ufx-steam-2 { animation: ufx-steam 3.0s ease-out 1.0s infinite; }
.ufx--empty .ufx-steam-3 { animation: ufx-steam 3.0s ease-out 2.0s infinite; }
@keyframes ufx-empty-body {
  0%, 100% { transform: scaleY(1) translateY(0); }
  50% { transform: scaleY(1.018) translateY(-1%); }
}
@keyframes ufx-empty-head {
  0%, 100% { transform: rotate(0deg) translateY(0); }
  50% { transform: rotate(3.2deg) translateY(1.2%); }
}
@keyframes ufx-steam {
  0% { transform: translateY(10px) translateX(0) scale(0.75); opacity: 0; }
  25% { opacity: 0.7; }
  75% { opacity: 0.35; }
  100% { transform: translateY(-38px) translateX(7px) scale(1.28); opacity: 0; }
}

/* Shared Tail & Accent Keyframes */
@keyframes ufx-tail-left-fast {
  0%, 100% { transform: rotate(-2deg); }
  50% { transform: rotate(12deg); }
}
@keyframes ufx-tail-left-slow {
  0%, 100% { transform: rotate(-1deg); }
  50% { transform: rotate(8deg); }
}
@keyframes ufx-tail-right-fast {
  0%, 100% { transform: rotate(2deg); }
  50% { transform: rotate(-13deg); }
}
@keyframes ufx-tail-right-slow {
  0%, 100% { transform: rotate(1deg); }
  50% { transform: rotate(-8deg); }
}
@keyframes ufx-spark-pop {
  0%, 100% { transform: scale(0.55) rotate(0deg); opacity: 0.25; }
  50% { transform: scale(1.15) rotate(20deg); opacity: 0.95; }
}
@keyframes ufx-glint-sweep {
  0%, 60%, 100% { transform: translateX(-28px); opacity: 0; }
  72% { opacity: 0.65; }
  88% { transform: translateX(28px); opacity: 0; }
}
.ufx--paused *, .ufx--paused *::before, .ufx--paused *::after {
  animation-play-state: paused !important;
}
@media (prefers-reduced-motion: reduce) {
  .ufx *, .ufx *::before, .ufx *::after {
    animation: none !important;
    transition: none !important;
  }
}`;

const RIGS = {
  welcome: {
    headPivot: [51.2, 49.2],
    tailPivot: [32.8, 79.1],
    limbs: [{ name: "arm_r", file: "welcome_arm_r.webp", pivot: [66.0, 55.7] }],
    hasFloat: false,
  },
  thinking: {
    headPivot: [49.2, 50.4],
    tailPivot: [37.1, 79.1],
    limbs: [{ name: "arm_r", file: "thinking_arm_r.webp", pivot: [65.4, 56.6] }],
    hasFloat: true,
  },
  celebrate: {
    headPivot: [50.8, 48.0],
    tailPivot: [66.8, 72.7],
    limbs: [
      { name: "arm_l", file: "celebrate_arm_l.webp", pivot: [37.5, 55.1] },
      { name: "arm_r", file: "celebrate_arm_r.webp", pivot: [65.6, 55.1] },
    ],
    hasFloat: true,
  },
  mentor: {
    headPivot: [51.2, 52.0],
    tailPivot: [33.6, 79.3],
    limbs: [{ name: "book", file: "mentor_book.webp", pivot: [54.7, 69.3] }],
    hasFloat: false,
  },
  "404": {
    headPivot: [49.2, 51.6],
    tailPivot: [69.5, 80.5],
    limbs: [{ name: "mag", file: "404_mag.webp", pivot: [40.0, 64.5] }],
    hasFloat: false,
  },
  empty: {
    headPivot: [41.4, 48.0],
    tailPivot: [51.2, 69.9],
    limbs: [],
    hasFloat: false,
  },
};

let stylesInjected = false;
function ensureStyles() {
  if (stylesInjected || typeof document === "undefined") return;
  if (!document.getElementById("unar-fox-exact-styles")) {
    const tag = document.createElement("style");
    tag.id = "unar-fox-exact-styles";
    tag.textContent = STYLES;
    document.head.appendChild(tag);
  }
  stylesInjected = true;
}

function HeadOverlay({ variant }) {
  switch (variant) {
    case "welcome":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <g className="ufx-blink">
            <ellipse cx="212" cy="182" rx="23" ry="23" fill="#ED9752" />
            <path d="M191 184 Q212 197 233 183" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
          <g className="ufx-blink">
            <ellipse cx="305" cy="170" rx="23" ry="23" fill="#ED9752" />
            <path d="M284 172 Q305 185 326 170" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "thinking":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <g className="ufx-blink">
            <ellipse cx="204" cy="184" rx="22" ry="22" fill="#ED9752" />
            <path d="M184 186 Q204 198 224 185" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
          <g className="ufx-blink">
            <ellipse cx="294" cy="166" rx="22" ry="22" fill="#ED9752" />
            <path d="M274 168 Q294 180 314 167" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "mentor":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <defs>
            <clipPath id="ufxLensL"><circle cx="212" cy="194" r="33" /></clipPath>
            <clipPath id="ufxLensR"><circle cx="307" cy="184" r="33" /></clipPath>
          </defs>
          <g className="ufx-blink">
            <ellipse cx="212" cy="194" rx="20" ry="20" fill="#ED9752" />
            <path d="M194 196 Q212 206 230 195" fill="none" stroke="#4A2714" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className="ufx-blink">
            <ellipse cx="306" cy="185" rx="20" ry="20" fill="#ED9752" />
            <path d="M288 187 Q306 197 324 186" fill="none" stroke="#4A2714" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g clipPath="url(#ufxLensL)"><rect className="ufx-glint" x="195" y="148" width="16" height="92" transform="rotate(24 212 194)" fill="#FFFFFF" opacity="0.45" /></g>
          <g clipPath="url(#ufxLensR)"><rect className="ufx-glint" x="290" y="138" width="16" height="92" transform="rotate(24 307 184)" fill="#FFFFFF" opacity="0.45" /></g>
        </svg>
      );
    case "404":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <g className="ufx-blink">
            <ellipse cx="212" cy="180" rx="22" ry="22" fill="#ED9752" />
            <path d="M192 184 Q212 194 232 182" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
          <g className="ufx-blink">
            <ellipse cx="300" cy="182" rx="22" ry="22" fill="#ED9752" />
            <path d="M280 184 Q300 194 320 184" fill="none" stroke="#4A2714" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        </svg>
      );
    case "empty":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <g className="ufx-blink">
            <ellipse cx="174" cy="180" rx="21" ry="15" fill="#F09B54" />
            <path d="M156 182 Q174 190 192 182" fill="none" stroke="#4A2714" strokeWidth="4" strokeLinecap="round" />
          </g>
          <g className="ufx-blink">
            <ellipse cx="250" cy="184" rx="21" ry="15" fill="#F09B54" />
            <path d="M232 186 Q250 194 268 186" fill="none" stroke="#4A2714" strokeWidth="4" strokeLinecap="round" />
          </g>
        </svg>
      );
    default:
      return null;
  }
}

function StageOverlay({ variant }) {
  switch (variant) {
    case "welcome":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <g className="ufx-spark">
            <path d="M448 186 L452 197 L463 201 L452 205 L448 216 L444 205 L433 201 L444 197 Z" fill="#FDE047" opacity="0.92" />
            <circle cx="470" cy="226" r="3.5" fill="#C4B5FD" opacity="0.85" />
          </g>
        </svg>
      );
    case "thinking":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <defs>
            <radialGradient id="ufxThinkGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FDE047" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="ufx-aura" cx="395" cy="86" r="56" fill="url(#ufxThinkGlow)" />
        </svg>
      );
    case "celebrate":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <rect className="ufx-c1" x="95" y="42" width="12" height="6" rx="2" fill="#FCD34D" />
          <rect className="ufx-c2" x="415" y="54" width="12" height="6" rx="2" fill="#A78BFA" />
          <circle className="ufx-c3" cx="152" cy="28" r="4.2" fill="#C084FC" />
          <circle className="ufx-c4" cx="358" cy="34" r="4.2" fill="#FDE047" />
          <rect className="ufx-c5" x="210" y="18" width="10" height="5" rx="2" fill="#FDE047" />
          <rect className="ufx-c6" x="305" y="24" width="10" height="5" rx="2" fill="#8B5CF6" />
        </svg>
      );
    case "empty":
      return (
        <svg className="ufx-fx" viewBox="0 0 512 512" aria-hidden="true">
          <path className="ufx-steam-1" d="M180 324 Q172 306 182 290 Q192 274 184 258" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
          <path className="ufx-steam-2" d="M196 320 Q204 303 194 286 Q186 270 195 254" fill="none" stroke="#FDE68A" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
          <path className="ufx-steam-3" d="M188 326 Q182 310 190 294 Q198 280 190 264" fill="none" stroke="#E9D5FF" strokeWidth="3.5" strokeLinecap="round" opacity="0.35" />
        </svg>
      );
    default:
      return null;
  }
}

export function UnarFox({
  variant = "welcome",
  size = 160,
  basePath = "/assets/fox",
  paused = false,
  className = "",
  alt,
}) {
  ensureStyles();
  const key = RIGS[variant] ? variant : "welcome";
  const r = RIGS[key];
  const base = basePath.replace(/\/$/, "");

  return (
    <div
      className={`ufx ufx--${key} ${paused ? "ufx--paused" : ""} ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={alt || `UnarAi Fox - ${key}`}
    >
      <div className="ufx-stage">
        <img
          className="ufx-layer ufx-tail"
          src={`${base}/${key}_tail.webp`}
          alt=""
          draggable={false}
          style={{ transformOrigin: `${r.tailPivot[0]}% ${r.tailPivot[1]}%` }}
        />
        <img className="ufx-layer ufx-torso" src={`${base}/${key}_torso.webp`} alt="" draggable={false} />
        {r.limbs.map((limb) => (
          <img
            key={limb.name}
            className={`ufx-layer ufx-limb ufx-limb--${limb.name}`}
            src={`${base}/${limb.file}`}
            alt=""
            draggable={false}
            style={{ transformOrigin: `${limb.pivot[0]}% ${limb.pivot[1]}%` }}
          />
        ))}
        <div
          className="ufx-head-wrap"
          style={{ transformOrigin: `${r.headPivot[0]}% ${r.headPivot[1]}%` }}
        >
          <img className="ufx-layer" src={`${base}/${key}_head.webp`} alt="" draggable={false} />
          <HeadOverlay variant={key} />
        </div>
        {r.hasFloat && (
          <img className="ufx-layer ufx-float" src={`${base}/${key}_float.webp`} alt="" draggable={false} />
        )}
        <StageOverlay variant={key} />
      </div>
    </div>
  );
}

export default UnarFox;
