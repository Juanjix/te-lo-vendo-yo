/**
 * Behavioural port of V5 `tests/unit_validadores.mjs` (65 cases).
 * Every original case keeps a stable ID [V5-Uxx]; mapping in docs/quality/validation-migration-matrix.md.
 * Original assertions that bundled several checks are kept as one case with several expectations.
 */
import { describe, expect, it } from 'vitest'
import {
  isDomainName,
  isEmailAddress,
  normalizeMediaUrl,
  parseColombianPhone,
  parseCopAmount,
  sanitizeText,
  V5_CALCULATOR_RANGE,
  validateMachineRecord,
  validateTestimonial,
  validateVehicleRecord,
} from '@/domain/validation'

// V5 used `new Date()` (December 2026 when the suite was written). Fixed here for determinism.
const NOW = new Date('2026-12-14T12:00:00Z')

describe('V5 phone() → parseColombianPhone', () => {
  const valid: Array<[string, string]> = [
    ['V5-U01', '300 123 4567'],
    ['V5-U02', '3001234567'],
    ['V5-U03', '+57 300 123 4567'],
    ['V5-U04', '573001234567'],
    ['V5-U05', '0057 300 1234567'],
    ['V5-U06', '604 123 4567'],
    ['V5-U07', '(604) 1234567'],
  ]
  it.each(valid)('[%s] accepts "%s"', (_id, input) => {
    expect(parseColombianPhone(input)).not.toBeNull()
  })

  const invalid: Array<[string, string]> = [
    ['V5-U08', '12345'],
    ['V5-U09', '2001234567'],
    ['V5-U10', '3001234'],
    ['V5-U11', 'abc'],
    ['V5-U12', '300123456789'],
    ['V5-U13', '+1 300 123 4567'],
    ['V5-U14', ''],
    ['V5-U15', '<script>'],
    ['V5-U16', '30012345678901234567890123456'],
  ]
  it.each(invalid)('[%s] rejects "%s"', (_id, input) => {
    expect(parseColombianPhone(input)).toBeNull()
  })
})

describe('V5 price() → parseCopAmount (calculator range)', () => {
  const valid: Array<[string, string, number]> = [
    ['V5-U17', '400000000', 4e8],
    ['V5-U18', '400.000.000', 4e8],
    ['V5-U19', '$ 400.000.000', 4e8],
    ['V5-U20', '10.000.000', 1e7],
    ['V5-U21', '9999999999', 9_999_999_999],
  ]
  it.each(valid)('[%s] accepts "%s"', (_id, input, expected) => {
    expect(parseCopAmount(input, V5_CALCULATOR_RANGE)).toEqual({ ok: true, value: expected })
  })

  const invalid: Array<[string, string]> = [
    ['V5-U22', '1e9'],
    ['V5-U23', '-5'],
    ['V5-U24', '400000000.5'],
    ['V5-U25', '400,000,000'],
    ['V5-U26', '4.0.0'],
    ['V5-U27', 'abc'],
    ['V5-U28', '9999999'],
    ['V5-U29', '99999999999'],
    ['V5-U30', 'NaN'],
    ['V5-U31', 'Infinity'],
    ['V5-U32', '0x10'],
    ['V5-U33', '400.00.000'],
    ['V5-U34', '１２３'],
  ]
  it.each(invalid)('[%s] rejects "%s"', (_id, input) => {
    expect(parseCopAmount(input, V5_CALCULATOR_RANGE).ok).toBe(false)
  })

  it('[V5-U35] empty input is reported as empty, not as an error', () => {
    expect(parseCopAmount('', V5_CALCULATOR_RANGE)).toMatchObject({ ok: false, reason: 'empty' })
  })
})

describe('V5 mediaUrl() → normalizeMediaUrl', () => {
  it('[V5-U36] accepts own media paths and normalizes the leading slash', () => {
    expect(normalizeMediaUrl('media/a/b.jpg', 'image', [])).toBe('/media/a/b.jpg')
    expect(normalizeMediaUrl('/media/a.mp4', 'video', [])).toBe('/media/a.mp4')
  })

  const rejected: Array<[string, string]> = [
    ['V5-U37', 'javascript:alert(1)'],
    ['V5-U38', '//evil.com/a.jpg'],
    ['V5-U39', 'https://evil.com/a.jpg'],
    ['V5-U40', 'media/../x.jpg'],
    ['V5-U41', 'media/a b.jpg'],
    ['V5-U42', 'data:image/png;base64,AAAA'],
    ['V5-U43', 'http://x.com/a.jpg'],
    ['V5-U44', 'media/a.svg'],
    ['V5-U45', 'media/a.jpg?x=1'],
  ]
  it.each(rejected)('[%s] rejects "%s"', (_id, input) => {
    expect(normalizeMediaUrl(input, 'image', [])).toBeNull()
  })

  it('[V5-U46] accepts an https URL from an allow-listed host', () => {
    expect(normalizeMediaUrl('https://cdn.ok.com/a.jpg', 'image', ['cdn.ok.com'])).toBe(
      'https://cdn.ok.com/a.jpg',
    )
  })
  it('[V5-U47] rejects credentials-style host spoofing', () => {
    expect(
      normalizeMediaUrl('https://cdn.ok.com@evil.com/a.jpg', 'image', ['cdn.ok.com']),
    ).toBeNull()
  })
  it('[V5-U48] rejects a host that is not allow-listed', () => {
    expect(normalizeMediaUrl('https://otro.com/a.jpg', 'image', ['cdn.ok.com'])).toBeNull()
  })
})

