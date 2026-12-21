import 'server-only'
import { UUID, type PipelineFilters } from '@/domain/commerce/queries'
import type { CommercialReport, TodaySummary } from '@/domain/commerce/report'
import type { KindFilter } from '@/domain/commerce/dates'
import { searchTerms } from '@/domain/inventory/catalog-query'
import type { TypedSupabaseClient } from '@/lib/supabase/server'

/** Reads of the commercial operation. Always with the staff session: RLS decides what comes back. */
export const PIPELINE_PAGE_SIZE = 25
/** More open opportunities than this do not fit in a useful board: the page says so. */
export const BOARD_LIMIT = 200

export async function listOpportunities(db: TypedSupabaseClient, f: PipelineFilters) {
  let query = db.from('opportunity_board').select('*', { count: 'exact' })
  if (f.etapa) query = query.eq('stage', f.etapa)
  else query = query.in('stage', ['new', 'contacted', 'negotiating', 'reserved'])
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.responsable === 'nadie') query = query.is('assigned_to', null)
  else if (f.responsable) query = query.eq('assigned_to', f.responsable)
  if (f.sinPaso) query = query.is('next_id', null).neq('stage', 'new')
  const closed = f.etapa === 'won' || f.etapa === 'lost'
  query = closed
    ? query.order('closed_at', { ascending: false })
    : query
        .order('next_due_on', { ascending: true, nullsFirst: false })
        .order('next_due_time', { ascending: true, nullsFirst: false })
        .order('stage_changed_at', { ascending: true })
  const board = f.vista === 'tablero'
  const from = board ? 0 : (f.pagina - 1) * PIPELINE_PAGE_SIZE
  const { data, count, error } = await query
    .order('id')
    .range(from, from + (board ? BOARD_LIMIT : PIPELINE_PAGE_SIZE) - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}
export type OpportunityRow = NonNullable<
  Awaited<ReturnType<typeof listOpportunities>>
>['rows'][number]

export async function loadOpportunity(db: TypedSupabaseClient, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [found, activities, followUps, offers, reservations, sales, inquiries] = await Promise.all([
    db.from('opportunity_board').select('*').eq('id', id).maybeSingle(),
    db
      .from('opportunity_activities')
      .select('id, kind, origin, detail, body, occurred_at, actor_id')
      .eq('opportunity_id', id)
      .order('id', { ascending: false })
      .limit(200),
    db
      .from('follow_ups')
      .select('id, kind, action, due_on, due_time')
      .eq('opportunity_id', id)
      .eq('status', 'pending')
      .order('due_on')
      .order('due_time', { nullsFirst: false }),
    db
      .from('offers')
      .select('id, side, amount, currency, offered_on, status, note')
      .eq('opportunity_id', id)
      .order('created_at', { ascending: false }),
    db
      .from('reservations')
      .select('id, status, expires_on, note, end_reason, created_at, ended_at')
      .eq('opportunity_id', id)
      .order('created_at', { ascending: false }),
    db
      .from('sales')
      .select('id, reference_code, status, final_price, currency, closed_on')
      .eq('opportunity_id', id)
      .order('created_at', { ascending: false }),
    db
      .from('leads')
      .select('id, reference_code, interest, message, created_at')
      .eq('opportunity_id', id)
      .order('created_at'),
  ])
  if (
    [found, activities, followUps, offers, reservations, sales, inquiries].some((r) => r.error) ||
    !activities.data
  )
    return { kind: 'error' } as const
  const opportunity = found.data
  if (!opportunity?.id || !opportunity.stage || !opportunity.asset_id)
    return { kind: 'missing' } as const
  // The same person and the other interested buyers: context to negotiate.
  const [others, rivals, authorization, listing] = await Promise.all([
    db
      .from('opportunity_board')
      .select('id, stage, asset_title, asset_reference')
      .eq('buyer_phone_e164', opportunity.buyer_phone_e164 ?? '')
      .neq('id', id)
      .limit(10),
    db
      .from('opportunity_board')
      .select('id, stage, buyer_name, offer_amount, offer_currency')
      .eq('asset_id', opportunity.asset_id)
      .neq('id', id)
      .limit(20),
    db
      .from('commercial_authorizations')
      .select('agreement_reference, valid_until')
      .eq('asset_id', opportunity.asset_id)
      .eq('status', 'active')
      .maybeSingle(),
    db
      .from('staff_inventory')
      .select('asking_price_cop')
      .eq('asset_id', opportunity.asset_id)
      .maybeSingle(),
  ])
  if ([others, rivals, authorization, listing].some((r) => r.error))
    return { kind: 'error' } as const
  return {
    kind: 'ok',
    opportunity: {
      ...opportunity,
      id,
      stage: opportunity.stage,
      asset_id: opportunity.asset_id,
    },
    activities: activities.data,
    followUps: followUps.data ?? [],
    offers: offers.data ?? [],
    reservations: reservations.data ?? [],
    sales: sales.data ?? [],
    inquiries: inquiries.data ?? [],
    others: others.data ?? [],
    rivals: rivals.data ?? [],
    authorization: authorization.data,
    askingPrice: listing.data?.asking_price_cop ?? null,
  } as const
}
export type LoadedOpportunity = Extract<Awaited<ReturnType<typeof loadOpportunity>>, { kind: 'ok' }>

export async function listTeam(db: TypedSupabaseClient) {
  const { data: members } = await db.from('staff_members').select('user_id').eq('active', true)
  if (!members?.length) return []
  const { data } = await db
    .from('profiles')
    .select('id, display_name')
    .in(
      'id',
      members.map((m) => m.user_id),
    )
    .order('display_name')
  return (data ?? []).map((p) => ({ id: p.id, name: p.display_name || 'Sin nombre' }))
}

