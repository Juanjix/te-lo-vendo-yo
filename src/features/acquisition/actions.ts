import 'server-only'
import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  isProspectSource,
  PARTY_LABELS,
  PROSPECT_LOST_REASON_LABELS,
} from '@/domain/acquisition/labels'
import { END_REASON_LABELS } from '@/domain/acquisition/service'
import { isDate } from '@/domain/commerce/dates'
import { parseAmount } from '@/domain/commerce/money'
import { UUID } from '@/domain/commerce/queries'
import { sanitizeParagraphs } from '@/domain/inventory/draft-form'
import { parseColombianPhone } from '@/domain/validation/phone'
import { sanitizeText } from '@/domain/validation/text'
import type { ActionState } from '@/features/inventory/actions'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { type DbError, type Errors, failed, invalid } from '@/server/commerce/outcome'

/**
 * Owner acquisition and the professional service (RFC-006.1). Reads the form, calls one database
 * function and answers in Spanish. Every rule —who, from which state, how much— is checked again there.
 * Called by runCommerce() for every intent that starts with «acq-».
 */
export async function runAcquisition(
  intent: string,
  form: FormData,
  db: TypedSupabaseClient,
): Promise<ActionState> {
  const text = (name: string) => {
    const value = form.get(name)
    return typeof value === 'string' ? value : ''
  }
  const line = (name: string, max: number) => sanitizeText(text(name), max)
  const long = (name: string, max = 1000) => sanitizeParagraphs(text(name), max)
  const id = text('id')
  const key = text('key')
  if (id && !UUID.test(id)) return invalid({})
  if (key && !UUID.test(key)) return invalid({})
  const errors: Errors = {}
  const date = (name = 'date') => {
    const value = text(name)
    if (!isDate(value)) errors[name] = 'Elegí una fecha.'
    return value
  }
  const pesos = (name: string, required = true): number => {
    const raw = text(name).trim()
    if (!raw && !required) return 0
    const value = parseAmount(raw, 'COP')
    if (value === null) errors[name] = 'Escribí el importe en pesos enteros: 1.000.000.'
    return value ?? 0
  }
  /** An agreed adjustment can lower the price: «-200.000». */
  const signed = (name: string): number => {
    const raw = text(name).replace(/\s/g, '')
    if (!raw || raw === '0') return 0
    const negative = /^[-−]/.test(raw)
    const value = parseAmount(raw.replace(/^[-−+]/, ''), 'COP')
    if (value === null)
      errors[name] =
        'Escribí el ajuste en pesos enteros; si es un descuento, con un menos: -200.000.'
    return (value ?? 0) * (negative ? -1 : 1)
  }
  const phone = (name: string, required: boolean): string | null => {
    const raw = text(name).trim()
    if (!raw) {
      if (required)
        errors[name] = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
      return null
    }
    const parsed = parseColombianPhone(raw)
    if (!parsed) errors[name] = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
    return parsed ? `+57${parsed.digits}` : null
  }
  const email = (name: string): string => {
    const value = line(name, 160).toLowerCase()
    if (value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) errors[name] = 'Revisá el correo.'
    return value
  }
  const count = (name: string, required: boolean): number | null => {
    const raw = text(name).trim()
    if (!raw && !required) return null
    const value = Number(raw)
    if (!Number.isInteger(value) || value < 1 || value > 999)
      errors[name] = 'Escribí una cantidad de 1 a 999.'
    return Number.isInteger(value) ? value : null
  }
  const needKey = () => {
    if (!key) errors.form = 'Volvé a cargar la página e intentá otra vez.'
  }

  type Result = { error: DbError | null }
  const run = async (operation: () => PromiseLike<Result>, done: string): Promise<ActionState> => {
    if (Object.keys(errors).length) return invalid(errors)
    const { error } = await operation()
    if (error) return failed(error)
    refresh()
    return { ok: true, message: done }
  }
  /** Creates something and opens it: the same key gives the same record, so a retry lands there too. */
  const open = async (
    operation: () => PromiseLike<{ data: unknown; error: DbError | null }>,
    path: string,
  ): Promise<ActionState> => {
    if (Object.keys(errors).length) return invalid(errors)
    const { data, error } = await operation()
    if (error) return failed(error)
    refresh()
    redirect(`${path}/${String(data)}`)
  }

  /** Data of a prospect, shared by the quick entry and the later edit. */
  const details = () => ({
    p_contact_name: line('contact_name', 80),
    p_email: email('email'),
    p_location: line('location', 120),
    p_source_reference: line('source_reference', 300),
    p_machine_count: count('machine_count', false) as number,
    p_machine_types: line('machine_types', 200),
    p_notes: long('notes'),
  })
  const party = () => {
    const value = text('party') || 'person'
    if (!Object.hasOwn(PARTY_LABELS, value)) errors.party = 'Elegí una opción.'
    return value as keyof typeof PARTY_LABELS
  }
  const name = () => {
    const value = line('name', 120)
    if (value.length < 2) errors.name = 'Escribí el nombre.'
    return value
  }
  /** The commercial part of a proposal; the package price is never sent, the database reads it. */
  const proposal = () => {
    const machineCount = count('machine_count', true) ?? 1
    const custom = text('pricing') === 'custom'
    const scope = long('scope', 2000)
    if (scope.length < 10) errors.scope = 'Describí el alcance del servicio.'
    const adjustment = signed('adjustment')
    const extra = pesos('extra_costs', false)
    const machines = Array.from({ length: machineCount }, (_, i) => ({
      description: line(`machine_${i + 1}`, 200),
    }))
    machines.forEach((m, i) => {
      if (m.description.length < 2) errors[`machine_${i + 1}`] = 'Describí la máquina.'
    })
    const until = text('valid_until')
    if (until && !isDate(until)) errors.valid_until = 'Elegí una fecha o dejala vacía.'
    const reason = (field: string, needed: boolean) => {
      const value = line(field, 300)
      if (needed && value.length < 5) errors[field] = 'Explicalo en 5 letras como mínimo.'
      return value
    }
    return {
      p_machine_count: machineCount,
      p_use_package: !custom,
      p_base_price: (custom ? pesos('base_price') : null) as number,
      p_custom_reason: reason('custom_reason', custom),
      p_adjustment: adjustment,
      p_adjustment_reason: reason('adjustment_reason', adjustment !== 0),
      p_extra_costs: extra,
      p_extra_costs_detail: reason('extra_costs_detail', extra > 0),
      p_scope: scope,
      p_valid_until: (until || null) as string,
      p_machines: machines,
    }
  }

  switch (intent) {
    // ------------------------------------------------------------ prospects
    case 'acq-convert':
      return open(() => db.rpc('convert_seller_request', { p_request_id: id }), '/admin/captacion')
    case 'acq-create': {
      const source = text('source')
      if (!isProspectSource(source)) errors.source = 'Elegí cómo llegó.'
      const basis = line('basis', 200)
      if (basis.length < 3) errors.basis = 'Contá cómo se contactó y que aceptó que lo contacten.'
      const values = {
        p_party_type: party(),
        p_name: name(),
        p_phone: phone('phone', true) as string,
        p_source: source as 'web',
        p_basis: basis,
        p_idempotency_key: key,
        ...details(),
      }
      needKey()
      return open(() => db.rpc('create_prospect', values), '/admin/captacion')
    }
    case 'acq-update': {
      const values = {
        p_prospect_id: id,
        p_party_type: party(),
        p_name: name(),
        p_phone: phone('phone', true) as string,
        p_contact_restriction: line('contact_restriction', 200),
        p_do_not_contact: text('do_not_contact') === 'yes',
        ...details(),
      }
      return run(() => db.rpc('update_prospect', values), 'Datos guardados.')
    }
    case 'acq-assign': {
      const user = text('user')
      return run(
        () =>
          db.rpc('assign_prospect', {
            p_prospect_id: id,
            p_user_id: (UUID.test(user) ? user : null) as string,
          }),
        'Responsable actualizado.',
      )
    }
    case 'acq-activity': {
      const kind = text('kind')
      if (!['note', 'call', 'whatsapp', 'email', 'visit'].includes(kind))
        errors.kind = 'Elegí qué pasó.'
      const body = long('body')
      if (kind === 'note' && body.length < 2) errors.body = 'Escribí la nota.'
      if (['call', 'whatsapp', 'email'].includes(kind) && !text('reached'))
        errors.reached = 'Indicá si la persona respondió.'
      return run(
        () =>
          db.rpc('record_prospect_activity', {
            p_prospect_id: id,
            p_kind: kind as 'note',
            p_body: body,
            p_reached: text('reached') === 'yes',
            ...(key ? { p_idempotency_key: key } : {}),
          }),
        kind === 'note' ? 'Nota guardada.' : 'Contacto registrado.',
      )
    }
    case 'acq-move': {
      const to = text('to') === 'contacted' ? 'contacted' : 'interested'
      return run(
        () => db.rpc('move_prospect', { p_prospect_id: id, p_to: to }),
        to === 'interested' ? 'Quedó como interesado.' : 'Volvió a contactado.',
      )
    }
    case 'acq-schedule': {
      const action = line('action', 200)
      if (action.length < 3) errors.action = 'Escribí qué hay que hacer.'
      const kind = text('kind')
      if (!['call', 'whatsapp', 'email', 'visit', 'other'].includes(kind))
        errors.kind = 'Elegí el tipo.'
      const due = date()
      const time = /^\d{2}:\d{2}$/.test(text('time')) ? { p_due_time: text('time') } : {}
      return run(
        () =>
          db.rpc('schedule_prospect_follow_up', {
            p_prospect_id: id,
            p_kind: kind as 'call',
            p_action: action,
            p_due_on: due,
            ...time,
          }),
        'Seguimiento programado.',
      )
    }
    case 'acq-lose': {
      const why = text('reason')
      if (!Object.hasOwn(PROSPECT_LOST_REASON_LABELS, why)) errors.reason = 'Elegí el motivo.'
      const note = long('note', 500)
      if (why === 'other' && note.length < 2) errors.note = 'Contá el motivo.'
      return run(
        () =>
          db.rpc('close_prospect', {
            p_prospect_id: id,
            p_reason: why as keyof typeof PROSPECT_LOST_REASON_LABELS,
            p_note: note,
          }),
        'Quedó como perdido. Su historial se conserva.',
      )
    }
    case 'acq-reopen': {
      const note = long('note', 500)
      if (note.length < 5) errors.note = 'Escribí el motivo, de 5 letras como mínimo.'
      return run(
        () => db.rpc('reopen_prospect', { p_prospect_id: id, p_note: note }),
        'Prospecto reabierto.',
      )
    }
    case 'acq-contact-add': {
      const person = line('contact', 80)
      if (person.length < 2) errors.contact = 'Escribí el nombre.'
      const values = {
        p_prospect_id: id,
        p_name: person,
        p_role: line('role', 80),
        p_phone: phone('contact_phone', false) ?? '',
        p_email: email('contact_email'),
        p_idempotency_key: key,
      }
      if (!values.p_phone && !values.p_email && !errors.contact_phone)
        errors.contact_phone = 'Escribí un teléfono o un correo.'
      needKey()
      return run(() => db.rpc('add_prospect_contact', values), 'Contacto agregado.')
    }
    case 'acq-contact-archive':
      return run(
        () => db.rpc('archive_prospect_contact', { p_contact_id: id }),
        'Contacto archivado.',
      )

    // ------------------------------------------------------------ proposals
    case 'acq-proposal-create': {
      const prospect = text('prospect')
      if (!UUID.test(prospect)) return invalid({})
      const values = { p_prospect_id: prospect, ...proposal(), p_idempotency_key: key }
      needKey()
      return open(() => db.rpc('create_proposal', values), '/admin/propuestas')
    }
    case 'acq-proposal-update': {
      const values = { p_proposal_id: id, ...proposal() }
      return run(() => db.rpc('update_proposal', values), 'Borrador guardado.')
    }
    case 'acq-proposal-send':
      return run(
        () => db.rpc('send_proposal', { p_proposal_id: id }),
        'Quedó como enviada. Mandala vos por el medio que acordaron.',
      )
    case 'acq-proposal-close': {
      const to = text('to')
      if (!['rejected', 'expired', 'cancelled'].includes(to)) return invalid({})
      return run(
        () =>
          db.rpc('close_proposal', {
            p_proposal_id: id,
            p_to: to as 'rejected',
            p_note: long('note', 500),
          }),
        to === 'rejected'
          ? 'Quedó como rechazada.'
          : to === 'expired'
            ? 'Quedó como vencida.'
            : 'Propuesta retirada.',
      )
    }
    case 'acq-proposal-revise':
      needKey()
      return open(
        () => db.rpc('revise_proposal', { p_proposal_id: id, p_idempotency_key: key }),
        '/admin/propuestas',
      )
    case 'acq-proposal-accept': {
      const on = date()
      needKey()
      return open(
        () =>
          db.rpc('accept_proposal', {
            p_proposal_id: id,
            p_contracted_on: on,
            p_idempotency_key: key,
          }),
        '/admin/servicios',
      )
    }

    // ------------------------------------------------------------ orders, payments and machines
    case 'acq-payment': {
      const amount = pesos('amount')
      const on = date()
      const method = line('method', 60)
      if (method.length < 2) errors.method = 'Indicá cómo pagó.'
      needKey()
      return run(
        () =>
          db.rpc('record_service_payment', {
            p_order_id: id,
            p_amount: amount,
            p_paid_on: on,
            p_method: method,
            p_reference: line('reference', 120),
            p_note: long('note', 500),
            p_idempotency_key: key,
          }),
        'Cobro registrado.',
      )
    }
    case 'acq-payment-reverse': {
      const reason = long('reason', 500)
      if (reason.length < 5) errors.reason = 'Escribí el motivo, de 5 letras como mínimo.'
      needKey()
      return run(
        () =>
          db.rpc('reverse_service_payment', {
            p_payment_id: id,
            p_reason: reason,
            p_idempotency_key: key,
          }),
        'Cobro revertido. El movimiento original sigue en la lista.',
      )
    }
    case 'acq-item': {
      const asset = text('asset')
      const description = line('description', 200)
      if (description.length < 2) errors.description = 'Describí la máquina.'
      return run(
        () =>
          db.rpc('set_service_item', {
            p_item_id: id,
            p_description: description,
            p_asset_id: (UUID.test(asset) ? asset : null) as string,
          }),
        'Máquina actualizada.',
      )
    }
    case 'acq-item-start': {
      const on = date()
      const reason = long('reason', 500)
      return run(
        () =>
          db.rpc('start_service_item', {
            p_item_id: id,
            p_starts_on: on,
            ...(reason ? { p_reason: reason } : {}),
          }),
        'Fecha de inicio guardada.',
      )
    }
    case 'acq-item-end': {
      const reason = text('reason')
      if (!Object.hasOwn(END_REASON_LABELS, reason)) errors.reason = 'Elegí cómo terminó.'
      const sale = text('sale')
      const note = long('note', 500)
      if (reason === 'other' && note.length < 5) errors.note = 'Contá qué pasó.'
      return run(
        () =>
          db.rpc('end_service_item', {
            p_item_id: id,
            p_reason: reason as keyof typeof END_REASON_LABELS,
            p_sale_id: (UUID.test(sale) ? sale : null) as string,
            p_note: note,
          }),
        'Servicio terminado para esa máquina. Las demás siguen como estaban.',
      )
    }
    case 'acq-order-cancel': {
      const reason = long('reason', 500)
      if (reason.length < 5) errors.reason = 'Escribí el motivo, de 5 letras como mínimo.'
      return run(
        () => db.rpc('cancel_service_order', { p_order_id: id, p_reason: reason }),
        'Orden cancelada. Sus cobros quedan registrados.',
      )
    }
    case 'acq-renewal':
      needKey()
      return open(
        () => db.rpc('create_renewal_proposal', { p_item_id: id, p_idempotency_key: key }),
        '/admin/propuestas',
      )
  }
  return invalid({})
}
