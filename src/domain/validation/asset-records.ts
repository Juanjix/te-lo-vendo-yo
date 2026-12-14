/**
 * Inventory record validation ported from V5 `validadores.js → machine() / vehicle()`.
 * Validates one CSV-like row and returns normalized values or Spanish error messages.
 * Behaviour is preserved 1:1; only types and names changed (see docs/quality/validation-migration-matrix.md).
 */
import {
  FUELS,
  LISTING_STATUSES,
  MACHINERY_CATEGORIES,
  TRANSMISSIONS,
  VEHICLE_TYPES,
  isOneOf,
  type Fuel,
  type MachineryCategory,
  type Transmission,
  type V5ListingStatus,
  type VehicleType,
} from '../assets/catalog'
import { integerInRange } from './integers'
import { normalizeMediaUrl } from './media-url'
import { formatCop, V5_LISTING_PRICE_RANGE } from './money'
import { sanitizeText } from './text'

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly string[] }

type RawRecord = Record<string, unknown>

export interface MachineRecord {
  id: string
  category: MachineryCategory
  brand: string
  model: string
  year: number
  hours: number
  location: string
  status: V5ListingStatus
  priceCop: number | null
  description: string
  image: string | null
  video: string | null
}

export interface VehicleRecord {
  id: string
  type: VehicleType
  brand: string
  model: string
  year: number
  mileageKm: number
  transmission: Transmission
  fuel: Fuel
  location: string
  status: V5ListingStatus
  priceCop: number | null
  documents: string
  description: string
  image: string | null
  video: string | null
}

const MIN_YEAR = 1950
const MAX_HOURS = 200_000
const MAX_KM = 2_000_000

function readId(raw: RawRecord): string {
  return typeof raw.id === 'string' ? raw.id.trim().toUpperCase() : ''
}

function readStatus(raw: RawRecord): string {
  return typeof raw.estado === 'string' ? raw.estado.trim().toLowerCase() : ''
}

function readPrice(raw: RawRecord, errors: string[]): number | null {
  if (raw.precio === '' || raw.precio == null) return null
  const price = integerInRange(raw.precio, V5_LISTING_PRICE_RANGE.min, V5_LISTING_PRICE_RANGE.max)
  if (price == null) {
    errors.push(
      `precio no válido (solo número entero, entre ${formatCop(V5_LISTING_PRICE_RANGE.min)} y ${formatCop(V5_LISTING_PRICE_RANGE.max)}).`,
    )
  }
  return price
}

function readMedia(
  raw: RawRecord,
  hosts: readonly string[],
  errors: string[],
): { image: string | null; video: string | null } {
  let image: string | null = null
  let video: string | null = null
  if (raw.img) {
    image = normalizeMediaUrl(raw.img, 'image', hosts)
    if (!image) errors.push('la foto no es válida o su dominio no está autorizado.')
  }
  if (raw.video) {
    video = normalizeMediaUrl(raw.video, 'video', hosts)
    if (!video) errors.push('el video no es válido o su dominio no está autorizado.')
  }
  return { image, video }
}

export function validateMachineRecord(
  raw: unknown,
  allowedMediaHosts: readonly string[] = [],
  now: Date = new Date(),
): ValidationResult<MachineRecord> {
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['La ficha no es válida.'] }
  const record = raw as RawRecord
  const errors: string[] = []
  const maxYear = now.getFullYear() + 1

  const id = readId(record)
  if (!/^TLV-\d{3,5}$/.test(id)) errors.push('id debe tener el formato TLV-001.')
  const category = sanitizeText(record.cat, 60)
  if (!isOneOf(MACHINERY_CATEGORIES, category)) errors.push(`categoría no válida: "${category}".`)
  const brand = sanitizeText(record.marca, 60)
  if (!brand) errors.push('falta la marca.')
  const model = sanitizeText(record.modelo, 60)
  if (!model) errors.push('falta el modelo.')
  const year = integerInRange(record.anio, MIN_YEAR, maxYear)
  if (year == null) errors.push(`año no válido (${MIN_YEAR}–${maxYear}).`)
  const hours = integerInRange(record.horas, 0, MAX_HOURS)
  if (hours == null) errors.push('horas no válidas (0–200000, número entero).')
  const location = sanitizeText(record.ubic, 80)
  if (!location) errors.push('falta la ubicación.')
  const status = readStatus(record)
  if (!isOneOf(LISTING_STATUSES, status))
    errors.push('estado debe ser disponible, reservada o vendida.')
  const priceCop = readPrice(record, errors)
  const description = sanitizeText(record.desc, 600)
  const media = readMedia(record, allowedMediaHosts, errors)

  if (errors.length > 0 || year == null || hours == null) return { ok: false, errors }
  return {
    ok: true,
    value: {
      id,
      category: category as MachineryCategory,
      brand,
      model,
      year,
      hours,
      location,
      status: status as V5ListingStatus,
      priceCop,
      description,
      ...media,
    },
  }
}

export function validateVehicleRecord(
  raw: unknown,
  allowedMediaHosts: readonly string[] = [],
  now: Date = new Date(),
): ValidationResult<VehicleRecord> {
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['La ficha no es válida.'] }
  const record = raw as RawRecord
  const errors: string[] = []
  const maxYear = now.getFullYear() + 1

  const id = readId(record)
  if (!/^VEH-\d{3,5}$/.test(id)) errors.push('id debe tener el formato VEH-001.')
  const type = sanitizeText(record.tipo, 20)
  if (!isOneOf(VEHICLE_TYPES, type)) errors.push('tipo debe ser Carro o Camioneta.')
  const brand = sanitizeText(record.marca, 60)
  if (!brand) errors.push('falta la marca.')
  const model = sanitizeText(record.modelo, 60)
  if (!model) errors.push('falta el modelo.')
  const year = integerInRange(record.anio, MIN_YEAR, maxYear)
  if (year == null) errors.push(`año no válido (${MIN_YEAR}–${maxYear}).`)
  const mileageKm = integerInRange(record.km, 0, MAX_KM)
  if (mileageKm == null) errors.push('kilometraje no válido (0–2000000, número entero).')
  const transmission = sanitizeText(record.transmision, 20)
  if (!isOneOf(TRANSMISSIONS, transmission))
    errors.push('transmisión debe ser Manual o Automática.')
  const fuel = sanitizeText(record.combustible, 20)
  if (!isOneOf(FUELS, fuel)) {
    errors.push('combustible debe ser Gasolina, Diésel, Híbrido, Eléctrico o Gas.')
  }
  const location = sanitizeText(record.ubic, 80)
  if (!location) errors.push('falta la ubicación.')
  const status = readStatus(record)
  if (!isOneOf(LISTING_STATUSES, status))
    errors.push('estado debe ser disponible, reservada o vendida.')
  const priceCop = readPrice(record, errors)
  const documents = sanitizeText(record.docs, 200)
  const description = sanitizeText(record.desc, 600)
  const media = readMedia(record, allowedMediaHosts, errors)

  if (errors.length > 0 || year == null || mileageKm == null) return { ok: false, errors }
  return {
    ok: true,
    value: {
      id,
      type: type as VehicleType,
      brand,
      model,
      year,
      mileageKm,
      transmission: transmission as Transmission,
      fuel: fuel as Fuel,
      location,
      status: status as V5ListingStatus,
      priceCop,
      documents,
      description,
      ...media,
    },
  }
}
