/**
 * Staff access decision (framework-independent, unit-tested).
 *
 * Inputs come only from server-verified sources:
 *  - `userId`: from Supabase Auth `getUser()` (validated by the Auth server, not a cookie decode)
 *  - `state`: public.staff_session_state(), computed by the database from the membership and the
 *    signed assurance level of the session. It is the same rule RLS applies (RFC-005).
 * User-editable metadata is never an input, so it can never grant access.
 */
export type StaffAccess =
  | { readonly kind: 'backend-unavailable' }
  | { readonly kind: 'anonymous' }
  | { readonly kind: 'not-staff'; readonly userId: string }
  /** Active member with the password only: may enter or enrol the second factor, nothing else. */
  | { readonly kind: 'needs-second-factor'; readonly userId: string }
  | { readonly kind: 'staff'; readonly userId: string }

export function decideStaffAccess(input: {
  readonly backendAvailable: boolean
  readonly userId: string | null
  readonly state: string | null
}): StaffAccess {
  if (!input.backendAvailable) return { kind: 'backend-unavailable' }
  if (!input.userId) return { kind: 'anonymous' }
  if (input.state === 'staff' || input.state === 'needs-second-factor')
    return { kind: input.state, userId: input.userId }
  return { kind: 'not-staff', userId: input.userId }
}

/** Only same-site relative paths inside the staff area are accepted as post-login targets. */
export function safeStaffRedirect(target: unknown): string {
  if (typeof target !== 'string') return '/admin'
  if (!/^\/admin(\/[a-z0-9-]*)*$/.test(target)) return '/admin'
  return target
}
