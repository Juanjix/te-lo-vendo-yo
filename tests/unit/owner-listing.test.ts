import { describe, expect, it } from 'vitest'
import {
  normalizeEmail,
  parseRegistration,
  passwordProblem,
  safeOwnerRedirect,
} from '@/domain/auth/owner-auth'
import { parseInquiry, parseLeadFilters } from '@/domain/leads/inquiry'
import { missingLabels, parseCorrections } from '@/domain/listing/corrections'
import { parseModerationFilters, waitingTime } from '@/domain/listing/moderation-query'
import {
  changedValues,
  firstIncompleteStep,
  missingItems,
  OWNER_FIELDS,
  parseOwnerPatch,
  suggestDescription,
  suggestTitle,
  toOwnerStep,
  type OwnerValues,
} from '@/domain/listing/owner-draft'
import { ownerListingState, type ListingFacts } from '@/domain/listing/owner-state'
import { assessPhoto, differenceHash, hashDistance, isDuplicate } from '@/domain/media/quality'
import { photoSlotsFor } from '@/domain/smart-listing/photo-slots'
import { ownerPreview } from '@/features/owner-listing/owner-preview'

const EMPTY = Object.fromEntries(OWNER_FIELDS.map((f) => [f, ''])) as OwnerValues
const NOW = new Date('2026-12-21T12:00:00Z')
const machine: OwnerValues = {
  ...EMPTY,
  category_code: 'retroexcavadoras',
  brand: 'Marca de ejemplo',
  model: 'Demo 90',
  year: '2016',
  location_department: 'Antioquia',
  location_city: 'Medellín',
  operating_state: 'working',
  condition: 'good',
  hours_used: '6.200',
  no_known_defects: 'yes',
  price_visibility: 'on_request',
  title: 'Retroexcavadora de ejemplo',
}

describe('borrador del propietario: qué se envía en cada guardado', () => {
  it('manda solo lo que cambió, junto con los campos que dependen entre sí', () => {
    expect(changedValues('machinery', { ...machine, brand: 'Otra' }, machine)).toEqual({
      brand: 'Otra',
    })
    expect(
      Object.keys(changedValues('machinery', { ...machine, hours_used: '7000' }, machine)).sort(),
    ).toEqual(['hours_used', 'usage_unknown'])
    expect(changedValues('machinery', machine, machine)).toEqual({})
  })
  it('nunca manda campos de la otra categoría', () => {
    expect(changedValues('machinery', { ...machine, mileage_km: '1' }, machine)).toEqual({})
    expect(parseOwnerPatch('machinery', { mileage_km: '1', fuel: 'diesel' }, NOW).patch).toEqual({})
  })
  it('guarda lo válido y explica lo que no', () => {
    const { patch, errors } = parseOwnerPatch('vehicle', { brand: ' Marca ', year: '1800' }, NOW)
    expect(patch).toEqual({ brand: 'Marca' })
    expect(Object.keys(errors)).toEqual(['year'])
  })
  it('ignora campos desconocidos o privados', () => {
    const { patch } = parseOwnerPatch('vehicle', { status: 'approved', owner_id: 'x', plate: 'x' })
    expect(patch).toEqual({})
  })
  it('«no lo sé» y «no conozco defectos» reemplazan al dato', () => {
    expect(
      parseOwnerPatch('machinery', { usage_unknown: 'yes', hours_used: '10' }, NOW).patch,
    ).toMatchObject({ usage_unknown: true, hours_used: null })
    expect(
      parseOwnerPatch('machinery', { no_known_defects: 'yes', known_defects: 'algo' }, NOW).patch,
    ).toEqual({ no_known_defects: true, known_defects: '' })
  })
})

describe('qué falta para enviar', () => {
  const slots = photoSlotsFor('machinery').map((s) => ({ ...s, count: s.required ? 1 : 0 }))
  it('completa: nada; el uso puede quedar sin saber', () => {
    expect(missingItems('machinery', machine, slots)).toEqual([])
    expect(
      missingItems('machinery', { ...machine, hours_used: '', usage_unknown: 'yes' }, slots),
    ).toEqual([])
  })
  it('vacía: arranca por los datos', () => {
    const items = missingItems('machinery', EMPTY, [])
    expect(items.map((i) => i.field)).toContain('brand')
    expect(firstIncompleteStep(items)).toBe('datos')
  })
  it('señala la foto que falta y las correcciones', () => {
    const items = missingItems(
      'machinery',
      machine,
      slots.map((s) => (s.id === 'machinery.cab' ? { ...s, count: 0 } : s)),
      2,
    )
    expect(items.map((i) => i.field)).toEqual(['machinery.cab', 'correcciones'])
    expect(firstIncompleteStep(items)).toBe('fotos')
  })
  it('un paso inventado en la dirección no existe', () => {
    expect(toOwnerStep('fotos')).toBe('fotos')
    expect(toOwnerStep('constructor')).toBeNull()
  })
})

