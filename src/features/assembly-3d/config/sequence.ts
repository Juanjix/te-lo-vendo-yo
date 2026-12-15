/**
 * Image-sequence variants rendered offline (scripts/render-sequence.py, scripts/model-pickup.py).
 * For the assembly, frame i of a variant shows timeline time `i * step / (SOURCE_FRAMES - 1) * TIMELINE_END`.
 */
import { TIMELINE_END } from './timeline'

/** Frames exported from the assembly timeline (6 s × 16 fps + 1). */
export const SOURCE_FRAMES = 97

export interface SequenceVariant {
  readonly id: string
  /** Folder that holds `<folder>/frame-NNNN.webp`. */
  readonly base: string
  readonly folder: 'desktop' | 'mobile'
  readonly count: number
  /** Source frames between consecutive files (file names use the source frame number). */
  readonly step: number
  readonly width: number
  readonly height: number
  /** Files loaded first so any scroll position has a nearby frame quickly. */
  readonly keyframeEvery: number
  /** Decoded frames kept in memory (LRU). Halved on devices reporting ≤ 4 GB. */
  readonly cacheSize: number
  /** Horizontal shift (fraction of width) applied when drawing, to leave room for the text column. */
  readonly offsetX: number
  /** Vertical anchor of the crop when the box is wider than the frame (0 top, 1 bottom). */
  readonly anchorY: number
  /** Scale relative to object-fit: cover (< 1 leaves studio around the subject). Default 1. */
  readonly zoom?: number
}

const variant = (v: Omit<SequenceVariant, 'id'>): SequenceVariant => ({
  ...v,
  id: `${v.base}/${v.folder}`,
})

/** RFC-002.2 experiment (kept unchanged as a baseline). */
export const SEQUENCES = {
  desktop: variant({
    base: '/prototype-media/assembly',
    folder: 'desktop',
    count: 49,
    step: 2,
    width: 1280,
    height: 720,
    keyframeEvery: 8,
    cacheSize: 24,
    offsetX: 0.16,
    anchorY: 0.5,
  }),
  mobile: variant({
    base: '/prototype-media/assembly',
    folder: 'mobile',
    count: 25,
    step: 4,
    width: 720,
    height: 900,
    keyframeEvery: 4,
    cacheSize: 12,
    offsetX: 0,
    anchorY: 0.72,
  }),
} as const

/** RFC-002.3 homepage candidate: re-rendered with the refined pipeline (v3). */
export const HOME_SEQUENCES = {
  desktop: variant({
    base: '/prototype-media/home',
    folder: 'desktop',
    count: 49,
    step: 2,
    width: 1280,
    height: 720,
    keyframeEvery: 8,
    cacheSize: 24,
    offsetX: 0.07,
    anchorY: 1,
    zoom: 0.85,
  }),
  mobile: variant({
    base: '/prototype-media/home',
    folder: 'mobile',
    count: 25,
    step: 4,
    width: 720,
    height: 900,
    keyframeEvery: 4,
    cacheSize: 8,
    offsetX: 0,
    anchorY: 0.78,
  }),
} as const

/** Vehicle turntable (scroll-driven rotation), RFC-002.3. Not tied to the assembly timeline. */
export const VEHICLE_SEQUENCES = {
  desktop: variant({
    base: '/prototype-media/vehicle',
    folder: 'desktop',
    count: 24,
    step: 1,
    width: 1280,
    height: 720,
    keyframeEvery: 4,
    cacheSize: 12,
    offsetX: 0,
    anchorY: 0.55,
  }),
  mobile: variant({
    base: '/prototype-media/vehicle',
    folder: 'mobile',
    count: 12,
    step: 1,
    width: 640,
    height: 400,
    keyframeEvery: 3,
    cacheSize: 6,
    offsetX: 0,
    anchorY: 0.5,
  }),
} as const

export function frameUrl(v: SequenceVariant, index: number): string {
  return `${v.base}/${v.folder}/frame-${String(index * v.step).padStart(4, '0')}.webp`
}

export function frameIndexAt(v: SequenceVariant, time: number): number {
  return frameIndexAtProgress(v, Math.min(Math.max(time, 0), TIMELINE_END) / TIMELINE_END)
}

export function frameIndexAtProgress(v: SequenceVariant, progress: number): number {
  return Math.round(Math.min(Math.max(progress, 0), 1) * (v.count - 1))
}

/** Loading order: first and last frame, then coarse keyframes, then progressively finer gaps. */
export function loadOrder(v: SequenceVariant): number[] {
  const order: number[] = []
  const seen = new Set<number>()
  for (let step = v.keyframeEvery; step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < v.count; i += step) {
      if (!seen.has(i)) {
        seen.add(i)
        order.push(i)
      }
    }
    if (step === 1) break
  }
  const last = v.count - 1
  return [order[0]!, last, ...order.slice(1).filter((i) => i !== last)]
}

const A = '/prototype-media/assembly'
export const POSTERS = {
  desktop: { src: `${A}/poster-desktop.webp`, width: 1280, height: 720 },
  mobile: { src: `${A}/poster-mobile.webp`, width: 720, height: 900 },
  final: { src: `${A}/final-desktop.webp`, width: 1280, height: 720 },
} as const

const H = '/prototype-media/home'
export const HOME_POSTERS = {
  desktop: { src: `${H}/poster-desktop.webp`, width: 1280, height: 720 },
  mobile: { src: `${H}/poster-mobile.webp`, width: 720, height: 900 },
  final: { src: `${H}/final-desktop.webp`, width: 1280, height: 720 },
} as const

const V = '/prototype-media/vehicle'
export const VEHICLE_POSTERS = {
  desktop: { src: `${V}/poster-desktop.webp`, width: 1280, height: 720 },
  mobile: { src: `${V}/poster-mobile.webp`, width: 640, height: 400 },
} as const
