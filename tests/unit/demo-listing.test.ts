import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { demoCreditsFor, isDemoTitle } from '@/features/demo/demo-listing'
import { DEMO_PHOTO_CREDITS } from '@/features/demo/photo-credits'

const dataset = (name: string) =>
  JSON.parse(readFileSync(`scripts/demo/dataset/${name}.json`, 'utf8')) as {
    assets: { key: string; title: string }[]
  }
const listed = [...dataset('machinery').assets, ...dataset('vehicles').assets]

describe('demonstration listings', () => {
  it('recognises only the dataset prefix', () => {
    expect(isDemoTitle('Demo · Excavadora Caterpillar 320 GC 2020')).toBe(true)
    expect(isDemoTitle('Excavadora Caterpillar 320 GC 2020')).toBe(false)
    expect(isDemoTitle('Demoledor hidráulico')).toBe(false)
    expect(isDemoTitle('demo · minúsculas')).toBe(false)
  })

  it('has every listed asset marked as a demo, with the credits of its photos', () => {
    expect(listed).toHaveLength(20)
    for (const asset of listed) {
      expect(isDemoTitle(asset.title)).toBe(true)
      expect(demoCreditsFor(asset.title)?.photos.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('names author, source and license of every photo (CC BY and CC BY-SA require it)', () => {
    const photos = DEMO_PHOTO_CREDITS.flatMap((c) => c.photos)
    expect(photos).toHaveLength(62)
    for (const photo of photos) {
      expect(photo.author.trim()).not.toBe('')
      expect(photo.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//)
    }
  })
})
