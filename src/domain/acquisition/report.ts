/**
 * Report of owner acquisition and the service (RFC-006.1). Service income is in pesos; commissions keep
 * their currencies and are never added to it, and the price of a machine sold is never income.
 */
import type { MoneyLine } from '../commerce/report'
import type { ProspectLostReason, ProspectSource, ProspectStage } from './labels'
import type { EndReason } from './service'

export interface AcquisitionReport {
  readonly acquisition: {
    readonly now: Readonly<Partial<Record<ProspectStage, number>>>
    readonly created: number
    readonly created_contracted: number
    readonly by_source: readonly {
      readonly source: ProspectSource
      readonly created: number
      readonly contracted: number
    }[]
    readonly lost_reasons: readonly {
      readonly reason: ProspectLostReason
      readonly count: number
    }[]
    readonly follow_ups_pending: number
    readonly median_days_to_contract: number | null
  }
  readonly proposals: {
    readonly sent: number
    readonly sent_accepted: number
    readonly accepted: number
    readonly open: number
  }
  readonly services: {
    readonly orders: number
    readonly machines: number
    readonly clients: number
    readonly unpaid: number
    readonly partial: number
    readonly paid: number
    readonly in_force: number
    readonly expiring: number
    readonly expired: number
    readonly waiting: number
    readonly ended: Readonly<Partial<Record<EndReason, number>>>
    readonly median_days_to_collect: number | null
  }
  readonly income: {
    readonly contracted: number
    readonly collected: number
    readonly pending_now: number
    readonly commissions_confirmed: readonly MoneyLine[]
    readonly commissions_collected: readonly MoneyLine[]
  }
  readonly target: {
    readonly monthly_machines: number | null
    readonly source: string | null
  } | null
}

/** Average service income per client, in whole pesos; null without clients. */
export function averagePerClient(contracted: number, clients: number): number | null {
  return clients > 0 ? Math.round(contracted / clients) : null
}

/**
 * The monthly target is a plan for productions, not a result: what is compared is machines contracted,
 * and the screen says so. Null when no target is set or the period is not one month long.
 */
export function targetProgress(
  machines: number,
  target: number | null,
  days: number,
): { readonly machines: number; readonly target: number } | null {
  if (!target || days < 28 || days > 31) return null
  return { machines, target }
}

/** «12,5 días», or a dash when there is nothing to measure. */
export function daysLabel(value: number | null): string {
  if (value === null) return '—'
  const rounded = Math.round(value * 10) / 10
  return `${rounded.toLocaleString('es-CO')} ${rounded === 1 ? 'día' : 'días'}`
}
