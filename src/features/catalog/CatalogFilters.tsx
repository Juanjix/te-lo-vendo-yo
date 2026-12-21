import Form from 'next/form'
import Link from 'next/link'
import {
  CATALOG_AVAILABILITY,
  CATALOG_SORTS,
  countActiveFilters,
  type CatalogFilters as Filters,
} from '@/domain/inventory/catalog-query'
import type { AssetKindCode } from '@/domain/inventory/labels'
import type { CatalogFacets } from '@/server/marketplace/listings'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'

const AVAILABILITY_OPTIONS: Record<keyof typeof CATALOG_AVAILABILITY, string> = {
  disponible: 'Disponible',
  reservado: 'Reservado',
  vendido: 'Vendido',
}

/**
 * Plain GET form: the URL is the only filter state, so links can be shared and it works without
 * JavaScript. On small screens it collapses into a <details>; on large ones it is always open.
 */
export function CatalogFilters({
  kind,
  basePath,
  filters,
  facets,
}: {
  kind: AssetKindCode
  basePath: string
  filters: Filters
  facets: CatalogFacets
}) {
  const active = countActiveFilters(filters)
  const machinery = kind === 'machinery'
  const num = (value: number | null) => (value === null ? '' : String(value))
  return (
    <details
      className="catalog-filters border-ink border-y-2 lg:border-b-0"
      key={JSON.stringify(filters)}
    >
      <summary className="flex min-h-13 cursor-pointer items-center justify-between font-semibold">
        <span>Buscar y filtrar{active > 0 ? ` (${active})` : ''}</span>
        <span aria-hidden="true" className="filters-toggle text-xl" />
      </summary>
      <Form
        action={basePath}
        className="flex flex-col gap-5 py-5"
        role="search"
        aria-label="Filtros"
      >
        <FormField id="f-q" label="Buscar" hint="Marca, modelo, ciudad o referencia">
          <Input name="q" type="search" defaultValue={filters.q} maxLength={80} />
        </FormField>
        <FormField id="f-orden" label="Ordenar por" optionalLabel="por defecto, más recientes">
          <Select name="orden" defaultValue={filters.orden}>
            {Object.entries(CATALOG_SORTS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="f-categoria" label="Categoría">
          <Select name="categoria" defaultValue={filters.categoria}>
            <option value="">Todas</option>
            {facets.categories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="f-marca" label="Marca">
            <Select name="marca" defaultValue={filters.marca}>
              <option value="">Todas</option>
              {facets.brands.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </FormField>
          <FormField id="f-modelo" label="Modelo">
            <Input name="modelo" defaultValue={filters.modelo} maxLength={80} />
          </FormField>
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-semibold">Año</legend>
          <div className="grid grid-cols-2 gap-3">
            <Input
              name="anio_min"
              inputMode="numeric"
              aria-label="Año desde"
              placeholder="Desde"
              defaultValue={num(filters.anio_min)}
            />
            <Input
              name="anio_max"
              inputMode="numeric"
              aria-label="Año hasta"
              placeholder="Hasta"
              defaultValue={num(filters.anio_max)}
            />
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-1.5" aria-describedby="f-precio-nota">
          <legend className="mb-1.5 text-sm font-semibold">Precio en pesos</legend>
          <div className="grid grid-cols-2 gap-3">
            <Input
              name="precio_min"
              inputMode="numeric"
              aria-label="Precio desde"
              placeholder="Desde"
              defaultValue={num(filters.precio_min)}
            />
            <Input
              name="precio_max"
              inputMode="numeric"
              aria-label="Precio hasta"
              placeholder="Hasta"
              defaultValue={num(filters.precio_max)}
            />
          </div>
          <p id="f-precio-nota" className="text-ink-muted text-xs">
            Al filtrar por precio no aparecen los que son «a consultar».
          </p>
        </fieldset>
        <FormField id="f-uso" label={machinery ? 'Máximo de horas' : 'Máximo de kilómetros'}>
          <Input name="uso_max" inputMode="numeric" defaultValue={num(filters.uso_max)} />
        </FormField>
        <FormField id="f-departamento" label="Departamento">
          <Select name="departamento" defaultValue={filters.departamento}>
            <option value="">Toda Colombia</option>
            {facets.departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="f-estado" label="Disponibilidad">
          <Select name="estado" defaultValue={filters.estado}>
            <option value="">Todas</option>
            {Object.entries(AVAILABILITY_OPTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit">Ver resultados</Button>
          {active > 0 ? (
            <Link
              href={basePath}
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              Quitar filtros
            </Link>
          ) : null}
        </div>
      </Form>
    </details>
  )
}
