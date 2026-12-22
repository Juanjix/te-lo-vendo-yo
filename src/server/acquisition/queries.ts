import 'server-only'
import { OPEN_PROSPECT_STAGES } from '@/domain/acquisition/labels'
import type { ProspectFilters, ServiceFilters } from '@/domain/acquisition/queries'
import type { AcquisitionReport } from '@/domain/acquisition/report'
import { UUID } from '@/domain/commerce/queries'
import { searchTerms } from '@/domain/inventory/catalog-query'
import type { TypedSupabaseClient } from '@/lib/supabase/server'

/** Reads of owner acquisition and the service (RFC-006.1). Always with the staff session: RLS decides. */
export const PROSPECT_PAGE_SIZE = 25
/** More open prospects than this do not fit in a useful board: the page says so. */
export const PROSPECT_BOARD_LIMIT = 200
export const SERVICE_PAGE_SIZE = 25

export async function listProspects(db: TypedSupabaseClient, f: ProspectFilters) {
  let query = db.from('prospect_board').select('*', { count: 'exact' })
  if (f.vista === 'por-contactar') query = query.eq('stage', 'new')
  else if (f.vista === 'clientes') query = query.eq('stage', 'contracted')
  else if (f.vista === 'perdidos') query = query.eq('stage', 'lost')
  else query = query.in('stage', [...OPEN_PROSPECT_STAGES])
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.fuente) query = query.eq('source', f.fuente)
  if (f.responsable === 'nadie') query = query.is('assigned_to', null)
  else if (f.responsable) query = query.eq('assigned_to', f.responsable)
  query =
    f.vista === 'clientes' || f.vista === 'perdidos'
      ? query.order(f.vista === 'clientes' ? 'contracted_at' : 'closed_at', { ascending: false })
      : query
          .order('next_due_on', { ascending: true, nullsFirst: false })
          .order('stage_changed_at', { ascending: true })
  const board = f.modo === 'tablero'
  const from = board ? 0 : (f.pagina - 1) * PROSPECT_PAGE_SIZE
  const { data, count, error } = await query
    .order('id')
    .range(from, from + (board ? PROSPECT_BOARD_LIMIT : PROSPECT_PAGE_SIZE) - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}
export type ProspectRow = NonNullable<Awaited<ReturnType<typeof listProspects>>>['rows'][number]

export async function loadProspect(db: TypedSupabaseClient, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [found, activities, followUps, requests, contacts, proposals, orders] = await Promise.all([
    db.from('prospect_board').select('*').eq('id', id).maybeSingle(),
    db
      .from('prospect_activities')
      .select('id, kind, origin, detail, body, occurred_at, actor_id')
      .eq('prospect_id', id)
      .order('id', { ascending: false })
      .limit(200),
    db
      .from('follow_ups')
      .select('id, kind, action, due_on, due_time')
      .eq('prospect_id', id)
      .eq('status', 'pending')
      .order('due_on')
      .order('due_time', { nullsFirst: false }),
    db
      .from('seller_requests')
      .select('id, reference_code, kind, description, city, created_at, status')
      .eq('prospect_id', id)
      .order('created_at'),
    db
      .from('prospect_contacts')
      .select('id, name, role, phone_e164, email, archived_at')
      .eq('prospect_id', id)
      .order('created_at'),
    db
      .from('service_proposals')
      .select('id, reference_code, status, machine_count, final_price, currency, proposed_on')
      .eq('prospect_id', id)
      .order('created_at', { ascending: false }),
    db
      .from('service_order_board')
      .select('id, reference_code, status, machine_count, amount, currency, payment_status')
      .eq('prospect_id', id)
      .order('created_at', { ascending: false }),
  ])
  const all = [found, activities, followUps, requests, contacts, proposals, orders]
  if (all.some((r) => r.error)) return { kind: 'error' } as const
  const prospect = found.data
  if (!prospect?.id) return { kind: 'missing' } as const
  // Possible duplicates: the same phone in a closed record, or the same e-mail. Never merged alone.
  const [byPhone, byEmail] = await Promise.all([
    db
      .from('prospect_board')
      .select('id, reference_code, name, stage')
      .eq('phone_e164', prospect.phone_e164)
      .neq('id', id)
      .limit(10),
    prospect.email
      ? db
          .from('prospect_board')
          .select('id, reference_code, name, stage')
          .eq('email', prospect.email)
          .neq('id', id)
          .limit(10)
      : Promise.resolve({ data: [], error: null }),
  ])
  const seen = new Set<string>()
  const duplicates = [...(byPhone.data ?? []), ...(byEmail.data ?? [])].filter(
    (row) => !seen.has(row.id) && seen.add(row.id),
  )
  return {
    kind: 'ok',
    prospect,
    activities: activities.data ?? [],
    followUps: followUps.data ?? [],
    requests: requests.data ?? [],
    contacts: contacts.data ?? [],
    proposals: proposals.data ?? [],
    orders: orders.data ?? [],
    duplicates,
  } as const
}
export type LoadedProspect = Extract<Awaited<ReturnType<typeof loadProspect>>, { kind: 'ok' }>

