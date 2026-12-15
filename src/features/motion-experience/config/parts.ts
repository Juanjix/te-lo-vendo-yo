/**
 * Backhoe loader parts and their assembly choreography. Pure data: the same numbers drive the GSAP
 * timeline (browser) and the server-rendered static frames (reduced motion, no JavaScript).
 */
import { clamp01, easeInOutQuad } from '@/lib/motion/presets'
import { TIMELINE_END } from './storyboard'

export type PartId =
  | 'stabilizers'
  | 'backhoeStick'
  | 'backhoeBoom'
  | 'backhoeBucket'
  | 'chassis'
  | 'cab'
  | 'exhaust'
  | 'engineHood'
  | 'loaderArm'
  | 'loaderBucket'
  | 'rearWheel'
  | 'frontWheel'

export interface PartChoreography {
  readonly id: PartId
  readonly label: string
  /** Rotation origin in SVG user units (viewBox 0 0 1200 680). */
  readonly origin: readonly [number, number]
  /** Exploded offset at the start of the sequence. */
  readonly from: { readonly x: number; readonly y: number; readonly rotation: number }
  /** [start, end] in timeline units. */
  readonly window: readonly [number, number]
}

/** Drawing order = array order (back to front). */
export const PARTS: readonly PartChoreography[] = [
  {
    id: 'stabilizers',
    label: 'Estabilizadores',
    origin: [238, 545],
    from: { x: -90, y: 140, rotation: 0 },
    window: [1.4, 2.2],
  },
  {
    id: 'backhoeStick',
    label: 'Brazo del balde trasero',
    origin: [110, 360],
    from: { x: -220, y: -40, rotation: 16 },
    window: [3.0, 3.8],
  },
  {
    id: 'backhoeBoom',
    label: 'Pluma de la retro',
    origin: [200, 350],
    from: { x: -200, y: -130, rotation: -20 },
    window: [2.8, 3.6],
  },
  {
    id: 'backhoeBucket',
    label: 'Balde trasero',
    origin: [75, 515],
    from: { x: -200, y: 110, rotation: -35 },
    window: [3.2, 4.0],
  },
  {
    id: 'chassis',
    label: 'Chasis',
    origin: [610, 490],
    from: { x: 0, y: 190, rotation: 0 },
    window: [0.6, 1.6],
  },
  {
    id: 'cab',
    label: 'Cabina',
    origin: [550, 330],
    from: { x: 0, y: -300, rotation: 0 },
    window: [2.2, 3.1],
  },
  {
    id: 'exhaust',
    label: 'Escape',
    origin: [748, 330],
    from: { x: 60, y: -260, rotation: 0 },
    window: [2.6, 3.2],
  },
  {
    id: 'engineHood',
    label: 'Motor',
    origin: [810, 410],
    from: { x: 210, y: -180, rotation: 10 },
    window: [2.0, 2.9],
  },
  {
    id: 'loaderArm',
    label: 'Brazos del cargador',
    origin: [830, 450],
    from: { x: 240, y: -80, rotation: -14 },
    window: [2.7, 3.5],
  },
  {
    id: 'loaderBucket',
    label: 'Pala delantera',
    origin: [1060, 500],
    from: { x: 200, y: 60, rotation: 30 },
    window: [2.9, 3.7],
  },
  {
    id: 'rearWheel',
    label: 'Rueda trasera',
    origin: [380, 540],
    from: { x: -170, y: 60, rotation: -120 },
    window: [0.9, 1.9],
  },
  {
    id: 'frontWheel',
    label: 'Rueda delantera',
    origin: [880, 570],
    from: { x: 210, y: 60, rotation: 140 },
    window: [1.0, 2.0],
  },
] as const

/** Global layers. */
export const LAYERS = {
  callouts: { in: [0.3, 0.8], out: [3.5, 3.9] },
  fill: [3.8, 4.6],
  grid: [3.8, 4.6],
  glow: [3.8, 4.8],
  /** Camera: subtle push-in during assembly, gentle step back for the final call to action. */
  camera: { from: 0.9, assembled: 1, final: 0.94, push: [0, 4], settle: [5.0, 6.0] },
} as const

const progress = (time: number, [start, end]: readonly [number, number]) =>
  easeInOutQuad(clamp01((time - start) / (end - start)))

export interface PartState {
  readonly x: number
  readonly y: number
  readonly rotation: number
}

export function partStateAt(part: PartChoreography, time: number): PartState {
  const p = progress(time, part.window)
  const round = (n: number) => Math.round(n * 10) / 10
  return {
    x: round(part.from.x * (1 - p)),
    y: round(part.from.y * (1 - p)),
    rotation: round(part.from.rotation * (1 - p)),
  }
}

export interface SceneState {
  readonly parts: Record<PartId, PartState>
  readonly fill: number
  readonly grid: number
  readonly glow: number
  readonly callouts: number
  readonly camera: number
}

/** Whole-scene state at a timeline time. Used for static frames; GSAP reproduces it with tweens. */
export function sceneStateAt(time: number): SceneState {
  const t = Math.min(Math.max(time, 0), TIMELINE_END)
  const parts = Object.fromEntries(PARTS.map((part) => [part.id, partStateAt(part, t)])) as Record<
    PartId,
    PartState
  >
  const { camera } = LAYERS
  const scale =
    t <= camera.push[1]
      ? camera.from + (camera.assembled - camera.from) * progress(t, camera.push)
      : camera.assembled + (camera.final - camera.assembled) * progress(t, camera.settle)
  return {
    parts,
    fill: progress(t, LAYERS.fill),
    grid: 1 - progress(t, LAYERS.grid),
    glow: progress(t, LAYERS.glow),
    callouts: progress(t, LAYERS.callouts.in) * (1 - progress(t, LAYERS.callouts.out)),
    camera: Math.round(scale * 1000) / 1000,
  }
}

export const ASSEMBLED = sceneStateAt(TIMELINE_END)

const fmt = (n: number) => Math.round(n * 100) / 100

/** SVG `transform` attribute for a part, or null at identity. Shared by server render and GSAP. */
export function partTransformAttr(part: PartChoreography, state: PartState): string | null {
  if (state.x === 0 && state.y === 0 && state.rotation === 0) return null
  return `translate(${fmt(state.x)} ${fmt(state.y)}) rotate(${fmt(state.rotation)} ${part.origin[0]} ${part.origin[1]})`
}

/** SVG `transform` attribute for the camera (whole machine), or null at scale 1. */
export function cameraTransformAttr(scale: number): string | null {
  return scale === 1 ? null : `translate(600 420) scale(${fmt(scale)}) translate(-600 -420)`
}
