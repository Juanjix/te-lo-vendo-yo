import { PROSPECT_LOST_REASON_LABELS, PROSPECT_SOURCE_LABELS } from '@/domain/acquisition/labels'
import {
  averagePerClient,
  daysLabel,
  targetProgress,
  type AcquisitionReport,
} from '@/domain/acquisition/report'
import { END_REASON_LABELS } from '@/domain/acquisition/service'
import { ratio } from '@/domain/commerce/report'
import { Figure } from '@/features/commerce/figures'
import { MoneyLines } from '@/features/commerce/parts'
import { Pesos } from './parts'

const grid = 'border-ink grid grid-cols-1 gap-x-6 border-t-2 sm:grid-cols-2 lg:grid-cols-4'

/**
 * Owner acquisition and the professional service. Service income is in pesos and is shown apart from
 * commissions; the price of the machines sold is never income and does not appear here.
 */
export function AcquisitionReportSection({
  report,
  days,
}: {
  report: AcquisitionReport
  days: number
}) {
  const { acquisition: a, proposals: p, services: s, income: i } = report
  const target = targetProgress(s.machines, report.target?.monthly_machines ?? null, days)
  const average = averagePerClient(i.contracted, s.clients)
  const ended = Object.entries(s.ended) as [keyof typeof END_REASON_LABELS, number][]
  return (
    <>
      <section aria-labelledby="r-captacion" className="flex flex-col gap-3">
        <h2 id="r-captacion" className="text-2xl">
          Captación de propietarios
        </h2>
        <dl className={grid} data-testid="report-acquisition">
          <Figure label="Anotados en el período" value={a.created} note="Propietarios nuevos." />
          <Figure
            label="Contrataron"
            value={ratio(a.created_contracted, a.created)}
            note="De los anotados en el período, cuántos ya contrataron."
          />
          <Figure
            label="Propuestas aceptadas"
            value={ratio(p.sent_accepted, p.sent)}
            note={`De las enviadas en el período. Esperan respuesta: ${p.open}.`}
          />
          <Figure
            label="Tiempo hasta contratar"
            value={daysLabel(a.median_days_to_contract)}
            note="Mediana desde que se anotó al propietario."
          />
        </dl>
        {a.by_source.length ? (
          <table className="w-full max-w-2xl text-sm" data-testid="report-sources">
            <caption className="mb-2 text-left font-bold">Por canal</caption>
            <thead>
              <tr className="border-ink border-b-2 text-left">
                <th scope="col" className="py-2">
                  Canal
                </th>
                <th scope="col" className="py-2 text-right">
                  Anotados
                </th>
                <th scope="col" className="py-2 text-right">
                  Contrataron
                </th>
              </tr>
            </thead>
            <tbody>
              {a.by_source.map((row) => (
                <tr key={row.source} className="border-line border-b">
                  <td className="py-2">{PROSPECT_SOURCE_LABELS[row.source]}</td>
                  <td className="tabular py-2 text-right">{row.created}</td>
                  <td className="tabular py-2 text-right">{row.contracted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        {a.lost_reasons.length ? (
          <p className="text-sm">
            Perdidos en el período:{' '}
            {a.lost_reasons
              .map((r) => `${PROSPECT_LOST_REASON_LABELS[r.reason]} (${r.count})`)
              .join(', ')}
            .
          </p>
        ) : null}
      </section>

      <section aria-labelledby="r-servicios" className="flex flex-col gap-3">
        <h2 id="r-servicios" className="text-2xl">
          Servicio profesional
        </h2>
        <dl className={grid} data-testid="report-services">
          <Figure
            label="Máquinas contratadas"
            value={s.machines}
            note={`En ${s.orders} ${s.orders === 1 ? 'orden' : 'órdenes'} de ${s.clients} ${s.clients === 1 ? 'cliente' : 'clientes'}. No son producciones hechas.`}
          />
          <Figure
            label="Vigentes hoy"
            value={s.in_force}
            note={`Por vencer: ${s.expiring}. Vencidas sin cerrar: ${s.expired}. Por iniciar: ${s.waiting}.`}
          />
          <Figure
            label="Órdenes por cobrar hoy"
            value={s.unpaid + s.partial}
            note={`Sin cobrar: ${s.unpaid}. Con cobro parcial: ${s.partial}.`}
          />
          <Figure
            label="Tiempo hasta cobrar"
            value={daysLabel(s.median_days_to_collect)}
            note="Mediana desde la contratación hasta el cobro completo."
          />
        </dl>
        {target ? (
          <p className="border-line border-l-4 pl-4 text-sm" data-testid="report-target">
            Meta mensual de producción: {target.target} máquinas (sujeta a la logística). En el
            período se contrataron {target.machines}. Es una meta, no un resultado: las producciones
            hechas todavía no se registran.
          </p>
        ) : report.target?.monthly_machines ? (
          <p className="text-ink-muted text-sm">
            La meta mensual ({report.target.monthly_machines} máquinas) se compara solo con un
            período de un mes.
          </p>
        ) : null}
        {ended.length ? (
          <p className="text-sm">
            Terminados en el período:{' '}
            {ended.map(([reason, n]) => `${END_REASON_LABELS[reason]} (${n})`).join(', ')}.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="r-ingresos" className="flex flex-col gap-3">
        <h2 id="r-ingresos" className="text-2xl">
          Ingresos propios
        </h2>
        <p className="text-ink-muted max-w-text text-sm">
          El servicio y las comisiones van por separado. El precio de las máquinas vendidas no es
          ingreso de TE LO VENDO YO y no se suma.
        </p>
        <dl className={grid} data-testid="report-income">
          <Figure
            label="Servicio contratado"
            value={<Pesos amount={i.contracted} />}
            note={
              average !== null ? (
                <>
                  Promedio por cliente: <Pesos amount={average} />
                </>
              ) : null
            }
          />
          <Figure
            label="Servicio cobrado"
            value={<Pesos amount={i.collected} />}
            note="Pagos registrados en el período, menos reversiones."
          />
          <Figure
            label="Servicio por cobrar hoy"
            value={<Pesos amount={i.pending_now} />}
            note="Saldo de las órdenes vigentes."
          />
          <Figure
            label="Comisiones"
            value={<MoneyLines lines={i.commissions_confirmed} empty="Ninguna" />}
            note={
              <>
                Confirmadas en el período. Cobradas:{' '}
                <MoneyLines lines={i.commissions_collected} empty="ninguna" />
              </>
            }
          />
        </dl>
      </section>
    </>
  )
}
