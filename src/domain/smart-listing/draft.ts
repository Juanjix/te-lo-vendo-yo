/**
 * Smart Listing draft model and per-step validation (RFC-002.1 prototype).
 * Pure functions, framework-free. The draft lives only in browser memory: there is no persistence,
 * no upload and no network call. This is NOT the RFC-003 schema.
 */
import {
  FUELS,
  MACHINERY_CATEGORIES,
  TRANSMISSIONS,
  VEHICLE_TYPES,
  isOneOf,
} from '../assets/catalog'
import { V5_LISTING_PRICE_RANGE, parseCopAmount } from '../validation/money'
import { parseColombianPhone } from '../validation/phone'
import { integerInRange } from '../validation/integers'
import { sanitizeText } from '../validation/text'
import { CATEGORY_GUIDES, COLOMBIAN_DEPARTMENTS, GENERAL_CONDITIONS } from './categories'
import { photoSlotsFor, type ListingCategory, type PhotoSlotDefinition } from './photo-slots'

export const LISTING_STEPS = [
  { id: 'tipo', title: 'Qué vendés' },
  { id: 'datos', title: 'Datos básicos' },
  { id: 'estado', title: 'Estado' },
  { id: 'preparacion', title: 'Antes de las fotos' },
  { id: 'fotos', title: 'Fotos' },
  { id: 'precio', title: 'Precio y ubicación' },
  { id: 'contacto', title: 'Tus datos' },
  { id: 'revision', title: 'Revisión' },
] as const
export type ListingStepId = (typeof LISTING_STEPS)[number]['id']

/**
 * Simulated photo states. `warning-*` photos are usable but the owner is told how to improve them;
 * `invalid` and `interrupted` do not count as taken.
 */
export type PhotoStatus =
  'empty' | 'uploading' | 'accepted' | 'warning-light' | 'warning-blur' | 'invalid' | 'interrupted'

export interface ListingDraft {
  category: ListingCategory | ''
  machineryCategory: string
  vehicleType: string
  brand: string
  model: string
  year: string
  transmission: string
  fuel: string
  generalCondition: string
  usage: string
  maintenance: string
  knownDefects: string
  noKnownDefects: boolean
  safetyAcknowledged: boolean
  photos: Record<string, PhotoStatus>
  price: string
  department: string
  city: string
  ownerName: string
  ownerPhone: string
  consent: boolean
}

export const EMPTY_DRAFT: ListingDraft = {
  category: '',
  machineryCategory: '',
  vehicleType: '',
  brand: '',
  model: '',
  year: '',
  transmission: '',
  fuel: '',
  generalCondition: '',
  usage: '',
  maintenance: '',
  knownDefects: '',
  noKnownDefects: false,
  safetyAcknowledged: false,
  photos: {},
  price: '',
  department: '',
  city: '',
  ownerName: '',
  ownerPhone: '',
  consent: false,
}

export interface FieldError {
  readonly fieldId: string
  readonly message: string
}

export const MIN_YEAR = 1970
export const maxYear = (now: Date = new Date()) => now.getFullYear() + 1

export function isPhotoUsable(status: PhotoStatus | undefined): boolean {
  return status === 'accepted' || status === 'warning-light' || status === 'warning-blur'
}

export function missingRequiredSlots(draft: ListingDraft): PhotoSlotDefinition[] {
  if (!draft.category) return []
  return photoSlotsFor(draft.category).filter(
    (slot) => slot.required && !isPhotoUsable(draft.photos[slot.id]),
  )
}

const text = (value: string, max = 80) => sanitizeText(value, max)