export async function listAgenda(db: TypedSupabaseClient, assigned: string) {
  let query = db.from('follow_up_agenda').select('*').eq('status', 'pending')
  if (assigned) query = query.eq('assigned_to', assigned)
  const { data, error } = await query
    .order('due_on')
    .order('due_time', { nullsFirst: false })
    .limit(200)
  return error ? null : data
}
export type AgendaRow = NonNullable<Awaited<ReturnType<typeof listAgenda>>>[number]

export const SALES_PAGE_SIZE = 20
export type SalesView = 'confirmadas' | 'por-revisar' | 'anuladas'
export async function listSales(db: TypedSupabaseClient, page: number, view: SalesView) {
  const from = (page - 1) * SALES_PAGE_SIZE
  let query = db
    .from('sale_ledger')
    .select('*', { count: 'exact' })
    .eq('status', view === 'anuladas' ? 'annulled' : 'confirmed')
  if (view === 'por-revisar') query = query.eq('attribution', 'pending')
  const { data, count, error } = await query
    .order('closed_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, from + SALES_PAGE_SIZE - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}

export async function loadSale(db: TypedSupabaseClient, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [sale, corrections, commissions, attributions] = await Promise.all([
    db.from('sale_ledger').select('*').eq('id', id).maybeSingle(),
    db
      .from('sale_corrections')
      .select('id, previous_price, previous_currency, previous_closed_on, reason, corrected_at')
      .eq('sale_id', id)
      .order('id', { ascending: false }),
    db
      .from('commissions')
      .select(
        'id, status, method, rate_bp, base_label, base_amount, amount, currency, terms_source, note, set_on, void_reason, commission_payments(id, amount, paid_on, reference, reverses_id, created_at)',
      )
      .eq('sale_id', id)
      .order('created_at', { ascending: false }),
    db
      .from('sale_attributions')
      .select('id, attribution, reason, decided_at')
      .eq('sale_id', id)
      .order('id', { ascending: false }),
  ])
  if ([sale, corrections, commissions, attributions].some((r) => r.error))
    return { kind: 'error' } as const
  if (!sale.data?.closed_on) return { kind: 'missing' } as const
  const { opportunity_id: opportunity, closed_on: closed } = sale.data
  // Evidence of the work done with this buyer, oldest first, and the terms in force that day.
  const [evidence, terms] = await Promise.all([
    opportunity
      ? db
          .from('opportunity_activities')
          .select('id, kind, detail, body, origin, occurred_at')
          .eq('opportunity_id', opportunity)
          .in('kind', [
            'call',
            'whatsapp',
            'email',
            'visit',
            'presentation',
            'offer',
            'reservation',
          ])
          .order('occurred_at')
          .limit(100)
      : { data: [], error: null },
    db
      .from('commission_terms')
      .select('rate_bp, source, effective_from')
      .lte('effective_from', closed)
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  const original = opportunity
    ? await db
        .from('leads')
        .select('id, reference_code, created_at')
        .eq('opportunity_id', opportunity)
        .order('created_at')
    : { data: [], error: null }
  if (evidence.error || terms.error || original.error) return { kind: 'error' } as const
  return {
    kind: 'ok',
    sale: sale.data,
    corrections: corrections.data ?? [],
    commissions: commissions.data ?? [],
    attributions: attributions.data ?? [],
    evidence: evidence.data,
    inquiries: original.data,
    terms: terms.data,
  } as const
}

export async function commercialReport(
  db: TypedSupabaseClient,
  range: { readonly from: string; readonly to: string },
  kind: KindFilter,
): Promise<CommercialReport | null> {
  const { data, error } = await db.rpc('commercial_report', {
    p_from: range.from,
    p_to: range.to,
    ...(kind ? { p_kind: kind === 'maquinaria' ? 'machinery' : 'vehicle' } : {}),
  })
  return error ? null : (data as unknown as CommercialReport)
}
export async function commercialToday(db: TypedSupabaseClient): Promise<TodaySummary | null> {
  const { data, error } = await db.rpc('commercial_today')
  return error ? null : (data as unknown as TodaySummary)
}

export async function listNotices(db: TypedSupabaseClient) {
  const { data, error } = await db
    .from('team_notices')
    .select('*')
    .order('urgent', { ascending: false })
    .order('happened_at', { ascending: false })
    .limit(200)
  return error ? null : data
}
export async function unreadNotices(db: TypedSupabaseClient): Promise<number> {
  const { count } = await db
    .from('team_notices')
    .select('key', { count: 'exact', head: true })
    .eq('unread', true)
  return count ?? 0
}

export async function listSellerRequests(db: TypedSupabaseClient, archived: boolean) {
  const query = db.from('seller_requests').select('*')
  const { data, error } = await (
    archived ? query.eq('status', 'archived') : query.neq('status', 'archived')
  )
    .order('created_at', { ascending: false })
    .limit(100)
  return error ? null : data
}

/** Assets that can still be negotiated, for a contact written down by hand. */
export async function negotiableAssets(db: TypedSupabaseClient) {
  const { data, error } = await db
    .from('staff_inventory')
    .select('asset_id, reference_code, title')
    .in('availability', ['available', 'reserved'])
    .or('listing_status.not.is.null,revision_status.eq.approved')
    .order('reference_code')
    .limit(300)
  return error ? null : data
}

/** Who is interested in an asset, most recent first. */
export async function assetOpportunities(db: TypedSupabaseClient, assetId: string) {
  const { data, error } = await db
    .from('opportunity_board')
    .select('id, buyer_name, stage')
    .eq('asset_id', assetId)
    .order('updated_at', { ascending: false })
    .limit(20)
  return error ? null : data
}
