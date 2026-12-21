import type { Metadata } from 'next'
import Link from 'next/link'
import { longDate } from '@/domain/commerce/dates'
import { ATTRIBUTION_LABELS, commissionSituation } from '@/domain/commerce/labels'
import { formatMoney } from '@/domain/commerce/money'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { listSales, SALES_PAGE_SIZE, type SalesView } from '@/server/commerce/queries'
import { ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'
import { Pagination } from '@/ui/Pagination'

export const metadata: Metadata = { title: 'Ventas' }

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/ventas')
  if (!session) return null
  const { estado, pagina } = await searchParams
  const view: SalesView = estado === 'anuladas' || estado === 'por-revisar' ? estado : 'confirmadas'
  const annulled = view === 'anuladas'
  const page = Math.min(Math.max(Math.trunc(Number(pagina)) || 1, 1), 1000)
  const result = await listSales(session.db, page, view)
  if (!result) return <LoadError />
  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-text flex-col items-start gap-2">
        <h1 className="font-poster text-3xl">Ventas</h1>
        <p className="text-ink-muted">
          {annulled
            ? 'Ventas que se registraron y después se anularon. No cuentan en los reportes.'
            : 'Tratos cerrados, con su precio final. Se confirman desde la oportunidad del comprador.'}
        </p>
        <nav aria-label="Ventas" className="flex flex-wrap gap-x-5">
          {(
            [
              ['confirmadas', 'Confirmadas'],
              ['por-revisar', 'Por atribuir'],
              ['anuladas', 'Anuladas'],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={key === 'confirmadas' ? '/admin/ventas' : `/admin/ventas?estado=${key}`}
              aria-current={view === key ? 'page' : undefined}
              className={cx(
                'inline-flex min-h-11 items-center text-sm underline underline-offset-4',
                view === key && 'decoration-signal font-bold decoration-4',
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
      {result.rows.length ? (
        <ul className="border-ink flex flex-col border-t-2" data-testid="sales">
          {result.rows.map((sale) => (
            <li
              key={sale.id}
              className="border-line hover:bg-paper-raised relative grid gap-1 border-b py-4 md:grid-cols-12 md:gap-4"
            >
              <div className="md:col-span-6">
                <Link
                  href={`/admin/ventas/${sale.id}`}
                  className="text-lg font-bold underline underline-offset-4 after:absolute after:inset-0"
                >
                  {sale.asset_title}
                </Link>
                <p className="text-ink-muted text-sm">
                  <span className="font-mono">{sale.reference_code}</span> ·{' '}
                  {sale.buyer_name ?? 'Venta del propietario'} ·{' '}
                  {sale.closed_on ? longDate(sale.closed_on) : ''}
                </p>
              </div>
              <p className="tabular text-xl font-black md:col-span-3">
                {sale.final_price !== null && sale.currency
                  ? formatMoney(sale.final_price, sale.currency)
                  : 'Sin precio'}
              </p>
              <p className="text-sm md:col-span-3">
                {sale.commission_status && sale.commission_amount !== null
                  ? `Comisión: ${commissionSituation(
                      sale.commission_status,
                      sale.commission_amount,
                      sale.commission_collected ?? 0,
                    ).toLowerCase()}`
                  : annulled
                    ? ''
                    : sale.attribution === 'tlv'
                      ? 'Falta registrar la comisión'
                      : ATTRIBUTION_LABELS[sale.attribution ?? 'pending']}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={2}
          title={
            annulled
              ? 'No hay ventas anuladas'
              : view === 'por-revisar'
                ? 'No hay ventas por atribuir'
                : 'Todavía no hay ventas registradas'
          }
          description={
            annulled
              ? 'Si una venta se cae después de registrarla, queda acá con su motivo.'
              : 'Cuando cierres un trato, confirmalo desde la oportunidad: queda acá con su precio final.'
          }
          action={
            annulled ? null : (
              <ButtonLink href="/admin/oportunidades" variant="secondary">
                Ver las oportunidades
              </ButtonLink>
            )
          }
        />
      )}
      <Pagination
        page={page}
        pages={Math.ceil(result.total / SALES_PAGE_SIZE)}
        href={(n) => `/admin/ventas?${view === 'confirmadas' ? '' : `estado=${view}&`}pagina=${n}`}
      />
    </div>
  )
}
