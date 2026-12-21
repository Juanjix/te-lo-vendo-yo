import type { Metadata } from 'next'
import Link from 'next/link'
import { ActivityList, LoadError } from '@/features/inventory/parts'
import { InventoryTable } from '@/features/inventory/InventoryTable'
import { parseInventoryFilters } from '@/domain/inventory/inventory-query'
import { requireStaffSession } from '@/server/auth/staff'
import { inventorySummary, listInventory, recentActivity } from '@/server/inventory/queries'
import { removeStalePublicPhotos } from '@/server/media/promotion'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

export const metadata: Metadata = { title: 'Panel' }

export default async function DashboardPage() {
  const session = await requireStaffSession('/admin')
  if (!session) return null
  const [summary, pending, activity, photosClean] = await Promise.all([
    inventorySummary(session.db),
    listInventory(session.db, parseInventoryFilters({ version: 'en-revision' })),
    recentActivity(session.db),
    // Recovery: public copies left by an interrupted publication or an expired authorization.
    removeStalePublicPhotos(session.db),
  ])
  if (!summary || !pending || !activity) return <LoadError />
  const figures = [
    ['Activos', summary.total, ''],
    ['Borradores', summary.drafts, '?version=borrador'],
    ['En revisión', summary.pending, '?version=en-revision'],
    ['Publicados', summary.published, '?publicacion=publicada'],
    ['Reservados', summary.reserved, '?disponibilidad=reservado'],
    ['Vendidos', summary.sold, '?disponibilidad=vendido'],
  ] as const

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-poster text-3xl">Panel</h1>
        <ButtonLink href="/admin/inventario/nuevo">Cargar un activo</ButtonLink>
      </div>
      {photosClean ? null : (
        <p role="status" className="border-danger border-l-4 pl-4 text-sm font-semibold">
          Quedan fotos retiradas sin borrar del almacenamiento público. Volvé a abrir el panel para
          reintentar; si sigue, avisá a quien administra el sistema.
        </p>
      )}
      {summary.total === 0 ? (
        <EmptyState
          headingLevel={2}
          title="El inventario está vacío"
          description="Cargá el primer activo: se guarda como borrador y nadie lo ve hasta que lo apruebes, registres la autorización y lo publiques."
          action={<ButtonLink href="/admin/inventario/nuevo">Cargar el primer activo</ButtonLink>}
        />
      ) : (
        <>
          <ul
            className="border-ink grid grid-cols-2 border-y-2 sm:grid-cols-3 lg:grid-cols-6"
            aria-label="Resumen"
            data-testid="summary"
          >
            {figures.map(([label, value, query]) => (
              <li key={label}>
                <Link
                  href={`/admin/inventario${query}`}
                  className="hover:bg-paper-raised flex flex-col py-4 pr-3"
                >
                  <span className="tabular text-2xl font-black">{value}</span>
                  <span className="text-ink-muted text-sm underline underline-offset-4">
                    {label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <section aria-labelledby="pendientes" className="flex flex-col gap-3">
            <h2 id="pendientes" className="text-2xl">
              Esperan tu decisión
            </h2>
            {pending.rows.length ? (
              <InventoryTable rows={pending.rows} caption="Versiones en revisión" />
            ) : (
              <p className="text-ink-muted">No hay versiones en revisión.</p>
            )}
          </section>
        </>
      )}
      <section aria-labelledby="actividad" className="flex max-w-3xl flex-col gap-3">
        <h2 id="actividad" className="text-2xl">
          Actividad reciente
        </h2>
        <ActivityList events={activity} />
      </section>
    </div>
  )
}
