import { describe, expect, it } from 'vitest'
import { COLOMBIAN_DEPARTMENTS } from '@/domain/smart-listing/categories'
import { PHOTO_SLOTS, photoSlotsFor } from '@/domain/smart-listing/photo-slots'

describe('Smart Listing photo slot configuration', () => {
  it('has unique ids and contiguous order per category', () => {
    expect(new Set(PHOTO_SLOTS.map((s) => s.id)).size).toBe(PHOTO_SLOTS.length)
    for (const category of ['vehicle', 'machinery'] as const) {
      expect(photoSlotsFor(category).map((s) => s.order)).toEqual(
        photoSlotsFor(category).map((_, i) => i + 1),
      )
    }
  })
  it('differs by category (no universal list)', () => {
    const vehicleIds = photoSlotsFor('vehicle').map((s) => s.id.split('.')[1])
    const machineryIds = photoSlotsFor('machinery').map((s) => s.id.split('.')[1])
    expect(vehicleIds).toContain('dashboard')
    expect(machineryIds).toContain('hour-meter')
    expect(machineryIds).not.toContain('dashboard')
  })
  it('keeps identification plates out of public listings', () => {
    const plate = PHOTO_SLOTS.find((s) => s.id === 'machinery.id-plate')
    expect(plate?.visibility).toBe('verification-only')
    expect(plate?.required).toBe(false)
  })
  it('never requires starting or approaching moving parts: risky slots carry a safety note', () => {
    for (const id of [
      'vehicle.engine',
      'machinery.undercarriage',
      'machinery.hydraulics',
      'machinery.rear',
    ]) {
      expect(PHOTO_SLOTS.find((s) => s.id === id)?.safetyNote).toBeTruthy()
    }
  })
  it('lists the 33 first-level territories of Colombia', () => {
    expect(COLOMBIAN_DEPARTMENTS).toHaveLength(33)
  })
})
