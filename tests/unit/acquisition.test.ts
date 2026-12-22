import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  isLiveProspect,
  OPEN_PROSPECT_STAGES,
  PROSPECT_SOURCE_LABELS,
  PROSPECT_STAGE_LABELS,
  prospectActivityLabel,
} from '@/domain/acquisition/labels'
import { parseProspectFilters, parseServiceFilters } from '@/domain/acquisition/queries'
import { averagePerClient, daysLabel, targetProgress } from '@/domain/acquisition/report'
import {
  allocate,
  collectionStatus,
  DEFAULT_SCOPE,
  END_REASON_LABELS,
  expiresOn,
  finalPrice,
  packageOn,
  PROPOSAL_STATUS_LABELS,
  SERVICE_EVENT_LABELS,
} from '@/domain/acquisition/service'
import { commerceError, noticePath, NOTICE_LABELS } from '@/domain/commerce/labels'

const migrations = join(process.cwd(), 'supabase/migrations')
const sql = readdirSync(migrations)
  .filter((name) => name.endsWith('.sql'))
  .map((name) => readFileSync(join(migrations, name), 'utf8'))
  .join('\n')
const UNKNOWN = commerceError({ code: 'TLV09', details: 'no-existe' })?.message
const enumOf = (name: string) =>
  new RegExp(`create type public\\.${name} as enum \\(([^)]*)\\)`)
    .exec(sql)?.[1]
    ?.replace(/['\s]/g, '')
    .split(',')

describe('captación de propietarios', () => {
  it('etapas, canales y estados de la base son los de la pantalla', () => {
    expect(enumOf('prospect_stage')).toEqual(Object.keys(PROSPECT_STAGE_LABELS))
    expect(enumOf('prospect_source')).toEqual(Object.keys(PROSPECT_SOURCE_LABELS))
    expect(enumOf('proposal_status')).toEqual(Object.keys(PROPOSAL_STATUS_LABELS))
    expect(enumOf('service_end_reason')).toEqual(Object.keys(END_REASON_LABELS))
  })

  it('el tablero tiene las etapas abiertas; cliente y perdido van aparte', () => {
    expect(OPEN_PROSPECT_STAGES).toEqual(['new', 'contacted', 'interested', 'proposal_sent'])
    expect(isLiveProspect('contracted')).toBe(true)
    expect(isLiveProspect('lost')).toBe(false)
  })

  it('los canales pedidos están todos', () => {
    expect(Object.values(PROSPECT_SOURCE_LABELS)).toEqual([
      'Facebook Marketplace',
      'Instagram',
      'TikTok',
      'Sitio web',
      'WhatsApp',
      'Recomendación',
      'Empresa constructora',
      'Contacto directo',
      'Otro',
    ])
  })

  it('los filtros ignoran lo que no conocen', () => {
    expect(parseProspectFilters({})).toEqual({
      vista: '',
      q: '',
      fuente: '',
      responsable: '',
      modo: 'tablero',
      pagina: 1,
    })
    const f = parseProspectFilters({
      vista: 'clientes',
      fuente: 'tiktok',
      responsable: 'drop table',
      pagina: '-3',
    })
    expect(f).toMatchObject({
      vista: 'clientes',
      fuente: 'tiktok',
      responsable: '',
      modo: 'lista',
      pagina: 1,
    })
    expect(parseProspectFilters({ fuente: 'seller_request' }).fuente).toBe('')
    expect(parseServiceFilters({ vista: 'vencidos', pagina: '2' })).toEqual({
      vista: 'vencidos',
      q: '',
      pagina: 2,
    })
    expect(parseServiceFilters({ vista: 'todo' }).vista).toBe('')
  })

  it('el historial dice qué pasó, en español', () => {
    expect(prospectActivityLabel('call', 'reached')).toBe('Llamada: hablaron')
    expect(prospectActivityLabel('whatsapp', 'no_answer')).toBe('WhatsApp: sin respuesta')
    expect(prospectActivityLabel('note', null)).toBe('Nota')
    expect(prospectActivityLabel('request', 'joined')).toMatch(/otro pedido/)
    expect(prospectActivityLabel('stage_change', 'new>contacted')).toBe(
      'Pasó de «Por contactar» a «Contactado»',
    )
    expect(prospectActivityLabel('service', 'contracted')).toBe('Contrató el servicio')
    expect(prospectActivityLabel('stage_change', 'x>y')).toBe('Otra actividad')
  })

  it('cada aviso lleva a su ficha', () => {
    expect(noticePath('prospect_follow_up_today', 'abc')).toBe('/admin/captacion/abc')
    expect(noticePath('service_expiring', 'abc')).toBe('/admin/servicios/abc')
    expect(noticePath('follow_up_today', 'abc')).toBe('/admin/oportunidades/abc')
    expect(NOTICE_LABELS.prospect_follow_up_overdue).toMatch(/vencido/)
  })
})

describe('servicio profesional', () => {
  it('reparte el total en pesos enteros y la suma da exacta', () => {
    expect(allocate(1_800_000, 2)).toEqual([900_000, 900_000])
    expect(allocate(2_500_000, 3)).toEqual([833_334, 833_333, 833_333])
    expect(allocate(4_000_000, 5).reduce((a, b) => a + b, 0)).toBe(4_000_000)
    expect(allocate(1_000_001, 7).reduce((a, b) => a + b, 0)).toBe(1_000_001)
  })

  it('el plazo termina el día 180 y el 181 ya no hay servicio', () => {
    expect(expiresOn('2027-01-01', 180)).toBe('2027-06-30')
    expect(expiresOn('2028-02-01', 180)).toBe('2028-07-30')
  })

  it('el total suma base, ajuste y costos', () => {
    expect(finalPrice(1_000_000, -100_000, 50_000)).toBe(950_000)
  })

  it('un cobro parcial no es un cobro completo', () => {
    expect(collectionStatus(1_000_000, 0)).toBe('unpaid')
    expect(collectionStatus(1_000_000, 999_999)).toBe('partial')
    expect(collectionStatus(1_000_000, 1_000_000)).toBe('paid')
  })

  it('el catálogo no inventa paquetes ni usa precios vencidos', () => {
    const packages = [
      {
        machine_count: 1,
        price: 1_000_000,
        active: true,
        valid_from: '2026-12-01',
        valid_until: '2027-03-01',
      },
      {
        machine_count: 1,
        price: 1_200_000,
        active: true,
        valid_from: '2027-03-01',
        valid_until: null,
      },
      {
        machine_count: 5,
        price: 4_000_000,
        active: false,
        valid_from: '2026-12-01',
        valid_until: null,
      },
    ]
    expect(packageOn(packages, 1, '2027-02-28')?.price).toBe(1_000_000)
    expect(packageOn(packages, 1, '2027-03-01')?.price).toBe(1_200_000)
    expect(packageOn(packages, 4, '2027-01-01')).toBeNull()
    expect(packageOn(packages, 5, '2027-01-01')).toBeNull()
    expect(packageOn(packages, 1, '2026-11-30')).toBeNull()
  })

  it('el alcance por defecto no fija la comisión ni promete la venta', () => {
    expect(DEFAULT_SCOPE).not.toMatch(/\d+\s?%/)
    expect(DEFAULT_SCOPE).toMatch(/no está garantizada/)
    expect(DEFAULT_SCOPE).not.toMatch(/reembols|devoluci/i)
  })

  it('cada evento del servicio tiene su texto', () => {
    // «item.ended_» is completed with the reason, listed below.
    const kinds = [
      ...sql.matchAll(/log_service\([^;]*?'((?:proposal|order|payment|item)\.[a-z_]*[a-z])'/g),
    ].map((m) => m[1] ?? '')
    const dynamic = Object.keys(END_REASON_LABELS).map((r) => `item.ended_${r}`)
    for (const kind of [...new Set([...kinds, ...dynamic])])
      expect(SERVICE_EVENT_LABELS).toHaveProperty([kind])
  })
})

describe('informe', () => {
  it('la meta se compara solo con un mes y nunca como resultado', () => {
    expect(targetProgress(12, 40, 30)).toEqual({ machines: 12, target: 40 })
    expect(targetProgress(12, 40, 90)).toBeNull()
    expect(targetProgress(12, null, 30)).toBeNull()
  })
  it('promedios y tiempos sin datos no se inventan', () => {
    expect(averagePerClient(0, 0)).toBeNull()
    expect(averagePerClient(2_800_000, 2)).toBe(1_400_000)
    expect(daysLabel(null)).toBe('—')
    expect(daysLabel(1)).toBe('1 día')
  })
})

describe('cada error de la base tiene su explicación', () => {
  const codes = [
    ...new Set([...sql.matchAll(/private\.conflict\('([a-z_]+)'\)/g)].map((m) => m[1])),
  ]
  const fields = [
    ...new Set(
      [
        ...readdirSync(migrations)
          .filter((name) => name >= '20261228')
          .map((name) => readFileSync(join(migrations, name), 'utf8'))
          .join('\n')
          .matchAll(/errcode = 'TLV03', detail = '([a-z_]+)'/g),
      ].map((m) => m[1] ?? ''),
    ),
  ].filter((detail) => detail !== 'period')

  it('se encontraron los códigos', () => {
    expect(codes).toContain('payment_exceeds')
    expect(codes.length).toBeGreaterThan(40)
    expect(fields.length).toBeGreaterThan(15)
  })

  it.each(codes)('choque %s', (code) => {
    expect(commerceError({ code: 'TLV09', details: code ?? '' })?.message).not.toBe(UNKNOWN)
  })

  it.each(fields)('dato %s', (detail) => {
    expect(commerceError({ code: 'TLV03', details: detail })?.errors).toBeDefined()
  })
})