describe('ayuda para escribir: solo con lo que la persona respondió', () => {
  it('arma título y descripción', () => {
    expect(suggestTitle(machine)).toBe('Retroexcavadora Marca de ejemplo Demo 90 2016')
    const text = suggestDescription('machinery', machine)
    expect(text).toContain('6.200 horas de trabajo')
    expect(text).toContain('Está en Medellín, Antioquia.')
  })
  it('sin respuestas no dice nada', () => {
    expect(suggestDescription('machinery', EMPTY)).toBe('')
    expect(suggestDescription('machinery', { ...machine, hours_used: '' })).not.toContain('horas')
  })
})

describe('estado que ve el propietario', () => {
  const facts: ListingFacts = {
    revisionStatus: 'approved',
    availability: 'available',
    listingStatus: 'published',
    latestIsPublished: true,
    authorized: true,
    openCorrections: 0,
  }
  it('dice «publicada» solo si el público la puede ver', () => {
    expect(ownerListingState(facts)).toMatchObject({ label: 'Publicada', live: true })
    expect(ownerListingState({ ...facts, authorized: false }).live).toBe(false)
    expect(
      ownerListingState({ ...facts, listingStatus: null, latestIsPublished: false }).label,
    ).toBe('Aprobada, todavía sin publicar')
    expect(ownerListingState({ ...facts, availability: 'withdrawn' }).live).toBe(false)
  })
  it('una versión nueva no oculta que la anterior sigue a la vista', () => {
    const state = ownerListingState({
      ...facts,
      revisionStatus: 'changes_requested',
      latestIsPublished: false,
      openCorrections: 1,
    })
    expect(state).toMatchObject({ tone: 'action', live: true })
    expect(state.detail).toContain('sigue a la vista')
  })
})

describe('correcciones', () => {
  it('cada punto señala un dato o una foto', () => {
    expect(
      parseCorrections(
        ['field:brand', 'photo:machinery.cab', '', 'general'],
        ['uno', 'dos y', '', 'tres'],
      ),
    ).toEqual({
      ok: true,
      items: [
        { kind: 'field', target: 'brand', message: 'uno' },
        { kind: 'photo', target: 'machinery.cab', message: 'dos y' },
        { kind: 'general', target: null, message: 'tres' },
      ],
    })
  })
  it.each([
    [['field:owner_id'], ['hola']],
    [['field:constructor'], ['hola']],
    [['photo:../x'], ['hola']],
    [['field:brand'], ['']],
    [[''], ['']],
  ])('rechaza %j', (targets, messages) => {
    expect(parseCorrections(targets, messages).ok).toBe(false)
  })
  it('nombra lo que falta en palabras', () => {
    expect(
      missingLabels(['brand', 'photo:a.b', 'corrections'], [{ id: 'a.b', title: 'Perfil' }]),
    ).toEqual(['marca', 'foto de perfil', 'correcciones por resolver'])
  })
})

describe('filtros de las bandejas', () => {
  it('valores desconocidos vuelven al comienzo', () => {
    expect(parseModerationFilters({ estado: 'toString', pagina: '-1' })).toEqual({
      estado: 'por-revisar',
      tipo: '',
      orden: 'antiguas',
      pagina: 1,
    })
    expect(parseLeadFilters({ estado: 'nuevas', activo: "x' or 1=1", desde: '2026-1-1' })).toEqual({
      estado: 'new',
      q: '',
      orden: 'recientes',
      activo: '',
      desde: '',
      hasta: '',
      pagina: 1,
    })
  })
  it('la espera se dice en palabras', () => {
    expect(waitingTime('2026-12-21T11:30:00Z', NOW)).toBe('hace menos de una hora')
    expect(waitingTime('2026-12-20T11:00:00Z', NOW)).toBe('hace 1 día')
    expect(waitingTime(null, NOW)).toBe('')
  })
})

describe('consulta de un comprador', () => {
  const valid = { name: 'Persona', phone: '300 000 0000', interest: 'visit', consent: 'on' }
  it('pide lo mínimo y normaliza el celular', () => {
    expect(parseInquiry(valid)).toEqual({
      ok: true,
      data: { interest: 'visit', name: 'Persona', phone: '+573000000000', message: '' },
    })
  })
  it('sin autorización no hay consulta', () => {
    const result = parseInquiry({ ...valid, consent: '', phone: '123' })
    expect(result.ok === false && Object.keys(result.errors).sort()).toEqual(['consent', 'phone'])
  })
})

describe('cuenta', () => {
  it('normaliza el correo y exige una contraseña fuerte', () => {
    expect(normalizeEmail(' Persona@TLV.test ')).toBe('persona@tlv.test')
    expect(passwordProblem('corta')).toBeTruthy()
    expect(passwordProblem('Sintetica-2026-x')).toBeNull()
  })
  it('no acepta el registro sin autorización', () => {
    expect(parseRegistration({ email: 'x' }).ok).toBe(false)
  })
  it.each([
    'https://malo.example',
    '//malo.example',
    '/admin',
    '/cuenta/ingresar',
    '/cuenta/../admin',
    ['/cuenta'],
  ])('después de ingresar no sale del portal: %j', (target) => {
    expect(safeOwnerRedirect(target)).toBe('/cuenta')
  })
})

