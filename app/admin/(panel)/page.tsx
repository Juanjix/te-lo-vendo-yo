import type { Metadata } from 'next'
import Link from 'next/link'
import { PROSPECT_STAGE_LABELS } from '@/domain/acquisition/labels'
import { parsePeriod } from '@/domain/commerce/dates'
import { OPEN_STAGES, STAGE_LABELS } from '@/domain/commerce/labels'
import { STAGE_PARAM } from '@/domain/commerce/queries'
import { change } from '@/domain/commerce/report'
import { parseInventoryFilters } from '@/domain/inventory/inventory-query'
import { formatCop } from '@/domain/validation/money'
import { Figure } from '@/features/commerce/figures'
import { MoneyLines } from '@/features/commerce/parts'
import { PeriodFilter } from '@/features/commerce/PeriodFilter'
import { InventoryTable } from '@/features/inventory/InventoryTable'
import { ActivityList, LoadError } from '@/features/inventory/parts'
import { acquisitionReport } from '@/server/acquisition/queries'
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
  const [summary, pending, activity, photosClean, work, today, report, before, features, owners] =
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
      acquisitionReport(db, period),
    ])
  if (!summary || !pending || !activity || !work || !today || !report || !before || !owners)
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
    ['Publicados', summary.published, '?publicacion=publicada'],
    ['Reservados', summary.reserved, '?disponibilidad=reservado'],
    ['Vendidos', summary.sold, '?disponibilidad=vendido'],
    ['En revisión', summary.pending, '?version=en-revision'],
    ['Borradores', summary.drafts, '?version=borrador'],
  ] as const
  const prospects = owners.acquisition.now
  const services = owners.services
  const reportHref = `/admin/reportes?${new URLSearchParams({
    periodo: period.key,
    ...(period.key === 'fechas' ? { desde: period.from, hasta: period.to } : {}),
    ...(period.tipo ? { tipo: period.tipo } : {}),
  })}`

  const pesos = (value: number) =>
    value ? (
      <>
        $ {formatCop(value)} <span className="text-sm font-bold">COP</span>
      </>
    ) : (
      '—'
    )

  return (
    <div className="flex flex-col gap-14">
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

      <section aria-labelledby="hacer" className="flex flex-col gap-4" data-testid="pending-work">
        <h2 id="hacer" className="text-2xl">
          Para hacer hoy
        </h2>
        {tasks.length ? (
          <ul className="border-ink grid border-t-2 md:grid-cols-2 md:gap-x-10 xl:grid-cols-3">
            {[...tasks]
              .sort((a, b) => Number(Boolean(b[3])) - Number(Boolean(a[3])))
              .map(([href, count, label, urgent]) => (
                <li key={label} className="border-line border-b">
                  <Link
                    href={href}
                    className="group hover:bg-paper-raised flex min-h-14 items-center gap-4 py-2 pr-2"
                  >
                    <span
                      className={cx(
                        'tabular min-w-10 border-l-4 pl-3 text-2xl font-black',
                        urgent ? 'border-danger' : 'border-signal',
                      )}
                    >
                      {count}
                    </span>
                    <span className="text-sm font-semibold group-hover:underline">{label}</span>
                    {urgent ? (
                      <span className="text-danger ml-auto text-xs font-semibold">Urgente</span>
                    ) : null}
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

      <section aria-labelledby="estado" className="flex flex-col gap-4">
        <h2 id="estado" className="text-2xl">
          Estado actual
        </h2>
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
          <Ledger
            title="Inventario"
            href="/admin/inventario"
            testId="summary"
            rows={inventory.map(([label, value, query]) => [
              label,
              value ?? 0,
              `/admin/inventario${query}`,
            ])}
          />
          <Ledger
            title="Propietarios"
            href="/admin/captacion"
            rows={[
              [
                PROSPECT_STAGE_LABELS.new,
                prospects.new ?? 0,
                '/admin/captacion?vista=por-contactar',
              ],
              [PROSPECT_STAGE_LABELS.contacted, prospects.contacted ?? 0, '/admin/captacion'],
              [PROSPECT_STAGE_LABELS.interested, prospects.interested ?? 0, '/admin/captacion'],
              [
                PROSPECT_STAGE_LABELS.proposal_sent,
                prospects.proposal_sent ?? 0,
                '/admin/captacion',
              ],
              ['Clientes', prospects.contracted ?? 0, '/admin/captacion?vista=clientes'],
              [
                'Seguimientos pendientes',
                owners.acquisition.follow_ups_pending,
                '/admin/seguimientos',
              ],
            ]}
          />
          <Ledger
            title="Propuestas y servicios"
            href="/admin/servicios"
            rows={[
              ['Propuestas sin respuesta', owners.proposals.open, '/admin/propuestas'],
              ['Órdenes con saldo', services.unpaid + services.partial, '/admin/servicios'],
              ['Máquinas esperando inicio', services.waiting, '/admin/servicios?vista=planificar'],
              ['Máquinas vigentes', services.in_force, '/admin/servicios?vista=vigentes'],
              ['Por vencer', services.expiring, '/admin/servicios?vista=por-vencer'],
              ['Vencidas sin cerrar', services.expired, '/admin/servicios?vista=vencidos'],
            ]}
          />
          <Ledger
            title="Oportunidades abiertas"
            href="/admin/oportunidades"
            testId="open-pipeline"
            rows={OPEN_STAGES.map((stage) => [
              STAGE_LABELS[stage],
              report.opportunities.now[stage] ?? 0,
              `/admin/oportunidades?etapa=${STAGE_PARAM[stage]}`,
            ])}
            note={
              period.tipo
                ? `Solo ${period.tipo === 'maquinaria' ? 'maquinaria' : 'carros y camionetas'}, según el filtro de abajo.`
                : undefined
            }
          />
        </div>
      </section>

      <section aria-labelledby="resultados" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="resultados" className="text-2xl">
            Resultados del período
          </h2>
          <TextLink href={reportHref}>Ver el reporte completo</TextLink>
        </div>
        <PeriodFilter period={period} />
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-bold">Ingresos por servicios</h3>
            <p className="text-ink-muted text-sm">
              Ingreso propio: lo que pagan los propietarios por el servicio profesional.
              {period.tipo === 'vehiculos'
                ? ' El servicio es de maquinaria: no cambia con el filtro de tipo.'
                : ''}
            </p>
            <dl
              className="border-ink grid grid-cols-1 border-t-2 sm:grid-cols-3"
              data-testid="income"
            >
              <Figure
                label="Cobrado"
                value={pesos(owners.income.collected)}
                note="Pagos registrados en el período."
              />
              <Figure
                label="Contratado"
                value={pesos(owners.income.contracted)}
                note="Órdenes del período, cobradas o no."
              />
              <Figure
                label="Saldo por cobrar"
                value={pesos(owners.income.pending_now)}
                note="A hoy, de todas las órdenes."
                href="/admin/servicios"
              />
            </dl>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg font-bold">Comisiones por ventas</h3>
            <p className="text-ink-muted text-sm">
              Solo de ventas atribuidas al equipo, con la tasa acordada en cada una.
            </p>
            <dl className="border-ink grid grid-cols-1 border-t-2 sm:grid-cols-3">
              <Figure
                label="Cobradas"
                value={<MoneyLines lines={report.commissions.collected} />}
                note="Dinero que ya entró en el período."
              />
              <Figure
                label="Acordadas"
                value={<MoneyLines lines={report.commissions.agreed} />}
                note="Pactadas en el período, cobradas o no."
              />
              <Figure
                label="Por cobrar"
                value={<MoneyLines lines={report.commissions.pending_now} />}
                note="A hoy, de todas las ventas."
              />
            </dl>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-lg font-bold">Actividad comercial</h3>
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
          </dl>
        </div>
      </section>

      {summary.total === 0 ? (
        <EmptyState
          headingLevel={2}
          title="El inventario está vacío"
          description="Cargá el primer activo: se guarda como borrador y nadie lo ve hasta que lo apruebes, registres la autorización y lo publiques."
          action={<ButtonLink href="/admin/inventario/nuevo">Cargar el primer activo</ButtonLink>}
        />
      ) : pending.rows.length ? (
        <section aria-labelledby="pendientes" className="flex flex-col gap-3">
          <h2 id="pendientes" className="text-2xl">
            Esperan tu decisión
          </h2>
          <InventoryTable rows={pending.rows} caption="Versiones en revisión" />
        </section>
      ) : null}
      <section aria-labelledby="actividad" className="flex max-w-3xl flex-col gap-3">
        <h2 id="actividad" className="text-2xl">
          Actividad reciente
        </h2>
        <ActivityList events={activity} />
      </section>
    </div>
  )
}

/** One area of the business: its name, then each count on a ruled line that opens its list. */
function Ledger({
  title,
  href,
  rows,
  testId,
  note,
}: {
  title: string
  href: string
  rows: readonly (readonly [string, number, string])[]
  testId?: string
  note?: string
}) {
  return (
    <div className="flex flex-col">
      <h3 className="border-ink border-b-2 pb-2 text-lg font-bold">
        <Link href={href} className="hover:underline">
          {title}
        </Link>
      </h3>
      <ul data-testid={testId}>
        {rows.map(([label, value, to]) => (
          <li key={label} className="border-line border-b">
            <Link
              href={to}
              className={cx(
                'group hover:bg-paper-raised flex min-h-11 items-baseline justify-between gap-3 py-2',
                value === 0 && 'text-ink-muted',
              )}
            >
              <span className="text-sm group-hover:underline">{label}</span>
              <span className="tabular text-xl font-black">{value}</span>
            </Link>
          </li>
        ))}
      </ul>
      {note ? <p className="text-ink-muted pt-2 text-sm">{note}</p> : null}
    </div>
  )
}
