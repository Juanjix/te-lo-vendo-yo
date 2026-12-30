'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { pickVariant, SEQUENCES, type SequenceVariant } from '../config/sequence'
import type { SequencePlayer } from '../engine/SequencePlayer'
import { CinemaMarkup, type PosterImage, type SceneCopy } from './CinemaMarkup'
import { useCinemaTimeline } from './useCinemaTimeline'

type Status = 'poster' | 'loading' | 'live' | 'fallback'

/**
 * Image-sequence assembly (RFC-002.2, Phase D). Same choreography and markup as the real-time
 * version; frames rendered offline by Blender/Cycles. Desktop and tablet use the 16:9 set, mobile
 * the 4:5 set; nothing loads with reduced motion.
 */
export function SequenceExperience({
  id = 'ensamblaje-secuencia',
  poster,
  mobilePoster,
  hero,
  backdrop,
  scope,
  sequences = SEQUENCES,
  scenes,
  short = false,
  label = 'Ensamblaje de una retroexcavadora conceptual, secuencia de imágenes',
}: {
  id?: string
  poster: PosterImage
  mobilePoster?: PosterImage
  hero?: ReactNode
  backdrop?: ReactNode
  scope?: string
  /** Frame sets (defaults to the RFC-002.2 renders). */
  sequences?: { desktop: SequenceVariant; mobile: SequenceVariant; wide?: SequenceVariant }
  /** Per-scene copy overrides (same scene ids and timing). */
  scenes?: readonly SceneCopy[]
  /** Shorter desktop travel (2 screens instead of 4). */
  short?: boolean
  label?: string
}) {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<SequencePlayer | null>(null)
  const time = useRef(0)
  const started = useRef(false)
  const [status, setStatus] = useState<Status>('poster')

  const start = (variant: 'pinned' | 'stepped') => {
    if (started.current) return
    started.current = true
    setStatus('loading')
    void import('../engine/SequencePlayer')
      .then(({ SequencePlayer }) => {
        if (!canvas.current) return
        const memory = (navigator as { deviceMemory?: number }).deviceMemory
        const set =
          variant === 'stepped'
            ? sequences.mobile
            : pickVariant(sequences, {
                width: window.innerWidth,
                pixelRatio: window.devicePixelRatio,
                ...(memory === undefined ? {} : { memoryGb: memory }),
              })
        player.current = new SequencePlayer(canvas.current, set, {
          onFirstFrame: () => setStatus('live'),
          onError: () => setStatus('fallback'),
        })
        player.current.setTime(time.current)
        Object.assign(window, { __tlvSequence: player.current })
      })
      .catch(() => setStatus('fallback'))
  }

  useCinemaTimeline(root, {
    scope,
    onActivate: start,
    onTime: (t) => {
      time.current = t
      player.current?.setTime(t)
    },
  })

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const visibility = new IntersectionObserver(
      ([entry]) => player.current?.setVisible(Boolean(entry?.isIntersecting)),
      {
        rootMargin: '100px',
      },
    )
    visibility.observe(el)
    return () => {
      visibility.disconnect()
      player.current?.dispose()
      player.current = null
      delete (window as { __tlvSequence?: unknown }).__tlvSequence
    }
  }, [])

  return (
    <CinemaMarkup
      rootRef={root}
      canvasRef={canvas}
      id={id}
      renderer="sequence"
      status={status}
      poster={poster}
      mobilePoster={mobilePoster}
      hero={hero}
      backdrop={backdrop}
      label={label}
      scenes={scenes}
      short={short}
    />
  )
}
