import { describe, expect, it } from 'vitest'
import { PARTS_3D } from '@/features/assembly-3d/config/parts'
import {
  pickVariant,
  HOME_SEQUENCES,
  SEQUENCES,
  VEHICLE_SEQUENCES,
  frameIndexAt,
  frameIndexAtProgress,
  frameUrl,
  loadOrder,
} from '@/features/assembly-3d/config/sequence'
import {
  CAMERA_KEYS,
  CINEMA_SCENES,
  TIMELINE_END,
  cameraAt,
  lookAt,
  partPoseAt,
  sceneIndexAt,
  stateAt,
} from '@/features/assembly-3d/config/timeline'

describe('RFC-002.2 assembly timeline', () => {
  it('declares the five cinema scenes in order', () => {
    expect(CINEMA_SCENES.map((s) => s.id)).toEqual([
      'presencia',
      'deconstruccion',
      'estructura',
      'potencia',
      'completo',
    ])
    expect(sceneIndexAt(0)).toBe(0)
    expect(sceneIndexAt(TIMELINE_END)).toBe(4)
  })
  it('starts and ends fully assembled and is exploded in the middle', () => {
    for (const part of PARTS_3D) {
      expect(partPoseAt(part.id, 0).separation).toBe(0)
      expect(partPoseAt(part.id, TIMELINE_END).separation).toBe(0)
      expect(partPoseAt(part.id, 2.2).separation).toBeGreaterThan(0.9)
    }
  })
  it('separates every part during deconstruction and reassembles structure before power', () => {
    for (const part of PARTS_3D) {
      expect(part.explode[0]).toBeGreaterThanOrEqual(1)
      expect(part.explode[1]).toBeLessThanOrEqual(part.assemble[0])
      if (part.role === 'structure') expect(part.assemble[1]).toBeLessThanOrEqual(3.4)
      else expect(part.assemble[0]).toBeGreaterThanOrEqual(3.4)
    }
  })
  it('is deterministic and reversible (state depends only on time)', () => {
    expect(stateAt(3.21)).toEqual(stateAt(3.21))
    expect(stateAt(-5)).toEqual(stateAt(0))
    expect(stateAt(99)).toEqual(stateAt(TIMELINE_END))
  })
  it('moves the camera continuously (no jumps between samples)', () => {
    let previous = cameraAt(0).position
    for (let t = 0.01; t <= TIMELINE_END; t += 0.01) {
      const p = cameraAt(t).position
      expect(Math.hypot(p[0] - previous[0], p[1] - previous[1], p[2] - previous[2])).toBeLessThan(
        0.25,
      )
      previous = p
    }
    expect(CAMERA_KEYS.at(-1)!.at).toBe(TIMELINE_END)
  })
  it('switches to the technical look and back to the product look', () => {
    expect(lookAt(0).blueprint).toBe(0)
    expect(lookAt(3).blueprint).toBe(1)
    expect(lookAt(TIMELINE_END).blueprint).toBe(0)
  })
  it('keeps every part group unique with an explicit pivot', () => {
    expect(new Set(PARTS_3D.map((p) => p.id)).size).toBe(PARTS_3D.length)
    expect(PARTS_3D).toHaveLength(13)
  })
})

describe('RFC-002.2 image sequence', () => {
  it('maps time to frames at both resolutions', () => {
    expect(frameIndexAt(SEQUENCES.desktop, 0)).toBe(0)
    expect(frameIndexAt(SEQUENCES.desktop, TIMELINE_END)).toBe(48)
    expect(frameIndexAt(SEQUENCES.mobile, TIMELINE_END)).toBe(24)
    expect(frameUrl(SEQUENCES.mobile, 3)).toBe('/prototype-media/assembly/mobile/frame-0012.webp')
  })
  it('loads coarse keyframes first and every frame exactly once', () => {
    const order = loadOrder(SEQUENCES.desktop)
    expect(new Set(order).size).toBe(49)
    expect(order.slice(0, 7)).toEqual([0, 48, 8, 16, 24, 32, 40])
    expect(loadOrder(SEQUENCES.mobile)).toHaveLength(25)
  })
  it('keeps the RFC-002.3 homepage and vehicle sequences inside their memory budgets', () => {
    const mb = (v: { width: number; height: number; cacheSize: number }) =>
      (v.width * v.height * 4 * v.cacheSize) / 1e6
    expect(mb(HOME_SEQUENCES.desktop)).toBeLessThanOrEqual(100)
    expect(mb(HOME_SEQUENCES.wide)).toBeLessThanOrEqual(100)
    expect(mb(HOME_SEQUENCES.mobile)).toBeLessThanOrEqual(25)
    expect(mb(VEHICLE_SEQUENCES.mobile)).toBeLessThanOrEqual(25)
    expect(mb(VEHICLE_SEQUENCES.wide)).toBeLessThanOrEqual(100)
    expect(frameUrl(VEHICLE_SEQUENCES.desktop, 5)).toBe(
      '/prototype-media/vehicle/desktop/frame-0005.webp',
    )
    expect(frameIndexAtProgress(VEHICLE_SEQUENCES.desktop, 1)).toBe(23)
    expect(frameUrl(HOME_SEQUENCES.mobile, 24)).toBe('/prototype-media/home/mobile/frame-0096.webp')
  })
})

describe('homepage sequence: which frames each screen gets', () => {
  const pick = (width: number, pixelRatio: number, memoryGb?: number) =>
    pickVariant(HOME_SEQUENCES, { width, pixelRatio, ...(memoryGb ? { memoryGb } : {}) }).folder
  it('keeps 1280 frames where they are not stretched', () => {
    expect(pick(1280, 1)).toBe('desktop')
    expect(pick(1440, 1)).toBe('desktop')
  })
  it('uses 2560 frames on wide or dense screens', () => {
    expect(pick(1920, 1)).toBe('wide')
    expect(pick(1440, 2)).toBe('wide')
  })
  it('never on devices that report little memory', () => {
    expect(pick(1920, 2, 4)).toBe('desktop')
  })
  it('without a wide set, always the desktop one', () => {
    expect(
      pickVariant({ desktop: HOME_SEQUENCES.desktop }, { width: 3000, pixelRatio: 2 }).folder,
    ).toBe('desktop')
  })
})
