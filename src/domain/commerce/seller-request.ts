/** Request for help to sell. Only what is needed to call back: what, where, name and phone. */
import { sanitizeText } from '../validation/text'
import { parseColombianPhone } from '../validation/phone'

export interface SellerRequest {
  readonly kind: 'machinery' | 'vehicle'
  readonly description: string
  readonly name: string
  readonly phone: string
  readonly city: string
}

export function parseSellerRequest(
  raw: Readonly<Record<string, string>>,
): { ok: true; data: SellerRequest } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const kind = raw.kind === 'machinery' || raw.kind === 'vehicle' ? raw.kind : null
  const description = sanitizeText(raw.description, 301)
  const name = sanitizeText(raw.name, 80)
  const city = sanitizeText(raw.city, 80)
  const phone = parseColombianPhone(raw.phone)
  if (!kind) errors.kind = 'Elegí qué querés vender.'
  if (description.length < 3) errors.description = 'Contanos qué es: por ejemplo, marca y año.'
  if (description.length > 300) errors.description = 'Usá como máximo 300 caracteres.'
  if (name.length < 2) errors.name = 'Escribí tu nombre.'
  if (!phone) errors.phone = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
  if (city.length === 1) errors.city = 'Escribí la ciudad completa, o dejala vacía.'
  if (raw.consent !== 'on') errors.consent = 'Necesitamos tu autorización para contactarte.'
  if (!kind || !phone || Object.keys(errors).length) return { ok: false, errors }
  return { ok: true, data: { kind, description, name, city, phone: `+57${phone.digits}` } }
}
