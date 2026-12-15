/**
 * Media conditions for gsap.matchMedia(). Each experience declares dedicated desktop, tablet and
 * mobile variants; reduced motion always falls through to the static experience.
 */
export const MOTION_QUERIES = {
  desktop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
  tablet:
    '(min-width: 768px) and (max-width: 1023.98px) and (prefers-reduced-motion: no-preference)',
  mobile: '(max-width: 767.98px) and (prefers-reduced-motion: no-preference)',
  reduced: '(prefers-reduced-motion: reduce)',
} as const

export type MotionVariant = 'pinned' | 'stepped' | 'static'

/** Initial creative constraint from RFC-002.1 Addendum 002 §10. */
export const MAX_PINNED_SECTIONS_DESKTOP = 2
