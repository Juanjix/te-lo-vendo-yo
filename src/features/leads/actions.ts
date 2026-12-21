'use server'

import { headers } from 'next/headers'
import { INQUIRY_CONSENT } from '@/config/consents'
import { areInquiriesEnabled } from '@/config/flags'
import { parseInquiry } from '@/domain/leads/inquiry'
import { createAnonymousClient } from '@/lib/supabase/server'

export interface InquiryState {
  readonly status: 'editing' | 'received' | 'failed'
  readonly message?: string
  readonly errors?: Readonly<Record<string, string>>
  readonly reference?: string
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const RETRY = 'No pudimos registrar tu consulta. Lo que escribiste sigue acá: probá de nuevo.'

/**
 * Buyer inquiry. Anonymous client: the database function finds the asset from the public address,
 * so the browser never says which asset, price or state it is. «Received» means the row exists.
 */
export async function sendInquiry(_previous: InquiryState, form: FormData): Promise<InquiryState> {
  if (!areInquiriesEnabled()) return { status: 'failed', message: RETRY }
  const raw = Object.fromEntries(
    [...form].filter((e): e is [string, string] => typeof e[1] === 'string'),
  )
  const parsed = parseInquiry(raw)
  if (!parsed.ok)
    return { status: 'failed', message: 'Revisá los datos marcados.', errors: parsed.errors }
  // Hidden field that only automatic senders fill in: same answer, nothing stored.
  if (raw.asunto_2) return { status: 'received', reference: 'CON-000000' }
  if (!UUID.test(raw.key ?? '')) return { status: 'failed', message: RETRY }

  const db = createAnonymousClient()
  if (!db) return { status: 'failed', message: RETRY }
  const { interest, name, phone, message } = parsed.data
  // Only for the frequency limit: the database keeps a daily salted hash, never the address.
  const client = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim()
  const { data, error } = await db.rpc('submit_listing_inquiry', {
    p_slug: raw.slug ?? '',
    p_idempotency_key: raw.key!,
    p_interest: interest,
    p_name: name,
    p_phone: phone,
    p_message: message,
    p_consent_version: INQUIRY_CONSENT.version,
    ...(client ? { p_client: client } : {}),
  })
  if (error?.code === 'P0002')
    return {
      status: 'failed',
      message: 'Este activo ya no recibe consultas: se vendió o se retiró.',
    }
  if (error?.code === 'TLV08')
    return {
      status: 'failed',
      message: 'Por ahora no estamos recibiendo consultas desde el sitio. No guardamos tus datos.',
    }
  if (error?.code === 'TLV07')
    return {
      status: 'failed',
      message: 'Recibimos muchas consultas seguidas. Esperá unos minutos y probá de nuevo.',
    }
  if (error || !data) return { status: 'failed', message: RETRY }
  return { status: 'received', reference: data }
}
