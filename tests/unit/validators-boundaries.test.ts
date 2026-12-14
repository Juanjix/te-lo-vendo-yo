/**
 * New boundary and invalid-input cases (N-xx) that V5 did not cover explicitly.
 * They pin down behaviour that V5 already had, so later refactors cannot drift.
 */
import { describe, expect, it } from 'vitest'
import {
  formatCop,
  integerInRange,
  normalizeMediaUrl,
  parseColombianPhone,
  parseCopAmount,
  sanitizeText,
  V5_CALCULATOR_RANGE,
  V5_LISTING_PRICE_RANGE,
  validateMachineRecord,
  validateVehicleRecord,
} from '@/domain/validation'

const NOW = new Date('2026-12-14T12:00:00Z')
const machine = {
  id: 'TLV-001',
  cat: 'Bulldozers',
  marca: 'A',
  modelo: 'B',
  anio: '2018',
  horas: '100',
  ubic: 'X',
  estado: 'disponible',
  precio: '',
}

describe('phone boundaries', () => {
  it('[N-01] formats mobile numbers and labels them', () => {
    expect(parseColombianPhone('3001234567')).toEqual({
      digits: '3001234567',
      kind: 'mobile',
      formatted: '+57 300 123 4567',
    })
  })
  it('[N-02] formats landlines', () => {
    expect(parseColombianPhone('6041234567')).toMatchObject({
      kind: 'landline',
      formatted: '+57 604 1234567',
    })
  })
  it('[N-03] rejects landline prefixes outside 601–608', () => {
    expect(parseColombianPhone('6001234567')).toBeNull()
    expect(parseColombianPhone('6091234567')).toBeNull()
  })
  it('[N-04] rejects non-string garbage without throwing', () => {
    expect(parseColombianPhone(null)).toBeNull()
    expect(parseColombianPhone(undefined)).toBeNull()
    expect(parseColombianPhone({})).toBeNull()
  })
})

describe('amount boundaries', () => {
  it('[N-05] accepts exactly the range limits and rejects one peso outside', () => {
    expect(parseCopAmount('10000000', V5_CALCULATOR_RANGE).ok).toBe(true)
    expect(parseCopAmount('9999999', V5_CALCULATOR_RANGE)).toMatchObject({
      ok: false,
      reason: 'range',
    })
    expect(parseCopAmount('9999999999', V5_CALCULATOR_RANGE).ok).toBe(true)
    expect(parseCopAmount('10000000000', V5_CALCULATOR_RANGE)).toMatchObject({
      ok: false,
      reason: 'range',
    })
  })
  it('[N-06] distinguishes format errors from range errors', () => {
    expect(parseCopAmount('12,5', V5_CALCULATOR_RANGE)).toMatchObject({
      ok: false,
      reason: 'format',
    })
  })
  it('[N-07] formats with Colombian thousands separators', () => {
    expect(formatCop(383000000)).toBe('383.000.000')
    expect(formatCop(0)).toBe('0')
  })
})

describe('record boundaries', () => {
  it('[N-08] year accepts 1950 and next year, rejects 1949 and two years ahead', () => {
    expect(validateMachineRecord({ ...machine, anio: 1950 }, [], NOW).ok).toBe(true)
    expect(validateMachineRecord({ ...machine, anio: 2027 }, [], NOW).ok).toBe(true)
    expect(validateMachineRecord({ ...machine, anio: 1949 }, [], NOW).ok).toBe(false)
    expect(validateMachineRecord({ ...machine, anio: 2028 }, [], NOW).ok).toBe(false)
  })
  it('[N-09] hours accept 0 and 200000, reject 200001', () => {
    expect(validateMachineRecord({ ...machine, horas: 0 }, [], NOW).ok).toBe(true)
    expect(validateMachineRecord({ ...machine, horas: 200000 }, [], NOW).ok).toBe(true)
    expect(validateMachineRecord({ ...machine, horas: 200001 }, [], NOW).ok).toBe(false)
  })
  it('[N-10] empty price means "price on request" (null), not an error', () => {
    const result = validateMachineRecord(machine, [], NOW)
    expect(result.ok && result.value.priceCop).toBe(null)
  })
  it('[N-11] listing price range is 1.000.000 – 99.999.999.999', () => {
    expect(
      validateMachineRecord({ ...machine, precio: V5_LISTING_PRICE_RANGE.min }, [], NOW).ok,
    ).toBe(true)
    expect(validateMachineRecord({ ...machine, precio: 999999 }, [], NOW).ok).toBe(false)
  })
  it('[N-12] categories outside the V5 validator list are rejected (audit D4)', () => {
    expect(validateMachineRecord({ ...machine, cat: 'Grúas' }, [], NOW).ok).toBe(false)
  })
  it('[N-13] collects every error, in Spanish, for one invalid row', () => {
    const result = validateMachineRecord({ id: 'x' }, [], NOW)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors).toContain('id debe tener el formato TLV-001.')
      expect(result.errors).toContain('falta la marca.')
      expect(result.errors.length).toBeGreaterThanOrEqual(7)
    }
  })
  it('[N-14] rejects non-object input', () => {
    expect(validateMachineRecord(null, [], NOW).ok).toBe(false)
    expect(validateVehicleRecord('x', [], NOW).ok).toBe(false)
  })
})

describe('text and media boundaries', () => {
  it('[N-15] collapses whitespace and truncates to the max length', () => {
    expect(sanitizeText('  a \n\t b  ')).toBe('a b')
    expect(sanitizeText('x'.repeat(250))).toHaveLength(200)
    expect(sanitizeText('abcdef', 3)).toBe('abc')
    expect(sanitizeText(42)).toBe('')
  })
  it('[N-16] videos never accept query strings; images from hosts neither', () => {
    expect(normalizeMediaUrl('/media/a.mp4?t=1', 'video', [])).toBeNull()
    expect(normalizeMediaUrl('https://cdn.ok.com/a.jpg?w=1', 'image', ['cdn.ok.com'])).toBeNull()
  })
  it('[N-17] rejects traversal and double slashes on allow-listed hosts', () => {
    expect(normalizeMediaUrl('https://cdn.ok.com/../a.jpg', 'image', ['cdn.ok.com'])).toBeNull()
    expect(normalizeMediaUrl('https://cdn.ok.com//a.jpg', 'image', ['cdn.ok.com'])).toBeNull()
  })
  it('[N-18] integerInRange accepts digit strings and integers only', () => {
    expect(integerInRange(' 12 ', 0, 20)).toBe(12)
    expect(integerInRange('1e1', 0, 20)).toBeNull()
    expect(integerInRange(12.5, 0, 20)).toBeNull()
  })
})
