/**
 * Staff access decision (framework-independent, unit-tested).
 *
 * Inputs come only from server-verified sources:
 *  - `userId`: from Supabase Auth `getUser()` (validated by the Auth server, not a cookie decode)
 *  - `membership`: the caller's own row in public.staff_members, read under RLS
 * User-editable metadata is never an input, so it can never grant access.
 */
export interface StaffMembershipRow {
  readonly user_id: string
  readonly active: boolean
}

export type StaffAccess =
  | { readonly kind: 'backend-unavailable' }
  | { readonly kind: 'anonymous' }
  | { readonly kind: 'not-staff'; readonly userId: string }
  | { readonly kind: 'staff'; readonly userId: string }

export function decideStaffAccess(input: {
  readonly backendAvailable: boolean
  readonly userId: string | null
  readonly membership: StaffMembershipRow | null
}): StaffAccess {
  if (!input.backendAvailable) return { kind: 'backend-unavailable' }
  if (!input.userId) return { kind: 'anonymous' }
  const m = input.membership
  if (m && m.user_id === input.userId && m.active === true) {
    return { kind: 'staff', userId: input.userId }
  }
  return { kind: 'not-staff', userId: input.userId }
}

/** Only same-site relative paths inside the staff area are accepted as post-login targets. */
export function safeStaffRedirect(target: unknown): string {
  if (typeof target !== 'string') return '/admin'
  if (!/^\/admin(\/[a-z0-9-]*)*$/.test(target)) return '/admin'
  return target
}
