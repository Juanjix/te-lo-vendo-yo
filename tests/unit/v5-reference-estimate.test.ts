/**
 * REFERENCE-ONLY behaviour of the V5 seller calculator. Not a confirmed commercial rule (D-COM-01).
 * These tests only guarantee that the isolated reference reproduces V5 exactly.
 */
import { describe, expect, it } from 'vitest'
import { v5ReferenceSellerEstimate } from '@/domain/reference/v5-seller-estimate'

describe('V5 reference seller estimate (compatibility context)', () => {
  it('[REF-01] reproduces the V5 E2E case 400.000.000 → 16.000.000 / 383.000.000', () => {
    expect(v5ReferenceSellerEstimate(400_000_000)).toEqual({
      referenceOnly: true,
      priceCop: 400_000_000,
      commissionCop: 16_000_000,
      productionFeeCop: 1_000_000,
      netCop: 383_000_000,
    })
  })
  it('[REF-02] reproduces the V5 rounding for 1.234.567.890 → 49.382.716', () => {
    expect(v5ReferenceSellerEstimate(1_234_567_890).commissionCop).toBe(49_382_716)
  })
})
