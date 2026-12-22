/**
 * Spanish labels of owner acquisition (RFC-006.1). A prospect is an owner who may hire the service;
 * buyers are in ../commerce.
 */
export const PROSPECT_STAGE_LABELS = {
  new: 'Por contactar',
  contacted: 'Contactado',
  interested: 'Interesado',
  proposal_sent: 'Propuesta enviada',
  contracted: 'Cliente',
  lost: 'Perdido',
} as const
export type ProspectStage = keyof typeof PROSPECT_STAGE_LABELS
/** Columns of the board. A client is not «open»: it has its own view. */
export const OPEN_PROSPECT_STAGES = ['new', 'contacted', 'interested', 'proposal_sent'] as const
export const isLiveProspect = (stage: ProspectStage): boolean => stage !== 'lost'

export const PARTY_LABELS = { person: 'Persona', company: 'Empresa' } as const
export type Party = keyof typeof PARTY_LABELS

/** How the owner first arrived. «web» is also what a request of the site becomes. */
export const PROSPECT_SOURCE_LABELS = {
  facebook_marketplace: 'Facebook Marketplace',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  web: 'Sitio web',
  whatsapp: 'WhatsApp',
  referral: 'Recomendación',
  construction_company: 'Empresa constructora',
  direct: 'Contacto directo',
  other: 'Otro',
} as const
export type ProspectSource = keyof typeof PROSPECT_SOURCE_LABELS
export const isProspectSource = (value: string): value is ProspectSource =>
  Object.hasOwn(PROSPECT_SOURCE_LABELS, value)

export const PROSPECT_LOST_REASON_LABELS = {
  not_interested: 'No le interesa el servicio',
  price: 'El precio del servicio',
  sells_alone: 'Prefiere vender por su cuenta',
  unresponsive: 'Dejó de responder',
  other: 'Otro motivo',
} as const
export type ProspectLostReason = keyof typeof PROSPECT_LOST_REASON_LABELS

export const ASSET_KIND_LABELS = {
  machinery: 'Maquinaria',
  vehicle: 'Carro o camioneta',
} as const

/** Query string of the board. */
export const PROSPECT_VIEW_PARAM = {
  '': 'Abiertos',
  'por-contactar': 'Por contactar',
  clientes: 'Clientes',
  perdidos: 'Perdidos',
} as const
export type ProspectView = keyof typeof PROSPECT_VIEW_PARAM
export const isProspectView = (value: string): value is ProspectView =>
  Object.hasOwn(PROSPECT_VIEW_PARAM, value)

const CONTACT_LABELS: Readonly<Record<string, string>> = {
  call: 'Llamada',
  whatsapp: 'WhatsApp',
  email: 'Correo',
  visit: 'Visita',
}
const SYSTEM_LABELS: Readonly<Record<string, string>> = {
  'note:created': 'Se anotó el prospecto',
  'request:created': 'Llegó desde un pedido de asesoría',
  'request:joined': 'Se sumó otro pedido de asesoría de la misma persona',
  'follow_up:scheduled': 'Se programó un seguimiento',
  'follow_up:rescheduled': 'Se reprogramó un seguimiento',
  'follow_up:completed': 'Se completó un seguimiento',
  'follow_up:cancelled': 'Se canceló un seguimiento',
  'assignment:assigned': 'Cambió el responsable',
  'assignment:none': 'Quedó sin responsable',
  'update:details': 'Se completaron o corrigieron sus datos',
  'update:phone': 'Cambió el teléfono',
  'update:do_not_contact': 'Pidió que no lo contacten',
  'update:contact_allowed': 'Se puede volver a contactar',
  'contact_person:added': 'Se agregó un contacto',
  'contact_person:archived': 'Se archivó un contacto',
  'proposal:created': 'Se preparó una propuesta',
  'proposal:sent': 'Se marcó una propuesta como enviada',
  'proposal:rejected': 'Rechazó la propuesta',
  'proposal:expired': 'La propuesta venció sin respuesta',
  'proposal:cancelled': 'Se retiró una propuesta',
  'proposal:revised': 'Se revisó una propuesta',
  'proposal:renewal': 'Se preparó una renovación',
  'service:contracted': 'Contrató el servicio',
}

/** One line of the history of a prospect. Contacts are what a person says happened. */
export function prospectActivityLabel(kind: string, detail: string | null): string {
  if (kind === 'note' && !detail) return 'Nota'
  const contact = CONTACT_LABELS[kind]
  if (contact) {
    if (detail === 'no_show') return `${contact}: no se presentó`
    if (detail === 'no_answer') return `${contact}: sin respuesta`
    return kind === 'visit' ? 'Visita realizada' : `${contact}: hablaron`
  }
  if (kind === 'update' && detail?.includes('.')) return 'Se actualizaron sus datos'
  const known = SYSTEM_LABELS[`${kind}:${detail}`]
  if (known) return known
  const [from, to] = (detail ?? '').split('>')
  if (
    from &&
    to &&
    Object.hasOwn(PROSPECT_STAGE_LABELS, from) &&
    Object.hasOwn(PROSPECT_STAGE_LABELS, to)
  )
    return `Pasó de «${PROSPECT_STAGE_LABELS[from as ProspectStage]}» a «${PROSPECT_STAGE_LABELS[to as ProspectStage]}»`
  return 'Otra actividad'
}
