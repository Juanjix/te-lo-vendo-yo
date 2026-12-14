/**
 * Controlled vocabularies ported from V5 `validadores.js`.
 *
 * MACHINERY_CATEGORIES keeps the V5 *validator* list (also used by MANUAL-CATALOGO.md).
 * V5 forms (`paginas.mjs`) used a different list ("Grúas", "Otra maquinaria") — audit defect D4.
 * The final list is a business decision; until confirmed, this is the single source of truth.
 */
export const MACHINERY_CATEGORIES = [
  'Excavadoras sobre orugas',
  'Miniexcavadoras',
  'Retroexcavadoras',
  'Cargadores frontales',
  'Bulldozers',
  'Motoniveladoras',
  'Compactadores',
  'Volquetas',
  'Maquinaria minera',
  'Equipos de construcción',
] as const
export type MachineryCategory = (typeof MACHINERY_CATEGORIES)[number]

export const LISTING_STATUSES = ['disponible', 'reservada', 'vendida'] as const
export type V5ListingStatus = (typeof LISTING_STATUSES)[number]

export const VEHICLE_TYPES = ['Carro', 'Camioneta'] as const
export type VehicleType = (typeof VEHICLE_TYPES)[number]

export const TRANSMISSIONS = ['Manual', 'Automática'] as const
export type Transmission = (typeof TRANSMISSIONS)[number]

export const FUELS = ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico', 'Gas'] as const
export type Fuel = (typeof FUELS)[number]

export function isOneOf<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value)
}
