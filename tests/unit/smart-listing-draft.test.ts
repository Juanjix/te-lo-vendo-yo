import { describe, expect, it } from 'vitest'
import {
  EMPTY_DRAFT,
  SIMULATED_SAVED_DRAFT,
  completedSteps,
  isPhotoUsable,
  missingRequiredSlots,
  validateStep,
  type ListingDraft,
} from '@/domain/smart-listing/draft'
import { photoSlotsFor } from '@/domain/smart-listing/photo-slots'

const NOW = new Date('2026-12-14T12:00:00Z')
const ids = (draft: ListingDraft, step: Parameters<typeof validateStep>[0]) =>
  validateStep(step, draft, NOW).map((e) => e.fieldId)

describe('Smart Listing step validation', () => {
  it('requires choosing a category first', () => {
    expect(ids(EMPTY_DRAFT, 'tipo')).toEqual(['sl-category-vehicle'])
  })
  it('adapts basic data to the category', () => {
    const machinery = ids({ ...EMPTY_DRAFT, category: 'machinery' }, 'datos')
    const vehicle = ids({ ...EMPTY_DRAFT, category: 'vehicle' }, 'datos')
    expect(machinery).toContain('sl-machinery-category')
    expect(machinery).not.toContain('sl-transmission')
    expect(vehicle).toEqual(
      expect.arrayContaining(['sl-vehicle-type', 'sl-transmission', 'sl-fuel']),
    )
  })
  it('validates the year range with the V5 integer rule', () => {
    const base = { ...SIMULATED_SAVED_DRAFT }
    expect(ids({ ...base, year: '1969' }, 'datos')).toContain('sl-year')
    expect(ids({ ...base, year: '2028' }, 'datos')).toContain('sl-year')
    expect(ids({ ...base, year: '2027' }, 'datos')).not.toContain('sl-year')
    expect(ids({ ...base, year: '20a0' }, 'datos')).toContain('sl-year')
  })
  it('asks for known defects or an explicit "none known"', () => {
    const draft = { ...SIMULATED_SAVED_DRAFT, knownDefects: '' }
    expect(ids(draft, 'estado')).toContain('sl-defects')
    expect(ids({ ...draft, noKnownDefects: true }, 'estado')).not.toContain('sl-defects')
  })
  it('accepts usage written with thousands separators', () => {
    expect(ids({ ...SIMULATED_SAVED_DRAFT, usage: '68.000' }, 'estado')).toEqual([])
    expect(ids({ ...SIMULATED_SAVED_DRAFT, usage: '68 mil' }, 'estado')).toContain('sl-usage')
  })
  it('counts only usable photos and reports each missing required slot', () => {
    const required = photoSlotsFor('vehicle').filter((s) => s.required)
    expect(missingRequiredSlots(SIMULATED_SAVED_DRAFT)).toHaveLength(required.length - 3)
    const failed = {
      ...SIMULATED_SAVED_DRAFT,
      photos: { ...SIMULATED_SAVED_DRAFT.photos, 'vehicle.left': 'interrupted' as const },
    }
    expect(ids(failed, 'fotos')).toContain('slot-vehicle.left')
    expect(isPhotoUsable('invalid')).toBe(false)
    expect(isPhotoUsable('warning-blur')).toBe(true)
  })
  it('reuses the V5 price and phone validators', () => {
    const draft = {
      ...SIMULATED_SAVED_DRAFT,
      price: '142.000.000',
      department: 'Antioquia',
      city: 'Rionegro',
    }
    expect(ids(draft, 'precio')).toEqual([])
    expect(ids({ ...draft, price: '142,5' }, 'precio')).toContain('sl-price')
    expect(ids({ ...draft, department: 'Texas' }, 'precio')).toContain('sl-department')
    const owner = { ...draft, ownerName: 'Ana', ownerPhone: '300 123 4567', consent: true }
    expect(ids(owner, 'contacto')).toEqual([])
    expect(ids({ ...owner, ownerPhone: '123' }, 'contacto')).toContain('sl-owner-phone')
  })
  it('computes completed steps for the progress indicator', () => {
    const done = completedSteps(SIMULATED_SAVED_DRAFT, NOW)
    expect([...done]).toEqual(['tipo', 'datos', 'estado', 'preparacion'])
  })
})
