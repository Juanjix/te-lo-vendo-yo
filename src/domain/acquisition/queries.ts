/** Filters of the acquisition board and the services list, from the query string. */
import { UUID } from '../commerce/queries'
import { isProspectSource, isProspectView, type ProspectSource, type ProspectView } from './labels'
import { isServiceView, type ServiceView } from './service'

type Params = Readonly<Record<string, string | string[] | undefined>>
const one = (params: Params, key: string) =>
  typeof params[key] === 'string' ? params[key].trim() : ''
const page = (params: Params) => {
  const value = Number(one(params, 'pagina'))
  return Number.isInteger(value) && value >= 1 && value <= 1000 ? value : 1
}

export interface ProspectFilters {
  /** '' = every open prospect. */
  readonly vista: ProspectView
  readonly q: string
  readonly fuente: ProspectSource | ''
  readonly responsable: string
  readonly modo: 'tablero' | 'lista'
  readonly pagina: number
}
export function parseProspectFilters(params: Params): ProspectFilters {
  const vista = one(params, 'vista')
  const fuente = one(params, 'fuente')
  const assigned = one(params, 'responsable')
  const view = isProspectView(vista) ? vista : ''
  return {
    vista: view,
    q: one(params, 'q').slice(0, 80),
    fuente: isProspectSource(fuente) ? fuente : '',
    responsable: UUID.test(assigned) || assigned === 'nadie' ? assigned : '',
    // The board only makes sense with every open stage in it.
    modo: view || one(params, 'modo') === 'lista' ? 'lista' : 'tablero',
    pagina: page(params),
  }
}

export interface ServiceFilters {
  readonly vista: ServiceView
  readonly q: string
  readonly pagina: number
}
export function parseServiceFilters(params: Params): ServiceFilters {
  const vista = one(params, 'vista')
  return {
    vista: isServiceView(vista) ? vista : '',
    q: one(params, 'q').slice(0, 80),
    pagina: page(params),
  }
}
