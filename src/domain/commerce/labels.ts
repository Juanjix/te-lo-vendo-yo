/** Spanish labels of the commercial operation (RFC-006). Single source for the staff area. */
import { isDate, longDate } from './dates'
import { formatMoney } from './money'

export const STAGE_LABELS = {
  new: 'Por contactar',
  contacted: 'Contactada',
  negotiating: 'En negociación',
  reserved: 'Reservada',
  won: 'Ganada',
  lost: 'Perdida',
} as const
export type Stage = keyof typeof STAGE_LABELS
export const OPEN_STAGES = ['new', 'contacted', 'negotiating', 'reserved'] as const
export const isOpenStage = (stage: Stage): boolean => stage !== 'won' && stage !== 'lost'

export const SOURCE_LABELS = {
  inquiry: 'Formulario de la publicación',
  whatsapp: 'WhatsApp',
  phone: 'Llamada',
  in_person: 'En persona',
  referral: 'Recomendación',
  other: 'Otro',
} as const
export type Source = keyof typeof SOURCE_LABELS

/** Business model v2: who brought the buyer. Only a person decides it. */
export const ATTRIBUTION_LABELS = {
  pending: 'Atribución por revisar',
  tlv: 'Comprador de TE LO VENDO YO',
  owner: 'Comprador del propietario',
} as const
export type Attribution = keyof typeof ATTRIBUTION_LABELS

/** What the team understood. It is not a check of solvency. */
export const QUALIFICATION_LABELS = {
  unreviewed: 'Sin calificar',
  qualified: 'Interés serio',
  not_qualified: 'No avanza por ahora',
} as const
export const TIMEFRAME_LABELS = {
  now: 'Ya mismo',
  this_month: 'En el mes',
  this_quarter: 'En tres meses',
  later: 'Más adelante',
  unknown: 'No lo sabe',
} as const

/** The last two are set by the system when the asset is sold or withdrawn. */
export const LOST_REASON_LABELS = {
  price: 'El precio',
  condition: 'El estado del activo',
  financing: 'No consiguió financiación',
  unresponsive: 'Dejó de responder',
  bought_elsewhere: 'Compró otro',
  other: 'Otro motivo',
  asset_sold: 'El activo se vendió',
  asset_withdrawn: 'El activo se retiró',
} as const
export type LostReason = keyof typeof LOST_REASON_LABELS
export const MANUAL_LOST_REASONS = [
  'price',
  'condition',
  'financing',
  'unresponsive',
  'bought_elsewhere',
  'other',
] as const satisfies readonly LostReason[]

export const FOLLOW_UP_KIND_LABELS = {
  call: 'Llamar',
  whatsapp: 'Escribir por WhatsApp',
  email: 'Escribir un correo',
  visit: 'Visita',
  other: 'Otra tarea',
} as const
export type FollowUpKind = keyof typeof FOLLOW_UP_KIND_LABELS

export const OFFER_STATUS_LABELS = {
  received: 'Recibida',
  under_review: 'En evaluación',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
  withdrawn: 'Retirada',
} as const
export type OfferStatus = keyof typeof OFFER_STATUS_LABELS
/** What can follow each state (the database enforces the same). */
export const OFFER_NEXT: Readonly<Record<OfferStatus, readonly OfferStatus[]>> = {
  received: ['under_review', 'accepted', 'rejected', 'withdrawn'],
  under_review: ['accepted', 'rejected', 'withdrawn'],
  accepted: ['withdrawn'],
  rejected: [],
  withdrawn: [],
}
export const OFFER_SIDE_LABELS = { buyer: 'Oferta del comprador', owner: 'Contraoferta' } as const

export const RESERVATION_STATUS_LABELS = {
  active: 'Vigente',
  cancelled: 'Cancelada',
  expired: 'Vencida',
  fulfilled: 'Terminó en venta',
} as const

export const COMMISSION_STATUS_LABELS = {
  estimated: 'Estimada',
  agreed: 'Acordada',
  confirmed: 'Confirmada para cobrar',
  void: 'Anulada',
} as const
export type CommissionStatus = keyof typeof COMMISSION_STATUS_LABELS

/** What is collected is a sum of payments, not a state: the label says both. */
export function commissionSituation(
  status: CommissionStatus,
  amount: number,
  collected: number,
): string {
  if (status !== 'confirmed') return COMMISSION_STATUS_LABELS[status]
  if (collected >= amount) return 'Cobrada'
  return collected > 0 ? 'Cobrada en parte' : 'Pendiente de cobro'
}