describe('avisos automáticos sobre una foto', () => {
  const image = (value: (i: number) => number, width = 64, height = 48) => ({
    data: Array.from({ length: width * height }, (_, i) => value(i)),
    width,
    height,
  })
  const base = { width: 1800, height: 1200, hash: '0123456789abcdef', otherHashes: [] }
  it('nítida y con luz: sin avisos', () => {
    expect(assessPhoto({ ...base, grey: image((i) => (i % 2 ? 200 : 60)) })).toEqual([])
  })
  it('oscura, movida o chica: avisa', () => {
    expect(assessPhoto({ ...base, grey: image(() => 10) })).toEqual(['dark'])
    expect(assessPhoto({ ...base, grey: image(() => 120) })).toEqual(['blurry'])
    expect(
      assessPhoto({ ...base, width: 640, height: 480, grey: image((i) => (i % 2 ? 200 : 60)) }),
    ).toEqual(['small'])
  })
  it('reconoce una foto repetida y no confunde fondos lisos', () => {
    const hash = differenceHash(Array.from({ length: 72 }, (_, i) => (i * 37) % 255))
    expect(hashDistance(hash, hash)).toBe(0)
    expect(isDuplicate(hash, [hash])).toBe(true)
    expect(isDuplicate(hash, [null, '0000000000000000'])).toBe(false)
  })
})

describe('ficha técnica opcional (tracción, cilindrada, color, motor, potencia)', () => {
  it('guarda los datos técnicos del vehículo y deja vacío lo que no se sabe', () => {
    const { patch, errors } = parseOwnerPatch(
      'vehicle',
      { drivetrain: '4x4', engine_cc: '2.393', color: ' Plata ' },
      NOW,
    )
    expect(errors).toEqual({})
    expect(patch).toEqual({ drivetrain: '4x4', engine_cc: 2393, color: 'Plata' })
    expect(
      parseOwnerPatch('vehicle', { drivetrain: '', engine_cc: '', color: '' }, NOW).patch,
    ).toEqual({ drivetrain: null, engine_cc: null, color: '' })
  })
  it('rechaza valores fuera de la lista o del rango, sin perder el resto', () => {
    const { patch, errors } = parseOwnerPatch(
      'vehicle',
      { drivetrain: '6x6', engine_cc: '10', color: 'Rojo' },
      NOW,
    )
    expect(Object.keys(errors).sort()).toEqual(['drivetrain', 'engine_cc'])
    expect(patch).toEqual({ color: 'Rojo' })
    expect(Object.keys(parseOwnerPatch('machinery', { net_power_kw: '0' }, NOW).errors)).toEqual([
      'net_power_kw',
    ])
    expect(
      parseOwnerPatch('machinery', { engine_model: 'x'.repeat(61) }, NOW).errors,
    ).toHaveProperty('engine_model')
  })
  it('guarda motor y potencia de la máquina', () => {
    expect(
      parseOwnerPatch('machinery', { engine_model: 'Cat C4.4', net_power_kw: '109' }, NOW).patch,
    ).toEqual({ engine_model: 'Cat C4.4', net_power_kw: 109 })
  })
  it('nunca cruza los campos técnicos entre categorías', () => {
    expect(
      parseOwnerPatch('machinery', { drivetrain: '4x4', engine_cc: '2000', color: 'Azul' }, NOW)
        .patch,
    ).toEqual({})
    expect(
      parseOwnerPatch('vehicle', { engine_model: 'X', net_power_kw: '100' }, NOW).patch,
    ).toEqual({})
    expect(changedValues('machinery', { ...machine, color: 'Azul' }, machine)).toEqual({})
  })
  it('no los inventa en la descripción sugerida', () => {
    const text = suggestDescription('machinery', { ...machine, engine_model: 'Cat C4.4' })
    expect(text).not.toContain('C4.4')
    expect(text).not.toMatch(/kW|cm³|tracción/i)
  })
})

describe('vista previa del propietario: datos técnicos opcionales', () => {
  const preview = (values: OwnerValues, kind: 'machinery' | 'vehicle') =>
    ownerPreview({
      kind,
      reference: 'TLV-0001',
      categoryLabel: 'X',
      values,
      photos: [],
      slots: [],
    }).specs.map((s) => `${s.label}: ${s.value}`)
  it('sin dato no hay fila (ni «Sin completar»)', () => {
    const rows = preview(machine, 'machinery')
    expect(rows.some((r) => /Motor|Potencia/.test(r))).toBe(false)
  })
  it('muestra lo informado con su unidad', () => {
    expect(
      preview({ ...machine, engine_model: 'Cat C4.4', net_power_kw: '109' }, 'machinery'),
    ).toEqual(expect.arrayContaining(['Motor: Cat C4.4', 'Potencia neta: 109 kW']))
    const car = { ...EMPTY, drivetrain: 'awd', engine_cc: '1.998', color: 'Blanco' }
    const rows = preview(car, 'vehicle')
    expect(rows).toEqual(
      expect.arrayContaining([
        'Tracción: Tracción integral (AWD)',
        'Cilindrada: 1.998 cm³',
        'Color: Blanco',
      ]),
    )
  })
})
