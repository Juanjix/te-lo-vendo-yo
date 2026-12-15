'use client'

import type { RefObject } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion/gsap'
import { SCRUB_SMOOTHING } from '@/lib/motion/presets'
import { headerOffset } from '@/lib/motion/scroll'
import { CINEMA_SCENES, TIMELINE_END, sceneIndexAt } from '../config/timeline'

/** Mobile: the moment of each scene that best shows it (presence, exploded, structure, power, done). */
export const STEP_TIMES = [0.4, 2.0, 3.3, 4.7, TIMELINE_END] as const

export interface CinemaTimelineOptions {
  /** Extra media condition this experience is responsible for (e.g. only ≥ 768 px). */
  scope?: string
  /** Called with the timeline time (0–6) whenever it changes. Must be cheap and idempotent. */
  onTime: (time: number) => void
  /** Called once the variant is known (to start loading heavy resources only when needed). */
  onActivate?: (variant: 'pinned' | 'stepped') => void
}

/**
 * Scroll choreography shared by the real-time 3D and the image-sequence experiences.
 * A single linear proxy (`time`) is scrubbed by ScrollTrigger; renderers derive everything else
 * from `stateAt(time)`, so fast or reverse scrolling can never queue or conflict animations.
 *
 *  - ≥ 768 px, motion allowed → one sticky (CSS) stage; desktop 4 screens of travel, tablet 2.5.
 *  - < 768 px, motion allowed → native scroll; the stage is sticky (CSS) and the time eases to
 *    each scene as its text arrives.
 *  - reduced motion → nothing runs; the static layout and poster remain.
 * Layout for every variant is defined in CSS media queries, so pin initialisation does not move
 * anything that is on screen.
 */
export function useCinemaTimeline(
  root: RefObject<HTMLElement | null>,
  options: CinemaTimelineOptions,
) {
  useGSAP(
    () => {
      const el = root.current
      if (!el) return
      const scope = options.scope ? `${options.scope} and ` : ''
      const panels = Array.from(el.querySelectorAll<HTMLElement>('.cinema-panel'))
      const markers = Array.from(el.querySelectorAll<HTMLElement>('[data-marker]'))
      let lastScene = -1
      const report = (time: number) => {
        options.onTime(time)
        const index = sceneIndexAt(time)
        if (index === lastScene) return
        lastScene = index
        el.dataset.scene = CINEMA_SCENES[index]!.id
        panels.forEach((p, i) => (p.dataset.active = String(i === index)))
        markers.forEach((m, i) => (m.dataset.active = String(i === index)))
      }

      const mm = gsap.matchMedia()
      mm.add(
        {
          desktop: `${scope}(min-width: 1024px) and (prefers-reduced-motion: no-preference)`,
          tablet: `${scope}(min-width: 768px) and (max-width: 1023.98px) and (prefers-reduced-motion: no-preference)`,
        },
        (context) => {
          const { desktop } = context.conditions as { desktop: boolean }
          el.dataset.motion = 'pinned'
          options.onActivate?.('pinned')
          const proxy = { time: 0 }
          const tl = gsap.timeline({ paused: true })
          tl.to(
            proxy,
            {
              time: TIMELINE_END,
              duration: TIMELINE_END,
              ease: 'none',
              onUpdate: () => report(proxy.time),
            },
            0,
          )
          CINEMA_SCENES.forEach((scene, i) => {
            const panel = panels[i]
            const next = CINEMA_SCENES[i + 1]
            if (!panel) return
            if (i > 0)
              tl.fromTo(
                panel,
                { opacity: 0, y: 36 },
                { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
                scene.at + 0.05,
              )
            if (next)
              tl.fromTo(
                panel,
                { opacity: 1, y: 0 },
                { opacity: 0, y: -36, duration: 0.25, ease: 'power1.in', immediateRender: false },
                next.at - 0.28,
              )
          })
          // The stage is held by CSS `position: sticky` inside a tall track (see globals.css), not by
          // a JavaScript pin: the browser keeps it in place, so pinning never causes layout shift.
          void desktop
          const track = el.querySelector<HTMLElement>('.cinema-track')!
          const trigger = ScrollTrigger.create({
            trigger: track,
            start: () => `top ${headerOffset()}`,
            end: 'bottom bottom',
            scrub: SCRUB_SMOOTHING,
            animation: tl,
            invalidateOnRefresh: true,
            onRefresh: (self) => {
              el.dataset.stStart = String(Math.round(self.start))
              el.dataset.stEnd = String(Math.round(self.end))
            },
          })
          report(0)
          return () => {
            trigger.kill()
            tl.kill()
            el.dataset.motion = 'static'
          }
        },
      )

      mm.add(`${scope}(max-width: 767.98px) and (prefers-reduced-motion: no-preference)`, () => {
        el.dataset.motion = 'stepped'
        options.onActivate?.('stepped')
        const proxy = { time: 0 }
        let tween: gsap.core.Tween | undefined
        const triggers = panels.map((panel, index) =>
          ScrollTrigger.create({
            trigger: panel,
            start: 'top 70%',
            end: 'bottom 70%',
            onToggle: (self) => {
              if (!self.isActive) return
              tween?.kill()
              tween = gsap.to(proxy, {
                time: STEP_TIMES[index] ?? TIMELINE_END,
                duration: 1.1,
                ease: 'power2.inOut',
                onUpdate: () => report(proxy.time),
              })
            },
          }),
        )
        report(0)
        return () => {
          tween?.kill()
          triggers.forEach((t) => t.kill())
          el.dataset.motion = 'static'
        }
      })

      return () => mm.revert()
    },
    { scope: root },
  )
}
