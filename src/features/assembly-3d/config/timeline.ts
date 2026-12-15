/**
 * TLV — Industrial Cinema: assembly timeline (RFC-002.2). Pure, deterministic and framework-free.
 * The same `stateAt(time)` drives the real-time WebGL scene, the offline render (via exported
 * animation) and the static fallbacks, so every representation agrees.
 *
 * Coordinates: metres, three.js convention (Y up). The machine faces +X; the camera's azimuth 0 looks
 * at the machine's left flank from +Z.
 */
import { PARTS_3D, type Part3DId, type Vec3 } from './parts'

export const TIMELINE_END = 6

export interface CinemaScene {
  readonly id: 'presencia' | 'deconstruccion' | 'estructura' | 'potencia' | 'completo'
  readonly label: string
  readonly at: number
  readonly title: string
  readonly text: string
}

export const CINEMA_SCENES: readonly CinemaScene[] = [
  {
    id: 'presencia',
    label: 'Presencia',
    at: 0,
    title: 'Una máquina se mira entera.',
    text: 'Antes de venderla, hay que verla como la ve un comprador: completa, a escala, sin apuro.',
  },
  {
    id: 'deconstruccion',
    label: 'Deconstrucción',
    at: 1,
    title: 'Después, se mira por partes.',
    text: 'Motor, cabina, brazos, ruedas. Cada parte cuenta algo sobre su estado y su valor.',
  },
  {
    id: 'estructura',
    label: 'Estructura',
    at: 2.3,
    title: 'Primero, lo que la sostiene.',
    text: 'Chasis, ruedas y estabilizadores: la base de una ficha seria.',
  },
  {
    id: 'potencia',
    label: 'Potencia',
    at: 3.4,
    title: 'Después, lo que la hace trabajar.',
    text: 'Cabina, hidráulicos, cargador y retro: lo que el comprador quiere ver de cerca.',
  },
  {
    id: 'completo',
    label: 'Completa',
    at: 4.8,
    title: '¿Lo querés vender? Te lo vendo yo.',
    text: 'La presentamos completa, con su estado real, ante los compradores correctos.',
  },
]

export function sceneIndexAt(time: number): number {
  let index = 0
  CINEMA_SCENES.forEach((scene, i) => {
    if (time >= scene.at - 1e-9) index = i
  })
  return index
}

// ---------------------------------------------------------------------------------------------
// Easing helpers (deterministic; mirrored by GSAP only through a linear proxy).
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)
export const easeInOutSine = (p: number) => -(Math.cos(Math.PI * p) - 1) / 2
const progress = (t: number, [a, b]: readonly [number, number], ease = easeInOutCubic) =>
  ease(clamp01((t - a) / (b - a)))
const mix = (a: number, b: number, p: number) => a + (b - a) * p
const round = (n: number) => Math.round(n * 1e4) / 1e4

// ---------------------------------------------------------------------------------------------
// Parts

export interface PartPose {
  readonly position: Vec3
  readonly rotation: Vec3
  /** 0 = assembled, 1 = fully exploded. */
  readonly separation: number
}

export function partPoseAt(id: Part3DId, time: number): PartPose {
  const part = PARTS_3D.find((p) => p.id === id)!
  const out = progress(time, part.explode)
  const back = progress(time, part.assemble)
  const s = out * (1 - back)
  return {
    position: [
      round(part.exploded.offset[0] * s),
      round(part.exploded.offset[1] * s),
      round(part.exploded.offset[2] * s),
    ],
    rotation: [
      round(part.exploded.rotation[0] * s),
      round(part.exploded.rotation[1] * s),
      round(part.exploded.rotation[2] * s),
    ],
    separation: round(s),
  }
}

// ---------------------------------------------------------------------------------------------
// Camera: spherical keyframes around a target, so orbits never cut through the machine.

export interface CameraKey {
  readonly at: number
  /** Degrees around Y, 0 = left flank (+Z), positive towards the front (+X). */
  readonly azimuth: number
  /** Degrees above the horizon. */
  readonly elevation: number
  readonly radius: number
  readonly target: Vec3
  readonly fov: number
}

