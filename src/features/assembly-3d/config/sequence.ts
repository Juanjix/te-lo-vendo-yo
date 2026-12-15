/**
 * Image-sequence variants rendered offline from the same scene (scripts/render-sequence.py).
 * Frame i of a variant shows timeline time `i * step / (SOURCE_FRAMES - 1) * TIMELINE_END`.
 */
import { TIMELINE_END } from './timeline'

/** Frames exported from the timeline (6 s × 16 fps + 1). */
export const SOURCE_FRAMES = 97

export interface SequenceVariant {
  readonly id: 'desktop' | 'mobile'
  readonly count: number
  /** Source frames between consecutive files. */
  readonly step: number
  readonly width: number
  readonly height: number
  /** Files loaded first so any scroll position has a nearby frame quickly. */
  readonly keyframeEvery: number
  /** Decoded bitmaps kept in memory (LRU). */
  readonly cacheSize: number
  /** Horizontal shift (fraction of width) applied when drawing, to leave room for the text column. */
  readonly offsetX: number
  /** Vertical anchor of the crop when the box is wider than the frame (0 top, 1 bottom). */
  readonly anchorY: number
}

export const SEQUENCES: Record<SequenceVariant['id'], SequenceVariant> = {
  desktop: {
    id: 'desktop',
    count: 49,
    step: 2,
    width: 1280,
    height: 720,
    keyframeEvery: 8,
    cacheSize: 24,
    offsetX: 0.16,
    anchorY: 0.5,
  },
  mobile: {
    id: 'mobile',
    count: 25,
    step: 4,
    width: 720,
    height: 900,
    keyframeEvery: 4,
    cacheSize: 12,
    offsetX: 0,
    anchorY: 0.72,
  },
}

export const SEQUENCE_BASE = '/prototype-media/assembly'

export function frameUrl(variant: SequenceVariant, index: number): string {
  return `${SEQUENCE_BASE}/${variant.id}/frame-${String(index * variant.step).padStart(4, '0')}.webp`
}

export function frameIndexAt(variant: SequenceVariant, time: number): number {
  const t = Math.min(Math.max(time, 0), TIMELINE_END)
  return Math.round((t / TIMELINE_END) * (variant.count - 1))
}

/** Loading order: coarse keyframes first, then progressively finer gaps. */
export function loadOrder(variant: SequenceVariant): number[] {
  const order: number[] = []
  const seen = new Set<number>()
  for (let step = variant.keyframeEvery; step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < variant.count; i += step) {
      if (!seen.has(i)) {
        seen.add(i)
        order.push(i)
      }
    }
    if (step === 1) break
  }
  // The final (assembled) frame comes right after the first one: both ends are always available.
  const last = variant.count - 1
  return [order[0]!, last, ...order.slice(1).filter((i) => i !== last)]
}

export const POSTERS = {
  desktop: { src: `${SEQUENCE_BASE}/poster-desktop.webp`, width: 1280, height: 720 },
  mobile: { src: `${SEQUENCE_BASE}/poster-mobile.webp`, width: 720, height: 900 },
  final: { src: `${SEQUENCE_BASE}/final-desktop.webp`, width: 1280, height: 720 },
} as const
