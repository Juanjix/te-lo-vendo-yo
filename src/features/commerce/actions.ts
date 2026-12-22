'use server'

import { headers } from 'next/headers'
import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { SELLER_REQUEST_CONSENT } from '@/config/consents'
import { areSellerRequestsEnabled } from '@/config/flags'
import { isDate } from '@/domain/commerce/dates'
import {
  ATTRIBUTION_LABELS,
  MANUAL_LOST_REASONS,
  QUALIFICATION_LABELS,
  SOURCE_LABELS,
  TIMEFRAME_LABELS,
} from '@/domain/commerce/labels'
import { isCurrency, parseAmount, parseRate, type Currency } from '@/domain/commerce/money'
import { UUID } from '@/domain/commerce/queries'
import { parseSellerRequest } from '@/domain/commerce/seller-request'
import { sanitizeParagraphs } from '@/domain/inventory/draft-form'
import { parseColombianPhone } from '@/domain/validation/phone'
import { sanitizeText } from '@/domain/validation/text'
import type { ActionState } from '@/features/inventory/actions'
import type { InquiryState } from '@/features/leads/actions'
import { createAnonymousClient } from '@/lib/supabase/server'
import { runAcquisition } from '@/features/acquisition/actions'
import { operationResult } from '@/server/acquisition/queries'
import { getStaffSession, staffDenial } from '@/server/auth/staff'
import { type DbError, type Errors, failed, invalid } from '@/server/commerce/outcome'

/**
 * Commercial operations (RFC-006). These actions read the form and translate the answer. Every rule
 * —who may, from which state, how much, whether it clashes with something else— is in the database
 * functions, which check it again whatever the browser sends.
 */
/**
 * Whether an operation whose answer was lost was saved. Only the person who sent it gets «saved»: the
 * database compares the key with the session, so a key copied from another tab or user says nothing.
 */
export async function checkOperation(
  key: string,
): Promise<{ readonly state: 'saved' | 'missing' | 'unknown'; readonly result?: string }> {
  const session = await getStaffSession()
  if (!session || typeof key !== 'string') return { state: 'unknown' }
  const found = await operationResult(session.db, key)
  if (found.kind === 'saved') return { state: 'saved', result: found.result }
  return { state: found.kind }
}

