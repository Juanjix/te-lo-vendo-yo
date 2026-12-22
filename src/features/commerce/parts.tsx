import Link from 'next/link'
import type { ReactNode } from 'react'
import { addDays, dueLabel } from '@/domain/commerce/dates'
import { FOLLOW_UP_KIND_LABELS, STAGE_LABELS, type Stage } from '@/domain/commerce/labels'
import { CURRENCIES, formatMoney } from '@/domain/commerce/money'
import { STAGE_PARAM } from '@/domain/commerce/queries'
import type { MoneyLine } from '@/domain/commerce/report'
import type { AgendaRow, OpportunityRow } from '@/server/commerce/queries'
import { cx } from '@/ui/cx'
import { Choice, CommerceForm, Field, PanelRow } from './forms'

const linkClasses = 'underline underline-offset-4'

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span
      data-testid="stage"
      className={cx(
        'inline-block px-1.5 py-0.5 text-sm font-semibold',
        stage === 'new' && 'bg-signal text-on-signal',
        stage === 'won' && 'bg-success-bg text-success',
        stage === 'lost' && 'text-ink-muted bg-paper-sunken',
        ['contacted', 'negotiating', 'reserved'].includes(stage) && 'border-ink border',
      )}
    >
      {STAGE_LABELS[stage]}
    </span>
  )
}

export function Due({ date, time, now }: { date: string; time: string | null; now: string }) {
  const late = date < now
  return (
    <time
      dateTime={date}
      className={cx(
        'font-semibold',
        late && 'text-danger',
        date === now && 'bg-signal text-on-signal px-1',
      )}
    >
      {dueLabel(date, time, now)}
    </time>
  )
}

/** Amounts of different currencies are listed, never added. */
export function MoneyLines({
  lines,
  empty = '—',
}: {
  lines: readonly MoneyLine[]
  empty?: string
}) {
  if (!lines.length) return <>{empty}</>
  return (
    <>
      {lines.map((line) => (
        <span key={line.currency} className="tabular block">
          {/* The code may go to the next line: long amounts do not fit in half a phone. */}
          {formatMoney(line.amount, line.currency).replace('\u00a0COP', ' COP')}
        </span>
      ))}
    </>
  )
}

