/**
 * Seller-intake form model (prototype). Pure functions, reusable by the future Server Action
 * (RFC-004) and by the Smart Listing onboarding (see docs/architecture/smart-listing-architecture-implications.md).
 * No commercial condition lives here.
 */
import { MACHINERY_CATEGORIES, VEHICLE_TYPES, isOneOf } from '@/domain/assets/catalog'
import { integerInRange, parseColombianPhone, sanitizeText } from '@/domain/validation'

export type SellerAssetType = 'machinery' | 'vehicle'

export interface SellerIntakeValues {
  assetType: SellerAssetType | ''
  category: string
  brandModel: string
  year: string
  usage: string
  city: string
  name: string
  phone: string
  notes: string
  consent: boolean
}

export type SellerIntakeField = keyof SellerIntakeValues
export type SellerIntakeErrors = Partial<Record<SellerIntakeField, string>>

export const emptySellerIntake: SellerIntakeValues = {
  assetType: '',
  category: '',
  brandModel: '',
  year: '',
  usage: '',
  city: '',
  name: '',
  phone: '',
  notes: '',
  consent: false,
}

/** Order used to build the error summary and to move focus to the first error. */
export const SELLER_FIELD_ORDER: readonly SellerIntakeField[] = [
  'assetType',
  'category',
  'brandModel',
  'year',
  'usage',
  'city',
  'name',
  'phone',
  'notes',
  'consent',
]

export function validateSellerIntake(
  values: SellerIntakeValues,
  now: Date = new Date(),
): SellerIntakeErrors {
  const errors: SellerIntakeErrors = {}
  if (values.assetType !== 'machinery' && values.assetType !== 'vehicle') {
    errors.assetType = 'Elegí si querés vender maquinaria o un vehículo.'
  } else if (values.assetType === 'machinery' && !isOneOf(MACHINERY_CATEGORIES, values.category)) {
    errors.category = 'Elegí el tipo de máquina.'
  } else if (values.assetType === 'vehicle' && !isOneOf(VEHICLE_TYPES, values.category)) {
    errors.category = 'Elegí si es carro o camioneta.'
  }

  if (sanitizeText(values.brandModel, 80).length < 2)
    errors.brandModel = 'Escribí la marca y el modelo.'

  if (
    values.year.trim() !== '' &&
    integerInRange(values.year.trim(), 1950, now.getFullYear() + 1) == null
  ) {
    errors.year = `Escribí un año entre 1950 y ${now.getFullYear() + 1}.`
  }
  const usageMax = values.assetType === 'vehicle' ? 2_000_000 : 200_000
  const usageDigits = values.usage.replace(/\./g, '').trim()
  if (usageDigits !== '' && integerInRange(usageDigits, 0, usageMax) == null) {
    errors.usage =
      values.assetType === 'vehicle'
        ? 'Escribí el kilometraje solo con números (ej. 68000).'
        : 'Escribí las horas solo con números (ej. 8450).'
  }

  if (sanitizeText(values.city, 80).length < 3)
    errors.city = 'Escribí la ciudad y el departamento donde está.'
  if (sanitizeText(values.name, 80).length < 2) errors.name = 'Escribí tu nombre.'
  if (!parseColombianPhone(values.phone)) {
    errors.phone =
      'Escribí un celular colombiano de 10 dígitos (ej. 300 123 4567) o un fijo con indicativo.'
  }
  if (values.notes.length > 600) errors.notes = 'Usá como máximo 600 caracteres.'
  if (!values.consent)
    errors.consent = 'Para continuar necesitamos tu autorización de tratamiento de datos.'
  return errors
}
