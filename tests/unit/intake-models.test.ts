import { describe, expect, it } from 'vitest'
import { validateBuyerInquiry } from '@/features/buyer-inquiry/model'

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
