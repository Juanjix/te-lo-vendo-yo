/** Filters of the pipeline and the agenda, from the query string. Unknown values are ignored. */
import type { Stage } from './labels'

type Params = Readonly<Record<string, string | string[] | undefined>>
const one = (params: Params, key: string) =>
  typeof params[key] === 'string' ? params[key].trim() : ''
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

export const STAGE_PARAM = {
  new: 'por-contactar',
  contacted: 'contactadas',
  negotiating: 'en-negociacion',
  reserved: 'reservadas',
  won: 'ganadas',
  lost: 'perdidas',
} as const satisfies Record<Stage, string>
const STAGE_BY_PARAM = new Map<string, Stage>(
  Object.entries(STAGE_PARAM).map(([stage, param]) => [param, stage as Stage]),
)

export interface PipelineFilters {
  /** Empty = everything open. */
  readonly etapa: Stage | ''
  readonly q: string
  readonly responsable: string
  readonly sinPaso: boolean
  readonly vista: 'tablero' | 'lista'
  readonly pagina: number
}
export function parsePipelineFilters(params: Params): PipelineFilters {
  const page = Number(one(params, 'pagina'))
  const assigned = one(params, 'responsable')
  const etapa = STAGE_BY_PARAM.get(one(params, 'etapa')) ?? ''
  const sinPaso = one(params, 'paso') === 'sin'
  return {
    etapa,
    q: one(params, 'q').slice(0, 80),
    responsable: UUID.test(assigned) || assigned === 'nadie' ? assigned : '',
    sinPaso,
    // The board only makes sense with every open stage in it.
    vista: etapa || sinPaso || one(params, 'vista') === 'lista' ? 'lista' : 'tablero',
    pagina: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  }
}

export interface Dated {
  readonly due_on: string | null
}
/** Overdue, today and upcoming, keeping the order they come in. */
export function splitAgenda<T extends Dated>(rows: readonly T[], today: string) {
  const at = (test: (due: string) => boolean) => rows.filter((r) => r.due_on && test(r.due_on))
  return {
    overdue: at((d) => d < today),
    today: at((d) => d === today),
    upcoming: at((d) => d > today),
  }
}
