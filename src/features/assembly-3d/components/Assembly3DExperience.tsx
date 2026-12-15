'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { stateAt } from '../config/timeline'
import type { StudioScene } from '../engine/StudioScene'
import { isWebGLAvailable, preferredQuality } from '../engine/webgl'
import { CinemaMarkup, type PosterImage } from './CinemaMarkup'
import { useCinemaTimeline } from './useCinemaTimeline'

type Status = 'poster' | 'loading' | 'live' | 'fallback'

const idle = (fn: () => void) => {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number
  }
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 600 })
  else setTimeout(fn, 150)
}

/**
 * Real-time 3D assembly (RFC-002.2). three.js and the model are loaded only when a motion variant
 * activates (never with reduced motion), after the poster is on screen. If WebGL is missing or the
 * context is lost, the poster stays in place: same box, same layout.
 */
export function Assembly3DExperience({
  id = 'ensamblaje-3d',
  poster,
  mobilePoster,
  hero,
  backdrop,
  scope,
  transparent = false,
}: {
  id?: string
  poster: PosterImage
  mobilePoster?: PosterImage
  hero?: ReactNode
  backdrop?: ReactNode
  scope?: string
  transparent?: boolean
}) {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const studio = useRef<StudioScene | null>(null)
  const time = useRef(0)
  const started = useRef(false)
  const [status, setStatus] = useState<Status>('poster')

  const start = () => {
    if (started.current) return
    started.current = true
    if (!isWebGLAvailable()) {
      setStatus('fallback')
      return
    }
    setStatus('loading')
    idle(() => {
      void import('../engine/StudioScene')
        .then(({ StudioScene }) => {
          const el = canvas.current
          if (!el || !root.current) return
          const instance = new StudioScene(el, {
            quality: preferredQuality(),
            transparent,
            shiftX: 0.14,
            onContextLost: () => {
              setStatus('fallback')
              studio.current?.dispose()
              studio.current = null
            },
          })
          studio.current = instance
          const box = el.getBoundingClientRect()
          instance.setSize(box.width, box.height)
          instance.apply(stateAt(time.current))
          setStatus('live')
          root.current.dataset.buildMs = String(instance.buildMs)
          // Prototype diagnostics for the RFC-002.2 performance report.
          Object.assign(window, { __tlvAssembly: { info: () => instance.info() } })
        })
        .catch(() => setStatus('fallback'))
    })
  }

  useCinemaTimeline(root, {
    scope,
    onActivate: start,
    onTime: (t) => {
      time.current = t
      studio.current?.apply(stateAt(t))
    },
  })

  // Size and visibility observers; resources released on unmount.
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const resize = new ResizeObserver(([entry]) => {
      if (entry) studio.current?.setSize(entry.contentRect.width, entry.contentRect.height)
    })
    resize.observe(el)
    const visibility = new IntersectionObserver(
      ([entry]) => studio.current?.setVisible(Boolean(entry?.isIntersecting)),
      {
        rootMargin: '100px',
      },
    )
    visibility.observe(el)
    return () => {
      resize.disconnect()
      visibility.disconnect()
      studio.current?.dispose()
      studio.current = null
    }
  }, [])

  return (
    <CinemaMarkup
      rootRef={root}
      canvasRef={canvas}
      id={id}
      renderer="webgl"
      status={status}
      poster={poster}
      mobilePoster={mobilePoster}
      hero={hero}
      backdrop={backdrop}
      label="Ensamblaje 3D de una retroexcavadora conceptual"
    />
  )
}
