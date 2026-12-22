import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isLiveProspect } from '@/domain/acquisition/labels'
import { packageOn, SERVICE_EVENT_LABELS } from '@/domain/acquisition/service'
import { today } from '@/domain/commerce/dates'
import { formatMoney } from '@/domain/commerce/money'
import { Pesos, ProposalFields, ProposalStatusBadge } from '@/features/acquisition/parts'
import { CommerceForm, Field, Panel } from '@/features/commerce/forms'
import { BackLink, Facts } from '@/features/commerce/parts'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { listPackages, loadProposal } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { teamFeatures } from '@/server/features'
import { ButtonLink } from '@/ui/Button'

export const metadata: Metadata = { title: 'Propuesta' }

const linkClasses = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4'

export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  const query = await searchParams
  const session = await requireStaffSession(`/admin/propuestas/${id}`)
  if (!session) return null
  const [loaded, packages, features] = await Promise.all([
    loadProposal(session.db, id),
    listPackages(session.db),
    teamFeatures(session.db),
  ])
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error' || !packages) return <LoadError />
  const { proposal: x, machines, prospect, order, replaces, replacedBy, pkg } = loaded
  const now = today()
  const writable = features.acquisition && isLiveProspect(prospect.stage)
  const asked = Number(query.maquinas)
  const editCount = Number.isInteger(asked) && asked >= 1 && asked <= 50 ? asked : x.machine_count
  const editPackage = packageOn(packages, editCount, now)
  const final = x.final_price ?? x.base_price + x.adjustment + x.extra_costs

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <BackLink href={`/admin/captacion/${prospect.id}`}>{prospect.name}</BackLink>
        <h1 className="text-3xl">
          Propuesta <span className="font-mono">{x.reference_code}</span>
        </h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ProposalStatusBadge status={x.status} />
          <span className="text-sm">
            {x.machine_count} {x.machine_count === 1 ? 'máquina' : 'máquinas'} ·{' '}
            <strong>
              <Pesos amount={final} currency={x.currency} />
            </strong>
          </span>
        </p>
      </header>
      {features.acquisition ? null : (
        <p role="status" className="border-line border-l-4 pl-4 text-sm">
          La captación está cerrada: se puede consultar, pero no cambiar nada.
        </p>
      )}
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex min-w-0 flex-col gap-8 lg:col-span-7">
          <section aria-labelledby="precio" className="flex flex-col gap-3">
            <h2 id="precio" className="text-xl">
              Precio
            </h2>
            <Facts
              rows={[
                [
                  x.package_id ? 'Paquete del catálogo' : 'Cotización especial',
                  <>
                    <Pesos amount={x.base_price} currency={x.currency} />
                    {x.custom_reason ? (
                      <span className="text-ink-muted block text-sm">{x.custom_reason}</span>
                    ) : null}
                    {pkg ? (
                      <span className="text-ink-muted block text-sm">
                        Precio vigente desde {pkg.valid_from}. Si el catálogo cambia, esta propuesta
                        conserva su precio.
                      </span>
                    ) : null}
                  </>,
                ],
                ...(x.adjustment
                  ? ([
                      [
                        'Ajuste',
                        <>
                          <Pesos amount={x.adjustment} currency={x.currency} />
                          <span className="text-ink-muted block text-sm">
                            {x.adjustment_reason}
                          </span>
                        </>,
                      ],
                    ] as const)
                  : []),
                ...(x.extra_costs
                  ? ([
                      [
                        'Costos adicionales',
                        <>
                          <Pesos amount={x.extra_costs} currency={x.currency} />
                          <span className="text-ink-muted block text-sm">
                            {x.extra_costs_detail}
                          </span>
                        </>,
                      ],
                    ] as const)
                  : []),
                [
                  'Total',
                  <strong key="total">
                    <Pesos amount={final} currency={x.currency} />
                  </strong>,
                ],
                ['Duración', `${x.duration_days} días por máquina, desde su fecha de inicio`],
                ['Válida hasta', x.valid_until ?? 'Sin fecha de vencimiento'],
              ]}
            />
          </section>

          <section aria-labelledby="maquinas" className="flex flex-col gap-3">
            <h2 id="maquinas" className="text-xl">
              Máquinas
            </h2>
            <ol className="border-ink border-t-2" data-testid="proposal-machines">
              {machines.map((m) => (
                <li key={m.id} className="border-line border-b py-3 text-sm">
                  {m.position}. {m.description}
                  {m.renews_item_id ? <span className="text-ink-muted"> · renovación</span> : null}
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="alcance" className="flex flex-col gap-3">
            <h2 id="alcance" className="text-xl">
              Alcance
            </h2>
            <p className="break-words whitespace-pre-line">{x.scope}</p>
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

        <aside aria-label="Acciones" className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          <div>
            <ButtonLink href={`/admin/propuestas/${id}/imprimir`} variant="secondary">
              Ver para compartir o imprimir
            </ButtonLink>
          </div>
          {replaces ? (
            <p className="text-sm">
              Revisión de{' '}
              <Link href={`/admin/propuestas/${replaces.id}`} className={linkClasses}>
                {replaces.reference_code}
              </Link>
            </p>
          ) : null}
          {replacedBy ? (
            <p className="text-sm">
              Reemplazada por{' '}
              <Link href={`/admin/propuestas/${replacedBy.id}`} className={linkClasses}>
                {replacedBy.reference_code}
              </Link>
            </p>
          ) : null}
          {order ? (
            <p className="bg-success-bg p-4">
              Aceptada. Orden{' '}
              <Link href={`/admin/servicios/${order.id}`} className={linkClasses}>
                {order.reference_code}
              </Link>
            </p>
          ) : null}
          {x.decision_note ? (
            <p className="text-sm">
              <strong>Nota de la decisión:</strong> {x.decision_note}
            </p>
          ) : null}

          {writable && x.status === 'draft' ? (
            <section aria-labelledby="borrador" className="bg-paper-raised flex flex-col gap-3 p-5">
              <h2 id="borrador" className="text-xl">
                Borrador
              </h2>
              <p className="text-sm">
                Revisalo y, cuando se la mandes a la persona por el medio que acordaron, marcala
                como enviada.
              </p>
              <CommerceForm
                action="acq-proposal-send"
                id={id}
                submit="Marcar como enviada"
                variant="primary"
              />
              <Panel title="Editar el borrador" open={editCount !== x.machine_count}>
                <CommerceForm action="acq-proposal-update" id={id} submit="Guardar el borrador">
                  <p className="text-sm">
                    {editCount} {editCount === 1 ? 'máquina' : 'máquinas'}.{' '}
                    {[editCount - 1, editCount + 1]
                      .filter((n) => n >= 1 && n <= 50)
                      .map((n) => (
                        <Link
                          key={n}
                          href={`/admin/propuestas/${id}?maquinas=${n}`}
                          className="mr-3 underline underline-offset-4"
                        >
                          Cambiar a {n}
                        </Link>
                      ))}
                  </p>
                  <ProposalFields
                    defaults={{
                      machineCount: editCount,
                      custom: !x.package_id || !editPackage,
                      basePrice: x.package_id ? 0 : x.base_price,
                      customReason: x.custom_reason,
                      adjustment: x.adjustment,
                      adjustmentReason: x.adjustment_reason,
                      extraCosts: x.extra_costs,
                      extraCostsDetail: x.extra_costs_detail,
                      scope: x.scope,
                      validUntil: x.valid_until,
                      machines: machines.map((m) => m.description),
                    }}
                    packagePrice={editPackage?.price ?? null}
                    now={now}
                  />
                </CommerceForm>
              </Panel>
              <Panel title="Descartar el borrador">
                <CommerceForm
                  action="acq-proposal-close"
                  id={id}
                  values={{ to: 'cancelled' }}
                  submit="Descartar"
                >
                  <Field name="note" label="Por qué" optionalLabel="opcional" maxLength={500} />
                </CommerceForm>
              </Panel>
            </section>
          ) : null}

          {writable && x.status === 'sent' ? (
            <section
              aria-labelledby="respuesta"
              className="bg-paper-raised flex flex-col gap-3 p-5"
            >
              <h2 id="respuesta" className="text-xl">
                Respuesta del cliente
              </h2>
              <Panel title="La aceptó" open>
                <CommerceForm
                  action="acq-proposal-accept"
                  id={id}
                  submit="Registrar la aceptación"
                  variant="primary"
                  recover
                  confirm={`¿Registrar que aceptó la propuesta por ${formatMoney(final, x.currency)}? Se crea la orden de servicio; el cobro se registra aparte.`}
                >
                  <Field
                    name="date"
                    label="Fecha en que la aceptó"
                    type="date"
                    required
                    max={now}
                    defaultValue={now}
                  />
                  <p className="text-ink-muted text-sm">
                    Aceptar no es cobrar: la orden queda sin cobrar hasta que registres el pago.
                  </p>
                </CommerceForm>
              </Panel>
              <Panel title="La rechazó">
                <CommerceForm
                  action="acq-proposal-close"
                  id={id}
                  values={{ to: 'rejected' }}
                  submit="Registrar el rechazo"
                >
                  <Field name="note" label="Qué dijo" optionalLabel="opcional" maxLength={500} />
                </CommerceForm>
              </Panel>
              <Panel title="Cambiar algo">
                <p className="mb-3 text-sm">
                  Se crea un borrador nuevo con los mismos datos y esta queda retirada. Las dos
                  quedan en el historial.
                </p>
                <CommerceForm
                  action="acq-proposal-revise"
                  id={id}
                  submit="Preparar una revisión"
                  recover
                />
              </Panel>
              <Panel title="No respondió">
                <CommerceForm
                  action="acq-proposal-close"
                  id={id}
                  values={{ to: 'expired' }}
                  submit="Marcar como vencida"
                >
                  <Field name="note" label="Detalle" optionalLabel="opcional" maxLength={500} />
                </CommerceForm>
              </Panel>
              <Panel title="Retirarla">
                <CommerceForm
                  action="acq-proposal-close"
                  id={id}
                  values={{ to: 'cancelled' }}
                  submit="Retirar la propuesta"
                >
                  <Field name="note" label="Por qué" optionalLabel="opcional" maxLength={500} />
                </CommerceForm>
              </Panel>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
