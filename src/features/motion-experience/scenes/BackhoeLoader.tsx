import type { ReactNode } from 'react'
import {
  PARTS,
  cameraTransformAttr,
  partTransformAttr,
  type PartId,
  type SceneState,
} from '../config/parts'

/**
 * Conceptual backhoe loader, drawn as layered SVG for the Motion Lab proof of concept (Strategy C).
 * It is an original stylised illustration, not a real make or model, and not inventory.
 * Every part is drawn twice: a blueprint outline (`.bh-line`) and a painted body (`.bh-fill`).
 * Transforms and opacities are SVG presentation attributes (never `style`), so the server-rendered
 * frames stay compatible with the strict CSP; GSAP later drives the same values through the CSSOM.
 */

const Y = '#ffc400' // signal
const Y2 = '#e0a800' // signal, shaded
const INK = '#141414'
const STEEL = '#3a3e42'
const GLASS = '#9fb4c4'
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const }

const SHAPES: Record<PartId, ReactNode> = {
  stabilizers: (
    <>
      <rect x="225" y="478" width="26" height="122" fill={STEEL} {...S} />
      <rect x="205" y="598" width="66" height="14" fill={INK} {...S} />
    </>
  ),
  backhoeStick: (
    <>
      <path d="M120 232 L158 246 L98 492 L60 480 Z" fill={Y} {...S} />
      <line
        x1="150"
        y1="270"
        x2="108"
        y2="440"
        stroke="#8a8f94"
        strokeWidth="9"
        strokeLinecap="round"
      />
    </>
  ),
  backhoeBoom: (
    <>
      <path d="M290 468 L252 486 L118 252 L152 226 Z" fill={Y} {...S} />
      <line
        x1="262"
        y1="440"
        x2="160"
        y2="268"
        stroke="#8a8f94"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle cx="135" cy="240" r="10" fill={INK} />
    </>
  ),
  backhoeBucket: (
    <>
      <path d="M38 470 L112 482 L106 542 L80 564 L34 532 Z" fill={Y} {...S} />
      <path
        d="M40 532 L34 548 M56 546 L52 562 M72 556 L70 572"
        stroke={INK}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </>
  ),
  chassis: (
    <>
      <path d="M250 455 L960 455 L985 500 L960 530 L265 530 Z" fill={Y2} {...S} />
      <path d="M270 472 A115 115 0 0 1 490 472 L468 472 A93 93 0 0 0 292 472 Z" fill={Y} {...S} />
      <path d="M800 500 A80 80 0 0 1 960 500 L940 500 A60 60 0 0 0 820 500 Z" fill={Y} {...S} />
      <rect x="520" y="500" width="60" height="12" fill={INK} />
    </>
  ),
  cab: (
    <>
      <path d="M440 222 L650 222 L676 455 L424 455 Z" fill={Y} {...S} />
      <rect x="420" y="202" width="250" height="24" rx="4" fill={INK} />
      <path d="M462 246 L545 246 L545 372 L454 372 Z" fill={GLASS} {...S} />
      <path d="M560 246 L636 246 L652 372 L560 372 Z" fill={GLASS} {...S} />
      <rect x="520" y="392" width="30" height="8" rx="3" fill={INK} />
    </>
  ),
  exhaust: (
    <>
      <rect x="740" y="296" width="16" height="70" fill={INK} />
      <rect x="736" y="292" width="24" height="10" rx="2" fill={STEEL} />
    </>
  ),
  engineHood: (
    <>
      <path d="M680 362 L902 374 L946 455 L680 455 Z" fill={Y} {...S} />
      <path
        d="M910 392 L936 440 M898 392 L922 440 M886 392 L908 440"
        stroke={INK}
        strokeWidth="4"
      />
      <circle cx="928" cy="388" r="9" fill="#fff3c4" stroke={INK} strokeWidth="3" />
      <line x1="700" y1="400" x2="860" y2="406" stroke={Y2} strokeWidth="6" />
    </>
  ),
  loaderArm: (
    <>
      <path d="M648 432 L700 408 L1012 450 L1022 482 L990 492 L690 448 Z" fill={Y} {...S} />
      <line
        x1="722"
        y1="474"
        x2="962"
        y2="506"
        stroke="#8a8f94"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </>
  ),
  loaderBucket: (
    <>
      <path d="M998 418 L1106 430 L1126 576 L1014 592 L988 560 Z" fill={Y} {...S} />
      <path d="M1010 450 L1094 460 L1108 566 L1024 576 Z" fill={Y2} />
      <path
        d="M1030 592 L1032 606 M1062 588 L1064 602 M1094 584 L1096 598"
        stroke={INK}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </>
  ),
  rearWheel: (
    <>
      <circle cx="380" cy="540" r="95" fill="#1d1f21" {...S} />
      <circle
        cx="380"
        cy="540"
        r="78"
        fill="none"
        stroke={STEEL}
        strokeWidth="10"
        strokeDasharray="14 10"
      />
      <circle cx="380" cy="540" r="50" fill={Y} {...S} />
      <circle cx="380" cy="540" r="14" fill={INK} />
      <path
        d="M380 498 L380 512 M422 540 L408 540 M380 582 L380 568 M338 540 L352 540"
        stroke={INK}
        strokeWidth="6"
        strokeLinecap="round"
      />
    </>
  ),
  frontWheel: (
    <>
      <circle cx="880" cy="570" r="65" fill="#1d1f21" {...S} />
      <circle
        cx="880"
        cy="570"
        r="52"
        fill="none"
        stroke={STEEL}
        strokeWidth="8"
        strokeDasharray="10 8"
      />
      <circle cx="880" cy="570" r="32" fill={Y} {...S} />
      <circle cx="880" cy="570" r="10" fill={INK} />
    </>
  ),
}

