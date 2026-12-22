import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  END_REASON_LABELS,
  ORDER_STATUS_LABELS,
  SERVICE_EVENT_LABELS,
} from '@/domain/acquisition/service'
import { today } from '@/domain/commerce/dates'
import { amountInput, formatMoney } from '@/domain/commerce/money'
import { PaymentBadge, Pesos, ValidityBadge } from '@/features/acquisition/parts'
import { Choice, CommerceForm, Field, Panel } from '@/features/commerce/forms'
import { BackLink, Facts } from '@/features/commerce/parts'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { loadOrder, serviceableAssets, type ItemRow } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { teamFeatures } from '@/server/features'

export const metadata: Metadata = { title: 'Orden de servicio' }

const linkClasses = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4'

/** What production still needs before planning this machine (RFC-006.2 plans it). */
function pending(item: ItemRow): string[] {
  const missing: string[] = []
  if (!item.asset_id) missing.push('Vincularla con un activo del inventario')
  else {
    if (!item.asset_photos) missing.push('Fotos preliminares')
    if (item.asset_revision_status !== 'approved') missing.push('Ficha técnica revisada')
  }
  return missing
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/servicios/${id}`)
  if (!session) return null
  const [loaded, assets, features] = await Promise.all([
    loadOrder(session.db, id),
    serviceableAssets(session.db),
    teamFeatures(session.db),
  ])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { order: o, items, payments, prospect, proposal } = loaded
  const now = today()
  const writable = features.acquisition && o.status === 'active'
  const collected = o.collected ?? 0
  const balance = o.balance ?? o.amount
  const reversed = new Set(payments.map((p) => p.reverses_id).filter(Boolean))
  const started = items.some((i) => i.status !== 'waiting')

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/servicios">Servicios</BackLink>
        <h1 className="text-3xl break-words">{o.client_name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <PaymentBadge status={o.payment_status} />
          <span className="font-mono text-sm">{o.reference_code}</span>
          <span className="text-sm">{ORDER_STATUS_LABELS[o.status]}</span>
          {o.cancel_reason ? <span className="text-sm">: {o.cancel_reason}</span> : null}
        </p>
      </header>
      {features.acquisition ? null : (
        <p role="status" className="border-line border-l-4 pl-4 text-sm">
          La captación está cerrada: se puede consultar, pero no cambiar nada.
        </p>
      )}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex min-w-0 flex-col gap-10 lg:col-span-7">
          <section aria-labelledby="cobro" className="flex flex-col gap-3">
            <h2 id="cobro" className="text-xl">
              Cobro
            </h2>
            <dl className="grid gap-2 sm:grid-cols-3 sm:gap-3" data-testid="order-money">
              {(
                [
                  ['Contratado', o.amount],
                  ['Cobrado', collected],
                  ['Saldo', balance],
                ] as const
              ).map(([label, value]) => (
                <div
                  key={label}
                  className="bg-paper-raised flex items-baseline justify-between gap-3 p-3 sm:flex-col sm:justify-start sm:gap-1"
                >
                  <dt className="text-ink-muted text-sm">{label}</dt>
                  <dd className="text-lg font-bold">
                    <Pesos amount={value} currency={o.currency} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-ink-muted text-sm">
              Es el valor del servicio. No incluye comisiones ni el precio de las máquinas, que no
              son ingreso de TE LO VENDO YO.
            </p>
            {payments.length ? (
              <ol className="border-ink border-t-2" data-testid="payments">
                {payments.map((p) => (
                  <li key={p.id} className="border-line flex flex-col gap-1 border-b py-3 text-sm">
                    <p className="flex flex-wrap justify-between gap-x-3">
                      <strong>
                        <Pesos amount={p.amount} currency={p.currency} />
                      </strong>
                      <span>
                        {p.paid_on} · {p.method}
                        {p.reference ? ` · ${p.reference}` : ''}
                      </span>
                    </p>
                    {p.reverses_id ? <p className="text-danger">Reversión de un cobro</p> : null}
                    {reversed.has(p.id) ? <p className="text-ink-muted">Revertido</p> : null}
                    {p.note ? <p className="break-words whitespace-pre-line">{p.note}</p> : null}
                    {features.acquisition && !p.reverses_id && !reversed.has(p.id) ? (
                      <Panel title="Revertir este cobro">
                        <CommerceForm
                          action="acq-payment-reverse"
                          id={p.id}
                          submit="Revertir"
                          recover
                          confirm={`¿Revertir el cobro de ${formatMoney(p.amount, p.currency)}? Queda en la lista con su reversión.`}
                        >
                          <Field name="reason" label="Por qué" rows required maxLength={500} />
                        </CommerceForm>
                      </Panel>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-ink-muted">Todavía no hay cobros registrados.</p>
            )}
            {writable && balance > 0 ? (
              <Panel title="Registrar un cobro" open={collected === 0}>
                <CommerceForm action="acq-payment" id={id} submit="Registrar el cobro" recover>
                  <Field
                    name="amount"
                    label="Importe"
                    required
                    inputMode="numeric"
                    maxLength={20}
                    defaultValue={amountInput(balance, o.currency)}
                    hint={`En pesos enteros. Saldo: ${formatMoney(balance, o.currency)}.`}
                  />
                  <Field
                    name="date"
                    label="Fecha del pago"
                    type="date"
                    required
                    max={now}
                    defaultValue={now}
                  />
                  <Field
                    name="method"
                    label="Cómo pagó"
                    required
                    maxLength={60}
                    placeholder="Transferencia, consignación"
                  />
                  <Field
                    name="reference"
                    label="Referencia del pago"
                    optionalLabel="si la hay"
                    maxLength={120}
                    hint="El número del comprobante. No anotes datos de la cuenta."
                  />
                  <Field name="note" label="Nota" rows maxLength={500} />
                  <p className="text-ink-muted text-sm">
                    Es lo que declara el cliente o el comprobante: el sistema no verifica pagos.
                  </p>
                </CommerceForm>
              </Panel>
            ) : null}
          </section>

          <section aria-labelledby="maquinas" className="flex flex-col gap-4">
            <h2 id="maquinas" className="text-xl">
              Máquinas
            </h2>
            {o.payment_status !== 'paid' && o.status === 'active' ? (
              <p className="border-signal border-l-4 pl-4 text-sm">
                El servicio de cada máquina empieza cuando la orden está cobrada completa.
              </p>
            ) : null}
            <ol className="flex flex-col gap-4" data-testid="items">
              {items.map((item) => {
                const missing = pending(item)
                const ended = item.status === 'ended'
                return (
                  <li
                    key={item.id}
                    id={`maquina-${item.position}`}
                    className="bg-paper-raised flex scroll-mt-24 flex-col gap-2 p-4"
                    data-testid="item"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <h3 className="text-lg">
                        {item.position}. {item.description}
                      </h3>
                      <ValidityBadge validity={item.validity} days={item.days_left} />
                    </div>
                    <p className="text-sm">
                      Valor asignado <Pesos amount={item.allocated_amount} currency={o.currency} />
                      {item.starts_on && item.expires_on ? (
                        <>
                          {' '}
                          · del {item.starts_on} al {item.expires_on}{' '}
                          <span className="text-ink-muted">
                            (último día {lastDay(item.expires_on)})
                          </span>
                        </>
                      ) : null}
                    </p>
                    {item.asset_id ? (
                      <p className="text-sm">
                        <Link href={`/admin/inventario/${item.asset_id}`} className={linkClasses}>
                          <span className="mr-1 font-mono">{item.asset_reference}</span>
                          {item.asset_title}
                        </Link>
                      </p>
                    ) : null}
                    {ended && item.end_reason ? (
                      <p className="text-sm">
                        Terminó el {item.ended_on}: {END_REASON_LABELS[item.end_reason]}
                        {item.sale_id ? (
                          <>
                            {' · '}
                            <Link href={`/admin/ventas/${item.sale_id}`} className={linkClasses}>
                              Ver la venta
                            </Link>
                          </>
                        ) : null}
                        {item.end_note ? ` · ${item.end_note}` : ''}
                      </p>
                    ) : null}
                    {o.ready_for_planning && item.status === 'waiting' ? (
                      <p className="text-sm" data-testid="item-pending">
                        {missing.length
                          ? `Para producción falta: ${missing.join(', ').toLowerCase()}.`
                          : 'Lista para planificar.'}
                      </p>
                    ) : null}
                    {item.pending_sale_id && !ended ? (
                      <p className="text-sm font-semibold">
                        Hay una venta confirmada de este activo: cerrá el servicio.
                      </p>
                    ) : null}
                    {item.renewed_by_id ? (
                      <p className="text-ink-muted text-sm">Ya tiene una renovación contratada.</p>
                    ) : null}
                    {features.acquisition ? (
                      <ItemActions
                        item={item}
                        now={now}
                        assets={assets ?? []}
                        orderActive={o.status === 'active'}
                      />
                    ) : null}
                  </li>
                )
              })}
            </ol>
          </section>

          <section aria-labelledby="historial" className="flex flex-col gap-3">
            <h2 id="historial" className="text-xl">
              Historial
            </h2>
            <ol className="border-ink border-t-2" data-testid="history">
              {loaded.events.map((e) => (
                <li key={e.id} className="border-line flex flex-col gap-1 border-b py-3 text-sm">
                  <p className="font-semibold">{SERVICE_EVENT_LABELS[e.kind] ?? 'Otro cambio'}</p>
                  {e.body ? <p className="break-words whitespace-pre-line">{e.body}</p> : null}
                  <p className="text-ink-muted">
                    <time dateTime={e.occurred_at}>{dateTime.format(new Date(e.occurred_at))}</time>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside aria-label="Datos de la orden" className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          {o.ready_for_planning ? (
            <section
              aria-labelledby="planificar"
              className="border-success bg-success-bg flex flex-col gap-2 border-l-4 p-4"
              data-testid="ready-for-planning"
            >
              <h2 id="planificar" className="text-xl">
                Lista para planificar
              </h2>
              <p className="text-sm">
                Cobrada completa, con {o.waiting} {o.waiting === 1 ? 'máquina' : 'máquinas'} por
                iniciar. La agenda de producción todavía no está en el sistema: coordinala con el
                equipo.
              </p>
              <p className="text-sm">
                {prospect.location ? `Ubicación: ${prospect.location}. ` : 'Falta la ubicación. '}
                {prospect.do_not_contact
                  ? 'Pidió que no lo contacten.'
                  : `Contacto autorizado: ${prospect.contact_name ?? prospect.name}, ${prospect.phone_e164}.`}
              </p>
            </section>
          ) : null}
          <Facts
            rows={[
              [
                'Cliente',
                <Link key="c" href={`/admin/captacion/${o.prospect_id}`} className={linkClasses}>
                  {o.client_name} <span className="ml-1 font-mono">{o.prospect_reference}</span>
                </Link>,
              ],
              [
                'Propuesta',
                proposal ? (
                  <Link key="p" href={`/admin/propuestas/${proposal.id}`} className={linkClasses}>
                    <span className="font-mono">{proposal.reference_code}</span>
                  </Link>
                ) : (
                  '—'
                ),
              ],
              ['Contratada', o.contracted_on],
              ['Máquinas', String(o.machine_count)],
              ['Duración', `${o.duration_days} días por máquina`],
              ['Responsable', o.assigned_name ?? 'Sin responsable'],
            ]}
          />
          <p className="text-ink-muted text-sm">
            Las condiciones quedan copiadas en la orden al aceptarse: un cambio del catálogo no las
            modifica. No hay devolución automática del valor del servicio.
          </p>
          {writable && !started ? (
            <Panel title="Cancelar la orden">
              <CommerceForm
                action="acq-order-cancel"
                id={id}
                submit="Cancelar la orden"
                confirm="¿Cancelar la orden? Los cobros quedan registrados; si hay que devolver dinero, se decide aparte."
              >
                <Field name="reason" label="Por qué" rows required maxLength={500} />
              </CommerceForm>
            </Panel>
          ) : null}
        </aside>
      </div>
    </div>
  )
}

/** expires_on is the first day without service. */
function lastDay(expiresOn: string): string {
  const d = new Date(`${expiresOn}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

function ItemActions({
  item,
  now,
  assets,
  orderActive,
}: {
  item: ItemRow
  now: string
  assets: readonly { asset_id: string; reference_code: string; title: string }[]
  orderActive: boolean
}) {
  const ended = item.status === 'ended'
  const canRenew =
    item.status !== 'waiting' &&
    !item.renewed_by_id &&
    item.end_reason !== 'sold_tlv' &&
    item.end_reason !== 'sold_owner'
  const endOptions: (readonly [string, string])[] = [['', 'Elegí una opción']]
  if (item.pending_sale_id)
    endOptions.push(
      ['sold_tlv', END_REASON_LABELS.sold_tlv],
      ['sold_owner', END_REASON_LABELS.sold_owner],
    )
  if (item.validity === 'expired') endOptions.push(['expired', END_REASON_LABELS.expired])
  endOptions.push(['other', END_REASON_LABELS.other])
  const sale = item.pending_sale_id ? (
    <input type="hidden" name="sale" value={item.pending_sale_id} />
  ) : null
  return (
    <div className="flex flex-col">
      {!ended && orderActive ? (
        <Panel title="Identificación y activo">
          <CommerceForm action="acq-item" id={item.id} submit="Guardar">
            <Field
              name="description"
              label="Máquina"
              required
              maxLength={200}
              defaultValue={item.description}
            />
            <Field
              name="asset"
              label="Activo del inventario"
              optionalLabel="cuando exista"
              defaultValue={item.asset_id ?? ''}
              options={[
                ['', 'Sin vincular'],
                ...(item.asset_id && !assets.some((a) => a.asset_id === item.asset_id)
                  ? ([
                      [item.asset_id, `${item.asset_reference ?? ''} ${item.asset_title ?? ''}`],
                    ] as const)
                  : []),
                ...assets.map((a) => [a.asset_id, `${a.reference_code} · ${a.title}`] as const),
              ]}
              hint="Vincularla no publica nada ni cambia el activo."
            />
          </CommerceForm>
        </Panel>
      ) : null}
      {item.paid && orderActive && item.status === 'waiting' ? (
        <Panel title="Iniciar el servicio">
          <CommerceForm action="acq-item-start" id={item.id} submit="Guardar la fecha de inicio">
            <Field
              name="date"
              label="Fecha de inicio"
              type="date"
              required
              defaultValue={now}
              hint={`Los ${item.duration_days} días se cuentan desde esta fecha, hora de Colombia.`}
            />
          </CommerceForm>
        </Panel>
      ) : null}
      {item.status === 'active' ? (
        <Panel title="Corregir la fecha de inicio">
          <CommerceForm action="acq-item-start" id={item.id} submit="Corregir">
            <Field
              name="date"
              label="Fecha de inicio"
              type="date"
              required
              defaultValue={item.starts_on ?? now}
            />
            <Field name="reason" label="Por qué se corrige" rows required maxLength={500} />
          </CommerceForm>
        </Panel>
      ) : null}
      {item.status === 'active' ? (
        <Panel
          title="Terminar el servicio de esta máquina"
          open={item.validity === 'expired' || Boolean(item.pending_sale_id)}
        >
          <CommerceForm action="acq-item-end" id={item.id} submit="Terminar">
            <Choice
              name="reason"
              label="Cómo terminó"
              initial=""
              options={endOptions}
              cases={{ sold_tlv: sale, sold_owner: sale }}
              hint={
                item.pending_sale_id
                  ? 'La venta tiene que estar confirmada y con la atribución decidida.'
                  : 'Para cerrarla por venta, primero registrá la venta del activo.'
              }
            />
            <Field
              name="note"
              label="Detalle"
              rows
              maxLength={500}
              optionalLabel="obligatorio en «Otra situación»"
            />
            <p className="text-ink-muted text-sm">
              Las demás máquinas de la orden siguen como están.
            </p>
          </CommerceForm>
        </Panel>
      ) : null}
      {canRenew ? (
        <Panel title="Proponer una renovación">
          <p className="mb-3 text-sm">
            Se prepara una propuesta nueva para esta máquina, con el precio vigente del catálogo. No
            se cobra ni se renueva sola.
          </p>
          <CommerceForm action="acq-renewal" id={item.id} submit="Preparar la renovación" recover />
        </Panel>
      ) : null}
    </div>
  )
}
