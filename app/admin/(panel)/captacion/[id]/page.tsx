import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ASSET_KIND_LABELS,
  isLiveProspect,
  PARTY_LABELS,
  PROSPECT_LOST_REASON_LABELS,
  PROSPECT_SOURCE_LABELS,
  PROSPECT_STAGE_LABELS,
  prospectActivityLabel,
} from '@/domain/acquisition/labels'
import { today } from '@/domain/commerce/dates'
import { activityBody, FOLLOW_UP_KIND_LABELS } from '@/domain/commerce/labels'
import { ProspectDetailFields } from '@/features/acquisition/fields'
import {
  PaymentBadge,
  Pesos,
  ProposalStatusBadge,
  ProspectActivityForm,
  ProspectStageBadge,
} from '@/features/acquisition/parts'
import { CommerceForm, Field, Panel } from '@/features/commerce/forms'
import { BackLink, Due, Facts, FollowUpControls, ScheduleFields } from '@/features/commerce/parts'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { loadProspect } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { listTeam } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { ButtonLink } from '@/ui/Button'

export const metadata: Metadata = { title: 'Propietario' }

const linkClasses = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4'

export default async function ProspectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/captacion/${id}`)
  if (!session) return null
  const [loaded, team, features] = await Promise.all([
    loadProspect(session.db, id),
    listTeam(session.db),
    teamFeatures(session.db),
  ])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { prospect: p, requests, contacts, proposals, orders, duplicates } = loaded
  const now = today()
  const live = isLiveProspect(p.stage)
  const open = live && p.stage !== 'contracted'
  // With the module closed the page still shows everything; only the agenda can be finished.
  const writable = features.acquisition
  const canContact = writable && live && !p.do_not_contact
  const last = loaded.activities[0]
  const phone = p.phone_e164
  const openProposal = proposals.some((x) => x.status === 'draft' || x.status === 'sent')
  const activeContacts = contacts.filter((c) => !c.archived_at)

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href="/admin/captacion">Captación</BackLink>
        <h1 className="text-3xl break-words">{p.name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ProspectStageBadge stage={p.stage} />
          <span className="text-ink-muted font-mono text-sm">{p.reference_code}</span>
          <span className="text-ink-muted text-sm">{PARTY_LABELS[p.party_type]}</span>
          {p.stage === 'lost' && p.lost_reason ? (
            <span className="text-sm">
              {PROSPECT_LOST_REASON_LABELS[p.lost_reason]}
              {p.lost_note ? `: ${p.lost_note}` : ''}
            </span>
          ) : null}
        </p>
        {p.machine_count || p.machine_types ? (
          <p className="break-words">
            {p.machine_count
              ? `${p.machine_count} ${p.machine_count === 1 ? 'máquina' : 'máquinas'}`
              : ''}
            {p.machine_count && p.machine_types ? ': ' : ''}
            {p.machine_types}
          </p>
        ) : null}
      </header>
      {writable ? null : (
        <p role="status" className="border-line border-l-4 pl-4 text-sm">
          La captación está cerrada: se puede consultar y terminar lo que ya estaba en la agenda,
          pero no anotar ni cambiar nada.
        </p>
      )}
      {duplicates.length ? (
        <section
          aria-labelledby="duplicados"
          className="border-signal flex flex-col gap-1 border-l-4 pl-4 text-sm"
          data-testid="duplicates"
        >
          <h2 id="duplicados" className="text-base">
            Puede estar anotado dos veces
          </h2>
          <p>Mismo teléfono o correo. Revisalos: el sistema no los une solo.</p>
          <ul>
            {duplicates.map((d) => (
              <li key={d.id}>
                <Link href={`/admin/captacion/${d.id}`} className={linkClasses}>
                  {d.name}
                </Link>{' '}
                <span className="text-ink-muted">
                  <span className="font-mono">{d.reference_code}</span> ·{' '}
                  {PROSPECT_STAGE_LABELS[d.stage]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="grid gap-10 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-10 lg:col-span-7">
          <section aria-labelledby="contactar" className="flex flex-col gap-1">
            <h2 id="contactar" className="text-xl">
              Contactar
            </h2>
            {p.do_not_contact ? (
              <p className="text-danger font-semibold" data-testid="do-not-contact">
                Pidió que no lo contacten. No lo llames ni le escribas.
              </p>
            ) : (
              <>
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
                    className={linkClasses}
                  >
                    Abrir WhatsApp<span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                </p>
                {p.contact_restriction ? (
                  <p className="text-sm font-semibold">Ojo: {p.contact_restriction}</p>
                ) : null}
                <p className="text-ink-muted text-sm">
                  Abrir el teléfono o WhatsApp no deja registro. Después anotá cómo salió.
                </p>
              </>
            )}
          </section>

          <section aria-labelledby="servicio" className="flex flex-col gap-3">
            <h2 id="servicio" className="text-xl">
              Servicio profesional
            </h2>
            {proposals.length ? (
              <ul className="border-ink border-t-2" data-testid="prospect-proposals">
                {proposals.map((x) => (
                  <li
                    key={x.id}
                    className="border-line flex flex-wrap items-baseline justify-between gap-x-3 border-b py-3 text-sm"
                  >
                    <Link href={`/admin/propuestas/${x.id}`} className={linkClasses}>
                      Propuesta <span className="ml-1 font-mono">{x.reference_code}</span>
                    </Link>
                    <span>
                      {x.machine_count} {x.machine_count === 1 ? 'máquina' : 'máquinas'}
                      {x.final_price !== null ? (
                        <>
                          {' · '}
                          <Pesos amount={x.final_price} currency={x.currency} />
                        </>
                      ) : null}
                    </span>
                    <ProposalStatusBadge status={x.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-muted">Todavía no hay propuestas.</p>
            )}
            {orders.length ? (
              <ul className="border-ink border-t-2" data-testid="prospect-orders">
                {orders.map((o) => (
                  <li
                    key={o.id}
                    className="border-line flex flex-wrap items-baseline justify-between gap-x-3 border-b py-3 text-sm"
                  >
                    <Link href={`/admin/servicios/${o.id}`} className={linkClasses}>
                      Orden <span className="ml-1 font-mono">{o.reference_code}</span>
                    </Link>
                    <Pesos amount={o.amount} currency={o.currency} />
                    <PaymentBadge status={o.payment_status} />
                  </li>
                ))}
              </ul>
            ) : null}
            {writable && live && !openProposal && p.stage !== 'new' ? (
              <div>
                <ButtonLink
                  href={`/admin/propuestas/nueva?prospecto=${id}`}
                  variant={p.stage === 'interested' ? 'primary' : 'secondary'}
                >
                  Preparar una propuesta
                </ButtonLink>
              </div>
            ) : null}
            {p.stage === 'new' ? (
              <p className="text-ink-muted text-sm">
                La propuesta se prepara después del primer contacto.
              </p>
            ) : null}
          </section>

          {requests.length ? (
            <section aria-labelledby="pedidos" className="flex flex-col gap-2">
              <h2 id="pedidos" className="text-xl">
                Lo que pidió en el sitio
              </h2>
              <ul className="flex flex-col gap-3" data-testid="prospect-requests">
                {requests.map((r) => (
                  <li key={r.id} className="border-line border-l-4 pl-4 text-sm">
                    <p className="font-semibold">{ASSET_KIND_LABELS[r.kind]}</p>
                    <p className="break-words whitespace-pre-line">{r.description}</p>
                    <p className="text-ink-muted">
                      <span className="font-mono">{r.reference_code}</span>
                      {r.city ? `, ${r.city}` : ''}, {dateTime.format(new Date(r.created_at))}
                    </p>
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
                {live ? 'No hay nada programado.' : 'El prospecto está cerrado.'}
              </p>
            )}
            {canContact ? (
              <Panel title="Programar un seguimiento">
                <CommerceForm action="acq-schedule" id={id} submit="Programar">
                  <ScheduleFields now={now} />
                </CommerceForm>
              </Panel>
            ) : null}
          </section>
        </div>

        <aside
          aria-label="Acciones"
          className="flex min-w-0 flex-col gap-8 lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1"
        >
          {writable ? (
            <section aria-labelledby="anotar" className="bg-paper-raised flex flex-col gap-3 p-5">
              <h2 id="anotar" className="text-xl">
                {canContact ? 'Anotar un contacto' : 'Agregar una nota'}
              </h2>
              <ProspectActivityForm id={id} closed={!canContact} />
            </section>
          ) : null}

          <section aria-labelledby="avanzar" className="flex flex-col gap-2">
            <h2 id="avanzar" className="text-xl">
              {open ? 'Hacer avanzar' : p.stage === 'contracted' ? 'Cliente' : 'Cerrado'}
            </h2>
            {p.stage === 'new' ? (
              <p className="text-sm">
                Pasa a «{PROSPECT_STAGE_LABELS.contacted}» cuando anotes que hablaste con la
                persona.
              </p>
            ) : null}
            {p.stage === 'contacted' && writable ? (
              <CommerceForm
                action="acq-move"
                id={id}
                values={{ to: 'interested' }}
                submit="Le interesa el servicio"
                variant="primary"
              />
            ) : null}
            {p.stage === 'interested' && writable && !openProposal ? (
              <CommerceForm
                action="acq-move"
                id={id}
                values={{ to: 'contacted' }}
                submit="Volver a «Contactado»"
                variant="ghost"
              />
            ) : null}
            {p.stage === 'proposal_sent' ? (
              <p className="text-sm">
                Pasa a «Cliente» cuando se acepte la propuesta, desde la propia propuesta.
              </p>
            ) : null}
            {p.stage === 'contracted' ? (
              <p className="text-sm">
                Contrató el servicio. Para otra máquina o una renovación, prepará una propuesta
                nueva.
              </p>
            ) : null}
            {open && writable ? (
              <Panel title="Marcar como perdido">
                <CommerceForm action="acq-lose" id={id} submit="Marcar como perdido">
                  <Field
                    name="reason"
                    label="Por qué"
                    required
                    options={[
                      ['', 'Elegí un motivo'],
                      ...Object.entries(PROSPECT_LOST_REASON_LABELS),
                    ]}
                  />
                  <Field name="note" label="Detalle" rows maxLength={500} />
                </CommerceForm>
              </Panel>
            ) : null}
            {p.stage === 'lost' && writable ? (
              <Panel title="Volver a abrir">
                <CommerceForm action="acq-reopen" id={id} submit="Reabrir">
                  <Field name="note" label="Por qué se reabre" rows required maxLength={500} />
                </CommerceForm>
              </Panel>
            ) : null}
          </section>

          <section aria-labelledby="datos" className="flex flex-col gap-3">
            <h2 id="datos" className="text-xl">
              Datos
            </h2>
            <Facts
              rows={[
                ['Cómo llegó', PROSPECT_SOURCE_LABELS[p.source]],
                ...(p.source_reference
                  ? ([['Publicación o referencia', p.source_reference]] as const)
                  : []),
                ...(p.contact_name ? ([['Persona de contacto', p.contact_name]] as const) : []),
                ...(p.email ? ([['Correo', p.email]] as const) : []),
                ...(p.location ? ([['Ubicación', p.location]] as const) : []),
                [
                  'Autorizó el contacto',
                  p.from_request ? 'Con el pedido de asesoría del sitio' : (p.contact_basis ?? ''),
                ],
                ...(p.notes ? ([['Notas', p.notes]] as const) : []),
                ['Anotado', dateTime.format(new Date(p.created_at))],
                [
                  'Primer contacto',
                  p.contacted_at ? dateTime.format(new Date(p.contacted_at)) : 'Todavía no',
                ],
                [
                  'Última actividad',
                  last ? dateTime.format(new Date(last.occurred_at)) : 'Ninguna',
                ],
                ['Responsable', p.assigned_name ?? 'Sin responsable'],
              ]}
            />
            {writable && live ? (
              <>
                <Panel title="Corregir o completar los datos">
                  <CommerceForm action="acq-update" id={id} submit="Guardar los datos">
                    <Field
                      name="party"
                      label="Es"
                      options={Object.entries(PARTY_LABELS)}
                      defaultValue={p.party_type}
                    />
                    <Field
                      name="name"
                      label="Nombre o razón social"
                      required
                      maxLength={120}
                      defaultValue={p.name}
                    />
                    <Field
                      name="phone"
                      label="Teléfono"
                      type="tel"
                      inputMode="tel"
                      required
                      maxLength={25}
                      defaultValue={p.phone_e164.replace(/^\+57/, '')}
                    />
                    <ProspectDetailFields defaults={p} />
                    <Field
                      name="contact_restriction"
                      label="Restricción de contacto"
                      optionalLabel="por ejemplo, solo por la tarde"
                      maxLength={200}
                      defaultValue={p.contact_restriction ?? undefined}
                    />
                    <Field
                      name="do_not_contact"
                      label="¿Se lo puede contactar?"
                      options={[
                        ['no', 'Sí'],
                        ['yes', 'No: pidió que no lo contacten'],
                      ]}
                      defaultValue={p.do_not_contact ? 'yes' : 'no'}
                    />
                  </CommerceForm>
                </Panel>
                <Panel title="Cambiar el responsable">
                  <CommerceForm action="acq-assign" id={id} submit="Guardar el responsable">
                    <Field
                      name="user"
                      label="Responsable"
                      required
                      defaultValue={p.assigned_to ?? ''}
                      options={[
                        ['', 'Sin responsable'],
                        ...team.map((m) => [m.id, m.name] as const),
                      ]}
                    />
                  </CommerceForm>
                </Panel>
              </>
            ) : null}
          </section>

          <section aria-labelledby="contactos" className="flex flex-col gap-3">
            <h2 id="contactos" className="text-xl">
              Otros contactos
            </h2>
            {activeContacts.length ? (
              <ul className="border-ink border-t-2" data-testid="prospect-contacts">
                {activeContacts.map((c) => (
                  <li key={c.id} className="border-line flex flex-col gap-1 border-b py-3 text-sm">
                    <p>
                      <strong>{c.name}</strong>
                      {c.role ? <span className="text-ink-muted"> · {c.role}</span> : null}
                    </p>
                    <p>{[c.phone_e164, c.email].filter(Boolean).join(' · ')}</p>
                    {writable && live ? (
                      <CommerceForm
                        action="acq-contact-archive"
                        id={c.id}
                        submit="Archivar"
                        variant="ghost"
                        confirm="¿Archivar este contacto? Queda en el historial."
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-muted text-sm">Ninguno.</p>
            )}
            {canContact ? (
              <Panel title="Agregar un contacto">
                <CommerceForm action="acq-contact-add" id={id} submit="Agregar" recover>
                  <Field name="contact" label="Nombre" required maxLength={80} />
                  <Field
                    name="role"
                    label="Rol"
                    optionalLabel="opcional"
                    maxLength={80}
                    placeholder="Operador, socio, administrador"
                  />
                  <Field
                    name="contact_phone"
                    label="Teléfono"
                    type="tel"
                    inputMode="tel"
                    maxLength={25}
                  />
                  <Field name="contact_email" label="Correo" type="email" maxLength={160} />
                </CommerceForm>
              </Panel>
            ) : null}
          </section>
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
                  <li key={a.id} className="border-line flex flex-col gap-1 border-b py-3 text-sm">
                    <p>
                      <strong>{prospectActivityLabel(a.kind, a.detail)}</strong>{' '}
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
              <p className="text-ink-muted text-sm">Se muestran los 200 movimientos más nuevos.</p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  )
}