export async function runCommerce(form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const { db } = session
  const text = (name: string) => {
    const value = form.get(name)
    return typeof value === 'string' ? value : ''
  }
  const long = (name: string, max = 1000) => sanitizeParagraphs(text(name), max)
  const id = text('id')
  const key = text('key')
  const intent = text('do')
  if (id && !UUID.test(id)) return invalid({})
  if (key && !UUID.test(key)) return invalid({})

  const errors: Errors = {}
  const date = (name = 'date') => {
    const value = text(name)
    if (!isDate(value)) errors[name] = 'Elegí una fecha.'
    return value
  }
  const time = () => (/^\d{2}:\d{2}$/.test(text('time')) ? { p_due_time: text('time') } : {})
  const currency = (): Currency => {
    const value = text('currency')
    if (isCurrency(value)) return value
    errors.currency = 'Elegí la moneda.'
    return 'COP'
  }
  const amount = (name = 'amount'): number => {
    const value = parseAmount(text(name), currency())
    if (value === null)
      errors[name] =
        text('currency') === 'USD'
          ? 'Escribí el importe con puntos de miles y, si hace falta, coma y dos decimales: 88.000,50.'
          : 'Escribí el importe en pesos enteros: 385.000.000.'
    return value ?? 0
  }
  const reason = (name = 'reason') => {
    const value = long(name, 500)
    if (value.length < 5) errors[name] = 'Escribí el motivo, de 5 letras como mínimo.'
    return value
  }

  type Result = { error: DbError | null }
  /** Runs the operation only when the form is complete, and answers in Spanish. */
  const run = async (operation: () => PromiseLike<Result>, done: string): Promise<ActionState> => {
    if (Object.keys(errors).length) return invalid(errors)
    const { error } = await operation()
    if (error) return failed(error)
    // Nothing of the staff area is cached on the server: re-reading the open page is enough.
    refresh()
    return { ok: true, message: done }
  }

  if (intent.startsWith('acq-')) return runAcquisition(intent, form, db)

  switch (intent) {
    // ------------------------------------------------------------ opportunities
    case 'open-opportunity': {
      const { data, error } = await db.rpc('open_opportunity', { p_lead_id: id })
      if (error) return failed(error)
      refresh()
      redirect(`/admin/oportunidades/${data}`)
      break
    }
    case 'create-opportunity': {
      const name = sanitizeText(text('name'), 80)
      const phone = parseColombianPhone(text('phone'))
      const basis = sanitizeText(text('basis'), 200)
      const source = text('source')
      const asset = text('asset')
      if (!UUID.test(asset)) errors.asset = 'Elegí el activo.'
      if (name.length < 2) errors.name = 'Escribí el nombre.'
      if (!phone) errors.phone = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
      if (basis.length < 3) errors.basis = 'Contá cómo se contactó y que aceptó que lo llamen.'
      if (source === 'inquiry' || !Object.hasOwn(SOURCE_LABELS, source))
        errors.source = 'Elegí cómo llegó.'
      if (Object.keys(errors).length || !phone) return invalid(errors)
      const { data, error } = await db.rpc('create_manual_opportunity', {
        p_asset_id: asset,
        p_source: source as Exclude<keyof typeof SOURCE_LABELS, 'inquiry'>,
        p_name: name,
        p_phone: `+57${phone.digits}`,
        p_basis: basis,
      })
      if (error) return failed(error)
      refresh()
      redirect(`/admin/oportunidades/${data}`)
      break
    }
    case 'assign': {
      const user = text('user')
      return run(
        () =>
          db.rpc('assign_opportunity', {
            p_opportunity_id: id,
            p_user_id: (UUID.test(user) ? user : null) as string,
          }),
        'Responsable actualizado.',
      )
    }
    case 'activity': {
      const kind = text('kind')
      if (!['note', 'call', 'whatsapp', 'email', 'visit', 'presentation'].includes(kind))
        errors.kind = 'Elegí qué pasó.'
      const body = long('body')
      if (kind === 'note' && body.length < 2) errors.body = 'Escribí la nota.'
      const reached = text('reached') === 'yes'
      if (['call', 'whatsapp', 'email'].includes(kind) && !text('reached'))
        errors.reached = 'Indicá si la persona respondió.'
      return run(
        () =>
          db.rpc('record_activity', {
            p_opportunity_id: id,
            p_kind: kind as 'note',
            p_body: body,
            p_reached: reached,
            ...(key ? { p_idempotency_key: key } : {}),
          }),
        kind === 'note'
          ? 'Nota guardada.'
          : kind === 'presentation'
            ? 'Presentación registrada.'
            : 'Contacto registrado.',
      )
    }
    case 'qualify': {
      const qualification = text('qualification')
      if (!Object.hasOwn(QUALIFICATION_LABELS, qualification))
        errors.qualification = 'Elegí una opción.'
      const timeframe = text('timeframe')
      const budget = text('amount') ? amount() : null
      return run(
        () =>
          db.rpc('qualify_buyer', {
            p_opportunity_id: id,
            p_qualification: qualification as 'qualified',
            p_timeframe: (Object.hasOwn(TIMEFRAME_LABELS, timeframe) ? timeframe : null) as 'now',
            p_intent: sanitizeText(text('intent'), 300),
            p_budget_max: budget as number,
            p_budget_currency: text('currency'),
          }),
        'Calificación guardada.',
      )
    }
    case 'negotiating':
    case 'contacted':
      return run(
        () => db.rpc('move_opportunity', { p_opportunity_id: id, p_to: intent }),
        intent === 'negotiating' ? 'Pasó a negociación.' : 'Volvió a contactada.',
      )
    case 'lose': {
      const why = text('reason')
      if (!(MANUAL_LOST_REASONS as readonly string[]).includes(why))
        errors.reason = 'Elegí el motivo.'
      const note = long('note', 500)
      if (why === 'other' && note.length < 2) errors.note = 'Contá el motivo.'
      return run(
        () =>
          db.rpc('close_opportunity', {
            p_opportunity_id: id,
            p_reason: why as (typeof MANUAL_LOST_REASONS)[number],
            p_note: note,
          }),
        'Quedó como perdida. Su historial se conserva.',
      )
    }
    case 'reopen': {
      const note = reason('note')
      return run(
        () => db.rpc('reopen_opportunity', { p_opportunity_id: id, p_note: note }),
        'Oportunidad reabierta.',
      )
    }

    // ------------------------------------------------------------ follow-ups
    case 'schedule': {
      const action = sanitizeText(text('action'), 200)
      if (action.length < 3) errors.action = 'Escribí qué hay que hacer.'
      const kind = text('kind')
      if (!['call', 'whatsapp', 'email', 'visit', 'other'].includes(kind))
        errors.kind = 'Elegí el tipo.'
      const due = date()
      return run(
        () =>
          db.rpc('schedule_follow_up', {
            p_opportunity_id: id,
            p_kind: kind as 'call',
            p_action: action,
            p_due_on: due,
            ...time(),
          }),
        'Seguimiento programado.',
      )
    }
    case 'complete': {
      const reached = text('reached')
      return run(
        () =>
          db.rpc('complete_follow_up', {
            p_follow_up_id: id,
            p_result: long('result'),
            ...(reached ? { p_reached: reached === 'yes' } : {}),
          }),
        'Seguimiento completado.',
      )
    }
    case 'reschedule': {
      const due = date()
      return run(
        () => db.rpc('reschedule_follow_up', { p_follow_up_id: id, p_due_on: due, ...time() }),
        'Seguimiento reprogramado.',
      )
    }
    case 'cancel-follow-up':
      return run(() => db.rpc('cancel_follow_up', { p_follow_up_id: id }), 'Seguimiento cancelado.')

    // ------------------------------------------------------------ offers and reservations
    case 'offer': {
      const [money, value, on] = [currency(), amount(), date()]
      return run(
        () =>
          db.rpc('record_offer', {
            p_opportunity_id: id,
            p_side: text('side') === 'owner' ? 'owner' : 'buyer',
            p_amount: value,
            p_currency: money,
            p_offered_on: on,
            p_note: long('note'),
            p_idempotency_key: key,
          }),
        'Oferta registrada.',
      )
    }
    case 'offer-status': {
      const status = text('status')
      if (!['under_review', 'accepted', 'rejected', 'withdrawn'].includes(status))
        return invalid({})
      return run(
        () => db.rpc('set_offer_status', { p_offer_id: id, p_status: status as 'accepted' }),
        status === 'accepted'
          ? 'Oferta aceptada. Todavía no es una reserva ni una venta.'
          : 'Oferta actualizada.',
      )
    }
    case 'reserve': {
      const offer = text('offer')
      const expires = text('date') ? { p_expires_on: date() } : {}
      return run(
        () =>
          db.rpc('reserve_asset', {
            p_opportunity_id: id,
            ...(UUID.test(offer) ? { p_offer_id: offer } : {}),
            ...expires,
            p_note: long('note', 500),
          }),
        'Activo reservado para esta persona.',
      )
    }
    case 'extend-reservation': {
      const expires = date()
      return run(
        () => db.rpc('extend_reservation', { p_reservation_id: id, p_expires_on: expires }),
        'Vencimiento actualizado.',
      )
    }
    case 'end-reservation': {
      const why = reason()
      return run(
        () => db.rpc('end_reservation', { p_reservation_id: id, p_reason: why }),
        'Reserva terminada. El activo volvió a estar disponible.',
      )
    }

    // ------------------------------------------------------------ sales
    case 'sale': {
      const [money, value, on] = [currency(), amount(), date()]
      return run(
        () =>
          db.rpc('confirm_sale', {
            p_opportunity_id: id,
            p_final_price: value,
            p_currency: money,
            p_closed_on: on,
            p_notes: long('note'),
            p_withdraw_listing: text('listing') === 'withdraw',
            p_idempotency_key: key,
          }),
        'Venta confirmada.',
      )
    }
    case 'correct-sale': {
      // Only a sale of the owner may have no price: the database checks it.
      const value = text('amount') ? amount() : null
      const [money, on, why] = [currency(), date(), reason()]
      return run(
        () =>
          db.rpc('correct_sale', {
            p_sale_id: id,
            p_final_price: value as number,
            p_currency: money,
            p_closed_on: on,
            p_notes: long('note'),
            p_reason: why,
          }),
        'Venta corregida. Los datos anteriores quedan en el historial.',
      )
    }
    case 'owner-sale': {
      const value = text('amount') ? amount() : null
      const [money, on] = [currency(), date()]
      return run(
        () =>
          db.rpc('record_owner_sale', {
            p_asset_id: id,
            p_final_price: value as number,
            p_currency: money,
            p_closed_on: on,
            p_notes: long('note'),
            p_idempotency_key: key,
          }),
        'Venta del propietario registrada.',
      )
    }
    case 'attribute': {
      const attribution = text('attribution')
      if (!Object.hasOwn(ATTRIBUTION_LABELS, attribution)) errors.attribution = 'Elegí una opción.'
      const why = reason()
      return run(
        () =>
          db.rpc('set_sale_attribution', {
            p_sale_id: id,
            p_attribution: attribution as 'tlv',
            p_reason: why,
          }),
        'Atribución guardada. Las anteriores quedan en el historial.',
      )
    }
    case 'annul-sale': {
      const why = reason()
      return run(
        () => db.rpc('annul_sale', { p_sale_id: id, p_reason: why }),
        'Venta anulada. El activo quedó disponible y sin publicar.',
      )
    }

    // ------------------------------------------------------------ commissions
    case 'commission': {
      // «standard»: the terms in force, over the closing price the database already has.
      const standard = text('method') === 'standard'
      const method = standard ? 'percentage' : text('method')
      if (!['percentage', 'fixed', 'manual'].includes(method)) errors.method = 'Elegí el método.'
      const terms = sanitizeText(text('terms_source'), 200)
      if (terms.length < 3) errors.terms_source = 'Indicá de dónde sale la condición.'
      const money = currency()
      const percentage = method === 'percentage'
      const rate = percentage ? parseRate(text('rate')) : null
      if (percentage && rate === null)
        errors.rate = 'Escribí un porcentaje mayor que 0 y de hasta 100, por ejemplo 3,5.'
      const base = percentage && !standard ? amount('base') : null
      const value = percentage ? null : amount()
      return run(
        () =>
          db.rpc('record_commission', {
            p_sale_id: id,
            p_status: text('status') === 'agreed' ? 'agreed' : 'estimated',
            p_method: method as 'fixed',
            p_rate_bp: rate as number,
            p_base_amount: base as number,
            p_amount: value as number,
            p_currency: money,
            p_terms_source: terms,
            p_note: long('note'),
            ...(key ? { p_idempotency_key: key } : {}),
          }),
        'Comisión registrada.',
      )
    }
    case 'confirm-commission':
      return run(
        () => db.rpc('confirm_commission', { p_commission_id: id }),
        'Quedó pendiente de cobro.',
      )
    case 'void-commission': {
      const why = reason()
      return run(
        () => db.rpc('void_commission', { p_commission_id: id, p_reason: why }),
        'Comisión anulada.',
      )
    }
    case 'payment': {
      const [value, on] = [amount(), date()]
      const reference = sanitizeText(text('reference'), 120)
      if (reference.length < 2) errors.reference = 'Escribí cómo identificar el cobro.'
      return run(
        () =>
          db.rpc('record_commission_payment', {
            p_commission_id: id,
            p_amount: value,
            p_paid_on: on,
            p_reference: reference,
            p_idempotency_key: key,
          }),
        'Cobro registrado.',
      )
    }
    case 'reverse-payment': {
      const why = reason().slice(0, 120)
      return run(
        () => db.rpc('reverse_commission_payment', { p_payment_id: id, p_reason: why }),
        'Cobro revertido. Los dos movimientos quedan a la vista.',
      )
    }

    // ------------------------------------------------------------ requests and notices
    case 'seller-request': {
      const status = text('status')
      if (!['new', 'contacted', 'archived'].includes(status)) return invalid({})
      return run(
        () =>
          db.rpc('update_seller_request', {
            p_id: id,
            p_status: status as 'new',
            p_team_note: long('note', 500),
          }),
        'Pedido actualizado.',
      )
    }
    case 'read-notices':
      return run(
        () =>
          db.rpc('mark_notices_read', { p_keys: form.getAll('notice').map(String).slice(0, 500) }),
        'Avisos marcados como vistos.',
      )
    default:
      return { ok: false, message: 'Pedido no válido.' }
  }
}

