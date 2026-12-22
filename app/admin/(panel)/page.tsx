import type { Metadata } from 'next'
import Link from 'next/link'
import { parsePeriod } from '@/domain/commerce/dates'
import { OPEN_STAGES, STAGE_LABELS } from '@/domain/commerce/labels'
import { STAGE_PARAM } from '@/domain/commerce/queries'
import { change } from '@/domain/commerce/report'
import { parseInventoryFilters } from '@/domain/inventory/inventory-query'
import { Figure } from '@/features/commerce/figures'
import { MoneyLines } from '@/features/commerce/parts'
import { PeriodFilter } from '@/features/commerce/PeriodFilter'
import { InventoryTable } from '@/features/inventory/InventoryTable'
import { ActivityList, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { commercialReport, commercialToday } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import {
  inventorySummary,
  listInventory,
  pendingWork,
  recentActivity,
} from '@/server/inventory/queries'
import { removeStalePublicPhotos } from '@/server/media/promotion'
import { ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Panel' }

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin')
  if (!session) return null
  const { db } = session
  const period = parsePeriod(await searchParams)
  const [summary, pending, activity, photosClean, work, today, report, before, features] =
    await Promise.all([
      inventorySummary(db),
      listInventory(db, parseInventoryFilters({ version: 'en-revision' })),
      recentActivity(db),
      // Recovery: public copies left by an interrupted publication or an expired authorization.
      removeStalePublicPhotos(db),
      pendingWork(db),
      commercialToday(db),
      commercialReport(db, period, period.tipo),
      commercialReport(db, period.previous, period.tipo),
      teamFeatures(db),
    ])
  if (!summary || !pending || !activity || !work || !today || !report || !before)
    return <LoadError />

  const tasks = (
    [
      ['/admin/seguimientos', today.overdue, 'Seguimientos vencidos', true],
      ['/admin/seguimientos', today.today, 'Seguimientos para hoy'],
      ['/admin/consultas?estado=nuevas', today.inquiries, 'Consultas nuevas'],
      [
        '/admin/oportunidades?etapa=por-contactar',
        today.to_contact,
        'Oportunidades sin primer contacto',
      ],
      ['/admin/oportunidades?paso=sin', today.without_next_step, 'Oportunidades sin próximo paso'],
      [
        '/admin/oportunidades?etapa=reservadas',
        today.reservations,
        'Reservas vencidas o por vencer',
        true,
      ],
      ['/admin/ventas?estado=por-revisar', today.attribution, 'Ventas por atribuir'],
      ['/admin/asesorias', today.seller_requests, 'Pedidos de asesoría nuevos'],
      [
        '/admin/captacion?vista=por-contactar',
        today.prospects_to_contact ?? 0,
        'Propietarios por contactar',
      ],
      ['/admin/servicios', today.orders_unpaid ?? 0, 'Órdenes de servicio con saldo por cobrar'],
      [
        '/admin/servicios?vista=planificar',
        today.ready_for_planning ?? 0,
        'Órdenes cobradas listas para planificar',
      ],
      [
        '/admin/servicios?vista=vencidos',
        today.services_expired ?? 0,
        'Servicios vencidos sin cerrar',
        true,
      ],
      ['/admin/servicios?vista=por-vencer', today.services_expiring ?? 0, 'Servicios por vencer'],
      ['/admin/moderacion', work.review, 'Publicaciones de propietarios por revisar'],
      ['/admin/moderacion?estado=por-publicar', work.publish, 'Aprobadas que faltan publicar'],
    ] as const
  ).filter(([, count]) => count > 0)
  const inventory = [
    ['Activos', summary.total, ''],
    ['Borradores', summary.drafts, '?version=borrador'],
    ['En revisión', summary.pending, '?version=en-revision'],
    ['Publicados', summary.published, '?publicacion=publicada'],
    ['Reservados', summary.reserved, '?disponibilidad=reservado'],
    ['Vendidos', summary.sold, '?disponibilidad=vendido'],
  ] as const
  const reportHref = `/admin/reportes?${new URLSearchParams({
    periodo: period.key,
    ...(period.key === 'fechas' ? { desde: period.from, hasta: period.to } : {}),
    ...(period.tipo ? { tipo: period.tipo } : {}),
  })}`

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-poster text-3xl">Panel</h1>
        <div className="flex flex-wrap gap-2">
          {features.manualContacts ? (
            <ButtonLink href="/admin/oportunidades/nueva" variant="secondary">
              Anotar un interesado
            </ButtonLink>
          ) : null}
          <ButtonLink href="/admin/inventario/nuevo">Cargar un activo</ButtonLink>
        </div>
      </div>
      {photosClean ? null : (
        <p role="status" className="border-danger border-l-4 pl-4 text-sm font-semibold">
          Quedan fotos retiradas sin borrar del almacenamiento público. Volvé a abrir el panel para
          reintentar; si sigue, avisá a quien administra el sistema.
        </p>
      )}

      <section aria-labelledby="hacer" className="flex flex-col gap-3" data-testid="pending-work">
        <h2 id="hacer" className="text-2xl">
          Para hacer hoy
        </h2>
        {tasks.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tasks.map(([href, count, label, urgent]) => (
              <li key={label}>
                <Link
                  href={href}
                  className={cx(
                    'bg-paper-raised hover:border-ink flex h-full min-h-14 items-center gap-3 border-l-4 px-4 py-2',
                    urgent ? 'border-danger' : 'border-signal',
                  )}
                >
                  <span className="tabular min-w-8 text-2xl font-black">{count}</span>
                  <span className="text-sm font-semibold">{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted" data-testid="nothing-pending">
            Está todo al día: no hay consultas, seguimientos ni revisiones pendientes.
          </p>
        )}
      </section>

      <section aria-labelledby="abiertas" className="flex flex-col gap-3">
        <h2 id="abiertas" className="text-2xl">
          Oportunidades abiertas
        </h2>
        <ul
          className="border-ink grid grid-cols-2 border-y-2 sm:grid-cols-4"
          data-testid="open-pipeline"
        >
          {OPEN_STAGES.map((stage) => (
            <li key={stage}>
              <Link
                href={`/admin/oportunidades?etapa=${STAGE_PARAM[stage]}`}
                className="hover:bg-paper-raised flex flex-col py-4 pr-3"
              >
                <span className="tabular text-2xl font-black">
                  {report.opportunities.now[stage] ?? 0}
                </span>
                <span className="text-ink-muted text-sm underline underline-offset-4">
                  {STAGE_LABELS[stage]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {period.tipo ? (
          <p className="text-ink-muted text-sm">
            Solo {period.tipo === 'maquinaria' ? 'maquinaria' : 'carros y camionetas'}, según el
            filtro de abajo.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="resultados" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="resultados" className="text-2xl">
            Cómo viene el negocio
          </h2>
          <TextLink href={reportHref}>Ver el reporte completo</TextLink>
        </div>
        <PeriodFilter period={period} />
        <dl
          className="border-ink grid grid-cols-2 gap-x-4 border-t-2 lg:grid-cols-4"
          data-testid="business"
        >
          <Figure
            label="Consultas recibidas"
            value={report.inquiries.total}
            note={change(report.inquiries.total, before.inquiries.total)}
          />
          <Figure
            label="Oportunidades nuevas"
            value={report.opportunities.opened}
            note={change(report.opportunities.opened, before.opportunities.opened)}
          />
          <Figure
            label="Ventas del equipo"
            value={report.sales.total}
            note={change(report.sales.total, before.sales.total)}
            href="/admin/ventas"
          />
          <Figure
            label="Importe vendido"
            value={<MoneyLines lines={report.sales.by_currency} />}
            note="Valor de las máquinas, no ingresos propios."
          />
          <Figure
            label="Comisiones acordadas"
            value={<MoneyLines lines={report.commissions.agreed} />}
            note="Pactadas en el período, cobradas o no."
          />
          <Figure
            label="Comisiones por cobrar"
            value={<MoneyLines lines={report.commissions.pending_now} />}
            note="A hoy, de todas las ventas."
          />
          <Figure
            label="Comisiones cobradas"
            value={<MoneyLines lines={report.commissions.collected} />}
            note="Dinero que ya entró en el período."
          />
        </dl>
      </section>

      {summary.total === 0 ? (
        <EmptyState
          headingLevel={2}
          title="El inventario está vacío"
          description="Cargá el primer activo: se guarda como borrador y nadie lo ve hasta que lo apruebes, registres la autorización y lo publiques."
          action={<ButtonLink href="/admin/inventario/nuevo">Cargar el primer activo</ButtonLink>}
        />
      ) : (
        <>
          <section aria-labelledby="inventario" className="flex flex-col gap-3">
            <h2 id="inventario" className="text-2xl">
              Inventario
            </h2>
            <ul
              className="border-ink grid grid-cols-3 border-y-2 lg:grid-cols-6"
              data-testid="summary"
            >
              {inventory.map(([label, value, query]) => (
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
          </section>
          {pending.rows.length ? (
            <section aria-labelledby="pendientes" className="flex flex-col gap-3">
              <h2 id="pendientes" className="text-2xl">
                Esperan tu decisión
              </h2>
              <InventoryTable rows={pending.rows} caption="Versiones en revisión" />
            </section>
          ) : null}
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
