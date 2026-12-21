/**
 * Catalogue filters ↔ URL (framework-independent, unit-tested). Unknown or malformed values are
 * dropped, never reported as errors: a shared link always opens something useful.
 */
import { COLOMBIAN_DEPARTMENTS } from '../smart-listing/categories'
import { integerInRange } from '../validation/integers'
import { sanitizeText } from '../validation/text'

export const CATALOG_SORTS = {
  recientes: 'Más recientes',
  'precio-menor': 'Menor precio',
  'precio-mayor': 'Mayor precio',
  'anio-mayor': 'Más nuevos (año)',
  'uso-menor': 'Menos uso',
} as const
export type CatalogSort = keyof typeof CATALOG_SORTS

export const CATALOG_AVAILABILITY = {
  disponible: 'available',
  reservado: 'reserved',
  vendido: 'sold',
} as const
export type CatalogAvailability = keyof typeof CATALOG_AVAILABILITY

export interface CatalogFilters {
  readonly q: string
  readonly categoria: string
  readonly marca: string
  readonly modelo: string
  readonly anio_min: number | null
  readonly anio_max: number | null
  readonly precio_min: number | null
  readonly precio_max: number | null
  readonly uso_max: number | null
  readonly departamento: string
  readonly estado: CatalogAvailability | ''
  readonly orden: CatalogSort
  readonly pagina: number
}

export type SearchParams = Readonly<Record<string, string | string[] | undefined>>

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export function parseCatalogFilters(params: SearchParams): CatalogFilters {
  const text = (key: string, max: number) => sanitizeText(first(params[key]), max)
  const integer = (key: string, min: number, max: number) =>
    integerInRange((first(params[key]) ?? '').replace(/[$.\s]/g, ''), min, max)
  const categoria = text('categoria', 40)
  const departamento = text('departamento', 40)
  const estado = text('estado', 20)
  const orden = text('orden', 20)
  return {
    q: text('q', 80),
    categoria: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(categoria) ? categoria : '',
    marca: text('marca', 60),
    modelo: text('modelo', 80),
    anio_min: integer('anio_min', 1950, 2100),
    anio_max: integer('anio_max', 1950, 2100),
    precio_min: integer('precio_min', 1, 99_999_999_999),
    precio_max: integer('precio_max', 1, 99_999_999_999),
    uso_max: integer('uso_max', 0, 2_000_000),
    departamento: (COLOMBIAN_DEPARTMENTS as readonly string[]).includes(departamento)
      ? departamento
      : '',
    estado: Object.hasOwn(CATALOG_AVAILABILITY, estado) ? (estado as CatalogAvailability) : '',
    orden: Object.hasOwn(CATALOG_SORTS, orden) ? (orden as CatalogSort) : 'recientes',
    pagina: integer('pagina', 1, 1000) ?? 1,
  }
}

/** Clean query string: only what differs from the default. */
export function catalogQuery(filters: CatalogFilters, change: Partial<CatalogFilters> = {}) {
  const merged = { ...filters, ...change }
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(merged)) {
    if (value === '' || value === null) continue
    if (key === 'orden' && value === 'recientes') continue
    if (key === 'pagina' && value === 1) continue
    params.set(key, String(value))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function countActiveFilters(filters: CatalogFilters): number {
  return Object.entries(filters).filter(
    ([key, value]) => key !== 'orden' && key !== 'pagina' && value !== '' && value !== null,
  ).length
}

/** Search words as the database stores them: lower case, no accents, no LIKE wildcards. */
export function searchTerms(q: string): string[] {
  return q
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9-]+/)
    .filter(Boolean)
    .slice(0, 6)
}
