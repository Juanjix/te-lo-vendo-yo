import 'server-only'
import { cache } from 'react'
import { areInquiriesEnabled, isOwnerPortalEnabled } from '@/config/flags'
import { createAnonymousClient } from '@/lib/supabase/server'

/**
 * Two locks (RFC-005.1): the variable of the deployment shows or hides screens; the switch in the
 * database accepts or rejects the operations. The site offers something only with both open.
 * If the database does not answer, only the variable counts: operations are still checked there.
 */
const openFeatures = cache(async (): Promise<readonly string[] | null> => {
  try {
    const { data } = (await createAnonymousClient()?.rpc('open_features')) ?? { data: null }
    return data
  } catch {
    return null
  }
})

export async function isOwnerPortalOpen(): Promise<boolean> {
  return isOwnerPortalEnabled() && ((await openFeatures())?.includes('owner_portal') ?? true)
}

export async function areInquiriesOpen(): Promise<boolean> {
  return areInquiriesEnabled() && ((await openFeatures())?.includes('buyer_inquiries') ?? true)
}
