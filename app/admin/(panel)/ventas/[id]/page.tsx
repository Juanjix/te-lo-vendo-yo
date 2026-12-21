import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { longDate, today } from '@/domain/commerce/dates'
import {
  activityLabel,
  ATTRIBUTION_LABELS,
  commissionSituation,
  SOURCE_LABELS,
} from '@/domain/commerce/labels'
import { amountInput, formatMoney, formatRate } from '@/domain/commerce/money'
import { Choice, CommerceForm, CommerceNotice, Field, Panel } from '@/features/commerce/forms'
import { BackLink, Facts, MoneyFields } from '@/features/commerce/parts'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { loadSale } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Venta' }

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/ventas/${id}`)
  if (!session) return null
  const [loaded, features] = await Promise.all([loadSale(session.db, id), teamFeatures(session.db)])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { sale, corrections, commissions, attributions, evidence, inquiries, terms } = loaded
  const attribution = sale.attribution ?? 'pending'
  const known = sale.final_price !== null
  const now = today()
  const confirmed = sale.status === 'confirmed'
  const price = sale.final_price ?? 0
  const currency = sale.currency ?? 'COP'
  const current = commissions.find((c) => c.status !== 'void')
  const void_ = commissions.filter((c) => c.status === 'void')
  const collected = sale.commission_collected ?? 0
  const payments = [...(current?.commission_payments ?? [])].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )
  const reversed = new Set(payments.map((p) => p.reverses_id))

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/ventas">Ventas</BackLink>
        <h1 className="text-3xl break-words">{sale.asset_title}</h1>
        <p className="flex flex-wrap items-center gap-x-3">
          <span
            data-testid="sale-status"
            className={
              confirmed
                ? 'bg-success-bg text-success px-1.5 py-0.5 text-sm font-semibold'
                : 'bg-paper-sunken text-ink-muted px-1.5 py-0.5 text-sm font-semibold'
            }
          >
            {confirmed ? 'Confirmada' : 'Anulada'}
          </span>
          <span className="text-ink-muted font-mono text-sm">{sale.reference_code}</span>
        </p>
        <p className="tabular text-3xl font-black" data-testid="final-price">
          {known ? formatMoney(price, currency) : 'Sin precio informado'}
        </p>
        {!confirmed ? (
          <p className="border-danger border-l-4 pl-4 text-sm font-semibold">
            {sale.annulled_at ? `Se anuló el ${dateTime.format(new Date(sale.annulled_at))}. ` : ''}
            {sale.annulment_reason}
          </p>
        ) : null}
      </header>
      <CommerceNotice>
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="flex min-w-0 flex-col gap-10 lg:col-span-7">
            <section
              aria-labelledby="atribucion"
              className="flex flex-col gap-3"
              data-testid="attribution"
            >
              <h2 id="atribucion" className="text-2xl">
                Quién trajo al comprador
              </h2>
              <p
                data-testid="attribution-status"
                className={
                  attribution === 'pending'
                    ? 'bg-signal text-on-signal self-start px-1.5 py-0.5 font-semibold'
                    : 'font-semibold'
                }
              >
                {ATTRIBUTION_LABELS[attribution]}
              </p>
              {sale.opportunity_id ? (
                <>
                  <h3 className="text-base">Lo que quedó registrado con esta persona</h3>
                  <ol className="border-line border-t text-sm" data-testid="evidence">
                    {inquiries.map((lead) => (
                      <li key={lead.id} className="border-line border-b py-2">
                        Consulta {lead.reference_code}, {dateTime.format(new Date(lead.created_at))}
                      </li>
                    ))}
                    {evidence.map((e) => (
                      <li key={e.id} className="border-line border-b py-2">
                        {activityLabel(e.kind, e.detail)},{' '}
                        {dateTime.format(new Date(e.occurred_at))}
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="text-sm">
                  La registró el equipo como venta del propietario.
                  {attribution === 'pending'
                    ? ' Había interesados atendidos por el equipo: revisá si la compró uno de ellos.'
                    : ''}{' '}
                  <TextLink href={`/admin/inventario/${sale.asset_id}`}>
                    Ver los interesados
                  </TextLink>
                </p>
              )}
              {attributions.length ? (
                <ul className="text-ink-muted flex flex-col gap-1 text-sm">
                  {attributions.map((a) => (
                    <li key={a.id}>
                      {ATTRIBUTION_LABELS[a.attribution]}: {a.reason} (
                      {dateTime.format(new Date(a.decided_at))})
                    </li>
                  ))}
                </ul>
              ) : null}
              {confirmed && !current ? (
                <Panel
                  title={
                    attribution === 'pending' ? 'Decidir la atribución' : 'Cambiar la atribución'
                  }
                  open={attribution === 'pending'}
                >
                  <CommerceForm action="attribute" id={id} submit="Guardar la atribución">
                    <p className="text-sm">
                      El registro ayuda a decidir, pero no decide. Si hay dudas con el propietario,
                      dejala por revisar.
                    </p>
                    <Field
                      name="attribution"
                      label="Quién lo trajo"
                      required
                      options={[
                        ['', 'Elegí una opción'],
                        ...(sale.opportunity_id
                          ? ([['tlv', 'Lo captó, atendió o presentó TE LO VENDO YO']] as const)
                          : []),
                        ['owner', 'Era comprador del propietario'],
                        ...(attribution === 'pending'
                          ? []
                          : ([['pending', 'Volver a dejarla por revisar']] as const)),
                      ]}
                    />
                    <Field name="reason" label="Por qué" rows required maxLength={500} />
                  </CommerceForm>
                </Panel>
              ) : null}
            </section>

            <section
              aria-labelledby="comision"
              className="flex flex-col gap-3"
              data-testid="commission"
            >
              <h2 id="comision" className="text-2xl">
                Comisión
              </h2>
              {current ? (
                <>
                  <div className="bg-paper-raised flex flex-col gap-2 p-5">
                    <p className="font-semibold" data-testid="commission-status">
                      {commissionSituation(current.status, current.amount, collected)}
                    </p>
                    <p className="tabular text-2xl font-black">
                      {formatMoney(current.amount, current.currency)}
                    </p>
                    <p className="text-sm">
                      {current.method === 'percentage' && current.rate_bp && current.base_amount
                        ? `${formatRate(current.rate_bp)} sobre ${formatMoney(current.base_amount, current.currency)}`
                        : current.method === 'fixed'
                          ? 'Importe fijo acordado'
                          : 'Importe cargado a mano'}
                    </p>
                    <p className="text-ink-muted text-sm">
                      De dónde sale: {current.terms_source}. Registrada el{' '}
                      {longDate(current.set_on)}.
                    </p>
                    {current.base_label === 'final_price' && current.base_amount !== price ? (
                      <p className="border-danger border-l-4 pl-3 text-sm font-semibold">
                        El precio se corrigió después: la comisión sigue calculada sobre el
                        anterior. Si corresponde, anulala y registrala de nuevo.
                      </p>
                    ) : null}
                    {current.note ? (
                      <p className="text-sm whitespace-pre-line">{current.note}</p>
                    ) : null}
                    {current.status === 'confirmed' ? (
                      <dl className="border-line mt-2 grid grid-cols-2 gap-4 border-t pt-3">
                        <div>
                          <dt className="text-ink-muted text-sm">Cobrado</dt>
                          <dd className="tabular font-black" data-testid="collected">
                            {formatMoney(collected, current.currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-ink-muted text-sm">Falta cobrar</dt>
                          <dd className="tabular font-black" data-testid="outstanding">
                            {formatMoney(current.amount - collected, current.currency)}
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                  {current.status === 'estimated' ? (
                    <>
                      <p className="text-ink-muted text-sm">
                        Es una estimación: no cuenta como acordada ni como por cobrar. Cuando la
                        acuerden, registrá la definitiva: reemplaza a esta.
                      </p>
                      {features.commissions && confirmed ? (
                        <Panel title="Registrar la comisión acordada">
                          <CommissionForm
                            sale={id}
                            price={price}
                            currency={currency}
                            terms={terms}
                          />
                        </Panel>
                      ) : null}
                    </>
                  ) : null}
                  {features.commissions && current.status === 'agreed' ? (
                    <CommerceForm
                      action="confirm-commission"
                      id={current.id}
                      submit="Confirmar que ya corresponde cobrarla"
                      variant="primary"
                      confirm="Queda como pendiente de cobro. ¿Ya se cumplió lo acordado con el propietario?"
                    />
                  ) : null}
                  {features.commissions &&
                  current.status === 'confirmed' &&
                  collected < current.amount ? (
                    <Panel title="Registrar un cobro">
                      <CommerceForm
                        action="payment"
                        id={current.id}
                        values={{ currency: current.currency }}
                        submit="Registrar el cobro"
                        variant="primary"
                      >
                        <Field
                          name="amount"
                          label={`Importe recibido, en ${current.currency}`}
                          required
                          inputMode="decimal"
                          maxLength={20}
                        />
                        <Field
                          name="date"
                          label="Fecha en que entró"
                          type="date"
                          required
                          max={now}
                          defaultValue={now}
                        />
                        <Field
                          name="reference"
                          label="Cómo identificarlo"
                          required
                          maxLength={120}
                          hint="Por ejemplo, el número de recibo. Sin datos de cuentas bancarias."
                        />
                      </CommerceForm>
                    </Panel>
                  ) : null}
                  {payments.length ? (
                    <section aria-labelledby="cobros" className="flex flex-col gap-2 pt-4">
                      <h3 id="cobros" className="text-lg">
                        Movimientos
                      </h3>
                      <ul
                        className="border-line flex flex-col border-t text-sm"
                        data-testid="payments"
                      >
                        {payments.map((p) => (
                          <li key={p.id} className="border-line flex flex-col gap-1 border-b py-3">
                            <p className="flex flex-wrap justify-between gap-x-3">
                              <span>
                                {p.reverses_id
                                  ? 'Cobro revertido'
                                  : reversed.has(p.id)
                                    ? 'Cobro (después se revirtió)'
                                    : 'Cobro'}{' '}
                                del {longDate(p.paid_on)}
                              </span>
                              <strong className="tabular">
                                {p.amount < 0 ? '− ' : ''}
                                {formatMoney(Math.abs(p.amount), current.currency)}
                              </strong>
                            </p>
                            <p className="text-ink-muted break-words">{p.reference}</p>
                            {features.commissions && !p.reverses_id && !reversed.has(p.id) ? (
                              <Panel title="Revertir este cobro">
                                <CommerceForm
                                  action="reverse-payment"
                                  id={p.id}
                                  submit="Revertir el cobro"
                                >
                                  <Field name="reason" label="Motivo" required maxLength={120} />
                                </CommerceForm>
                              </Panel>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                  {features.commissions && collected === 0 ? (
                    <Panel title="Anular la comisión">
                      <CommerceForm
                        action="void-commission"
                        id={current.id}
                        submit="Anular la comisión"
                      >
                        <Field name="reason" label="Motivo" rows required maxLength={500} />
                      </CommerceForm>
                    </Panel>
                  ) : null}
                </>
              ) : !confirmed ? (
                <p className="text-ink-muted">La venta está anulada.</p>
              ) : attribution === 'owner' ? (
                <p data-testid="no-commission">
                  No corresponde comisión: el comprador era del propietario.
                </p>
              ) : attribution === 'pending' ? (
                <p className="text-ink-muted" data-testid="attribution-first">
                  Primero decidí quién trajo al comprador.
                </p>
              ) : features.commissions ? (
                <>
                  <p className="text-ink-muted">
                    Todavía no está registrada. Revisá la condición antes de guardarla.
                  </p>
                  <Panel title="Registrar la comisión">
                    <CommissionForm sale={id} price={price} currency={currency} terms={terms} />
                  </Panel>
                </>
              ) : (
                <p className="text-ink-muted" data-testid="commissions-closed">
                  El registro de comisiones está deshabilitado hasta que se confirmen las
                  condiciones comerciales.
                </p>
              )}
              {void_.length ? (
                <ul className="text-ink-muted flex flex-col gap-1 text-sm">
                  {void_.map((c) => (
                    <li key={c.id}>
                      {c.void_reason === 'replaced' ? 'Reemplazada' : 'Anulada'}:{' '}
                      {formatMoney(c.amount, c.currency)}
                      {c.void_reason === 'replaced' ? '' : `. ${c.void_reason}`}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            {corrections.length ? (
              <section aria-labelledby="correcciones" className="flex flex-col gap-3">
                <h2 id="correcciones" className="text-xl">
                  Correcciones
                </h2>
                <ul className="border-ink border-t-2 text-sm" data-testid="corrections">
                  {corrections.map((c) => (
                    <li key={c.id} className="border-line flex flex-col gap-1 border-b py-3">
                      <p>
                        Antes decía{' '}
                        {c.previous_price !== null && c.previous_currency
                          ? formatMoney(c.previous_price, c.previous_currency)
                          : 'sin precio'}
                        , cerrada el {longDate(c.previous_closed_on)}.
                      </p>
                      <p>{c.reason}</p>
                      <p className="text-ink-muted">{dateTime.format(new Date(c.corrected_at))}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
          <aside
            aria-label="Datos y correcciones"
            className="flex min-w-0 flex-col gap-8 lg:col-span-5"
          >
            <section aria-labelledby="operacion" className="flex flex-col gap-3">
              <h2 id="operacion" className="text-xl">
                La operación
              </h2>
              <Facts
                rows={[
                  [
                    'Comprador',
                    sale.opportunity_id ? (
                      <TextLink key="o" href={`/admin/oportunidades/${sale.opportunity_id}`}>
                        {sale.buyer_name}
                      </TextLink>
                    ) : sale.attribution === 'owner' ? (
                      'Lo trajo el propietario'
                    ) : (
                      'Sin interesado vinculado'
                    ),
                  ],
                  [
                    'Activo',
                    <TextLink key="a" href={`/admin/inventario/${sale.asset_id}`}>
                      {sale.asset_reference}
                    </TextLink>,
                  ],
                  ['Fecha del cierre', sale.closed_on ? longDate(sale.closed_on) : ''],
                  ['Autorización', sale.agreement_reference ?? 'Ninguna vigente ese día'],
                  ...(sale.source ? ([['Cómo llegó', SOURCE_LABELS[sale.source]]] as const) : []),
                  ['Responsable', sale.responsible_name ?? 'Sin responsable'],
                  ['Notas', sale.notes || 'Sin notas'],
                ]}
              />
              <p className="text-ink-muted text-sm">
                Es un registro comercial interno: no reemplaza la factura ni el contrato.
              </p>
            </section>
            {confirmed ? (
              <section aria-label="Cambios">
                <Panel title="Corregir los datos">
                  <CommerceForm action="correct-sale" id={id} submit="Guardar la corrección">
                    <MoneyFields
                      name="amount"
                      label="Precio final"
                      required={Boolean(sale.opportunity_id)}
                      defaultValue={known ? amountInput(price, currency) : undefined}
                      defaultCurrency={currency}
                    />
                    <Field
                      name="date"
                      label="Fecha del cierre"
                      type="date"
                      required
                      max={now}
                      defaultValue={sale.closed_on ?? now}
                    />
                    <Field
                      name="note"
                      label="Notas"
                      rows
                      maxLength={1000}
                      defaultValue={sale.notes ?? ''}
                    />
                    <Field
                      name="reason"
                      label="Motivo de la corrección"
                      rows
                      required
                      maxLength={500}
                    />
                  </CommerceForm>
                </Panel>
                <Panel title="Anular la venta">
                  <CommerceForm
                    action="annul-sale"
                    id={id}
                    submit="Anular la venta"
                    confirm="El activo queda disponible y sin publicar, y la oportunidad vuelve a negociación. ¿Anulamos la venta?"
                  >
                    <p className="text-sm">
                      Para cuando el trato se cayó. La venta no se borra: queda como anulada.
                    </p>
                    <Field name="reason" label="Motivo" rows required maxLength={500} />
                  </CommerceForm>
                </Panel>
              </section>
            ) : null}
          </aside>
        </div>
      </CommerceNotice>
    </div>
  )
}

function CommissionForm({
  sale,
  price,
  currency,
  terms,
}: {
  sale: string
  price: number
  currency: string
  terms: { rate_bp: number; source: string } | null
}) {
  return (
    <CommerceForm action="commission" id={sale} submit="Registrar la comisión" variant="primary">
      <Field
        name="status"
        label="Qué tan firme es"
        required
        options={[
          ['agreed', 'Acordada con el propietario'],
          ['estimated', 'Una estimación mía'],
        ]}
      />
      <Choice
        name="method"
        label="Cómo se calcula"
        initial={terms ? 'standard' : ''}
        options={[
          terms
            ? ([
                'standard',
                `${formatRate(terms.rate_bp)} del precio final (condición vigente)`,
              ] as const)
            : (['', 'Elegí una opción'] as const),
          ['percentage', 'Excepción: otro porcentaje o base'],
          ['fixed', 'Excepción: un importe fijo'],
          ['manual', 'Excepción: otro acuerdo'],
        ]}
        cases={{
          standard: (
            <>
              <input type="hidden" name="currency" value={currency} />
              <input
                type="hidden"
                name="rate"
                value={terms ? formatRate(terms.rate_bp).replace('%', '') : ''}
              />
              <p className="text-sm">
                Se calcula sobre el precio real de cierre, {formatMoney(price, currency)}, no sobre
                el publicado. Es aparte del servicio profesional.
              </p>
            </>
          ),
          percentage: (
            <>
              <input type="hidden" name="currency" value={currency} />
              <Field name="rate" label="Porcentaje" required inputMode="decimal" maxLength={7} />
              <Field
                name="base"
                label={`Se calcula sobre, en ${currency}`}
                required
                inputMode="decimal"
                maxLength={20}
                defaultValue={amountInput(price, currency)}
                hint="Viene el precio final de la venta. Cambialo si acordaron otra base."
              />
            </>
          ),
          fixed: <MoneyFields name="amount" label="Importe" defaultCurrency={currency} />,
          manual: <MoneyFields name="amount" label="Importe" defaultCurrency={currency} />,
        }}
      />
      <Field
        name="terms_source"
        label="De dónde sale la condición"
        required
        maxLength={200}
        defaultValue={terms?.source}
        hint="Por ejemplo, la autorización firmada o un acuerdo posterior."
      />
      <Field
        name="note"
        label="Nota"
        rows
        maxLength={1000}
        hint="Obligatoria si es una excepción: explicá por qué."
      />
    </CommerceForm>
  )
}
