import { describe, expect, it } from 'vitest'
import { areSellerRequestsEnabled } from '@/config/flags'
import { addDays, dueLabel, isDate, parsePeriod, today } from '@/domain/commerce/dates'
import {
  activityBody,
  activityLabel,
  commerceError,
  commissionSituation,
  isOpenStage,
  LOST_REASON_LABELS,
  MANUAL_LOST_REASONS,
  noticePath,
  OFFER_NEXT,
} from '@/domain/commerce/labels'
import {
  amountInput,
  formatMoney,
  formatRate,
  parseAmount,
  parseRate,
} from '@/domain/commerce/money'
import { parsePipelineFilters, splitAgenda } from '@/domain/commerce/queries'
import { change, hoursLabel, ratio } from '@/domain/commerce/report'
import { parseSellerRequest } from '@/domain/commerce/seller-request'
import { leadState, parseLeadFilters } from '@/domain/leads/inquiry'

const nbsp = (text: string) => text.replaceAll('\u00a0', ' ')
const ID = '10000000-0000-4000-8000-000000000001'

describe('importes', () => {
  it('lee pesos enteros, con o sin puntos', () => {
    expect(parseAmount('385.000.000', 'COP')).toBe(385_000_000)
    expect(parseAmount(' $ 385000000 ', 'COP')).toBe(385_000_000)
    expect(parseAmount('COP 1.000', 'COP')).toBe(1000)
  })
  it.each(['385,5', '385.00', '38.50', '0', '-5', '', 'doce', '1e9', '999.999.999.999'])(
    'rechaza %j en pesos: es ambiguo o imposible',
    (raw) => expect(parseAmount(raw, 'COP')).toBeNull(),
  )
  it('en dólares acepta hasta dos decimales, con coma', () => {
    expect(parseAmount('88.000,55', 'USD')).toBe(88_000.55)
    expect(parseAmount('US$ 88000,5', 'USD')).toBe(88_000.5)
    expect(parseAmount('88.000,555', 'USD')).toBeNull()
    expect(parseAmount('88000.55', 'USD')).toBeNull()
  })
  it('la moneda va siempre con el importe, y vuelve a leerse igual', () => {
    expect(nbsp(formatMoney(12_500_000, 'COP'))).toBe('$ 12.500.000 COP')
    expect(nbsp(formatMoney(88_000.5, 'USD'))).toBe('US$ 88.000,50')
    expect(nbsp(formatMoney(88_000, 'USD'))).toBe('US$ 88.000')
    for (const [n, c] of [
      [12_500_000, 'COP'],
      [88_000.55, 'USD'],
    ] as const)
      expect(parseAmount(amountInput(n, c), c)).toBe(n)
  })
  it('los porcentajes son enteros en puntos básicos', () => {
    expect(parseRate('3,75')).toBe(375)
    expect(parseRate('3.5 %')).toBe(350)
    expect(parseRate('100')).toBe(10_000)
    for (const raw of ['0', '0,00', '100,01', '3,755', '-1', '', 'x'])
      expect(parseRate(raw)).toBeNull()
    expect([375, 350, 5, 10_000].map(formatRate)).toEqual(['3,75%', '3,5%', '0,05%', '100%'])
  })
})

describe('fechas de Colombia', () => {
  it('el día cambia a la medianoche de Bogotá', () => {
    expect(today(new Date('2026-12-25T04:59:59Z'))).toBe('2026-12-24')
    expect(today(new Date('2026-12-25T05:00:00Z'))).toBe('2026-12-25')
  })
  it('suma días y descarta fechas que no existen', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(isDate('2026-02-30')).toBe(false)
    expect(isDate('2028-02-29')).toBe(true)
  })
  it('dice cuándo vence', () => {
    const now = '2026-12-24'
    expect(dueLabel('2026-12-24', '15:30:00', now)).toBe('Hoy, 15:30')
    expect(dueLabel('2026-12-25', null, now)).toBe('Mañana')
    expect(dueLabel('2026-12-23', null, now)).toBe('Venció ayer')
    expect(dueLabel('2026-12-20', null, now)).toBe('Venció hace 4 días')
  })
  it('el período anterior dura lo mismo y termina el día antes', () => {
    expect(parsePeriod({ periodo: '7' }, '2026-12-24')).toMatchObject({
      from: '2026-12-18',
      to: '2026-12-24',
      previous: { from: '2026-12-11', to: '2026-12-17' },
    })
    expect(parsePeriod({ periodo: 'anio' }, '2026-12-24').from).toBe('2026-01-01')
    expect(
      parsePeriod({ periodo: 'fechas', desde: '2026-01-10', hasta: '2026-01-10' }, '2026-12-24'),
    ).toMatchObject({ previous: { from: '2026-01-09', to: '2026-01-09' } })
  })
  it('un período imposible vuelve a los últimos 30 días', () => {
    for (const params of [
      { periodo: 'fechas', desde: '2026-05-02', hasta: '2026-05-01' },
      { periodo: 'fechas', desde: 'x' },
      { periodo: 'toString' },
    ])
      expect(parsePeriod(params, '2026-12-24')).toMatchObject({ key: '30', from: '2026-11-25' })
  })
})

