'use client'

import { useEffect } from 'react'

/**
 * Switches the integrated dark header to the light header when a light section
 * (`[data-header-zone="light"]`) reaches it, and back again. CSS owns the colours; this only toggles
 * `data-header-tone` on <html>. Without JavaScript the header simply stays dark.
 */
export function HeaderToneController() {
  useEffect(() => {
    const root = document.documentElement
    const zones = Array.from(document.querySelectorAll('[data-header-zone="light"]'))
    const header = document.querySelector('[data-site-header]')
    if (!zones.length || !header) return
    const active = new Set<Element>()
    const offset = Math.round(header.getBoundingClientRect().bottom)
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) active.add(e.target)
          else active.delete(e.target)
        }
        if (active.size > 0) root.dataset.headerTone = 'light'
        else delete root.dataset.headerTone
      },
      // A one-pixel line just under the header.
      { rootMargin: `-${offset}px 0px -${Math.max(0, window.innerHeight - offset - 1)}px 0px` },
    )
    zones.forEach((z) => observer.observe(z))
    return () => {
      observer.disconnect()
      delete root.dataset.headerTone
    }
  }, [])
  return null
}
