import type { Metadata } from 'next'
import Link from 'next/link'
import { parseServiceFilters } from '@/domain/acquisition/queries'
import { SERVICE_VIEWS, type ServiceView } from '@/domain/acquisition/service'
import { today } from '@/domain/commerce/dates'
import { ItemList, OrderList, Pesos } from '@/features/acquisition/parts'
import { LoadError } from '@/features/inventory/parts'
import {
  listPackages,
  listServices,
  SERVICE_PAGE_SIZE,
  serviceSettings,
} from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'

export const metadata: Metadata = { title: 'Servicios' }

const EMPTY: Record<ServiceView, string> = {
  '': 'No hay órdenes con saldo por cobrar.',
  planificar: 'No hay órdenes cobradas con máquinas por iniciar.',
  vigentes: 'No hay máquinas con el servicio vigente.',
  'por-vencer': 'Ninguna máquina está cerca de vencer.',
  vencidos: 'No hay servicios vencidos sin cerrar.',
  terminados: 'Todavía no terminó ningún servicio.',
  ordenes: 'Todavía no hay órdenes de servicio.',
}

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/servicios')
  if (!session) return null
  const filters = parseServiceFilters(await searchParams)
  const [result, packages, settings] = await Promise.all([
    listServices(session.db, filters),
    listPackages(session.db, true),
    serviceSettings(session.db),
  ])
  if (!result || !packages) return <LoadError />
  const now = today()
  const href = (extra: Record<string, string>) =>
    `/admin/servicios?${new URLSearchParams({
      ...(filters.vista ? { vista: filters.vista } : {}),
      ...(filters.q ? { q: filters.q } : {}),
      ...extra,
    })}`

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-text flex-col gap-2">
        <h1 className="font-poster text-3xl">Servicios</h1>
        <p className="text-ink-muted">
          Órdenes del servicio profesional: lo que se cobra, lo que está listo para planificar y la
          vigencia de cada máquina.
        </p>
      </div>
      <nav aria-label="Vistas de servicios" className="flex flex-wrap gap-x-5">
        {(Object.keys(SERVICE_VIEWS) as ServiceView[]).map((view) => (
          <Link
            key={view}
            href={view ? `/admin/servicios?vista=${view}` : '/admin/servicios'}
            aria-current={filters.vista === view ? 'page' : undefined}
            className={cx(
              'inline-flex min-h-11 items-center font-semibold underline underline-offset-4',
              filters.vista === view && 'decoration-signal decoration-4',
            )}
          >
            {SERVICE_VIEWS[view]}
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap items-end gap-3" role="search">
        {filters.vista ? <input type="hidden" name="vista" value={filters.vista} /> : null}
        <div className="min-w-60 flex-1 sm:max-w-sm">
          <FormField id="q" label="Buscar" optionalLabel="cliente, máquina u orden">
            <Input
              className="h-12"
              name="q"
              type="search"
              defaultValue={filters.q}
              maxLength={80}
            />
          </FormField>
        </div>
        <Button type="submit" variant="secondary" className="min-h-12">
          Buscar
        </Button>
      </form>
      {result.total ? (
        <p className="tabular -mb-4 text-sm" role="status">
          {result.kind === 'orders'
            ? result.total === 1
              ? '1 orden'
              : `${result.total} órdenes`
            : result.total === 1
              ? '1 máquina'
              : `${result.total} máquinas`}
        </p>
      ) : null}
      {result.rows.length ? (
        result.kind === 'orders' ? (
          <OrderList rows={result.rows} />
        ) : (
          <ItemList rows={result.rows} />
        )
      ) : (
        <EmptyState
          headingLevel={2}
          title={EMPTY[filters.vista]}
          description={
            filters.q
              ? 'Probá con otra búsqueda.'
              : 'Las órdenes se crean al registrar que un cliente aceptó una propuesta.'
          }
        />
      )}
      <Pagination
        page={filters.pagina}
        pages={Math.ceil(result.total / SERVICE_PAGE_SIZE)}
        href={(page) => href({ pagina: String(page) })}
      />

      <section aria-labelledby="catalogo" className="flex max-w-2xl flex-col gap-3">
        <h2 id="catalogo" className="text-xl">
          Catálogo de paquetes
        </h2>
        <p className="text-ink-muted text-sm">
          Los precios los cambia una persona autorizada en la base, con su fuente: un precio nuevo
          no cambia las propuestas ni las órdenes ya hechas. Otra cantidad de máquinas se cotiza
          aparte.
        </p>
        <table className="w-full text-sm" data-testid="packages">
          <thead>
            <tr className="border-ink border-b-2 text-left">
              <th scope="col" className="py-2">
                Máquinas
              </th>
              <th scope="col" className="py-2 text-right">
                Precio
              </th>
              <th scope="col" className="py-2 text-right">
                Días
              </th>
              <th scope="col" className="py-2 pl-3">
                Vigencia
              </th>
            </tr>
          </thead>
          <tbody>
            {packages.map((k) => {
              const inForce =
                k.active && k.valid_from <= now && (!k.valid_until || k.valid_until > now)
              return (
                <tr key={k.id} className={cx('border-line border-b', !inForce && 'text-ink-muted')}>
                  <td className="py-2">{k.machine_count}</td>
                  <td className="py-2 text-right">
                    <Pesos amount={k.price} currency={k.currency} />
                  </td>
                  <td className="tabular py-2 text-right">{k.duration_days}</td>
                  <td className="py-2 pl-3">
                    {!k.active
                      ? 'Desactivado'
                      : k.valid_from > now
                        ? `Desde el ${k.valid_from}`
                        : k.valid_until && k.valid_until <= now
                          ? `Hasta el ${k.valid_until}`
                          : 'Vigente'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {packages[0] ? (
          <p className="text-ink-muted text-xs">Fuente: {packages[0].source}</p>
        ) : null}
        {settings ? (
          <p className="text-ink-muted text-sm">
            Avisos de vencimiento a los {settings.alert_days.join(', ')} días.
          </p>
        ) : null}
      </section>
    </div>
  )
}
