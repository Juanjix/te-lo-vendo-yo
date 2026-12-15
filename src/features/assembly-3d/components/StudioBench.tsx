'use client'

import { useEffect, useRef, useState } from 'react'
import { stateAt, TIMELINE_END } from '../config/timeline'

/**
 * Internal studio bench (prototype only): renders the scene at a fixed time and exposes a small
 * automation API on `window.__tlvStudio` for screenshots, the image-sequence pipeline and the
 * GLB export used by the offline renderer. Not linked from anywhere.
 */
export function StudioBench({ initialTime }: { initialTime: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState('cargando')

  useEffect(() => {
    let disposed = false
    let studio: import('../engine/StudioScene').StudioScene | undefined
    void (async () => {
      const { StudioScene } = await import('../engine/StudioScene')
      if (disposed || !canvasRef.current) return
      const params = new URLSearchParams(location.search)
      const quality = params.get('calidad') === 'media' ? 'medium' : 'high'
      studio = new StudioScene(canvasRef.current, {
        quality,
        transparent: params.get('transparente') === '1',
        shiftX: Number(params.get('desplazamiento') ?? 0) || 0,
      })
      const box = canvasRef.current.getBoundingClientRect()
      studio.setSize(box.width, box.height)
      studio.apply(stateAt(initialTime))
      const s = studio
      Object.assign(window, {
        __tlvStudio: {
          ready: true,
          end: TIMELINE_END,
          setTime: (t: number) => s.apply(stateAt(t)),
          capture: (t: number, type?: string, q?: number) => {
            s.apply(stateAt(t))
            return s.capture(type, q)
          },
          info: () => s.info(),
          instance: s,
          exportGlb: async (fps: number) => {
            const { exportAssemblyGlb } = await import('../engine/exportGlb')
            return exportAssemblyGlb(s, fps)
          },
        },
      })
      setStatus('listo')
    })()
    return () => {
      disposed = true
      studio?.dispose()
      delete (window as { __tlvStudio?: unknown }).__tlvStudio
    }
  }, [initialTime])

  return (
    <div className="relative h-[calc(100svh-4rem)] w-full" data-status={status}>
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Banco de estudio 3D" />
    </div>
  )
}
