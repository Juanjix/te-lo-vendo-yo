import Link from 'next/link'
import type { ReactNode } from 'react'
import {
  OPEN_PROSPECT_STAGES,
  PROSPECT_SOURCE_LABELS,
  PROSPECT_STAGE_LABELS,
  type ProspectStage,
} from '@/domain/acquisition/labels'
import {
  DEFAULT_SCOPE,
  PAYMENT_STATUS_LABELS,
  PROPOSAL_STATUS_LABELS,
  VALIDITY_LABELS,
  type PaymentStatus,
  type ProposalStatus,
  type Validity,
} from '@/domain/acquisition/service'
import { FOLLOW_UP_KIND_LABELS } from '@/domain/commerce/labels'
import { amountInput, formatMoney } from '@/domain/commerce/money'
import { Choice, CommerceForm, Field } from '@/features/commerce/forms'
import { Due } from '@/features/commerce/parts'
import type { ItemRow, OrderRow, ProspectRow } from '@/server/acquisition/queries'
import { cx } from '@/ui/cx'

const badge = 'inline-block px-1.5 py-0.5 text-sm font-semibold'
const cardLink = 'font-bold underline underline-offset-4 after:absolute after:inset-0'

/** Pesos, with the code allowed to go to the next line on a phone. */
export function Pesos({ amount, currency = 'COP' }: { amount: number; currency?: string }) {
  return (
    <span className="tabular">{formatMoney(amount, currency).replace('\u00a0COP', ' COP')}</span>
  )
}

export function ProspectStageBadge({ stage }: { stage: ProspectStage }) {
  return (
    <span
      data-testid="prospect-stage"
      className={cx(
        badge,
        stage === 'new' && 'bg-signal text-on-signal',
        stage === 'contracted' && 'bg-success-bg text-success',
        stage === 'lost' && 'text-ink-muted bg-paper-sunken',
        ['contacted', 'interested', 'proposal_sent'].includes(stage) && 'border-ink border',
      )}
    >
      {PROSPECT_STAGE_LABELS[stage]}
    </span>
  )
}

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <span
      data-testid="proposal-status"
      className={cx(
        badge,
        status === 'draft' && 'border-ink border border-dashed',
        status === 'sent' && 'bg-signal text-on-signal',
        status === 'accepted' && 'bg-success-bg text-success',
        ['rejected', 'expired', 'cancelled'].includes(status) && 'text-ink-muted bg-paper-sunken',
      )}
    >
      {PROPOSAL_STATUS_LABELS[status]}
    </span>
  )
}

export function PaymentBadge({ status }: { status: string | null }) {
  const known = (status ?? 'unpaid') as PaymentStatus
  return (
    <span
      data-testid="payment-status"
      className={cx(
        badge,
        known === 'paid' ? 'bg-success-bg text-success' : 'border-ink border',
        known === 'unpaid' && 'bg-signal text-on-signal border-0',
      )}
    >
      {PAYMENT_STATUS_LABELS[known]}
    </span>
  )
}

/** The validity is derived from the dates: an expired service never shows as in force. */
export function ValidityBadge({
  validity,
  days,
}: {
  validity: string | null
  days: number | null
}) {
  const known = (validity ?? 'waiting') as Validity
  return (
    <span
      data-testid="validity"
      className={cx(
        badge,
        known === 'in_force' && 'bg-success-bg text-success',
        known === 'expiring' && 'bg-signal text-on-signal',
        known === 'expired' && 'bg-danger-bg text-danger',
        known === 'waiting' && 'border-ink border border-dashed',
        known === 'ended' && 'text-ink-muted bg-paper-sunken',
      )}
    >
      {VALIDITY_LABELS[known]}
      {(known === 'in_force' || known === 'expiring') && days !== null
        ? ` · ${days === 1 ? 'queda 1 día' : `quedan ${days} días`}`
        : ''}
    </span>
  )
}

function ProspectSummary({ row, now }: { row: ProspectRow; now: string }) {
  const machines = [
    row.machine_count
      ? `${row.machine_count} ${row.machine_count === 1 ? 'máquina' : 'máquinas'}`
      : '',
    row.machine_types ?? '',
  ]
    .filter(Boolean)
    .join(': ')
  return (
    <>
      {machines ? <p className="break-words">{machines}</p> : null}
      <p className="text-ink-muted">
        <span className="font-mono">{row.reference_code}</span> ·{' '}
        {PROSPECT_SOURCE_LABELS[row.source]}
        {row.location ? ` · ${row.location}` : ''}
      </p>
      {row.do_not_contact ? (
        <p className="text-danger font-semibold">Pidió que no lo contacten</p>
      ) : row.next_due_on && row.next_kind ? (
        <p>
          <Due date={row.next_due_on} time={row.next_due_time} now={now} />{' '}
          {FOLLOW_UP_KIND_LABELS[row.next_kind]}: {row.next_action}
        </p>
      ) : row.stage === 'new' ? (
        <p className="text-ink-muted">Falta el primer contacto</p>
      ) : row.stage !== 'contracted' && row.stage !== 'lost' ? (
        <p className="text-danger font-semibold">Sin próximo paso</p>
      ) : null}
      <p className="text-ink-muted">
        {row.assigned_name ? `A cargo de ${row.assigned_name}` : 'Sin responsable'}
      </p>
    </>
  )
}

