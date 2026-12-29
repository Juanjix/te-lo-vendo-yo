import { describe, expect, it } from 'vitest'
import { whatsappInquiryUrl, whatsappNumber } from '@/config/contact'
import {
  catalogQuery,
  countActiveFilters,
  parseCatalogFilters,
  searchTerms,
} from '@/domain/inventory/catalog-query'
import { parseAssetDraft, sanitizeParagraphs } from '@/domain/inventory/draft-form'
import { inventoryQuery, parseInventoryFilters } from '@/domain/inventory/inventory-query'
import { missingFieldErrors } from '@/domain/inventory/labels'
import { publicPhotoUrls, publicWidthsFor } from '@/domain/inventory/public-media'
import { classifyWorkflowError } from '@/domain/workflow/errors'

const NOW = new Date('2026-12-20T12:00:00Z')

describe('asset draft form', () => {
  it('accepts an incomplete draft: required fields are decided on submission', () => {
    const result = parseAssetDraft('machinery', { title: 'Excavadora' }, NOW)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.content).toMatchObject({ year: null, hours_used: null })
  })

  it('reads Colombian number formats and keeps only the fields of its kind', () => {
    const result = parseAssetDraft(
      'machinery',
      { asking_price_cop: '$ 385.000.000', hours_used: '8.450', year: '2018', mileage_km: '5' },
      NOW,
    )
    if (!result.ok) throw new Error(JSON.stringify(result.errors))
    expect(result.content).toMatchObject({ asking_price_cop: 385_000_000, hours_used: 8450 })
    expect(result.content).not.toHaveProperty('mileage_km')
  })

  it.each([
    ['year', '1800'],
    ['year', '2099'],
    ['asking_price_cop', '12,5'],
    ['asking_price_cop', '999'],
    ['hours_used', '-3'],
    ['condition', 'constructor'],
    ['location_department', 'Narnia'],
    ['serial_or_vin', '<b>'],
  ])('rejects %s = %s', (field, value) => {
    const result = parseAssetDraft('machinery', { [field]: value }, NOW)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.errors).toHaveProperty(field)
  })

  it('cannot show a price that was not written', () => {
    const result = parseAssetDraft('vehicle', { price_visibility: 'shown' }, NOW)
    expect(result).toMatchObject({ ok: false, errors: { asking_price_cop: expect.any(String) } })
  })

  it('keeps paragraphs and removes control characters', () => {
    expect(sanitizeParagraphs('  Uno\u0007 \r\n\r\n\r\n\r\nDos ', 100)).toBe('Uno\n\nDos')
  })

  it('maps the missing fields reported by the database', () => {
    expect(Object.keys(missingFieldErrors('brand,vehicle_specs'))).toEqual([
      'brand',
      'mileage_km',
      'transmission',
      'fuel',
    ])
    expect(missingFieldErrors(undefined)).toEqual({})
  })
})

describe('catalogue filters in the URL', () => {
  it('round-trips and omits defaults', () => {
    const filters = parseCatalogFilters({
      q: 'doble cabina',
      precio_max: '$ 150.000.000',
      orden: 'precio-menor',
    })
    expect(filters).toMatchObject({ precio_max: 150_000_000, pagina: 1 })
    const query = catalogQuery(filters, { pagina: 2 })
    expect(query).toBe('?q=doble+cabina&precio_max=150000000&orden=precio-menor&pagina=2')
    expect(parseCatalogFilters(Object.fromEntries(new URLSearchParams(query)))).toEqual({
      ...filters,
      pagina: 2,
    })
    expect(countActiveFilters(filters)).toBe(2)
    expect(catalogQuery(parseCatalogFilters({}))).toBe('')
  })

  it('drops malformed values instead of failing', () => {
    const filters = parseCatalogFilters({
      pagina: '-1',
      orden: 'toString',
      estado: '__proto__',
      categoria: "x' or 1=1",
      anio_min: 'abc',
      departamento: 'Narnia',
      q: ['a', 'b'],
    })
    expect(filters).toMatchObject({
      pagina: 1,
      orden: 'recientes',
      estado: '',
      categoria: '',
      anio_min: null,
      departamento: '',
      q: 'a',
    })
  })

  it('search terms have no accents, wildcards or filter syntax', () => {
    expect(searchTerms('Camión 50%_ (Ñoño),x')).toEqual(['camion', '50', 'nono', 'x'])
  })

  it('inventory filters follow the same rules', () => {
    const filters = parseInventoryFilters({
      version: 'borrador',
      publicacion: 'valueOf',
      pagina: '3',
    })
    expect(inventoryQuery(filters)).toBe('?version=borrador&pagina=3')
  })

  it('the kind filter accepts only its two values', () => {
    expect(parseInventoryFilters({ tipo: 'vehiculos' }).tipo).toBe('vehiculos')
    expect(parseInventoryFilters({ tipo: 'machinery' }).tipo).toBe('')
    expect(parseInventoryFilters({ tipo: 'toString' }).tipo).toBe('')
    expect(inventoryQuery(parseInventoryFilters({ tipo: 'maquinaria', pagina: '2' }))).toBe(
      '?tipo=maquinaria&pagina=2',
    )
  })
})

describe('contact and photos', () => {
  it('has no contact button until a valid number is configured', () => {
    expect(whatsappNumber({})).toBeNull()
    expect(whatsappNumber({ TLV_CONTACT_WHATSAPP: 'abc' })).toBeNull()
    expect(whatsappNumber({ TLV_CONTACT_WHATSAPP: '+57 300-000-0000' })).toBe('573000000000')
  })

  it('escapes the listing title in the message', () => {
    const url = new URL(whatsappInquiryUrl('573000000000', 'A & B #1', 'TLV-0001'))
    expect(url.origin).toBe('https://wa.me')
    expect(url.searchParams.get('text')).toContain('A & B #1 (ref. TLV-0001)')
  })

  it('never announces a photo wider than it is', () => {
    expect(publicPhotoUrls('https://x.co', 'a/m/1600.webp', 800).srcSet).toMatch(
      /480\.webp 480w, .*960\.webp 800w$/,
    )
  })

  it('offers 2400 only when the database recorded it', () => {
    const recorded = publicPhotoUrls('https://x.co', 'a/m/1600.webp', 2400, 2400)
    expect(recorded.srcSet).toMatch(/1600\.webp 1600w, .*2400\.webp 2400w$/)
    expect(recorded.large).toMatch(/2400\.webp$/)
    const older = publicPhotoUrls('https://x.co', 'a/m/1600.webp', 2400, 1600)
    expect(older.srcSet).not.toContain('2400')
    expect(older.large).toMatch(/1600\.webp$/)
    expect(publicPhotoUrls('https://x.co', 'a/m/1600.webp', 2000, 2400).srcSet).toMatch(
      /2400\.webp 2000w$/,
    )
  })

  it('prepares 2400 only from a master wider than 1600', () => {
    expect(publicWidthsFor(1600)).toEqual([480, 960, 1600])
    expect(publicWidthsFor(1601)).toEqual([480, 960, 1600, 2400])
  })

  it('has a message for every new workflow error', () => {
    expect(classifyWorkflowError({ code: 'TLV05' }).kind).toBe('photos-not-ready')
    expect(classifyWorkflowError({ code: 'TLV06' }).kind).toBe('stale')
  })
})
