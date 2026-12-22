import type { Metadata } from 'next'
import { parsePeriod } from '@/domain/commerce/dates'
import { LOST_REASON_LABELS, OPEN_STAGES, STAGE_LABELS } from '@/domain/commerce/labels'
import { change, hoursLabel, ratio } from '@/domain/commerce/report'
import { Figure } from '@/features/commerce/figures'
import { MoneyLines } from '@/features/commerce/parts'
import { PeriodFilter } from '@/features/commerce/PeriodFilter'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { commercialReport } from '@/server/commerce/queries'
import { acquisitionReport } from '@/server/acquisition/queries'
import { AcquisitionReportSection } from '@/features/acquisition/ReportSection'

export const metadata: Metadata = { title: 'Reportes' }

const grid = 'border-ink grid grid-cols-1 gap-x-6 border-t-2 sm:grid-cols-2 lg:grid-cols-4'

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/reportes')
  if (!session) return null
  const period = parsePeriod(await searchParams)
  const [report, before, acquisition] = await Promise.all([
    commercialReport(session.db, period, period.tipo),
    commercialReport(session.db, period.previous, period.tipo),
    acquisitionReport(session.db, period),
  ])
  const days = Math.round((Date.parse(period.to) - Date.parse(period.from)) / 86_400_000) + 1
  if (!report || !before) return <LoadError />
  const { inquiries, opportunities, sales, commissions } = report
  const lost = opportunities.lost_reasons.reduce((sum, r) => sum + r.count, 0)
  return (
    <div className="flex flex-col gap-10">
      <div className="flex max-w-text flex-col gap-2">
        <h1 className="font-poster text-3xl">Reportes</h1>
        <p className="text-ink-muted">
          Sale de lo que el equipo registró. Pesos y dólares van por separado: no se suman ni se
          convierten.
        </p>
      </div>
      <PeriodFilter period={period} />

      <section aria-labelledby="r-consultas" className="flex flex-col gap-3">
        <h2 id="r-consultas" className="text-2xl">
          Consultas
        </h2>
        <dl className={grid} data-testid="report-inquiries">
          <Figure
            label="Recibidas"
            value={inquiries.total}
            note={
              change(inquiries.total, before.inquiries.total) ?? 'Del formulario de publicaciones.'
            }
          />
          <Figure
            label="Por tipo de activo"
            value={`${inquiries.machinery} / ${inquiries.vehicle}`}
            note="Maquinaria / carros y camionetas."
          />
          <Figure
            label="Con contacto registrado"
            value={ratio(inquiries.contacted, inquiries.total)}
            note="De las recibidas en el período, cuántas ya se hablaron."
          />
          <Figure
            label="Tiempo hasta el contacto"
            value={hoursLabel(inquiries.median_hours_to_contact)}
            note="Mediana de las ya contactadas: la mitad tardó menos."
          />
        </dl>
      </section>

      <section aria-labelledby="r-oportunidades" className="flex flex-col gap-3">
        <h2 id="r-oportunidades" className="text-2xl">
          Oportunidades
        </h2>
        <dl className={grid} data-testid="report-opportunities">
          <Figure
            label="Abiertas en el período"
            value={opportunities.opened}
            note={change(opportunities.opened, before.opportunities.opened)}
          />
          <Figure
            label="De consulta a oportunidad"
            value={ratio(inquiries.with_opportunity, inquiries.total)}
            note="Consultas recibidas que hoy tienen oportunidad."
          />
          <Figure
            label="De oportunidad a venta"
            value={ratio(opportunities.opened_won, opportunities.opened)}
            note="De las abiertas en el período, las que ya se ganaron. Puede subir después."
          />
        </dl>
        <div className="grid gap-8 pt-4 lg:grid-cols-2">
          <Bars
            title="Etapa actual"
            note="Todas las que hoy siguen abiertas, sin importar el período."
            rows={OPEN_STAGES.map((s) => [STAGE_LABELS[s], opportunities.now[s] ?? 0] as const)}
          />
          {lost ? (
            <Bars
              title="Por qué se perdieron"
              note={`${lost} en el período.`}
              rows={opportunities.lost_reasons.map(
                (r) => [LOST_REASON_LABELS[r.reason], r.count] as const,
              )}
            />
          ) : (
            <section className="flex flex-col gap-2">
              <h3 className="text-lg">Por qué se perdieron</h3>
              <p className="text-ink-muted">Ninguna se perdió en el período.</p>
            </section>
          )}
        </div>
      </section>

      <section aria-labelledby="r-ventas" className="flex flex-col gap-3">
        <h2 id="r-ventas" className="text-2xl">
          Ventas
        </h2>
        <dl className={grid} data-testid="report-sales">
          <Figure
            label="Del equipo"
            value={sales.total}
            note={change(sales.total, before.sales.total) ?? 'Por fecha de cierre, sin anuladas.'}
          />
          <Figure
            label="Importe vendido"
            value={<MoneyLines lines={sales.by_currency} />}
            note="Precios finales de esas ventas. Es el valor de las máquinas, no un ingreso propio."
          />
          <Figure
            label="Por el propietario"
            value={sales.by_owner}
            note={
              sales.to_review
                ? `Sin comisión. Además, ${sales.to_review} por atribuir.`
                : 'Sin comisión. Se cuentan aparte.'
            }
          />
          <Figure
            label="Días hasta vender"
            value={
              sales.median_days_to_sale === null
                ? 'Sin datos'
                : `${Math.round(sales.median_days_to_sale)}`
            }
            note={`Mediana desde la primera publicación. ${sales.published_before} de ${sales.total} con ese dato.`}
          />
        </dl>
      </section>

      <section aria-labelledby="r-comisiones" className="flex flex-col gap-3">
        <h2 id="r-comisiones" className="text-2xl">
          Comisiones
        </h2>
        <dl className={grid} data-testid="report-commissions">
          <Figure
            label="Acordadas"
            value={<MoneyLines lines={commissions.agreed} />}
            note="Registradas en el período. No incluye estimaciones."
          />
          <Figure
            label="Confirmadas para cobrar"
            value={<MoneyLines lines={commissions.confirmed} />}
            note="Pasaron a corresponder en el período."
          />
          <Figure
            label="Cobradas"
            value={<MoneyLines lines={commissions.collected} />}
            note="Dinero recibido en el período, menos lo revertido."
          />
          <Figure
            label="Falta cobrar hoy"
            value={<MoneyLines lines={commissions.pending_now} />}
            note="Saldo de todas las confirmadas, sin importar el período."
          />
        </dl>
      </section>
      {acquisition ? (
        <AcquisitionReportSection report={acquisition} days={days} />
      ) : (
        <p className="text-sm">No se pudo leer el informe de captación y servicios.</p>
      )}
    </div>
  )
}

/** Horizontal bars with their figure written: the drawing only helps to compare. */
function Bars({
  title,
  note,
  rows,
}: {
  title: string
  note: string
  rows: readonly (readonly [string, number])[]
}) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-lg">{title}</h3>
      <p className="text-ink-muted text-sm">{note}</p>
      <ul className="flex flex-col gap-2 pt-1">
        {rows.map(([label, n]) => (
          <li key={label} className="grid grid-cols-5 items-center gap-3 text-sm">
            <span className="col-span-2">{label}</span>
            <span className="col-span-3 flex items-center gap-2">
              {/* Native <progress>: no inline style attribute, so it stays compatible with the CSP. */}
              <progress
                aria-hidden="true"
                max={max}
                value={n}
                className="bg-paper-sunken [&::-webkit-progress-bar]:bg-paper-sunken [&::-webkit-progress-value]:bg-ink [&::-moz-progress-bar]:bg-ink h-3 min-w-0 flex-1 appearance-none border-0"
              />
              <span className="tabular min-w-6 text-right font-bold">{n}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
