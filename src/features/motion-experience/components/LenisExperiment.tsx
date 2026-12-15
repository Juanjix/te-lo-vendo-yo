'use client'

import { useEffect } from 'react'
import { startLenisExperiment } from '@/lib/motion/scroll'

/** Mounts Lenis only while this component is on the page (Motion Lab, `?suavizado=lenis`). */
export function LenisExperiment() {
  useEffect(() => {
    let stop: (() => void) | undefined
    let cancelled = false
    void startLenisExperiment().then((cleanup) => {
      if (cancelled) cleanup()
      else stop = cleanup
    })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [])
  return null
}
