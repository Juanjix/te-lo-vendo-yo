/** Filters of the review inbox, from the query string. Unknown values fall back to the default. */
export const MODERATION_STATES = {
  'por-revisar': 'Por revisar',
  'con-correcciones': 'Esperando al propietario',
  'por-publicar': 'Aprobadas sin publicar',
  borradores: 'Borradores',
  todas: 'Todas',
} as const
export type ModerationState = keyof typeof MODERATION_STATES

export interface ModerationFilters {
  readonly estado: ModerationState
  readonly tipo: 'maquinaria' | 'vehiculos' | ''
  readonly orden: 'antiguas' | 'recientes'
  readonly pagina: number
}

export function parseModerationFilters(
  params: Readonly<Record<string, string | string[] | undefined>>,
): ModerationFilters {
  const one = (key: string) => (typeof params[key] === 'string' ? params[key] : '')
  const page = Number(one('pagina'))
  return {
    estado: Object.hasOwn(MODERATION_STATES, one('estado'))
      ? (one('estado') as ModerationState)
      : 'por-revisar',
    tipo:
      one('tipo') === 'maquinaria' ? 'maquinaria' : one('tipo') === 'vehiculos' ? 'vehiculos' : '',
    orden: one('orden') === 'recientes' ? 'recientes' : 'antiguas',
    pagina: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  }
}

/** How long something has been waiting, in words. */
export function waitingTime(since: string | null, now: Date = new Date()): string {
  if (!since) return ''
  const hours = Math.floor((now.getTime() - Date.parse(since)) / 3_600_000)
  if (!Number.isFinite(hours) || hours < 1) return 'hace menos de una hora'
  if (hours < 24) return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'hace 1 día' : `hace ${days} días`
}
