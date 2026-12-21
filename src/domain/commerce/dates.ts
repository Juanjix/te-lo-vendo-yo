/** Business dates are Colombian calendar dates (UTC−5, no daylight saving), as `YYYY-MM-DD`. */
export function today(now: Date = new Date()): string {
  return new Date(now.getTime() - 5 * 3_600_000).toISOString().slice(0, 10)
}
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}
export function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && addDays(value, 0) === value
}
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

const short = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
/** «Hoy», «Mañana», «Venció hace 3 días», «mié, 24 de dic». */
export function dueLabel(date: string, time: string | null, now: string): string {
  const days = daysBetween(now, date)
  const day =
    days === 0
      ? 'Hoy'
      : days === 1
        ? 'Mañana'
        : days === -1
          ? 'Venció ayer'
          : days < 0
            ? `Venció hace ${-days} días`
            : short.format(new Date(`${date}T00:00:00Z`))
  return time ? `${day}, ${time.slice(0, 5)}` : day
}

/** Dates and amounts the database writes in the history, in words. */
export const longDate = (date: string): string =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )

export const PERIODS = {
  '30': 'Últimos 30 días',
  '7': 'Últimos 7 días',
  '90': 'Últimos 90 días',
  anio: 'Este año',
  fechas: 'Entre fechas',
} as const
export type PeriodKey = keyof typeof PERIODS
export type KindFilter = '' | 'maquinaria' | 'vehiculos'

export interface Period {
  readonly key: PeriodKey
  readonly from: string
  readonly to: string
  /** The same number of days just before. */
  readonly previous: { readonly from: string; readonly to: string }
  readonly tipo: KindFilter
}
type Params = Readonly<Record<string, string | string[] | undefined>>

export function parsePeriod(params: Params, now: string = today()): Period {
  const one = (key: string) => (typeof params[key] === 'string' ? params[key].trim() : '')
  let key: PeriodKey = Object.hasOwn(PERIODS, one('periodo')) ? (one('periodo') as PeriodKey) : '30'
  let from = key === 'anio' ? `${now.slice(0, 4)}-01-01` : ''
  let to = now
  if (key === 'fechas') {
    const [start, end] = [one('desde'), one('hasta')]
    if (isDate(start) && isDate(end) && start <= end && daysBetween(start, end) <= 3650)
      [from, to] = [start, end]
    else key = '30'
  }
  if (!from) from = addDays(now, 1 - Number(key))
  const length = daysBetween(from, to) + 1
  const tipo = one('tipo')
  return {
    key,
    from,
    to,
    previous: { from: addDays(from, -length), to: addDays(from, -1) },
    tipo: tipo === 'maquinaria' || tipo === 'vehiculos' ? tipo : '',
  }
}
