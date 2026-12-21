/** Buyer inquiry (framework-independent). Only what is needed to answer: name, phone, message. */
import { sanitizeParagraphs } from '../inventory/draft-form'
import { parseColombianPhone } from '../validation/phone'
import { sanitizeText } from '../validation/text'

export const INTEREST_LABELS = {
  information: 'Quiero más información',
  visit: 'Quiero ir a verlo',
  offer: 'Quiero hacer una oferta',
} as const
export type Interest = keyof typeof INTEREST_LABELS

export const LEAD_STATUS_LABELS = {
  new: 'Nueva',
  contacted: 'Contactada',
  archived: 'Archivada',
} as const
export type LeadStatus = keyof typeof LEAD_STATUS_LABELS

export interface Inquiry {
  readonly interest: Interest
  readonly name: string
  readonly phone: string
  readonly message: string
}

export function parseInquiry(
  raw: Readonly<Record<string, string>>,
): { ok: true; data: Inquiry } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const name = sanitizeText(raw.name, 80)
  const phone = parseColombianPhone(raw.phone)
  const message = sanitizeParagraphs(raw.message, 601)
  const interest = Object.hasOwn(INTEREST_LABELS, raw.interest ?? '')
    ? (raw.interest as Interest)
    : 'information'
  if (name.length < 2) errors.name = 'Escribí tu nombre.'
  if (!phone) errors.phone = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
  if (message.length > 600) errors.message = 'Usá como máximo 600 caracteres.'
  if (raw.consent !== 'on') errors.consent = 'Necesitamos tu autorización para contactarte.'
  if (Object.keys(errors).length || !phone) return { ok: false, errors }
  return { ok: true, data: { interest, name, phone: `+57${phone.digits}`, message } }
}

// ---------------------------------------------------------------------------
// Staff inbox filters (from the query string)
// ---------------------------------------------------------------------------
/** «managed»: somebody opened an opportunity from it, and the conversation continues there. */
export type LeadState = LeadStatus | 'managed'
export const LEAD_STATE_LABELS = { ...LEAD_STATUS_LABELS, managed: 'En gestión' } as const
export const leadState = (status: LeadStatus, opportunityId: string | null): LeadState =>
  opportunityId ? 'managed' : status

export interface LeadFilters {
  readonly estado: LeadState | ''
  readonly q: string
  readonly orden: 'recientes' | 'antiguas'
  readonly activo: string
  readonly desde: string
  readonly hasta: string
  readonly pagina: number
}
type Params = Readonly<Record<string, string | string[] | undefined>>
const STATUS_PARAM: Readonly<Record<string, LeadState>> = {
  nuevas: 'new',
  contactadas: 'contacted',
  'en-gestion': 'managed',
  archivadas: 'archived',
}
export const LEAD_STATUS_PARAM = {
  new: 'nuevas',
  contacted: 'contactadas',
  managed: 'en-gestion',
  archived: 'archivadas',
} as const

export function parseLeadFilters(params: Params): LeadFilters {
  const one = (key: string) => (typeof params[key] === 'string' ? params[key].trim() : '')
  const date = (key: string) => (/^\d{4}-\d{2}-\d{2}$/.test(one(key)) ? one(key) : '')
  const page = Number(one('pagina'))
  return {
    estado: STATUS_PARAM[one('estado')] ?? '',
    q: one('q').slice(0, 80),
    orden: one('orden') === 'antiguas' ? 'antiguas' : 'recientes',
    activo: /^(TLV|VEH)-\d{4,8}$/i.test(one('activo')) ? one('activo').toUpperCase() : '',
    desde: date('desde'),
    hasta: date('hasta'),
    pagina: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  }
}
