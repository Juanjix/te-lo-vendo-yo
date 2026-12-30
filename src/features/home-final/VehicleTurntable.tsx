'use client'

import { useRef, useState } from 'react'
import { ScrollTrigger, gsap, useGSAP } from '@/lib/motion/gsap'
import {
  pickVariant,
  VEHICLE_POSTERS,
  VEHICLE_SEQUENCES,
} from '@/features/assembly-3d/config/sequence'
import type { SequencePlayer } from '@/features/assembly-3d/engine/SequencePlayer'

/**
 * Vehicle presentation (RFC-002.3): a 24-frame studio turntable of an original pickup that turns
 * from three-quarter front to three-quarter rear while its section crosses the viewport. Native
 * scroll, no pinning; frames load only when the section approaches. Poster with reduced motion.
 */
export function VehicleTurntable({ className }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<SequencePlayer | null>(null)
  const [live, setLive] = useState(false)

  useGSAP(
    () => {
      const el = root.current!
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        let progress = 0.5
        const trigger = ScrollTrigger.create({
          trigger: el,
          start: 'top bottom',
          end: 'bottom top',
          onUpdate: (self) => {
            progress = self.progress
            player.current?.setProgress(progress)
          },
          onToggle: (self) => {
            if (!self.isActive || player.current) return
            void import('@/features/assembly-3d/engine/SequencePlayer').then(
              ({ SequencePlayer }) => {
                if (!canvas.current || player.current) return
                const small = window.matchMedia('(max-width: 767.98px)').matches
                const memory = (navigator as { deviceMemory?: number }).deviceMemory
                player.current = new SequencePlayer(
                  canvas.current,
                  small
                    ? VEHICLE_SEQUENCES.mobile
                    : pickVariant(VEHICLE_SEQUENCES, {
                        // The turntable is a box inside the page: its own width decides.
                        width: canvas.current.clientWidth,
                        pixelRatio: window.devicePixelRatio,
                        ...(memory === undefined ? {} : { memoryGb: memory }),
                      }),
                  {
                    onFirstFrame: () => setLive(true),
                  },
                )
                player.current.setProgress(progress)
                el.dataset.player = 'ready'
              },
            )
          },
        })
        return () => trigger.kill()
      })
      return () => {
        mm.revert()
        player.current?.dispose()
        player.current = null
      }
    },
    { scope: root },
  )

  return (
    <div
      ref={root}
      className={`bg-studio relative overflow-hidden ${className ?? ''}`}
      data-testid="vehicle-turntable"
      data-live={live}
    >
      <picture>
        <source
          media="(max-width: 767.98px)"
          srcSet={VEHICLE_POSTERS.mobile.src}
          width={VEHICLE_POSTERS.mobile.width}
          height={VEHICLE_POSTERS.mobile.height}
        />
        <img
          src={VEHICLE_POSTERS.desktop.src}
          srcSet={VEHICLE_POSTERS.desktop.srcSet}
          sizes="(min-width: 768px) 50vw, 100vw"
          width={VEHICLE_POSTERS.desktop.width}
          height={VEHICLE_POSTERS.desktop.height}
          alt="Render conceptual de una camioneta doble cabina en un estudio oscuro"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${live ? 'opacity-100' : 'opacity-0'}`}
      />
      <p className="absolute bottom-3 left-3 z-10 bg-studio/80 text-on-night-muted px-2 py-1 text-xs">
        Render conceptual: no es un vehículo en venta.
      </p>
    </div>
  )
}
