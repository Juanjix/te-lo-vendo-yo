/** Inventory list filters ↔ URL (admin). Same rules as the public catalogue. */
import { integerInRange } from '../validation/integers'
import { sanitizeText } from '../validation/text'
import type { SearchParams } from './catalog-query'

export const KIND_FILTERS = {
  maquinaria: 'Maquinaria',
  vehiculos: 'Carros y camionetas',
} as const
export const VERSION_FILTERS = {
  borrador: 'Borrador o con correcciones',
  'en-revision': 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
} as const
export const PUBLICATION_FILTERS = {
  publicada: 'Publicada',
  retirada: 'Retirada',
  'sin-publicar': 'Nunca publicada',
} as const
export const AVAILABILITY_FILTERS = {
  disponible: 'Disponible',
  reservado: 'Reservado',
  vendido: 'Vendido',
  archivado: 'Archivado',
} as const

export interface InventoryFilters {
  readonly q: string
  readonly tipo: keyof typeof KIND_FILTERS | ''
  readonly categoria: string
  readonly version: keyof typeof VERSION_FILTERS | ''
  readonly publicacion: keyof typeof PUBLICATION_FILTERS | ''
  readonly disponibilidad: keyof typeof AVAILABILITY_FILTERS | ''
  readonly pagina: number
}

export function parseInventoryFilters(params: SearchParams): InventoryFilters {
  const text = (key: string) => {
    const value = params[key]
    return sanitizeText(Array.isArray(value) ? value[0] : value, 80)
  }
  const option = <T extends string>(key: string, options: Readonly<Record<T, string>>): T | '' => {
    const value = text(key)
    return Object.hasOwn(options, value) ? (value as T) : ''
  }
  const categoria = text('categoria')
  return {
    q: text('q'),
    tipo: option('tipo', KIND_FILTERS),
    categoria: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(categoria) ? categoria : '',
    version: option('version', VERSION_FILTERS),
    publicacion: option('publicacion', PUBLICATION_FILTERS),
    disponibilidad: option('disponibilidad', AVAILABILITY_FILTERS),
    pagina: integerInRange(text('pagina'), 1, 1000) ?? 1,
  }
}

export function inventoryQuery(filters: Partial<InventoryFilters>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters))
    if (value && !(key === 'pagina' && value === 1)) params.set(key, String(value))
  const query = params.toString()
  return query ? `?${query}` : ''
}
