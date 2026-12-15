/** Motion presets shared by GSAP experiences. Mirrors the CSS motion tokens in app/globals.css. */
export const EASE = {
  /** Assembly of parts: soft start and landing. Must match `easeInOutQuad` below. */
  assemble: 'power2.inOut',
  enter: 'power2.out',
  scrub: 'none',
} as const

export const DURATION = { quick: 0.2, standard: 0.4, slow: 0.8 } as const

/** Scrub smoothing in seconds: enough to soften wheel steps, small enough to feel attached to the scroll. */
export const SCRUB_SMOOTHING = 0.6

/** Same curve as GSAP `power2.inOut`, for server-rendered static frames. */
export function easeInOutQuad(p: number): number {
  return p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2
}

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
