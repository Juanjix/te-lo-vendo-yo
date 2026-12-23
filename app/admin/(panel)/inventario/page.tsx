import type { Metadata } from 'next'
import Form from 'next/form'
import Link from 'next/link'
import type { SearchParams } from '@/domain/inventory/catalog-query'
import {
  AVAILABILITY_FILTERS,
  inventoryQuery,
  KIND_FILTERS,
  parseInventoryFilters,
  PUBLICATION_FILTERS,
  VERSION_FILTERS,
} from '@/domain/inventory/inventory-query'
import { InventoryTable } from '@/features/inventory/InventoryTable'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { INVENTORY_PAGE_SIZE, listInventory } from '@/server/inventory/queries'
import { Button, ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'
import { cx } from '@/ui/cx'

export const metadata: Metadata = { title: 'Inventario' }

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const session = await requireStaffSession('/admin/inventario')
  if (!session) return null
  const filters = parseInventoryFilters(await searchParams)
  const [result, categories] = await Promise.all([
    listInventory(session.db, filters),
    session.db.from('asset_categories').select('code, label').order('sort_order'),
  ])
  if (!result || categories.error) return <LoadError />
  const filtered = inventoryQuery({ ...filters, pagina: 1 }) !== ''
  const choice = (
    name: 'version' | 'publicacion' | 'disponibilidad',
    label: string,
    options: Readonly<Record<string, string>>,
  ) => (
    <FormField id={`f-${name}`} label={label} optionalLabel="filtro">
      <Select name={name} defaultValue={filters[name]}>
        <option value="">Todas</option>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>
    </FormField>
  )

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-poster text-3xl">Inventario</h1>
        <ButtonLink href="/admin/inventario/nuevo">Cargar un activo</ButtonLink>
      </div>
      <nav aria-label="Tipo de activo">
        <ul className="flex flex-wrap gap-2">
          {([['', 'Todo'], ...Object.entries(KIND_FILTERS)] as const).map(([value, label]) => {
            const current = filters.tipo === value
            return (
              <li key={value || 'todo'}>
                <Link
                  href={`/admin/inventario${inventoryQuery({ ...filters, tipo: value as typeof filters.tipo, pagina: 1 })}`}
                  aria-current={current ? 'page' : undefined}
                  className={cx(
                    'transition-standard inline-flex min-h-11 items-center border px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                    current
                      ? 'border-ink bg-ink text-paper'
                      : 'border-line-strong hover:border-ink',
                  )}
                >
                  {label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
      <Form
        action="/admin/inventario"
        role="search"
        aria-label="Filtrar inventario"
        key={JSON.stringify(filters)}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end"
      >
        {filters.tipo ? <input type="hidden" name="tipo" value={filters.tipo} /> : null}
        <div className="sm:col-span-2">
          <FormField id="f-q" label="Buscar" optionalLabel="referencia, título, marca, ciudad">
            <Input name="q" type="search" defaultValue={filters.q} maxLength={80} />
          </FormField>
        </div>
        <FormField id="f-categoria" label="Categoría" optionalLabel="filtro">
          <Select name="categoria" defaultValue={filters.categoria}>
            <option value="">Todas</option>
            {categories.data.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </FormField>
        {choice('version', 'Versión', VERSION_FILTERS)}
        {choice('publicacion', 'Publicación', PUBLICATION_FILTERS)}
        {choice('disponibilidad', 'Disponibilidad', AVAILABILITY_FILTERS)}
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-6">
          <Button type="submit" variant="secondary">
            Aplicar
          </Button>
          {filtered ? (
            <Link
              href="/admin/inventario"
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              Quitar filtros
            </Link>
          ) : null}
          <p className="text-ink-muted text-sm" data-testid="inventory-count">
            {result.total === 1 ? '1 activo' : `${result.total} activos`}
          </p>
        </div>
      </Form>
      {result.rows.length ? (
        <>
          <InventoryTable rows={result.rows} caption="Inventario" extras={result.extras} />
          <Pagination
            page={filters.pagina}
            pages={Math.ceil(result.total / INVENTORY_PAGE_SIZE)}
            href={(pagina) => `/admin/inventario${inventoryQuery({ ...filters, pagina })}`}
          />
        </>
      ) : (
        <EmptyState
          headingLevel={2}
          title={filtered ? 'Nada coincide con esos filtros' : 'El inventario está vacío'}
          description={
            filtered
              ? 'Quitá algún filtro o probá otra palabra.'
              : 'Cargá el primer activo para empezar.'
          }
        />
      )}
    </div>
  )
}
