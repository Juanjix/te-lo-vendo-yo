'use client'

import { gsap, ScrollTrigger } from './gsap'

/**
 * Lenis experiment (Addendum 002 §8). NOT enabled by default: native scrolling is the baseline.
 * Loaded on demand so it never enters a bundle unless the experiment is requested.
 * Returns a cleanup function that removes the ticker hook and destroys the instance.
 */
export async function startLenisExperiment(): Promise<() => void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  const { default: Lenis } = await import('lenis')
  const lenis = new Lenis({ autoRaf: false, lerp: 0.12, smoothWheel: true })
  const onScroll = () => ScrollTrigger.update()
  const tick = (time: number) => lenis.raf(time * 1000)
  lenis.on('scroll', onScroll)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(tick)
    gsap.ticker.lagSmoothing(500, 33)
    lenis.destroy()
  }
}

/** Header offset for pinned scenes, read at refresh time so it survives resizes. */
export function headerOffset(): number {
  const header = document.querySelector('header')
  return header ? Math.round(header.getBoundingClientRect().height) : 0
}