const RETRY = 'No pudimos registrar tu pedido. Lo que escribiste sigue acá: probá de nuevo.'

/** Public request for help to sell. Anonymous client; «received» means the row exists. */
export async function sendSellerRequest(
  _previous: InquiryState,
  form: FormData,
): Promise<InquiryState> {
  if (!areSellerRequestsEnabled()) return { status: 'failed', message: RETRY }
  const raw = Object.fromEntries(
    [...form].filter((e): e is [string, string] => typeof e[1] === 'string'),
  )
  const parsed = parseSellerRequest(raw)
  if (!parsed.ok)
    return { status: 'failed', message: 'Revisá los datos marcados.', errors: parsed.errors }
  // Hidden field that only automatic senders fill in: same answer, nothing stored.
  if (raw.asunto_2) return { status: 'received', reference: 'ASE-000000' }
  const db = createAnonymousClient()
  if (!UUID.test(raw.key ?? '') || !db) return { status: 'failed', message: RETRY }
  const client = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim()
  const { data, error } = await db.rpc('submit_seller_request', {
    p_idempotency_key: raw.key!,
    p_kind: parsed.data.kind,
    p_description: parsed.data.description,
    p_name: parsed.data.name,
    p_phone: parsed.data.phone,
    p_city: parsed.data.city,
    p_consent_version: SELLER_REQUEST_CONSENT.version,
    ...(client ? { p_client: client } : {}),
  })
  if (error?.code === 'TLV08')
    return {
      status: 'failed',
      message: 'Por ahora no estamos recibiendo pedidos desde el sitio. No guardamos tus datos.',
    }
  if (error?.code === 'TLV07')
    return {
      status: 'failed',
      message: 'Recibimos muchos pedidos seguidos. Esperá unos minutos y probá de nuevo.',
    }
  if (error || !data) return { status: 'failed', message: RETRY }
  return { status: 'received', reference: data }
}
