/**
 * The professional service (RFC-006.1): proposals, orders, machines and payments. Pure: the rules are
 * in the database functions; this names them and mirrors two calculations to show them before saving.
 */
import { addDays } from '@/domain/commerce/dates'

export const PROPOSAL_STATUS_LABELS = {
  draft: 'Borrador',
  sent: 'Enviada',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
  expired: 'Vencida',
  cancelled: 'Retirada',
} as const
export type ProposalStatus = keyof typeof PROPOSAL_STATUS_LABELS

export const ORDER_STATUS_LABELS = {
  active: 'Vigente',
  completed: 'Terminada',
  cancelled: 'Cancelada',
} as const
export type OrderStatus = keyof typeof ORDER_STATUS_LABELS

export const PAYMENT_STATUS_LABELS = {
  unpaid: 'Sin cobrar',
  partial: 'Cobro parcial',
  paid: 'Cobrada',
} as const
export type PaymentStatus = keyof typeof PAYMENT_STATUS_LABELS

/** Derived from the dates, never written: what the team sees of each machine. */
export const VALIDITY_LABELS = {
  waiting: 'Por iniciar',
  in_force: 'Vigente',
  expiring: 'Por vencer',
  expired: 'Vencido: falta cerrarlo',
  ended: 'Terminado',
} as const
export type Validity = keyof typeof VALIDITY_LABELS

export const END_REASON_LABELS = {
  sold_tlv: 'Vendida con un comprador de TE LO VENDO YO',
  sold_owner: 'Vendida por el propietario',
  expired: 'Venció el plazo',
  other: 'Otra situación',
} as const
export type EndReason = keyof typeof END_REASON_LABELS

/** Query string of the services page. */
export const SERVICE_VIEWS = {
  '': 'Por cobrar',
  planificar: 'Listas para planificar',
  vigentes: 'Vigentes',
  'por-vencer': 'Por vencer',
  vencidos: 'Vencidos',
  terminados: 'Terminados',
  ordenes: 'Todas las órdenes',
} as const
export type ServiceView = keyof typeof SERVICE_VIEWS
export const isServiceView = (value: string): value is ServiceView =>
  Object.hasOwn(SERVICE_VIEWS, value)

/**
 * What the confirmed service includes (business model v2). The team can edit it per proposal; nothing
 * here promises a sale, a refund policy or a contract.
 */
export const DEFAULT_SCOPE = [
  'Producción audiovisual de cada máquina.',
  'Promoción, con un presupuesto de publicidad definido por TE LO VENDO YO.',
  'Captación y calificación de compradores, negociación, coordinación de visitas y acompañamiento comercial.',
  'Traslados dentro de la zona habitual de operación.',
  'El servicio no depende del resultado: la venta no está garantizada.',
  'Si la venta se cierra con un comprador de TE LO VENDO YO, se cobra además la comisión acordada sobre el precio final, aparte de este servicio.',
].join('\n')

/** Largest remainder in whole pesos, the same rule as accept_proposal(): shares add up exactly. */
export function allocate(total: number, count: number): number[] {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isInteger(count) || count < 1) return []
  const share = Math.floor(total / count)
  const rest = total - share * count
  return Array.from({ length: count }, (_, i) => share + (i < rest ? 1 : 0))
}

/** expires_on = starts_on + duration: the first day without service. */
export const expiresOn = (startsOn: string, days: number): string => addDays(startsOn, days)

/** The money of a proposal: base, plus the agreed adjustment (may be negative), plus extra costs. */
export function finalPrice(base: number, adjustment: number, extra: number): number {
  return base + adjustment + extra
}

/** Payments are a list of entries; a reversal is negative. Never mixed with commissions. */
export function collectionStatus(amount: number, collected: number): PaymentStatus {
  if (collected <= 0) return 'unpaid'
  return collected < amount ? 'partial' : 'paid'
}

export const SERVICE_EVENT_LABELS: Readonly<Record<string, string>> = {
  'proposal.created': 'Se preparó la propuesta',
  'proposal.edited': 'Se editó el borrador',
  'proposal.sent': 'Se marcó como enviada',
  'proposal.rejected': 'El cliente la rechazó',
  'proposal.expired': 'Venció sin respuesta',
  'proposal.cancelled': 'Se retiró',
  'proposal.replaced': 'Se reemplazó por una revisión',
  'order.created': 'Se aceptó la propuesta y se creó la orden',
  'order.cancelled': 'Se canceló la orden',
  'payment.recorded': 'Se registró un cobro',
  'payment.reversed': 'Se revirtió un cobro',
  'item.updated': 'Se actualizó una máquina',
  'item.started': 'Empezó el servicio de una máquina',
  'item.start_corrected': 'Se corrigió la fecha de inicio',
  'item.ended_sold_tlv': 'Terminó: vendida con un comprador de TE LO VENDO YO',
  'item.ended_sold_owner': 'Terminó: vendida por el propietario',
  'item.ended_expired': 'Terminó: venció el plazo',
  'item.ended_other': 'Terminó por otra situación',
  'item.renewal_proposed': 'Se preparó una renovación',
}

export interface PackageLike {
  readonly machine_count: number
  readonly price: number
  readonly active: boolean
  readonly valid_from: string
  readonly valid_until: string | null
}
/**
 * The package the database would use for this many machines on that day (private.package_on), or
 * null: there is no package for a count that is not in the catalog, and no price is made up for it.
 * valid_until is the first day without that price.
 */
export function packageOn<T extends PackageLike>(
  packages: readonly T[],
  count: number,
  on: string,
): T | null {
  return (
    packages
      .filter(
        (p) =>
          p.active &&
          p.machine_count === count &&
          p.valid_from <= on &&
          (p.valid_until === null || p.valid_until > on),
      )
      .sort((a, b) => (a.valid_from < b.valid_from ? 1 : -1))[0] ?? null
  )
}