describe('V5 machine() → validateMachineRecord', () => {
  const base = {
    id: 'tlv-001',
    cat: 'Bulldozers',
    marca: 'A',
    modelo: 'B',
    anio: '2018',
    horas: '100',
    ubic: 'X',
    estado: 'Disponible',
    precio: '5000000',
  }

  it('[V5-U49] accepts a valid record and normalizes id and status', () => {
    const result = validateMachineRecord(base, [], NOW)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.id).toBe('TLV-001')
      expect(result.value.status).toBe('disponible')
    }
  })
  it('[V5-U50] rejects a year far in the future', () => {
    expect(validateMachineRecord({ ...base, anio: 2040 }, [], NOW).ok).toBe(false)
  })
  it('[V5-U51] rejects negative hours', () => {
    expect(validateMachineRecord({ ...base, horas: -1 }, [], NOW).ok).toBe(false)
  })
  it('[V5-U52] rejects decimal hours', () => {
    expect(validateMachineRecord({ ...base, horas: '1.5' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U53] rejects a textual price', () => {
    expect(validateMachineRecord({ ...base, precio: 'barato' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U54] rejects an unknown status', () => {
    expect(validateMachineRecord({ ...base, estado: 'x' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U55] keeps HTML in text fields as inert text (escaping is the renderer’s job)', () => {
    const result = validateMachineRecord({ ...base, marca: '<img src=x onerror=1>' }, [], NOW)
    expect(result.ok && result.value.brand.includes('<img')).toBe(true)
  })
})

describe('V5 txt(), testimonial(), esDominio(), esCorreo()', () => {
  it('[V5-U56] removes bidirectional control characters', () => {
    expect(sanitizeText('a‮b⁦c')).not.toMatch(/[‮⁦]/)
  })
  it('[V5-U57] rejects a testimonial without text', () => {
    expect(validateTestimonial({ nombre: 'x' }).ok).toBe(false)
  })
  it('[V5-U58] validates domain names', () => {
    expect(isDomainName('telovendoyo.com')).toBe(true)
    expect(isDomainName('http://x.com')).toBe(false)
    expect(isDomainName('x')).toBe(false)
  })
  it('[V5-U59] validates e-mail addresses', () => {
    expect(isEmailAddress('a@b.co')).toBe(true)
    expect(isEmailAddress('a@b')).toBe(false)
    expect(isEmailAddress('a b@c.com')).toBe(false)
  })
})

describe('V5 vehicle() → validateVehicleRecord', () => {
  const vehicle = {
    id: 'veh-001',
    tipo: 'Carro',
    marca: 'A',
    modelo: 'B',
    anio: '2020',
    km: '50000',
    transmision: 'Manual',
    combustible: 'Gasolina',
    ubic: 'X',
    estado: 'Disponible',
    precio: '60000000',
  }
  it('[V5-U60] accepts a valid vehicle', () => {
    expect(validateVehicleRecord(vehicle, [], NOW).ok).toBe(true)
  })
  it('[V5-U61] rejects a machinery id on a vehicle', () => {
    expect(validateVehicleRecord({ ...vehicle, id: 'TLV-001' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U62] rejects an unsupported vehicle type', () => {
    expect(validateVehicleRecord({ ...vehicle, tipo: 'Moto' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U63] rejects negative mileage', () => {
    expect(validateVehicleRecord({ ...vehicle, km: -1 }, [], NOW).ok).toBe(false)
  })
  it('[V5-U64] rejects a textual price', () => {
    expect(validateVehicleRecord({ ...vehicle, precio: 'x' }, [], NOW).ok).toBe(false)
  })
  it('[V5-U65] rejects an image from a non allow-listed host', () => {
    expect(validateVehicleRecord({ ...vehicle, img: 'https://evil.com/a.jpg' }, [], NOW).ok).toBe(
      false,
    )
  })
})