const CONTACT_LABELS: Readonly<Record<string, string>> = {
  call: 'Llamada',
  whatsapp: 'WhatsApp',
  email: 'Correo',
  visit: 'Visita',
}
const SYSTEM_LABELS: Readonly<Record<string, string>> = {
  'stage_change:opened': 'Se abrió la oportunidad',
  'stage_change:inquiry_added': 'Se sumó otra consulta de la misma persona',
  'follow_up:scheduled': 'Se programó un seguimiento',
  'follow_up:rescheduled': 'Se reprogramó un seguimiento',
  'follow_up:completed': 'Se completó un seguimiento',
  'follow_up:cancelled': 'Se canceló un seguimiento',
  'offer:offer_received': 'Oferta recibida',
  'offer:counter_offer': 'Contraoferta',
  'offer:under_review': 'Oferta en evaluación',
  'offer:accepted': 'Oferta aceptada',
  'offer:rejected': 'Oferta rechazada',
  'offer:withdrawn': 'Oferta retirada',
  'reservation:reserved': 'Se reservó el activo',
  'reservation:extended': 'Se cambió el vencimiento de la reserva',
  'reservation:cancelled': 'Se canceló la reserva',
  'reservation:expired': 'Venció la reserva',
  'sale:confirmed': 'Se confirmó la venta',
  'sale:corrected': 'Se corrigió la venta',
  'sale:annulled': 'Se anuló la venta',
  'sale:attributed_tlv': 'La venta se atribuyó a TE LO VENDO YO',
  'sale:attributed_owner': 'La venta se atribuyó al propietario',
  'sale:attributed_pending': 'La atribución volvió a revisión',
  'presentation:to_owner': 'Se presentó la persona al propietario',
  'qualification:qualified': 'Se calificó: interés serio',
  'qualification:not_qualified': 'Se calificó: no avanza por ahora',
  'qualification:unreviewed': 'Se quitó la calificación',
}

/** One line of the history. Contacts are what a person says happened: nothing else verifies them. */
export function activityLabel(kind: string, detail: string | null): string {
  if (kind === 'note') return 'Nota'
  const contact = CONTACT_LABELS[kind]
  if (contact) {
    if (detail === 'no_show') return `${contact}: no se presentó`
    if (detail === 'no_answer') return `${contact}: sin respuesta`
    return kind === 'visit' ? 'Visita realizada' : `${contact}: hablaron`
  }
  const known = SYSTEM_LABELS[`${kind}:${detail}`]
  if (known) return known
  const [from, to] = (detail ?? '').split('>')
  if (from && to && Object.hasOwn(STAGE_LABELS, from) && Object.hasOwn(STAGE_LABELS, to))
    return `Pasó de «${STAGE_LABELS[from as Stage]}» a «${STAGE_LABELS[to as Stage]}»`
  return 'Otra actividad'
}

/** Bodies written by the system carry ISO dates and plain amounts. */
export function activityBody(origin: string, body: string | null): string {
  if (!body || origin !== 'system') return body ?? ''
  const amount = /^(COP|USD) (\d+(?:\.\d+)?)$/.exec(body)
  if (amount?.[1] && amount[2]) return formatMoney(Number(amount[2]), amount[1])
  return body.replace(/\d{4}-\d{2}-\d{2}/g, (date) => (isDate(date) ? longDate(date) : date))
}

export const NOTICE_LABELS: Readonly<Record<string, string>> = {
  lead_received: 'Consulta nueva',
  seller_request: 'Pedido de asesoría',
  listing_submitted: 'Publicación para revisar',
  listing_corrected: 'Volvió corregida',
  follow_up_today: 'Seguimiento para hoy',
  follow_up_overdue: 'Seguimiento vencido',
  reservation_expiring: 'Reserva por vencer',
  reservation_expired: 'Reserva vencida',
  sale_registered: 'Venta registrada',
  commission_pending: 'Comisión por cobrar',
}
export function noticePath(kind: string, id: string): string {
  if (kind === 'lead_received') return `/admin/consultas/${id}`
  if (kind === 'seller_request') return '/admin/asesorias'
  if (kind.startsWith('listing_')) return `/admin/inventario/${id}`
  if (kind === 'sale_registered' || kind === 'commission_pending') return `/admin/ventas/${id}`
  return `/admin/oportunidades/${id}`
}