describe('reportes', () => {
  it('sin casos suficientes no hay porcentaje', () => {
    expect(ratio(0, 0)).toBe('Sin casos')
    expect(ratio(3, 4)).toBe('3 de 4')
    expect(ratio(3, 12)).toBe('3 de 12 (25%)')
  })
  it('compara en unidades', () => {
    expect(change(0, 0)).toBeNull()
    expect(change(2, 2)).toBe('Igual que el período anterior')
    expect(change(5, 2)).toBe('3 más que el período anterior (2)')
    expect(change(0, 2)).toBe('2 menos que el período anterior (2)')
  })
  it('muestra el tiempo en una unidad razonable', () => {
    expect([null, 0.4, 1.2, 30, 72].map(hoursLabel)).toEqual([
      'Sin datos',
      'Menos de 1 hora',
      '1 hora',
      '30 horas',
      '3 días',
    ])
  })
})

describe('oportunidades y comisiones', () => {
  it('solo ganada y perdida son finales', () => {
    expect(isOpenStage('reserved')).toBe(true)
    expect(isOpenStage('won') || isOpenStage('lost')).toBe(false)
  })
  it('nadie elige a mano los motivos que pone el sistema', () => {
    expect(MANUAL_LOST_REASONS).not.toContain('asset_sold')
    expect(Object.keys(LOST_REASON_LABELS)).toHaveLength(MANUAL_LOST_REASONS.length + 2)
  })
  it('una oferta terminada no sigue', () => {
    expect(OFFER_NEXT.rejected).toEqual([])
    expect(OFFER_NEXT.withdrawn).toEqual([])
    expect(OFFER_NEXT.accepted).toEqual(['withdrawn'])
  })
  it('estimada o acordada nunca se lee como cobrada', () => {
    expect(commissionSituation('estimated', 100, 0)).toBe('Estimada')
    expect(commissionSituation('agreed', 100, 0)).toBe('Acordada')
    expect(commissionSituation('confirmed', 100, 0)).toBe('Pendiente de cobro')
    expect(commissionSituation('confirmed', 100, 40)).toBe('Cobrada en parte')
    expect(commissionSituation('confirmed', 100, 100)).toBe('Cobrada')
    expect(commissionSituation('void', 100, 0)).toBe('Anulada')
  })
  it('el historial distingue lo dicho por una persona y traduce lo automático', () => {
    expect(activityLabel('call', 'no_answer')).toBe('Llamada: sin respuesta')
    expect(activityLabel('visit', 'no_show')).toBe('Visita: no se presentó')
    expect(activityLabel('stage_change', 'contacted>negotiating')).toBe(
      'Pasó de «Contactada» a «En negociación»',
    )
    expect(activityLabel('stage_change', 'x>constructor')).toBe('Otra actividad')
    expect(nbsp(activityBody('system', 'USD 88000.50'))).toBe('US$ 88.000,50')
    // What a person wrote is never rewritten.
    expect(activityBody('manual', 'COP 100')).toBe('COP 100')
  })
  it('la atribución y la calificación se explican en palabras', () => {
    expect(activityLabel('sale', 'attributed_tlv')).toContain('TE LO VENDO YO')
    expect(activityLabel('presentation', 'to_owner')).toBe('Se presentó la persona al propietario')
    expect(activityLabel('qualification', 'qualified')).toContain('interés serio')
    expect(commerceError({ code: 'TLV09', details: 'attribution_owner' })?.message).toMatch(
      /no lleva comisión/,
    )
    expect(commerceError({ code: 'TLV03', details: 'exception' })?.errors).toHaveProperty('note')
  })
  it('cada aviso lleva a donde se resuelve', () => {
    expect(noticePath('lead_received', ID)).toBe(`/admin/consultas/${ID}`)
    expect(noticePath('commission_pending', ID)).toBe(`/admin/ventas/${ID}`)
    expect(noticePath('listing_submitted', ID)).toBe(`/admin/inventario/${ID}`)
    expect(noticePath('follow_up_overdue', ID)).toBe(`/admin/oportunidades/${ID}`)
  })
  it('un choque se explica, y un dato inválido va a su campo', () => {
    expect(commerceError({ code: 'TLV09', details: 'already_sold' })?.message).toMatch(/ya tiene/)
    expect(commerceError({ code: 'TLV09', details: 'desconocido' })?.message).toBeTruthy()
    expect(commerceError({ code: 'TLV03', details: 'paid_on' })?.errors).toHaveProperty('date')
    expect(commerceError({ code: '42501' })).toBeNull()
  })
})

