'use client'

import { useRef } from 'react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion/gsap'
import { MOTION_QUERIES, type MotionVariant } from '@/lib/motion/preferences'
import { EASE, SCRUB_SMOOTHING } from '@/lib/motion/presets'
import { headerOffset } from '@/lib/motion/scroll'
import { ButtonLink } from '@/ui/Button'
import { sceneStateAt } from '../config/parts'
import { SCENES, sceneAt } from '../config/storyboard'
import { BackhoeLoader } from '../scenes/BackhoeLoader'
import { buildAssemblyTimeline } from '../timelines/assembly'

/** Server-rendered state: the machine assembled ("El resultado"). Also the reduced-motion and no-JS view. */
const RESULT_TIME = 4.8
const RESULT = sceneStateAt(RESULT_TIME)

/**
 * "The Assembly" proof of concept. Progressive enhancement:
 *  - no JavaScript / reduced motion → static: assembled machine and every scene as plain text;
 *  - desktop and tablet → one pinned, scroll-scrubbed scene (tablet is shorter);
 *  - mobile → native scroll, sticky illustration, the machine steps to each scene as its text arrives.
 * The variant is written to `data-motion` so CSS owns the layout; React never re-renders for it.
 */
export function AssemblyExperience() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const el = root.current
      if (!el) return
      const setVariant = (variant: MotionVariant) => {
        el.dataset.motion = variant
      }
      const markers = Array.from(el.querySelectorAll<HTMLElement>('[data-marker]'))
      const panels = Array.from(el.querySelectorAll<HTMLElement>('.assembly-panel'))
      const markActive = (index: number) => {
        markers.forEach((m, i) => (m.dataset.active = String(i === index)))
        panels.forEach((p, i) => (p.dataset.active = String(i === index)))
        el.dataset.scene = SCENES[index]?.id ?? ''
      }

      const mm = gsap.matchMedia()

      mm.add({ desktop: MOTION_QUERIES.desktop, tablet: MOTION_QUERIES.tablet }, (context) => {
        const { desktop } = context.conditions as { desktop: boolean }
        setVariant('pinned')
        const { tl, restore } = buildAssemblyTimeline(el, { animateText: true })
        const pin = el.querySelector<HTMLElement>('.assembly-pin')!
        const trigger = ScrollTrigger.create({
          trigger: pin,
          pin: true,
          start: () => `top ${headerOffset()}`,
          // Desktop gets the full story; tablet a shorter run (Addendum 002 §10).
          end: () => `+=${Math.round(window.innerHeight * (desktop ? 3 : 2))}`,
          scrub: SCRUB_SMOOTHING,
          animation: tl,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => markActive(sceneAt(self.progress * tl.duration())),
          onRefresh: (self) => {
            el.dataset.stStart = String(Math.round(self.start))
            el.dataset.stEnd = String(Math.round(self.end))
          },
        })
        markActive(0)
        return () => {
          trigger.kill()
          tl.kill()
          restore(RESULT_TIME)
          setVariant('static')
        }
      })

      mm.add(MOTION_QUERIES.mobile, () => {
        setVariant('stepped')
        ScrollTrigger.refresh()
        const { tl, restore } = buildAssemblyTimeline(el, { animateText: false })
        const triggers = panels.map((panel, index) =>
          ScrollTrigger.create({
            trigger: panel,
            start: 'top 65%',
            end: 'bottom 65%',
            onToggle: (self) => {
              if (!self.isActive) return
              markActive(index)
              tl.tweenTo(SCENES[index]!.id, { duration: 0.9, ease: EASE.enter })
            },
          }),
        )
        markActive(0)
        return () => {
          triggers.forEach((t) => t.kill())
          tl.kill()
          restore(RESULT_TIME)
          setVariant('static')
        }
      })

      return () => mm.revert()
    },
    { scope: root },
  )

  return (
    <section
      ref={root}
      id="ensamblaje"
      aria-labelledby="ensamblaje-title"
      data-surface="night"
      data-motion="static"
      className="assembly"
    >
      <h2 id="ensamblaje-title" className="sr-only">
        El ensamblaje: cómo armamos una publicación
      </h2>
      <div className="assembly-pin">
        <div className="assembly-visual">
          <BackhoeLoader
            state={RESULT}
            idPrefix="live"
            title="Ilustración conceptual de una retroexcavadora que se arma pieza por pieza"
            className="block h-full w-full"
          />
          <ol className="assembly-markers" aria-hidden="true">
            {SCENES.map((scene, index) => (
              <li key={scene.id} data-marker={scene.id} data-active={index === 0}>
                <span className="tabular">{index + 1}</span> {scene.label}
              </li>
            ))}
          </ol>
        </div>
        <div className="assembly-panels">
          {SCENES.map((scene) => (
            <article
              key={scene.id}
              className="assembly-panel"
              data-scene={scene.id}
              aria-labelledby={`scene-${scene.id}`}
            >
              <p className="text-signal text-sm font-semibold">{scene.label}</p>
              <h3 id={`scene-${scene.id}`} className="font-poster text-display measure-heading">
                {scene.title}
              </h3>
              <p className="text-on-night-muted max-w-text text-lg">{scene.text}</p>
              {scene.id === 'oportunidad' ? (
                <div className="flex flex-wrap gap-3 pt-2">
                  <ButtonLink href="/vender" size="lg">
                    Quiero vender
                  </ButtonLink>
                  <ButtonLink href="/preview/ficha-activo" size="lg" variant="on-night">
                    Ver una ficha de ejemplo
                  </ButtonLink>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