/** Desktop board. Stages change inside each prospect, where what they need is recorded. */
export function ProspectBoard({ rows, now }: { rows: readonly ProspectRow[]; now: string }) {
  return (
    <div className="hidden gap-4 lg:grid lg:grid-cols-4" data-testid="prospect-board">
      {OPEN_PROSPECT_STAGES.map((stage) => {
        const cards = rows.filter((row) => row.stage === stage)
        return (
          <section
            key={stage}
            aria-labelledby={`columna-${stage}`}
            className="bg-paper-sunken flex flex-col gap-3 p-3"
          >
            <h2 id={`columna-${stage}`} className="flex items-baseline justify-between text-base">
              {PROSPECT_STAGE_LABELS[stage]}
              <span className="tabular font-black">
                {cards.length}
                <span className="sr-only"> prospectos</span>
              </span>
            </h2>
            {cards.length ? (
              <ul className="flex flex-col gap-2">
                {cards.map((row) => (
                  <li
                    key={row.id}
                    className="bg-paper-raised border-line hover:border-ink relative flex flex-col gap-1 border p-3 text-sm"
                  >
                    <Link href={`/admin/captacion/${row.id}`} className={cx(cardLink, 'text-base')}>
                      {row.name}
                    </Link>
                    <ProspectSummary row={row} now={now} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-muted text-sm">Ninguno.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}

export function ProspectList({
  rows,
  now,
  className,
}: {
  rows: readonly ProspectRow[]
  now: string
  className?: string
}) {
  return (
    <ul className={cx('border-ink flex flex-col border-t-2', className)} data-testid="prospects">
      {rows.map((row) => (
        <li
          key={row.id}
          className="border-line hover:bg-paper-raised relative flex flex-col gap-1 border-b py-4 text-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <Link href={`/admin/captacion/${row.id}`} className={cx(cardLink, 'text-lg')}>
              {row.name}
            </Link>
            <ProspectStageBadge stage={row.stage} />
          </div>
          <ProspectSummary row={row} now={now} />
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

/** What a person says happened with the owner. Opening the phone records nothing. */
export function ProspectActivityForm({ id, closed }: { id: string; closed: boolean }) {
  const reached = <Field name="reached" label="¿Pudieron hablar?" required options={REACHED} />
  if (closed)
    return (
      <CommerceForm
        action="acq-activity"
        id={id}
        values={{ kind: 'note' }}
        submit="Guardar la nota"
      >
        <Field name="body" label="Nota" rows required maxLength={1000} />
      </CommerceForm>
    )
  return (
    <CommerceForm action="acq-activity" id={id} submit="Guardar en el historial" variant="primary">
      <Choice
        name="kind"
        label="Qué pasó"
        initial="call"
        options={[
          ['call', 'Llamé'],
          ['whatsapp', 'Escribí por WhatsApp'],
          ['email', 'Escribí un correo'],
          ['visit', 'Lo visité o vino a vernos'],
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

export interface ProposalDefaults {
  readonly machineCount: number
  readonly custom: boolean
  readonly basePrice?: number
  readonly customReason?: string | null
  readonly adjustment?: number
  readonly adjustmentReason?: string | null
  readonly extraCosts?: number
  readonly extraCostsDetail?: string | null
  readonly scope?: string
  readonly validUntil?: string | null
  readonly machines?: readonly string[]
}

/**
 * The commercial part of a proposal. The package price is not sent: the database reads it from the
 * catalog. Machines are counted first (a link), so the page shows exactly that many fields.
 */
export function ProposalFields({
  defaults,
  packagePrice,
  now,
}: {
  defaults: ProposalDefaults
  /** Price of the active package for this count, or null when there is none. */
  packagePrice: number | null
  now: string
}) {
  const custom = (
    <>
      <Field
        name="base_price"
        label="Precio acordado"
        required
        inputMode="numeric"
        maxLength={20}
        hint="En pesos enteros."
        defaultValue={defaults.basePrice ? amountInput(defaults.basePrice, 'COP') : undefined}
      />
      <Field
        name="custom_reason"
        label="Por qué es una cotización especial"
        required
        maxLength={300}
        defaultValue={defaults.customReason ?? undefined}
      />
    </>
  )
  return (
    <>
      <input type="hidden" name="machine_count" value={defaults.machineCount} />
      {packagePrice !== null ? (
        <Choice
          name="pricing"
          label="Precio"
          initial={defaults.custom ? 'custom' : 'package'}
          options={[
            [
              'package',
              `Paquete de ${defaults.machineCount} ${defaults.machineCount === 1 ? 'máquina' : 'máquinas'}: ${formatMoney(packagePrice, 'COP')}`,
            ],
            ['custom', 'Cotización especial'],
          ]}
          cases={{ custom }}
        />
      ) : (
        <>
          <input type="hidden" name="pricing" value="custom" />
          <p className="border-signal border-l-4 pl-4 text-sm">
            No hay un paquete activo para {defaults.machineCount} máquinas. Escribí el precio que
            acordaron y por qué.
          </p>
          {custom}
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          name="adjustment"
          label="Ajuste"
          optionalLabel="opcional"
          maxLength={20}
          hint="Un descuento lleva un menos: -200.000."
          defaultValue={
            defaults.adjustment
              ? `${defaults.adjustment < 0 ? '-' : ''}${amountInput(Math.abs(defaults.adjustment), 'COP')}`
              : undefined
          }
        />
        <Field
          name="adjustment_reason"
          label="Motivo del ajuste"
          optionalLabel="si hay ajuste"
          maxLength={300}
          defaultValue={defaults.adjustmentReason ?? undefined}
        />
        <Field
          name="extra_costs"
          label="Costos adicionales acordados"
          optionalLabel="opcional"
          inputMode="numeric"
          maxLength={20}
          defaultValue={defaults.extraCosts ? amountInput(defaults.extraCosts, 'COP') : undefined}
        />
        <Field
          name="extra_costs_detail"
          label="Qué cubren"
          optionalLabel="si hay costos"
          maxLength={300}
          defaultValue={defaults.extraCostsDetail ?? undefined}
        />
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-bold">Máquinas</legend>
        <p className="text-ink-muted text-sm">
          Una identificación preliminar: tipo, marca, modelo o lo que sepan. Se puede vincular con
          el inventario más adelante.
        </p>
        {Array.from({ length: defaults.machineCount }, (_, i) => (
          <Field
            key={i}
            name={`machine_${i + 1}`}
            label={`Máquina ${i + 1}`}
            required
            maxLength={200}
            defaultValue={defaults.machines?.[i]}
          />
        ))}
      </fieldset>
      <Field
        name="scope"
        label="Alcance"
        rows
        required
        maxLength={2000}
        defaultValue={defaults.scope ?? DEFAULT_SCOPE}
        hint="Solo lo confirmado. El servicio no garantiza la venta."
      />
      <Field
        name="valid_until"
        label="Válida hasta"
        optionalLabel="opcional, sin fecha no vence"
        type="date"
        min={now}
        defaultValue={defaults.validUntil ?? undefined}
      />
    </>
  )
}

function Row({
  href,
  title,
  badge: tag,
  children,
}: {
  href: string
  title: ReactNode
  badge: ReactNode
  children: ReactNode
}) {
  return (
    <li className="border-line hover:bg-paper-raised relative flex flex-col gap-1 border-b py-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <Link href={href} className={cx(cardLink, 'text-lg')}>
          {title}
        </Link>
        {tag}
      </div>
      {children}
    </li>
  )
}

export function OrderList({ rows }: { rows: readonly OrderRow[] }) {
  return (
    <ul className="border-ink flex flex-col border-t-2" data-testid="orders">
      {rows.map((row) => (
        <Row
          key={row.id}
          href={`/admin/servicios/${row.id}`}
          title={row.client_name}
          badge={<PaymentBadge status={row.payment_status} />}
        >
          <p className="text-ink-muted">
            <span className="font-mono">{row.reference_code}</span> · {row.machine_count}{' '}
            {row.machine_count === 1 ? 'máquina' : 'máquinas'} · contratada el {row.contracted_on}
          </p>
          <p>
            Total <Pesos amount={row.amount} currency={row.currency} />
            {row.balance ? (
              <>
                {' '}
                · Saldo <Pesos amount={row.balance} currency={row.currency} />
              </>
            ) : null}
          </p>
          {row.status !== 'active' ? (
            <p className="text-ink-muted">
              {row.status === 'cancelled' ? 'Orden cancelada' : 'Orden terminada'}
            </p>
          ) : row.ready_for_planning ? (
            <p className="font-semibold">Lista para planificar la producción</p>
          ) : null}
        </Row>
      ))}
    </ul>
  )
}

export function ItemList({ rows }: { rows: readonly ItemRow[] }) {
  return (
    <ul className="border-ink flex flex-col border-t-2" data-testid="service-items">
      {rows.map((row) => (
        <Row
          key={row.id}
          href={`/admin/servicios/${row.order_id}#maquina-${row.position}`}
          title={row.description}
          badge={<ValidityBadge validity={row.validity} days={row.days_left} />}
        >
          <p className="text-ink-muted">
            {row.client_name} · <span className="font-mono">{row.order_reference}</span>
            {row.asset_reference ? (
              <>
                {' '}
                · <span className="font-mono">{row.asset_reference}</span>
              </>
            ) : null}
          </p>
          {row.starts_on && row.expires_on ? (
            <p>
              Del {row.starts_on} al {row.ended_on ?? row.expires_on}
            </p>
          ) : null}
          {row.pending_sale_id ? (
            <p className="font-semibold">Hay una venta confirmada: falta cerrar el servicio</p>
          ) : null}
        </Row>
      ))}
    </ul>
  )
}