describe('filtros', () => {
  it('ignora lo que no conoce', () => {
    expect(
      parsePipelineFilters({ etapa: 'toString', responsable: "x'", pagina: '-3', vista: 'x' }),
    ).toEqual({ etapa: '', q: '', responsable: '', sinPaso: false, vista: 'tablero', pagina: 1 })
  })
  it('una sola etapa o «sin próximo paso» se ven como lista', () => {
    expect(parsePipelineFilters({ etapa: 'ganadas' })).toMatchObject({
      etapa: 'won',
      vista: 'lista',
    })
    expect(parsePipelineFilters({ paso: 'sin' })).toMatchObject({ sinPaso: true, vista: 'lista' })
  })
  it('separa la agenda por fecha', () => {
    const at = (due_on: string | null) => ({ due_on })
    expect(
      splitAgenda([at('2026-01-01'), at('2026-01-02'), at('2026-01-03'), at(null)], '2026-01-02'),
    ).toEqual({
      overdue: [at('2026-01-01')],
      today: [at('2026-01-02')],
      upcoming: [at('2026-01-03')],
    })
  })
  it('una consulta con oportunidad está en gestión, sea cual sea su estado', () => {
    expect(leadState('new', ID)).toBe('managed')
    expect(leadState('contacted', null)).toBe('contacted')
    expect(parseLeadFilters({ estado: 'en-gestion', orden: 'x', q: ' Ana ' })).toMatchObject({
      estado: 'managed',
      orden: 'recientes',
      q: 'Ana',
    })
  })
})

describe('pedido de asesoría', () => {
  const valid = {
    kind: 'vehicle',
    description: 'Camioneta 2018',
    name: 'Persona de Prueba',
    phone: '300 000 0000',
    city: '',
    consent: 'on',
  }
  it('acepta lo mínimo y normaliza el teléfono', () => {
    expect(parseSellerRequest(valid)).toEqual({
      ok: true,
      data: {
        kind: 'vehicle',
        description: 'Camioneta 2018',
        name: 'Persona de Prueba',
        phone: '+573000000000',
        city: '',
      },
    })
  })
  it.each([
    ['kind', 'barco'],
    ['description', 'x'],
    ['description', 'x'.repeat(400)],
    ['name', ''],
    ['phone', '123'],
    ['city', 'x'],
    ['consent', ''],
  ])('rechaza %s = %j', (field, value) => {
    const result = parseSellerRequest({ ...valid, [field]: value })
    expect(result.ok ? {} : result.errors).toHaveProperty(field)
  })
  it('está apagado en producción salvo que se encienda a propósito', () => {
    expect(areSellerRequestsEnabled({ NODE_ENV: 'production' })).toBe(false)
    expect(
      areSellerRequestsEnabled({ NODE_ENV: 'production', TLV_ENABLE_SELLER_REQUESTS: 'true' }),
    ).toBe(true)
  })
})