export function validateStep(
  step: ListingStepId,
  draft: ListingDraft,
  now: Date = new Date(),
): FieldError[] {
  const errors: FieldError[] = []
  const add = (fieldId: string, message: string) => errors.push({ fieldId, message })

  switch (step) {
    case 'tipo':
      if (!draft.category) add('sl-category-vehicle', 'Elegí si vendés un vehículo o maquinaria.')
      break
    case 'datos':
      if (
        draft.category === 'machinery' &&
        !isOneOf(MACHINERY_CATEGORIES, draft.machineryCategory)
      ) {
        add('sl-machinery-category', 'Elegí el tipo de máquina.')
      }
      if (draft.category === 'vehicle' && !isOneOf(VEHICLE_TYPES, draft.vehicleType)) {
        add('sl-vehicle-type', 'Elegí si es carro o camioneta.')
      }
      if (text(draft.brand).length < 2) add('sl-brand', 'Escribí la marca.')
      if (text(draft.model).length < 1) add('sl-model', 'Escribí el modelo o la referencia.')
      if (integerInRange(draft.year.trim(), MIN_YEAR, maxYear(now)) === null) {
        add('sl-year', `Escribí el año con 4 números, entre ${MIN_YEAR} y ${maxYear(now)}.`)
      }
      if (draft.category === 'vehicle') {
        if (!isOneOf(TRANSMISSIONS, draft.transmission))
          add('sl-transmission', 'Elegí la transmisión.')
        if (!isOneOf(FUELS, draft.fuel)) add('sl-fuel', 'Elegí el combustible.')
      }
      break
    case 'estado': {
      if (!isOneOf(GENERAL_CONDITIONS, draft.generalCondition)) {
        add('sl-condition-0', 'Elegí cómo está en general.')
      }
      if (draft.category) {
        const guide = CATEGORY_GUIDES[draft.category]
        const digits = draft.usage.replace(/\./g, '').trim()
        if (integerInRange(digits, 0, guide.usageMax) === null) {
          add('sl-usage', `Escribí ${guide.usageLabel.toLowerCase()} solo con números.`)
        }
      }
      if (!draft.noKnownDefects && text(draft.knownDefects, 600).length < 3) {
        add('sl-defects', 'Contanos los defectos que conocés, o marcá que no conocés ninguno.')
      }
      break
    }
    case 'preparacion':
      if (!draft.safetyAcknowledged)
        add('sl-safety', 'Confirmá que leíste las recomendaciones de seguridad.')
      break
    case 'fotos':
      for (const slot of missingRequiredSlots(draft)) {
        add(`slot-${slot.id}`, `Falta la foto obligatoria: ${slot.title}.`)
      }
      break
    case 'precio': {
      const price = parseCopAmount(draft.price, V5_LISTING_PRICE_RANGE)
      if (!price.ok) add('sl-price', price.message || 'Escribí el precio en pesos colombianos.')
      if (!isOneOf(COLOMBIAN_DEPARTMENTS, draft.department))
        add('sl-department', 'Elegí el departamento.')
      if (text(draft.city).length < 2) add('sl-city', 'Escribí el municipio o la ciudad.')
      break
    }
    case 'contacto':
      if (text(draft.ownerName).length < 2) add('sl-owner-name', 'Escribí tu nombre.')
      if (!parseColombianPhone(draft.ownerPhone)) {
        add('sl-owner-phone', 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.')
      }
      if (!draft.consent)
        add('sl-consent', 'Para seguir, aceptá que te contactemos por esta publicación.')
      break
    case 'revision':
      break
  }
  return errors
}

/** Steps whose data is complete (used by the progress indicator and the preview checklist). */
export function completedSteps(draft: ListingDraft, now: Date = new Date()): Set<ListingStepId> {
  const done = new Set<ListingStepId>()
  for (const { id } of LISTING_STEPS) {
    if (id === 'revision') continue
    if (draft.category === '' && id !== 'tipo') continue
    if (validateStep(id, draft, now).length === 0) done.add(id)
  }
  return done
}

export function listingTitle(draft: ListingDraft): string {
  const kind = draft.category === 'machinery' ? draft.machineryCategory : draft.vehicleType
  return [kind, text(draft.brand), text(draft.model)].filter(Boolean).join(' ') || 'Tu activo'
}

/** Synthetic saved draft used ONLY to demonstrate draft recovery. Not a real owner. */
export const SIMULATED_SAVED_DRAFT: ListingDraft = {
  ...EMPTY_DRAFT,
  category: 'vehicle',
  vehicleType: 'Camioneta',
  brand: 'Marca de ejemplo',
  model: 'DC-4',
  year: '2020',
  transmission: 'Manual',
  fuel: 'Diésel',
  generalCondition: 'Bueno',
  usage: '68000',
  maintenance: 'Tengo algunos registros',
  knownDefects: 'Rayón en la puerta trasera derecha.',
  safetyAcknowledged: true,
  photos: {
    'vehicle.front-34': 'accepted',
    'vehicle.left': 'accepted',
    'vehicle.right': 'warning-light',
  },
}