export function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="border-ink border-t-2">
      {rows.map(([label, value]) => (
        <div key={label} className="border-line grid gap-1 border-b py-3 sm:grid-cols-3 sm:gap-4">
          <dt className="text-ink-muted text-sm">{label}</dt>
          <dd className="break-words whitespace-pre-line sm:col-span-2">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4"
    >
      {children}
    </Link>
  )
}

/** Next step of an opportunity: what is due, or that nothing is planned. */
function NextStep({ row, now }: { row: OpportunityRow; now: string }) {
  if (!row.next_due_on)
    return (
      <p className="text-ink-muted">
        {row.stage === 'new' ? 'Falta el primer contacto' : 'Sin próximo paso'}
      </p>
    )
  return (
    <p>
      <Due date={row.next_due_on} time={row.next_due_time} now={now} /> {row.next_action}
    </p>
  )
}

function OpportunitySummary({ row, now }: { row: OpportunityRow; now: string }) {
  return (
    <>
      <p className="text-ink-muted">
        <span className="font-mono">{row.asset_reference}</span> {row.asset_title}
      </p>
      {row.stage !== 'won' && row.stage !== 'lost' ? <NextStep row={row} now={now} /> : null}
      {row.offer_amount !== null && row.offer_currency ? (
        <p className="tabular font-semibold">
          {row.offer_side === 'owner' ? 'Contraoferta' : 'Oferta'}:{' '}
          {formatMoney(row.offer_amount, row.offer_currency)}
        </p>
      ) : null}
      {row.assigned_name ? (
        <p className="text-ink-muted">A cargo de {row.assigned_name}</p>
      ) : (
        <p className="text-ink-muted">Sin responsable</p>
      )}
    </>
  )
}

/** Desktop board. Stages change inside each opportunity, where what they need is recorded. */
export function PipelineBoard({
  rows,
  now,
  stages,
}: {
  rows: readonly OpportunityRow[]
  now: string
  stages: readonly Stage[]
}) {
  return (
    <div className="hidden gap-4 lg:grid lg:grid-cols-4" data-testid="board">
      {stages.map((stage) => {
        const cards = rows.filter((row) => row.stage === stage)
        return (
          <section
            key={stage}
            aria-labelledby={`columna-${stage}`}
            className="bg-paper-sunken flex flex-col gap-3 p-3"
          >
            <h2 id={`columna-${stage}`} className="flex items-baseline justify-between text-base">
              <Link
                href={`/admin/oportunidades?etapa=${STAGE_PARAM[stage]}`}
                className={linkClasses}
              >
                {STAGE_LABELS[stage]}
              </Link>
              <span className="tabular font-black">
                {cards.length}
                <span className="sr-only"> oportunidades</span>
              </span>
            </h2>
            {cards.length ? (
              <ul className="flex flex-col gap-2">
                {cards.map((row) => (
                  <li
                    key={row.id}
                    className="bg-paper-raised border-line hover:border-ink relative flex flex-col gap-1 border p-3 text-sm"
                  >
                    <Link
                      href={`/admin/oportunidades/${row.id}`}
                      className="text-base font-bold underline underline-offset-4 after:absolute after:inset-0"
                    >
                      {row.buyer_name}
                    </Link>
                    <OpportunitySummary row={row} now={now} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-muted text-sm">Ninguna.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function PipelineList({
  rows,
  now,
  className,
}: {
  rows: readonly OpportunityRow[]
  now: string
  className?: string
}) {
  return (
    <ul
      className={cx('border-ink flex flex-col border-t-2', className)}
      data-testid="pipeline-list"
    >
      {rows.map((row) => (
        <li
          key={row.id}
          className="border-line hover:bg-paper-raised relative flex flex-col gap-1 border-b py-4 text-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <Link
              href={`/admin/oportunidades/${row.id}`}
              className="text-lg font-bold underline underline-offset-4 after:absolute after:inset-0"
            >
              {row.buyer_name}
            </Link>
            {row.stage ? <StageBadge stage={row.stage} /> : null}
          </div>
          <OpportunitySummary row={row} now={now} />
        </li>
      ))}
    </ul>
  )
}

const REACHED = [
  ['', 'Elegí una opción'],
  ['yes', 'Sí, hablamos'],
  ['no', 'No respondió'],
] as const

export function ScheduleFields({ now }: { now: string }) {
  return (
    <>
      <Field
        name="kind"
        label="Qué hay que hacer"
        required
        options={Object.entries(FOLLOW_UP_KIND_LABELS)}
      />
      <Field
        name="action"
        label="Detalle"
        required
        maxLength={200}
        placeholder="Confirmar si puede venir"
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          name="date"
          label="Fecha"
          type="date"
          required
          min={now}
          defaultValue={addDays(now, 1)}
        />
        <Field name="time" label="Hora" type="time" />
      </div>
    </>
  )
}

/** Complete, move or cancel one pending follow-up. */
export function FollowUpControls({
  id,
  kind,
  date,
  time,
  now,
}: {
  id: string
  kind: string
  date: string
  time: string | null
  now: string
}) {
  const contact = kind !== 'other'
  return (
    <PanelRow
      label="Este seguimiento"
      panels={[
        {
          title: 'Completar',
          content: (
            <CommerceForm
              action="complete"
              id={id}
              submit="Marcar como completado"
              variant="primary"
            >
              {contact ? (
                <Field
                  name="reached"
                  label={kind === 'visit' ? '¿Se hizo la visita?' : '¿Pudieron hablar?'}
                  optionalLabel="queda en el historial"
                  options={
                    kind === 'visit'
                      ? [
                          ['', 'Prefiero no indicarlo'],
                          ['yes', 'Sí, se hizo'],
                          ['no', 'No se presentó'],
                        ]
                      : [['', 'Prefiero no indicarlo'], REACHED[1], REACHED[2]]
                  }
                />
              ) : null}
              <Field name="result" label="Cómo salió" rows maxLength={1000} />
            </CommerceForm>
          ),
        },
        {
          title: 'Reprogramar',
          content: (
            <CommerceForm action="reschedule" id={id} submit="Guardar la fecha nueva">
              <div className="grid grid-cols-2 gap-3">
                <Field
                  name="date"
                  label="Fecha"
                  type="date"
                  required
                  min={now}
                  defaultValue={date < now ? now : date}
                />
                <Field name="time" label="Hora" type="time" defaultValue={time?.slice(0, 5)} />
              </div>
            </CommerceForm>
          ),
        },
        {
          title: 'Cancelar',
          content: (
            <CommerceForm action="cancel-follow-up" id={id} submit="Cancelar el seguimiento" />
          ),
        },
      ]}
    />
  )
}

/** What a person says happened. Opening an app records nothing. */
export function ActivityForm({ id, closed }: { id: string; closed: boolean }) {
  const reached = <Field name="reached" label="¿Pudieron hablar?" required options={REACHED} />
  if (closed)
    return (
      <CommerceForm action="activity" id={id} values={{ kind: 'note' }} submit="Guardar la nota">
        <Field name="body" label="Nota" rows required maxLength={1000} />
      </CommerceForm>
    )
  return (
    <CommerceForm action="activity" id={id} submit="Guardar en el historial" variant="primary">
      <Choice
        name="kind"
        label="Qué pasó"
        initial="call"
        options={[
          ['call', 'Llamé'],
          ['whatsapp', 'Escribí por WhatsApp'],
          ['email', 'Escribí un correo'],
          ['visit', 'Vino a ver el activo'],
          ['presentation', 'Le presenté la persona al propietario'],
          ['note', 'Solo quiero dejar una nota'],
        ]}
        cases={{ call: reached, whatsapp: reached, email: reached }}
      />
      <Field
        name="body"
        label="Detalle"
        rows
        maxLength={1000}
        hint="Lo mínimo para seguir la conversación. Sin documentos ni datos sensibles."
      />
    </CommerceForm>
  )
}

export function AgendaList({
  rows,
  now,
  label,
}: {
  rows: readonly AgendaRow[]
  now: string
  label: string
}) {
  return (
    <ul className="border-ink flex flex-col border-t-2" aria-label={label}>
      {rows.map((row) =>
        row.id && row.due_on && row.kind ? (
          <li key={row.id} className="border-line flex flex-col gap-1 border-b py-4 text-sm">
            <p className="text-base">
              <Due date={row.due_on} time={row.due_time} now={now} />{' '}
              <strong>{FOLLOW_UP_KIND_LABELS[row.kind]}</strong>: {row.action}
            </p>
            {row.prospect_id ? (
              <p>
                <Link
                  href={`/admin/captacion/${row.prospect_id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  {row.prospect_name}
                </Link>{' '}
                <span className="text-ink-muted">
                  Propietario · <span className="font-mono">{row.prospect_reference}</span>
                </span>
              </p>
            ) : (
              <p>
                <Link
                  href={`/admin/oportunidades/${row.opportunity_id}`}
                  className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  {row.buyer_name}
                </Link>{' '}
                <span className="text-ink-muted">
                  <span className="font-mono">{row.asset_reference}</span> {row.asset_title}
                </span>
              </p>
            )}
            <FollowUpControls
              id={row.id}
              kind={row.kind}
              date={row.due_on}
              time={row.due_time}
              now={now}
            />
          </li>
        ) : null,
      )}
    </ul>
  )
}

/** An amount always carries its currency. */
export function MoneyFields({
  required = true,
  name,
  label,
  defaultValue,
  defaultCurrency,
}: {
  name: string
  label: string
  required?: boolean
  defaultValue?: string | undefined
  defaultCurrency?: string | undefined
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="col-span-2">
        <Field
          name={name}
          label={label}
          required={required}
          inputMode="decimal"
          maxLength={20}
          defaultValue={defaultValue}
        />
      </div>
      <Field
        name="currency"
        label="Moneda"
        required
        options={CURRENCIES.map((code) => [code, code] as const)}
        defaultValue={defaultCurrency}
      />
    </div>
  )
}
