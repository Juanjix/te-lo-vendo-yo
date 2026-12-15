'use client'

import { gsap } from '@/lib/motion/gsap'
import { EASE } from '@/lib/motion/presets'
import { PARTS, cameraTransformAttr, partTransformAttr, sceneStateAt } from '../config/parts'
import { SCENES, TIMELINE_END } from '../config/storyboard'

/**
 * Builds the assembly timeline inside `root`.
 *
 * The machine is driven by ONE proxy tween (`time` from 0 to TIMELINE_END) that renders
 * `sceneStateAt(time)` into SVG attributes. The server-rendered static frames use the same function,
 * so the animated and static versions can never drift apart, and there is no per-part transform
 * origin bookkeeping (an early version with GSAP `svgOrigin` accumulated offsets on every refresh).
 * Attributes, not inline styles: compatible with the strict CSP.
 *
 * Text panels animate opacity only (never visibility), so assistive technology can read every scene
 * and keyboard focus can reveal a panel (see `.assembly-panel:focus-within`).
 */
export function buildAssemblyTimeline(
  root: HTMLElement,
  { animateText }: { animateText: boolean },
) {
  const q = gsap.utils.selector(root)
  const svg = root.querySelector('svg')!
  const partNodes = PARTS.map((part) => ({
    part,
    node: svg.querySelector<SVGGElement>(`[data-part="${part.id}"]`)!,
  }))
  const fills = Array.from(svg.querySelectorAll<SVGGElement>('.bh-fill'))
  const layer = (name: string) => svg.querySelector<SVGGElement>(`[data-layer="${name}"]`)!
  const [grid, glow, callouts, machine] = ['grid', 'glow', 'callouts', 'machine'].map(layer) as [
    SVGGElement,
    SVGGElement,
    SVGGElement,
    SVGGElement,
  ]
  const setAttr = (el: Element, name: string, value: string | null) =>
    value === null ? el.removeAttribute(name) : el.setAttribute(name, value)

  const render = (time: number) => {
    const state = sceneStateAt(time)
    for (const { part, node } of partNodes)
      setAttr(node, 'transform', partTransformAttr(part, state.parts[part.id]))
    const fill = String(Math.round(state.fill * 1000) / 1000)
    for (const f of fills) f.setAttribute('opacity', fill)
    grid.setAttribute('opacity', String(state.grid))
    glow.setAttribute('opacity', String(state.glow))
    callouts.setAttribute('opacity', String(state.callouts))
    setAttr(machine, 'transform', cameraTransformAttr(state.camera))
  }

  const proxy = { time: 0 }
  const tl = gsap.timeline({ paused: true })
  tl.to(
    proxy,
    {
      time: TIMELINE_END,
      duration: TIMELINE_END,
      ease: 'none',
      onUpdate: () => render(proxy.time),
    },
    0,
  )
  render(0)

  if (animateText) {
    const panels = q('.assembly-panel')
    SCENES.forEach((scene, index) => {
      const panel = panels[index]
      if (!panel) return
      const next = SCENES[index + 1]
      if (index > 0)
        tl.fromTo(
          panel,
          { opacity: 0, y: 40 },
          { opacity: 1, y: 0, duration: 0.35, ease: EASE.enter },
          scene.at,
        )
      if (next)
        tl.to(panel, { opacity: 0, y: -40, duration: 0.3, ease: 'power1.in' }, next.at - 0.3)
    })
  }

  for (const scene of SCENES) tl.addLabel(scene.id, scene.at)

  /** Restores the server-rendered (assembled) look when the variant is reverted. */
  const restore = (time: number) => render(time)
  return { tl, restore }
}
