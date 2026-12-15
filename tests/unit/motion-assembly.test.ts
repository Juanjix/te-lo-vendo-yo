import { describe, expect, it } from 'vitest'
import {
  ASSEMBLED,
  PARTS,
  cameraTransformAttr,
  partTransformAttr,
  sceneStateAt,
} from '@/features/motion-experience/config/parts'
import { SCENES, TIMELINE_END, sceneAt } from '@/features/motion-experience/config/storyboard'
import { MAX_PINNED_SECTIONS_DESKTOP } from '@/lib/motion/preferences'
import { easeInOutQuad } from '@/lib/motion/presets'

describe('The Assembly choreography', () => {
  it('has five scenes in order inside the timeline', () => {
    expect(SCENES.map((s) => s.id)).toEqual([
      'comienzo',
      'estructura',
      'potencia',
      'resultado',
      'oportunidad',
    ])
    const times = SCENES.map((s) => s.at)
    expect([...times].sort((a, b) => a - b)).toEqual(times)
    expect(times.at(-1)!).toBeLessThan(TIMELINE_END)
  })
  it('starts exploded as a blueprint and ends assembled and painted', () => {
    const start = sceneStateAt(0)
    expect(start.fill).toBe(0)
    expect(start.grid).toBe(1)
    for (const part of PARTS) expect(start.parts[part.id]).toEqual(part.from)
    for (const part of PARTS) expect(partTransformAttr(part, ASSEMBLED.parts[part.id])).toBeNull()
    expect(ASSEMBLED.fill).toBe(1)
    expect(ASSEMBLED.grid).toBe(0)
  })
  it('every part lands before the "resultado" scene', () => {
    const resultado = SCENES.find((s) => s.id === 'resultado')!.at
    for (const part of PARTS) expect(part.window[1]).toBeLessThanOrEqual(resultado)
  })
  it('is reversible: the state depends only on time', () => {
    expect(sceneStateAt(2.5)).toEqual(sceneStateAt(2.5))
    expect(sceneStateAt(-1)).toEqual(sceneStateAt(0))
    expect(sceneStateAt(99)).toEqual(sceneStateAt(TIMELINE_END))
  })
  it('maps timeline time to the active scene', () => {
    expect(sceneAt(0)).toBe(0)
    expect(sceneAt(1)).toBe(1)
    expect(sceneAt(3.99)).toBe(2)
    expect(sceneAt(TIMELINE_END)).toBe(4)
  })
  it('uses the same easing as GSAP power2.inOut at reference points', () => {
    expect(easeInOutQuad(0)).toBe(0)
    expect(easeInOutQuad(0.5)).toBe(0.5)
    expect(easeInOutQuad(1)).toBe(1)
    expect(easeInOutQuad(0.25)).toBeCloseTo(0.125)
  })
  it('emits SVG attributes, never CSS', () => {
    const exploded = partTransformAttr(PARTS[0]!, sceneStateAt(0).parts[PARTS[0]!.id])
    expect(exploded).toMatch(/^translate\(.+\) rotate\(.+\)$/)
    expect(cameraTransformAttr(0.9)).toBe('translate(600 420) scale(0.9) translate(-600 -420)')
  })
  it('respects the pinned-section budget', () => {
    expect(MAX_PINNED_SECTIONS_DESKTOP).toBe(2)
  })
})