/** DETAIL of error TLV09 and TLV03 (migrations 20261224…) → what happened and what to do. */
const CONFLICTS: Readonly<Record<string, string>> = {
  attribution_owner: 'El comprador es del propietario: esta venta no lleva comisión.',
  attribution_pending: 'Primero decidí quién trajo al comprador.',
  no_opportunity:
    'Para atribuirla al equipo tiene que salir de una oportunidad. Anulá esta venta, reabrí la oportunidad del comprador y confirmala desde ahí.',
  price_unknown: 'Falta el precio final de la venta.',
  sale_required: 'Para marcarlo como vendido hay que registrar la venta.',
  asset_unavailable: 'El activo ya se vendió o se retiró.',
  asset_not_free:
    'El activo está reservado. Terminá esa reserva, o devolvelo a «Disponible» desde el inventario.',
  active_reservation: 'Hay una reserva vigente. Primero hay que terminarla desde su oportunidad.',
  already_sold: 'Este activo ya tiene una venta registrada.',
  buyer_already_open: 'Esta persona ya tiene una oportunidad abierta por el mismo activo.',
  commission_collected:
    'Esta comisión tiene cobros registrados. Revertilos primero, con su motivo.',
  commission_not_confirmed: 'Antes de registrar un cobro, confirmá que la comisión ya corresponde.',
  commission_standing: 'Hay una comisión vigente. Anulala primero, con su motivo.',
  follow_up_finished: 'Ese seguimiento ya estaba terminado.',
  key_reused:
    'Un intento anterior con otros datos ya se guardó. Mirá los datos actuales antes de repetirlo.',
  lead_has_opportunity: 'Esta consulta se sigue desde su oportunidad.',
  no_authorization: 'Falta una autorización comercial vigente del propietario para esa fecha.',
  not_contacted: 'Primero registrá que hablaste con la persona.',
  offer_already_accepted: 'Ya hay una oferta aceptada. Retirala antes de aceptar otra.',
  offer_not_accepted: 'Solo una oferta aceptada puede respaldar la reserva.',
  opportunity_closed: 'La oportunidad está cerrada.',
  payment_exceeds: 'El cobro supera lo que falta cobrar.',
  payment_reversed: 'Ese cobro ya estaba revertido.',
  reservation_ended: 'Esa reserva ya había terminado.',
  sale_annulled: 'Esa venta está anulada.',
}
/** Errors that belong to one field of the form. */
const FIELD_ERRORS: Readonly<Record<string, readonly [string, string]>> = {
  amount: [
    'amount',
    'Revisá el importe: mayor que cero, sin centavos en pesos y con dos decimales como máximo en dólares.',
  ],
  basis: ['basis', 'Contá cómo se contactó y que aceptó que lo llamen.'],
  body: ['body', 'Escribí la nota.'],
  closed_on: ['date', 'Elegí una fecha de hoy o anterior, de hasta un año atrás.'],
  currency: ['currency', 'Un porcentaje usa la misma moneda que la venta.'],
  due_on: ['date', 'Elegí una fecha desde hoy.'],
  exception: ['note', 'No es la condición vigente: explicá la excepción.'],
  note: ['note', 'Contá el motivo.'],
  offered_on: ['date', 'Elegí una fecha de hoy o anterior.'],
  paid_on: ['date', 'Elegí una fecha de hoy o anterior.'],
  rate: ['rate', 'Escribí un porcentaje mayor que 0 y de hasta 100.'],
  reason: ['reason', 'Escribí el motivo, de 5 letras como mínimo.'],
  terms_source: ['terms_source', 'Indicá de dónde sale la condición.'],
  unchanged: ['reason', 'No cambiaste ningún dato.'],
}

export function commerceError(error: {
  code?: string | null
  details?: string | null
}): { message: string; errors?: Record<string, string> } | null {
  const detail = error.details ?? ''
  if (error.code === 'TLV09')
    return { message: CONFLICTS[detail] ?? 'La operación choca con otra que ya existe.' }
  const field = error.code === 'TLV03' ? FIELD_ERRORS[detail] : undefined
  return field ? { message: 'Revisá los datos marcados.', errors: { [field[0]]: field[1] } } : null
}
