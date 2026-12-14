import { describe, expect, it } from 'vitest'
import { emptySellerIntake, validateSellerIntake } from '@/features/seller-intake/model'
import { validateBuyerInquiry } from '@/features/buyer-inquiry/model'

const NOW = new Date('2026-12-14T12:00:00Z')
const validMachinery = {
  ...emptySellerIntake,
  assetType: 'machinery' as const,
  category: 'Retroexcavadoras',
  brandModel: 'Marca X 416',
  city: 'Medellín, Antioquia',
  name: 'Ana',
  phone: '300 123 4567',
  consent: true,
}

describe('seller intake model', () => {
  it('accepts a minimal valid machinery submission (year and usage optional)', () => {
    expect(validateSellerIntake(validMachinery, NOW)).toEqual({})
  })
  it('requires choosing an asset type first', () => {
    expect(validateSellerIntake(emptySellerIntake, NOW).assetType).toBeDefined()
  })
  it('uses category lists per asset type', () => {
    expect(
      validateSellerIntake({ ...validMachinery, category: 'Camioneta' }, NOW).category,
    ).toBeDefined()
    expect(
      validateSellerIntake({ ...validMachinery, assetType: 'vehicle', category: 'Camioneta' }, NOW)
        .category,
    ).toBeUndefined()
  })
  it('validates optional year and usage only when present', () => {
    expect(validateSellerIntake({ ...validMachinery, year: '1949' }, NOW).year).toBeDefined()
    expect(validateSellerIntake({ ...validMachinery, usage: '8.450' }, NOW).usage).toBeUndefined()
    expect(validateSellerIntake({ ...validMachinery, usage: '300000' }, NOW).usage).toBeDefined()
    expect(
      validateSellerIntake(
        { ...validMachinery, assetType: 'vehicle', category: 'Carro', usage: '300000' },
        NOW,
      ).usage,
    ).toBeUndefined()
  })
  it('requires a valid Colombian phone and consent', () => {
    const errors = validateSellerIntake({ ...validMachinery, phone: '12345', consent: false }, NOW)
    expect(errors.phone).toBeDefined()
    expect(errors.consent).toBeDefined()
  })
})

describe('buyer inquiry model', () => {
  it('needs only name, phone and consent', () => {
    expect(
      validateBuyerInquiry({ name: 'Luis', phone: '3101234567', message: '', consent: true }),
    ).toEqual({})
    expect(
      Object.keys(validateBuyerInquiry({ name: '', phone: '', message: '', consent: false })),
    ).toEqual(['name', 'phone', 'consent'])
  })
})
