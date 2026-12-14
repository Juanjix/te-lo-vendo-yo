import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COLOR_TOKENS, CONTRAST_PAIRINGS, FORBIDDEN_PAIRINGS, contrastRatio } from '@/ui/tokens'

const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8')

describe('design tokens', () => {
  it('globals.css and src/ui/tokens.ts declare the same colours', () => {
    const declared = Object.fromEntries(
      [...css.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [
        m[1],
        m[2]!.toLowerCase(),
      ]),
    )
    expect(declared).toEqual(COLOR_TOKENS)
  })

  it.each(CONTRAST_PAIRINGS)('$fg on $bg meets $min:1 ($use)', ({ fg, bg, min }) => {
    expect(contrastRatio(COLOR_TOKENS[fg], COLOR_TOKENS[bg])).toBeGreaterThanOrEqual(min)
  })

  it.each(FORBIDDEN_PAIRINGS)('forbidden pairing really fails AA: $reason', ({ fg, bg }) => {
    expect(contrastRatio(fg, COLOR_TOKENS[bg])).toBeLessThan(4.5)
  })

  it('reduced motion zeroes every duration token', () => {
    const block = /prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(block).toMatch(/--duration-fast:\s*0ms/)
    expect(block).toMatch(/--duration-base:\s*0ms/)
    expect(block).toMatch(/--duration-slow:\s*0ms/)
  })
})
