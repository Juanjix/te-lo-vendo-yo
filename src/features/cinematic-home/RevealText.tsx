'use client'

import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP } from '@/lib/motion/gsap'
import { MOTION_QUERIES } from '@/lib/motion/preferences'

/**
 * Masked editorial reveal: each child line slides up from behind its own mask once, when it enters
 * the viewport. Content is fully visible without JavaScript and with reduced motion.
 */
export function RevealText({
  as: Tag = 'h2',
  lines,
  className,
  id,
}: {
  as?: 'h1' | 'h2' | 'h3' | 'p'
  lines: ReactNode[]
  className?: string
  id?: string
}) {
  const ref = useRef<HTMLHeadingElement>(null)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(`(prefers-reduced-motion: no-preference)`, () => {
        gsap.from(ref.current!.querySelectorAll('.reveal-line > span'), {
          yPercent: 110,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.08,
          scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
        })
      })
      void MOTION_QUERIES
      return () => mm.revert()
    },
    { scope: ref },
  )
  return (
    <Tag ref={ref as never} id={id} className={className}>
      {lines.map((line, i) => (
        <span key={i} className="reveal-line">
          <span>{line}</span>{' '}
        </span>
      ))}
    </Tag>
  )
}

/** Subtle vertical parallax on an image container (desktop only, motion allowed). */
export function ParallaxFrame({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_QUERIES.desktop, () => {
        const inner = ref.current!.firstElementChild
        if (!inner) return
        gsap.fromTo(
          inner,
          { yPercent: -6 },
          {
            yPercent: 6,
            ease: 'none',
            scrollTrigger: {
              trigger: ref.current,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        )
      })
      return () => mm.revert()
    },
    { scope: ref },
  )
  return (
    <div ref={ref} className={`overflow-hidden ${className ?? ''}`}>
      {children}
    </div>
  )
}

/** Image reveal mask: the frame opens upwards once when it enters the viewport (motion allowed). */
export function RevealImage({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          ref.current,
          { clipPath: 'inset(18% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
          },
        )
      })
      return () => mm.revert()
    },
    { scope: ref },
  )
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
