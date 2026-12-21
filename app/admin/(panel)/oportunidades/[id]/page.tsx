import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { addDays, longDate, today } from '@/domain/commerce/dates'
import {
  activityBody,
  activityLabel,
  FOLLOW_UP_KIND_LABELS,
  isOpenStage,
  LOST_REASON_LABELS,
  MANUAL_LOST_REASONS,
  OFFER_NEXT,
  OFFER_SIDE_LABELS,
  OFFER_STATUS_LABELS,
  QUALIFICATION_LABELS,
  RESERVATION_STATUS_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
  TIMEFRAME_LABELS,
} from '@/domain/commerce/labels'
import { amountInput, formatMoney } from '@/domain/commerce/money'
import { INTEREST_LABELS } from '@/domain/leads/inquiry'
import { CommerceForm, CommerceNotice, Field, Panel } from '@/features/commerce/forms'
import {
  ActivityForm,
  BackLink,
  Due,
  Facts,
  FollowUpControls,
  MoneyFields,
  ScheduleFields,
  StageBadge,
} from '@/features/commerce/parts'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { listTeam, loadOpportunity } from '@/server/commerce/queries'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Oportunidad' }

const OFFER_ACTIONS = {
  under_review: 'Poner en evaluación',
  accepted: 'Aceptar',
  rejected: 'Rechazar',
  withdrawn: 'Marcar como retirada',
} as const

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/oportunidades/${id}`)
  if (!session) return null
  const [loaded, team] = await Promise.all([loadOpportunity(session.db, id), listTeam(session.db)])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { opportunity: o, offers, rivals, others, sales, inquiries } = loaded
  const now = today()
  const open = isOpenStage(o.stage)
  const reservation = loaded.reservations.find((r) => r.status === 'active')
  const accepted = offers.find((offer) => offer.status === 'accepted')
  const sale = sales.find((s) => s.status === 'confirmed')
  const free = o.availability === 'available'
  const canSell =
    ['contacted', 'negotiating', 'reserved'].includes(o.stage) && (free || Boolean(reservation))
  const last = loaded.activities[0]
  const phone = o.buyer_phone_e164 ?? ''

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/oportunidades">Oportunidades</BackLink>
        <h1 className="text-3xl break-words">{o.buyer_name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StageBadge stage={o.stage} />
          <span className="text-ink-muted font-mono text-sm">{o.reference_code}</span>
          {!open && o.lost_reason ? (
            <span className="text-sm">
              {LOST_REASON_LABELS[o.lost_reason]}
              {o.lost_note ? `: ${o.lost_note}` : ''}
            </span>
          ) : null}
        </p>
        <p>
          <TextLink href={`/admin/inventario/${o.asset_id}`}>
            {o.asset_reference} · {o.asset_title}
          </TextLink>
        </p>
      </header>
      <CommerceNotice>
        <div className="grid gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start">
          <div className="flex min-w-0 flex-col gap-10 lg:col-span-7">
            <section aria-labelledby="contactar" className="flex flex-col gap-1">
              <h2 id="contactar" className="text-xl">
                Contactar
              </h2>
              <p className="flex flex-wrap items-center gap-x-5">
                <a
                  href={`tel:${phone}`}
                  className="py-2 text-2xl font-bold underline underline-offset-4"
                >
                  {phone}
                </a>
                <a
                  href={`https://wa.me/${phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  Abrir WhatsApp<span className="sr-only"> (se abre en otra pestaña)</span>
                </a>
              </p>
              <p className="text-ink-muted text-sm">
                Abrir el teléfono o WhatsApp no deja registro. Después anotá cómo salió.
              </p>
            </section>

            {inquiries.length ? (
              <section aria-labelledby="consultas" className="flex flex-col gap-2">
                <h2 id="consultas" className="text-xl">
                  Lo que escribió
                </h2>
                <ul className="flex flex-col gap-3">
                  {inquiries.map((lead) => (
                    <li key={lead.id} className="border-line border-l-4 pl-4 text-sm">
                      <p className="font-semibold">{INTEREST_LABELS[lead.interest]}</p>
                      <p className="whitespace-pre-line">{lead.message || 'Sin mensaje'}</p>
                      <TextLink href={`/admin/consultas/${lead.id}`}>
                        {lead.reference_code}, {dateTime.format(new Date(lead.created_at))}
                      </TextLink>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="proximo" className="flex flex-col gap-3">
              <h2 id="proximo" className="text-xl">
                Próximo paso
              </h2>
              {loaded.followUps.length ? (
                <ul className="flex flex-col gap-4" data-testid="follow-ups">
                  {loaded.followUps.map((f) => (
                    <li key={f.id} className="bg-paper-raised flex flex-col gap-1 p-4">
                      <p>
                        <Due date={f.due_on} time={f.due_time} now={now} />{' '}
                        <strong>{FOLLOW_UP_KIND_LABELS[f.kind]}</strong>: {f.action}
                      </p>
                      <FollowUpControls
                        id={f.id}
                        kind={f.kind}
                        date={f.due_on}
                        time={f.due_time}
                        now={now}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted">
                  {open ? 'No hay nada programado.' : 'La oportunidad está cerrada.'}
                </p>
              )}
              {open ? (
                <Panel title="Programar un seguimiento">
                  <CommerceForm action="schedule" id={id} submit="Programar">
                    <ScheduleFields now={now} />
                  </CommerceForm>
                </Panel>
              ) : null}
            </section>

            {sale ? (
              <section
                aria-labelledby="venta"
                className="border-success bg-success-bg flex flex-col items-start gap-1 border-l-4 p-4"
              >
                <h2 id="venta" className="text-xl">
                  Vendido
                </h2>
                <p className="tabular text-2xl font-black">
                  {formatMoney(sale.final_price ?? 0, sale.currency ?? 'COP')}
                </p>
                <p className="text-sm">{longDate(sale.closed_on)}</p>
                <TextLink href={`/admin/ventas/${sale.id}`}>
                  Ver la venta {sale.reference_code}
                </TextLink>
              </section>
            ) : null}

            {reservation ? (
              <section
                aria-labelledby="reserva"
                className="border-ink flex flex-col gap-2 border-2 p-4"
                data-testid="reservation"
              >
                <h2 id="reserva" className="text-xl">
                  Activo reservado para esta persona
                </h2>
                <p>
                  {reservation.expires_on
                    ? `${reservation.expires_on < now ? 'Venció' : 'Vence'} el ${longDate(reservation.expires_on)}.`
                    : 'Sin fecha de vencimiento.'}{' '}
                  {reservation.expires_on && reservation.expires_on < now ? (
                    <strong>Sigue bloqueando el activo: extendela o terminala.</strong>
                  ) : null}
                </p>
                {reservation.note ? <p className="text-sm">{reservation.note}</p> : null}
                <Panel title="Cambiar el vencimiento">
                  <CommerceForm
                    action="extend-reservation"
                    id={reservation.id}
                    submit="Guardar el vencimiento"
                  >
                    <Field
                      name="date"
                      label="Vence el"
                      type="date"
                      required
                      min={now}
                      defaultValue={addDays(now, 7)}
                    />
                  </CommerceForm>
                </Panel>
                <Panel title="Terminar la reserva">
                  <CommerceForm
                    action="end-reservation"
                    id={reservation.id}
                    submit="Terminar la reserva"
                    confirm="El activo vuelve a estar disponible para otros compradores. ¿Terminamos la reserva?"
                  >
                    <Field name="reason" label="Motivo" rows required maxLength={500} />
                  </CommerceForm>
                </Panel>
              </section>
            ) : null}

            <section aria-labelledby="ofertas" className="flex flex-col gap-3">
              <h2 id="ofertas" className="text-xl">
                Ofertas
              </h2>
              {loaded.askingPrice ? (
                <p className="text-ink-muted text-sm">
                  Precio publicado: {formatMoney(loaded.askingPrice, 'COP')}. Es lo que pide el
                  propietario, no lo que se vendió.
                </p>
              ) : null}
              {offers.length ? (
                <ul className="border-ink flex flex-col border-t-2" data-testid="offers">
                  {offers.map((offer) => (
                    <li key={offer.id} className="border-line flex flex-col gap-2 border-b py-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <p className="tabular text-xl font-black">
                          {formatMoney(offer.amount, offer.currency)}
                        </p>
                        <p className="text-sm font-semibold">{OFFER_STATUS_LABELS[offer.status]}</p>
                      </div>
                      <p className="text-ink-muted text-sm">
                        {OFFER_SIDE_LABELS[offer.side]} del {longDate(offer.offered_on)}
                      </p>
                      {offer.note ? (
                        <p className="text-sm whitespace-pre-line">{offer.note}</p>
                      ) : null}
                      {open && OFFER_NEXT[offer.status].length ? (
                        <div className="flex flex-wrap gap-2">
                          {OFFER_NEXT[offer.status].map((status) => (
                            <CommerceForm
                              key={status}
                              action="offer-status"
                              id={offer.id}
                              values={{ status }}
                              submit={OFFER_ACTIONS[status as keyof typeof OFFER_ACTIONS]}
                              className="flex flex-col gap-2"
                            />
                          ))}
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted">Todavía no hay ofertas.</p>
              )}
              {open ? (
                <Panel title="Registrar una oferta">
                  <CommerceForm action="offer" id={id} submit="Registrar la oferta">
                    <Field
                      name="side"
                      label="De quién es"
                      required
                      options={[
                        ['buyer', 'Oferta del comprador'],
                        ['owner', 'Contraoferta del propietario'],
                      ]}
                    />
                    <MoneyFields label="Importe" name="amount" />
                    <Field
                      name="date"
                      label="Fecha"
                      type="date"
                      required
                      max={now}
                      defaultValue={now}
                    />
                    <Field name="note" label="Nota" rows maxLength={1000} />
                  </CommerceForm>
                </Panel>
              ) : null}
            </section>
          </div>

          <aside
            aria-label="Acciones"
            className="flex min-w-0 flex-col gap-8 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1"
          >
            <section aria-labelledby="anotar" className="bg-paper-raised flex flex-col gap-3 p-5">
              <h2 id="anotar" className="text-xl">
                {open ? 'Anotar un contacto' : 'Agregar una nota'}
              </h2>
              <ActivityForm id={id} closed={!open} />
            </section>

            <section aria-labelledby="avanzar" className="flex flex-col gap-2">
              <h2 id="avanzar" className="text-xl">
                {open ? 'Hacer avanzar' : 'Cerrada'}
              </h2>
              {o.stage === 'new' ? (
                <p className="text-sm">
                  Pasa a «{STAGE_LABELS.contacted}» cuando anotes que hablaste con la persona.
                </p>
              ) : null}
              {o.stage === 'contacted' || o.stage === 'negotiating' ? (
                <CommerceForm
                  action={o.stage === 'contacted' ? 'negotiating' : 'contacted'}
                  id={id}
                  submit={o.stage === 'contacted' ? 'Pasar a negociación' : 'Volver a contactada'}
                  variant={o.stage === 'contacted' ? 'primary' : 'secondary'}
                />
              ) : null}
              {(o.stage === 'contacted' || o.stage === 'negotiating') && free ? (
                <Panel title="Reservar el activo">
                  <CommerceForm
                    action="reserve"
                    id={id}
                    submit="Reservar para esta persona"
                    values={accepted ? { offer: accepted.id } : {}}
                  >
                    <p className="text-sm">
                      El activo aparece como «Reservado» en el sitio y nadie más lo puede reservar.
                    </p>
                    <Field
                      name="date"
                      label="Vence el"
                      type="date"
                      min={now}
                      hint="Si no ponés fecha, sigue hasta que la termines."
                    />
                    <Field name="note" label="Condiciones" rows maxLength={500} />
                  </CommerceForm>
                </Panel>
              ) : null}
              {open && !free && !reservation ? (
                <p className="border-signal border-l-4 pl-4 text-sm font-semibold">
                  El activo está reservado para otra persona. Se puede seguir conversando, pero no
                  reservar ni vender.
                </p>
              ) : null}
              {canSell && !loaded.authorization ? (
                <p className="border-danger border-l-4 pl-4 text-sm font-semibold">
                  Para confirmar una venta falta una autorización comercial vigente del propietario.
                </p>
              ) : null}
              {canSell && loaded.authorization ? (
                <Panel title="Confirmar la venta">
                  <CommerceForm
                    action="sale"
                    id={id}
                    submit="Confirmar la venta"
                    variant="primary"
                    confirm="El activo queda vendido y se cierran las demás oportunidades por él. ¿El trato ya está cerrado?"
                  >
                    <p className="text-sm">
                      Hacelo solo cuando el trato esté cerrado. No registra pagos ni comisiones.
                    </p>
                    <MoneyFields
                      label="Precio final"
                      name="amount"
                      defaultCurrency={accepted?.currency}
                      defaultValue={
                        accepted ? amountInput(accepted.amount, accepted.currency) : undefined
                      }
                    />
                    <Field
                      name="date"
                      label="Fecha del cierre"
                      type="date"
                      required
                      max={now}
                      defaultValue={now}
                    />
                    {o.listing_status === 'published' ? (
                      <Field
                        name="listing"
                        label="Qué hacemos con la publicación"
                        required
                        options={[
                          ['keep', 'Dejarla visible como «Vendido»'],
                          ['withdraw', 'Retirarla del sitio'],
                        ]}
                      />
                    ) : null}
                    <Field name="note" label="Nota interna" rows maxLength={1000} />
                  </CommerceForm>
                </Panel>
              ) : null}
              {open && o.stage !== 'reserved' ? (
                <Panel title="Marcar como perdida">
                  <CommerceForm action="lose" id={id} submit="Marcar como perdida">
                    <Field
                      name="reason"
                      label="Por qué"
                      required
                      options={[
                        ['', 'Elegí un motivo'],
                        ...MANUAL_LOST_REASONS.map((r) => [r, LOST_REASON_LABELS[r]] as const),
                      ]}
                    />
                    <Field name="note" label="Detalle" rows maxLength={500} />
                  </CommerceForm>
                </Panel>
              ) : null}
              {o.stage === 'lost' ? (
                o.availability === 'available' || o.availability === 'reserved' ? (
                  <Panel title="Reabrir la oportunidad">
                    <CommerceForm action="reopen" id={id} submit="Reabrir">
                      <Field name="note" label="Por qué se reabre" rows required maxLength={500} />
                    </CommerceForm>
                  </Panel>
                ) : (
                  <p className="text-ink-muted text-sm">
                    No se puede reabrir: el activo ya no está disponible.
                  </p>
                )
              ) : null}
              {o.stage === 'won' ? (
                <p className="text-ink-muted text-sm">
                  Los cambios se hacen desde la venta. Si se anula, la oportunidad vuelve a
                  negociación.
                </p>
              ) : null}
            </section>

            <section aria-labelledby="busca" className="flex flex-col gap-3">
              <h2 id="busca" className="text-xl">
                Qué busca
              </h2>
              <Facts
                rows={[
                  [
                    'Calificación',
                    <span key="q" data-testid="qualification">
                      {QUALIFICATION_LABELS[o.qualification ?? 'unreviewed']}
                    </span>,
                  ],
                  ...(o.declared_intent
                    ? ([['Para qué la quiere', o.declared_intent]] as const)
                    : []),
                  ...(o.purchase_timeframe
                    ? ([['Cuándo compraría', TIMEFRAME_LABELS[o.purchase_timeframe]]] as const)
                    : []),
                  ...(o.budget_max !== null && o.budget_currency
                    ? ([
                        ['Dice que llega hasta', formatMoney(o.budget_max, o.budget_currency)],
                      ] as const)
                    : []),
                ]}
              />
              {open && o.contacted_at ? (
                <Panel title="Calificar">
                  <CommerceForm action="qualify" id={id} submit="Guardar la calificación">
                    <p className="text-sm">
                      Es lo que dijo la persona, no una verificación. No pidas ingresos, extractos
                      ni documentos.
                    </p>
                    <Field
                      name="qualification"
                      label="Cómo lo ves"
                      required
                      defaultValue={o.qualification ?? 'unreviewed'}
                      options={Object.entries(QUALIFICATION_LABELS)}
                    />
                    <Field
                      name="intent"
                      label="Para qué la quiere"
                      maxLength={300}
                      defaultValue={o.declared_intent ?? ''}
                    />
                    <Field
                      name="timeframe"
                      label="Cuándo compraría"
                      defaultValue={o.purchase_timeframe ?? ''}
                      options={[['', 'Sin preguntar'], ...Object.entries(TIMEFRAME_LABELS)]}
                    />
                    <MoneyFields
                      name="amount"
                      label="Hasta cuánto dice que llega"
                      required={false}
                      defaultValue={
                        o.budget_max !== null && o.budget_currency
                          ? amountInput(o.budget_max, o.budget_currency)
                          : undefined
                      }
                      defaultCurrency={o.budget_currency ?? undefined}
                    />
                  </CommerceForm>
                </Panel>
              ) : open ? (
                <p className="text-ink-muted text-sm">
                  Se completa después de hablar con la persona.
                </p>
              ) : null}
            </section>

            <section aria-labelledby="datos" className="flex flex-col gap-3">
              <h2 id="datos" className="text-xl">
                Datos
              </h2>
              <Facts
                rows={[
                  ['Cómo llegó', o.source ? SOURCE_LABELS[o.source] : ''],
                  ...(o.contact_basis
                    ? ([['Autorizó el contacto', o.contact_basis]] as const)
                    : []),
                  ['Empezó', o.created_at ? dateTime.format(new Date(o.created_at)) : ''],
                  [
                    'Primer contacto',
                    o.contacted_at ? dateTime.format(new Date(o.contacted_at)) : 'Todavía no',
                  ],
                  [
                    'Última actividad',
                    last ? dateTime.format(new Date(last.occurred_at)) : 'Ninguna',
                  ],
                  ['Responsable', o.assigned_name ?? 'Sin responsable'],
                ]}
              />
              {open ? (
                <Panel title="Cambiar el responsable">
                  <CommerceForm action="assign" id={id} submit="Guardar el responsable">
                    <Field
                      name="user"
                      label="Responsable"
                      required
                      defaultValue={o.assigned_to ?? ''}
                      options={[
                        ['', 'Sin responsable'],
                        ...team.map((m) => [m.id, m.name] as const),
                      ]}
                    />
                  </CommerceForm>
                </Panel>
              ) : null}
            </section>

            {rivals.length ? (
              <section aria-labelledby="otros" className="flex flex-col gap-2">
                <h2 id="otros" className="text-xl">
                  Otros interesados en este activo
                </h2>
                <ul className="flex flex-col gap-2 text-sm" data-testid="rivals">
                  {rivals.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-3">
                      <TextLink href={`/admin/oportunidades/${r.id}`}>{r.buyer_name}</TextLink>
                      {r.stage ? <span>{STAGE_LABELS[r.stage]}</span> : null}
                      {r.offer_amount !== null && r.offer_currency ? (
                        <span className="tabular">
                          {formatMoney(r.offer_amount, r.offer_currency)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {others.length ? (
              <section aria-labelledby="mas" className="flex flex-col gap-2">
                <h2 id="mas" className="text-xl">
                  También le interesa
                </h2>
                <ul className="flex flex-col gap-2 text-sm">
                  {others.map((r) => (
                    <li key={r.id}>
                      <TextLink href={`/admin/oportunidades/${r.id}`}>
                        {r.asset_reference} · {r.asset_title}
                      </TextLink>{' '}
                      {r.stage ? STAGE_LABELS[r.stage] : ''}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {loaded.reservations.some((r) => r.status !== 'active') ||
            sales.some((s) => s.status === 'annulled') ? (
              <section aria-labelledby="anteriores" className="flex flex-col gap-2 text-sm">
                <h2 id="anteriores" className="text-xl">
                  Operaciones anteriores
                </h2>
                <ul className="flex flex-col gap-2">
                  {loaded.reservations
                    .filter((r) => r.status !== 'active')
                    .map((r) => (
                      <li key={r.id}>
                        Reserva {RESERVATION_STATUS_LABELS[r.status].toLowerCase()}
                        {r.end_reason ? `: ${r.end_reason}` : ''}
                      </li>
                    ))}
                  {sales
                    .filter((s) => s.status === 'annulled')
                    .map((s) => (
                      <li key={s.id}>
                        <TextLink href={`/admin/ventas/${s.id}`}>
                          Venta anulada {s.reference_code}
                        </TextLink>
                      </li>
                    ))}
                </ul>
              </section>
            ) : null}
          </aside>
          <div className="min-w-0 lg:col-span-7">
            <section aria-labelledby="historial" className="flex flex-col gap-3">
              <h2 id="historial" className="text-xl">
                Historial
              </h2>
              <p className="text-ink-muted text-sm">
                Los contactos son lo que anotó el equipo: el sistema no comprueba llamadas ni
                mensajes.
              </p>
              <ol className="border-ink border-t-2" data-testid="history">
                {loaded.activities.map((a) => {
                  const body = activityBody(a.origin, a.body)
                  return (
                    <li
                      key={a.id}
                      className="border-line flex flex-col gap-1 border-b py-3 text-sm"
                    >
                      <p>
                        <strong>{activityLabel(a.kind, a.detail)}</strong>{' '}
                        <span className="text-ink-muted">
                          {a.origin === 'manual' ? 'Lo anotó el equipo' : 'Automático'}
                        </span>
                      </p>
                      {body ? <p className="break-words whitespace-pre-line">{body}</p> : null}
                      <p className="text-ink-muted">
                        <time dateTime={a.occurred_at}>
                          {dateTime.format(new Date(a.occurred_at))}
                        </time>
                        {a.actor_id
                          ? ` · ${team.find((m) => m.id === a.actor_id)?.name ?? 'Equipo'}`
                          : ''}
                      </p>
                    </li>
                  )
                })}
              </ol>
              {loaded.activities.length === 200 ? (
                <p className="text-ink-muted text-sm">
                  Se muestran los 200 movimientos más nuevos.
                </p>
              ) : null}
            </section>
          </div>
        </div>
      </CommerceNotice>
    </div>
  )
}
