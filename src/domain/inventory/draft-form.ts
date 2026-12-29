/**
 * Parses the asset editor form (framework-independent, unit-tested). It checks FORMAT only: a draft
 * may be incomplete. What is required to submit is decided by the database (submit_revision), so the
 * rule lives in one place. Reuses the validators ported from V5.
 */
import { COLOMBIAN_DEPARTMENTS } from '../smart-listing/categories'
import { integerInRange } from '../validation/integers'
import { parseCopAmount, V5_LISTING_PRICE_RANGE } from '../validation/money'
import { sanitizeText } from '../validation/text'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  TRANSMISSION_LABELS,
  type AssetKindCode,
  type ConditionCode,
  type DrivetrainCode,
  type FuelCode,
  type TransmissionCode,
} from './labels'

export type RawDraft = Readonly<Record<string, string | undefined>>
export type DraftErrors = Record<string, string>

export interface DraftContent {
  title: string
  description: string
  known_defects: string
  brand: string
  model: string
  year: number | null
  condition: ConditionCode | null
  location_department: string | null
  location_city: string | null
  asking_price_cop: number | null
  price_visibility: 'shown' | 'on_request'
  hours_used?: number | null
  operating_weight_kg?: number | null
  attachments?: string
  engine_model?: string
  net_power_kw?: number | null
  mileage_km?: number | null
  transmission?: TransmissionCode | null
  fuel?: FuelCode | null
  documents_up_to_date?: boolean | null
  drivetrain?: DrivetrainCode | null
  engine_cc?: number | null
  color?: string
  serial_or_vin: string | null
  plate: string | null
  private_address: string | null
}

export type DraftParseResult =
  | { readonly ok: true; readonly content: DraftContent }
  | { readonly ok: false; readonly errors: DraftErrors }

/** Keeps paragraphs: V5's sanitizeText flattens line breaks. */
export function sanitizeParagraphs(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value
    .split(/\r\n|\r|\n/)
    .map((line) => sanitizeText(line, max))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max)
}

function oneOf<T extends string>(labels: Readonly<Record<T, string>>, value: string): T | null {
  return Object.hasOwn(labels, value) ? (value as T) : null
}

export function parseAssetDraft(
  kind: AssetKindCode,
  raw: RawDraft,
  now: Date = new Date(),
): DraftParseResult {
  const errors: DraftErrors = {}
  const text = (key: string, max: number, label: string) => {
    const clean = sanitizeText(raw[key], max + 1)
    if (clean.length > max) errors[key] = `${label}: máximo ${max} caracteres.`
    return clean
  }
  const paragraphs = (key: string, max: number, label: string) => {
    const clean = sanitizeParagraphs(raw[key], max + 1)
    if (clean.length > max) errors[key] = `${label}: máximo ${max} caracteres.`
    return clean
  }
  const integer = (key: string, min: number, max: number, message: string) => {
    const digits = (raw[key] ?? '').replace(/[.\s]/g, '')
    if (digits === '') return null
    const value = integerInRange(digits, min, max)
    if (value == null) errors[key] = message
    return value
  }
  const choice = <T extends string>(key: string, labels: Readonly<Record<T, string>>) => {
    const value = raw[key] ?? ''
    if (value === '') return null
    const code = oneOf(labels, value)
    if (code == null) errors[key] = 'Elegí una opción de la lista.'
    return code
  }

  const maxYear = now.getFullYear() + 1
  const price = parseCopAmount(raw.asking_price_cop, V5_LISTING_PRICE_RANGE)
  if (!price.ok && price.reason !== 'empty') errors.asking_price_cop = price.message
  const priceVisibility = raw.price_visibility === 'shown' ? 'shown' : 'on_request'
  if (priceVisibility === 'shown' && !price.ok && price.reason === 'empty') {
    errors.asking_price_cop = 'Para mostrar el precio, primero escribilo.'
  }
  const department = sanitizeText(raw.location_department, 40) || null
  if (department && !(COLOMBIAN_DEPARTMENTS as readonly string[]).includes(department)) {
    errors.location_department = 'Elegí un departamento de la lista.'
  }
  const city = text('location_city', 80, 'Ciudad') || null
  if (city && city.length < 2) errors.location_city = 'Escribí el nombre completo de la ciudad.'
  const serial = text('serial_or_vin', 40, 'Serie o VIN') || null
  if (serial && !/^[A-Za-z0-9-]{3,40}$/.test(serial)) {
    errors.serial_or_vin = 'Solo letras, números y guiones (3 a 40).'
  }
  const plate = (text('plate', 10, 'Placa') || '').toUpperCase().replace(/\s/g, '') || null
  if (plate && !/^[A-Z0-9-]{4,10}$/.test(plate)) errors.plate = 'La placa no es válida.'

  const content: DraftContent = {
    title: text('title', 120, 'Título'),
    description: paragraphs('description', 4000, 'Descripción'),
    known_defects: paragraphs('known_defects', 2000, 'Defectos'),
    brand: text('brand', 60, 'Marca'),
    model: text('model', 80, 'Modelo'),
    year: integer('year', 1950, maxYear, `Escribí un año entre 1950 y ${maxYear}.`),
    condition: choice('condition', CONDITION_LABELS),
    location_department: department,
    location_city: city,
    asking_price_cop: price.ok ? price.value : null,
    price_visibility: priceVisibility,
    serial_or_vin: serial,
    plate,
    private_address: text('private_address', 200, 'Dirección') || null,
  }
  if (kind === 'machinery') {
    content.hours_used = integer('hours_used', 0, 200_000, 'Escribí las horas en números enteros.')
    content.operating_weight_kg = integer(
      'operating_weight_kg',
      100,
      1_000_000,
      'Escribí el peso en kilos, entre 100 y 1.000.000.',
    )
    content.attachments = text('attachments', 500, 'Implementos')
    content.engine_model = text('engine_model', 60, 'Modelo del motor')
    content.net_power_kw = integer(
      'net_power_kw',
      1,
      2000,
      'Escribí la potencia neta en kW, entre 1 y 2000.',
    )
  } else {
    content.mileage_km = integer(
      'mileage_km',
      0,
      2_000_000,
      'Escribí el kilometraje en números enteros.',
    )
    content.transmission = choice('transmission', TRANSMISSION_LABELS)
    content.fuel = choice('fuel', FUEL_LABELS)
    content.documents_up_to_date =
      raw.documents_up_to_date === 'yes' ? true : raw.documents_up_to_date === 'no' ? false : null
    content.drivetrain = choice('drivetrain', DRIVETRAIN_LABELS)
    content.engine_cc = integer(
      'engine_cc',
      50,
      20_000,
      'Escribí la cilindrada en centímetros cúbicos, entre 50 y 20.000.',
    )
    content.color = text('color', 40, 'Color')
  }

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, content }
}