/** Active packages of today, smallest first. */
export async function listPackages(db: TypedSupabaseClient, all = false) {
  let query = db.from('service_packages').select('*')
  if (!all) query = query.eq('active', true)
  const { data, error } = await query.order('machine_count').order('valid_from')
  return error ? null : data
}

export async function serviceSettings(db: TypedSupabaseClient) {
  const { data } = await db.from('service_settings').select('*').maybeSingle()
  return data
}

/** Proposals still waiting for something: drafts and sent ones. */
export async function listOpenProposals(db: TypedSupabaseClient) {
  const { data, error } = await db
    .from('service_proposals')
    .select(
      'id, reference_code, status, machine_count, final_price, currency, proposed_on, sent_at, valid_until, prospect:owner_prospects!service_proposals_prospect_id_fkey(id, name, reference_code)',
    )
    .in('status', ['draft', 'sent'])
    .order('proposed_on')
    .limit(200)
  return error ? null : data
}

export async function loadProposal(db: TypedSupabaseClient, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [found, machines, events] = await Promise.all([
    db.from('service_proposals').select('*').eq('id', id).maybeSingle(),
    db
      .from('service_proposal_machines')
      .select('id, position, description, asset_id, renews_item_id')
      .eq('proposal_id', id)
      .order('position'),
    db
      .from('service_events')
      .select('id, kind, body, occurred_at')
      .eq('proposal_id', id)
      .order('id', { ascending: false })
      .limit(100),
  ])
  if (found.error || machines.error || events.error) return { kind: 'error' } as const
  const proposal = found.data
  if (!proposal) return { kind: 'missing' } as const
  const [prospect, related, order, pkg] = await Promise.all([
    db.from('prospect_board').select('*').eq('id', proposal.prospect_id).maybeSingle(),
    db
      .from('service_proposals')
      .select('id, reference_code, status, replaces_id')
      .or(
        proposal.replaces_id
          ? `replaces_id.eq.${id},id.eq.${proposal.replaces_id}`
          : `replaces_id.eq.${id}`,
      ),
    db.from('service_orders').select('id, reference_code').eq('proposal_id', id).maybeSingle(),
    proposal.package_id
      ? db.from('service_packages').select('*').eq('id', proposal.package_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (prospect.error || related.error || order.error || pkg.error || !prospect.data)
    return { kind: 'error' } as const
  return {
    kind: 'ok',
    proposal,
    machines: machines.data ?? [],
    events: events.data ?? [],
    prospect: prospect.data,
    replaces: related.data?.find((p) => p.id === proposal.replaces_id) ?? null,
    replacedBy: related.data?.find((p) => p.replaces_id === id) ?? null,
    order: order.data,
    pkg: pkg.data,
  } as const
}
export type LoadedProposal = Extract<Awaited<ReturnType<typeof loadProposal>>, { kind: 'ok' }>

const ORDER_VIEWS = new Set(['', 'planificar', 'ordenes'])

/** Orders (what is charged) or machines (what is in force), as the view asks. */
export async function listServices(db: TypedSupabaseClient, f: ServiceFilters) {
  const from = (f.pagina - 1) * SERVICE_PAGE_SIZE
  const to = from + SERVICE_PAGE_SIZE - 1
  if (ORDER_VIEWS.has(f.vista)) {
    let query = db.from('service_order_board').select('*', { count: 'exact' })
    if (f.vista === '') query = query.eq('status', 'active').neq('payment_status', 'paid')
    if (f.vista === 'planificar') query = query.eq('ready_for_planning', true)
    for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
    const { data, count, error } = await query
      .order('contracted_on', { ascending: f.vista !== 'ordenes' })
      .order('id')
      .range(from, to)
    if (error && error.code !== 'PGRST103') return null
    return { kind: 'orders', rows: data ?? [], total: count ?? 0 } as const
  }
  let query = db.from('service_item_board').select('*', { count: 'exact' })
  if (f.vista === 'vigentes') query = query.in('validity', ['in_force', 'expiring'])
  if (f.vista === 'por-vencer') query = query.eq('validity', 'expiring')
  if (f.vista === 'vencidos') query = query.eq('validity', 'expired')
  if (f.vista === 'terminados') query = query.eq('status', 'ended')
  for (const term of searchTerms(f.q))
    query = query.or(
      `description.ilike.%${term}%,client_name.ilike.%${term}%,order_reference.ilike.%${term}%`,
    )
  const { data, count, error } = await query
    .order(f.vista === 'terminados' ? 'ended_on' : 'expires_on', {
      ascending: f.vista !== 'terminados',
    })
    .order('id')
    .range(from, to)
  if (error && error.code !== 'PGRST103') return null
  return { kind: 'items', rows: data ?? [], total: count ?? 0 } as const
}
export type OrderRow = Extract<
  NonNullable<Awaited<ReturnType<typeof listServices>>>,
  { kind: 'orders' }
>['rows'][number]
export type ItemRow = Extract<
  NonNullable<Awaited<ReturnType<typeof listServices>>>,
  { kind: 'items' }
>['rows'][number]

export async function loadOrder(db: TypedSupabaseClient, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [found, items, payments, events, order] = await Promise.all([
    db.from('service_order_board').select('*').eq('id', id).maybeSingle(),
    db.from('service_item_board').select('*').eq('order_id', id).order('position'),
    db
      .from('service_payments')
      .select('id, amount, currency, paid_on, method, reference, note, reverses_id, created_at')
      .eq('order_id', id)
      .order('created_at'),
    db
      .from('service_events')
      .select('id, kind, body, occurred_at, item_id')
      .eq('order_id', id)
      .order('id', { ascending: false })
      .limit(200),
    db.from('service_orders').select('terms').eq('id', id).maybeSingle(),
  ])
  if ([found, items, payments, events, order].some((r) => r.error))
    return { kind: 'error' } as const
  if (!found.data?.id) return { kind: 'missing' } as const
  const [prospect, proposal] = await Promise.all([
    db.from('prospect_board').select('*').eq('id', found.data.prospect_id).maybeSingle(),
    db
      .from('service_proposals')
      .select('id, reference_code, scope')
      .eq('id', found.data.proposal_id)
      .maybeSingle(),
  ])
  if (prospect.error || proposal.error || !prospect.data) return { kind: 'error' } as const
  return {
    kind: 'ok',
    order: found.data,
    items: items.data ?? [],
    payments: payments.data ?? [],
    events: events.data ?? [],
    terms: (order.data?.terms ?? {}) as Readonly<Record<string, unknown>>,
    prospect: prospect.data,
    proposal: proposal.data,
  } as const
}
export type LoadedOrder = Extract<Awaited<ReturnType<typeof loadOrder>>, { kind: 'ok' }>

/** Assets a machine of a service can be linked to: not sold and not withdrawn. */
export async function serviceableAssets(db: TypedSupabaseClient) {
  const { data, error } = await db
    .from('staff_inventory')
    .select('asset_id, reference_code, title')
    .in('availability', ['available', 'reserved'])
    .order('reference_code')
    .limit(300)
  return error ? null : data
}

export async function acquisitionReport(
  db: TypedSupabaseClient,
  range: { readonly from: string; readonly to: string },
): Promise<AcquisitionReport | null> {
  const { data, error } = await db.rpc('acquisition_report', { p_from: range.from, p_to: range.to })
  return error ? null : (data as unknown as AcquisitionReport)
}

/** Result of an operation whose answer was lost: only the person who sent it can read it. */
export async function operationResult(db: TypedSupabaseClient, key: string) {
  if (!UUID.test(key)) return { kind: 'unknown' } as const
  const { data, error } = await db.rpc('operation_result', { p_idempotency_key: key })
  if (error) return { kind: 'unknown' } as const
  return data ? ({ kind: 'saved', result: data } as const) : ({ kind: 'missing' } as const)
}