const CALLOUTS: ReadonlyArray<{ text: string; from: [number, number]; to: [number, number] }> = [
  { text: 'Cabina', from: [550, 230], to: [560, 120] },
  { text: 'Brazo excavador', from: [180, 300], to: [150, 150] },
  { text: 'Pala delantera', from: [1060, 440], to: [1010, 330] },
  { text: 'Ruedas', from: [380, 630], to: [520, 660] },
]

const fmt = (n: number) => Math.round(n * 100) / 100

export function BackhoeLoader({
  state,
  idPrefix,
  title,
  className,
}: {
  state: SceneState
  /** Unique per instance: gradient and pattern ids must not collide on the page. */
  idPrefix: string
  /** Accessible name. Omit for decorative instances. */
  title?: string
  className?: string
}) {
  const camera = cameraTransformAttr(state.camera) ?? undefined
  return (
    <svg
      viewBox="0 0 1200 680"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <pattern id={`${idPrefix}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0 L0 0 0 40" fill="none" stroke="#3d5468" strokeWidth="1" />
        </pattern>
        <radialGradient id={`${idPrefix}-glow`} cx="0.55" cy="0.55" r="0.6">
          <stop offset="0" stopColor="#ffe9a3" stopOpacity="0.32" />
          <stop offset="0.55" stopColor="#ffc400" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffc400" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="680" fill="#141414" />
      <g data-layer="grid" opacity={fmt(state.grid)}>
        <rect width="1200" height="680" fill={`url(#${idPrefix}-grid)`} />
        <line
          x1="0"
          y1="636"
          x2="1200"
          y2="636"
          stroke="#5c7d99"
          strokeWidth="1.5"
          strokeDasharray="8 6"
        />
      </g>
      <g data-layer="glow" opacity={fmt(state.glow)}>
        <rect width="1200" height="680" fill={`url(#${idPrefix}-glow)`} />
        <rect x="0" y="636" width="1200" height="44" fill="#24272a" />
        <ellipse cx="600" cy="640" rx="520" ry="16" fill="#000" opacity="0.45" />
      </g>
      <g data-layer="machine" transform={camera}>
        {PARTS.map((part) => (
          <g
            key={part.id}
            data-part={part.id}
            transform={partTransformAttr(part, state.parts[part.id]) ?? undefined}
          >
            <g className="bh-line">{SHAPES[part.id]}</g>
            <g className="bh-fill" opacity={fmt(state.fill)}>
              {SHAPES[part.id]}
            </g>
          </g>
        ))}
      </g>
      <g data-layer="callouts" opacity={fmt(state.callouts)} className="bh-callouts">
        {CALLOUTS.map((c) => (
          <g key={c.text}>
            <circle cx={c.from[0]} cy={c.from[1]} r="5" fill="#9fc3e0" />
            <line
              x1={c.from[0]}
              y1={c.from[1]}
              x2={c.to[0]}
              y2={c.to[1]}
              stroke="#9fc3e0"
              strokeWidth="1.5"
            />
            <text x={c.to[0]} y={c.to[1] - 10} fill="#d6e6f2" fontSize="22" textAnchor="middle">
              {c.text}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}
