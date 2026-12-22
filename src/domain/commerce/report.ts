/** Shape and reading of public.commercial_report() and commercial_today(). */
import type { LostReason, Stage } from './labels'

export interface MoneyLine {
  readonly currency: string
  readonly amount: number
  readonly count?: number
}
export interface CommercialReport {
  readonly inquiries: {
    readonly total: number
    readonly machinery: number
    readonly vehicle: number
    readonly with_opportunity: number
    readonly contacted: number
    readonly median_hours_to_contact: number | null
  }
  readonly opportunities: {
    readonly opened: number
    readonly opened_won: number
    readonly now: Readonly<Partial<Record<Stage, number>>>
    readonly lost_reasons: readonly { readonly reason: LostReason; readonly count: number }[]
  }
  readonly sales: {
    /** Through the team; the ones the owner sold alone are `by_owner`. */
    readonly total: number
    readonly by_owner: number
    readonly to_review: number
    readonly by_currency: readonly MoneyLine[]
    readonly published_before: number
    readonly median_days_to_sale: number | null
  }
  readonly commissions: {
    readonly agreed: readonly MoneyLine[]
    readonly confirmed: readonly MoneyLine[]
    readonly collected: readonly MoneyLine[]
    readonly pending_now: readonly MoneyLine[]
  }
}
export interface TodaySummary {
  readonly inquiries: number
  readonly seller_requests: number
  readonly to_contact: number
  readonly overdue: number
  readonly today: number
  readonly without_next_step: number
  readonly reservations: number
  readonly attribution: number
  readonly published: number
  readonly prospects_to_contact: number
  readonly orders_unpaid: number
  readonly ready_for_planning: number
  readonly services_expiring: number
  readonly services_expired: number
  readonly services_sold: number
}

/** Below this many cases a percentage says more than the data do. */
export const MIN_FOR_PERCENTAGE = 10

/** «3 de 4», and the percentage only when there are enough cases. */
export function ratio(part: number, total: number): string {
  if (total === 0) return 'Sin casos'
  const cases = `${part} de ${total}`
  return total < MIN_FOR_PERCENTAGE ? cases : `${cases} (${Math.round((part / total) * 100)}%)`
}

/** Comparison with the previous period, in units. Null when neither period has anything. */
export function change(current: number, previous: number): string | null {
  if (current === 0 && previous === 0) return null
  if (current === previous) return 'Igual que el período anterior'
  const difference = Math.abs(current - previous)
  return `${difference} ${current > previous ? 'más' : 'menos'} que el período anterior (${previous})`
}

export function hoursLabel(hours: number | null): string {
  if (hours === null) return 'Sin datos'
  if (hours < 1) return 'Menos de 1 hora'
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? 'hora' : 'horas'}`
  return `${Math.round(hours / 24)} días`
}