export const CAMERA_KEYS: readonly CameraKey[] = [
  { at: 0, azimuth: 40, elevation: 6, radius: 13.5, target: [-0.2, 1.45, 0], fov: 30 },
  { at: 0.9, azimuth: 34, elevation: 5, radius: 12.8, target: [-0.2, 1.45, 0], fov: 30 },
  { at: 2.1, azimuth: 14, elevation: 24, radius: 21, target: [-0.3, 1.7, 0], fov: 34 },
  { at: 3.3, azimuth: -36, elevation: 12, radius: 16, target: [-0.4, 1.4, 0], fov: 32 },
  { at: 4.7, azimuth: 28, elevation: 15, radius: 16, target: [0, 1.7, 0], fov: 30 },
  { at: 5.6, azimuth: 6, elevation: 3, radius: 17, target: [-0.1, 1.5, 0], fov: 26 },
  { at: TIMELINE_END, azimuth: 4, elevation: 3, radius: 17, target: [-0.1, 1.5, 0], fov: 26 },
]

export interface CameraPose {
  readonly position: Vec3
  readonly target: Vec3
  readonly fov: number
  readonly azimuth: number
  readonly elevation: number
  readonly radius: number
}

export function cameraAt(time: number): CameraPose {
  const t = Math.min(Math.max(time, 0), TIMELINE_END)
  let i = 0
  while (i < CAMERA_KEYS.length - 2 && t > CAMERA_KEYS[i + 1]!.at) i++
  const a = CAMERA_KEYS[i]!
  const b = CAMERA_KEYS[i + 1]!
  const p = easeInOutSine(clamp01((t - a.at) / (b.at - a.at)))
  const azimuth = mix(a.azimuth, b.azimuth, p)
  const elevation = mix(a.elevation, b.elevation, p)
  const radius = mix(a.radius, b.radius, p)
  const target: Vec3 = [
    mix(a.target[0], b.target[0], p),
    mix(a.target[1], b.target[1], p),
    mix(a.target[2], b.target[2], p),
  ]
  const az = (azimuth * Math.PI) / 180
  const el = (elevation * Math.PI) / 180
  const position: Vec3 = [
    round(target[0] + radius * Math.cos(el) * Math.sin(az)),
    round(target[1] + radius * Math.sin(el)),
    round(target[2] + radius * Math.cos(el) * Math.cos(az)),
  ]
  return {
    position,
    target: target.map(round) as unknown as Vec3,
    fov: round(mix(a.fov, b.fov, p)),
    azimuth,
    elevation,
    radius,
  }
}

// ---------------------------------------------------------------------------------------------
// Look: the studio drifts from product photography to a technical visualisation and back.

export interface LookState {
  /** 0 = product presentation, 1 = technical blueprint (edges, grid, cool light). */
  readonly blueprint: number
  readonly key: number
  readonly rim: number
  readonly warmth: number
}

export function lookAt(time: number): LookState {
  const toTechnical = progress(time, [1.0, 2.0])
  const toProduct = progress(time, [4.3, 5.2])
  const blueprint = toTechnical * (1 - toProduct)
  const finale = progress(time, [4.8, 5.8])
  return {
    blueprint: round(blueprint),
    key: round(mix(1, 0.45, blueprint) + 0.15 * finale),
    rim: round(1 + 0.45 * progress(time, [3.4, 4.6]) * (1 - finale * 0.6)),
    warmth: round(1 - blueprint),
  }
}

export interface AssemblyState {
  readonly time: number
  readonly parts: Record<Part3DId, PartPose>
  readonly camera: CameraPose
  readonly look: LookState
}

export function stateAt(time: number): AssemblyState {
  const t = Math.min(Math.max(time, 0), TIMELINE_END)
  const parts = Object.fromEntries(PARTS_3D.map((p) => [p.id, partPoseAt(p.id, t)])) as Record<
    Part3DId,
    PartPose
  >
  return { time: t, parts, camera: cameraAt(t), look: lookAt(t) }
}
