import Link from 'next/link'
import { OperationFeedback, OperationNotice } from '@/features/commerce/feedback'
import { PendingOperations } from '@/features/commerce/recovery'
import { AdminNav } from '@/features/inventory/AdminNav'
import { createSessionClient } from '@/lib/supabase/server'
import { getStaffAccess } from '@/server/auth/staff'
import { unreadNotices } from '@/server/commerce/queries'
import { signOutStaff } from '../actions'
import { BackendUnavailable } from '../BackendUnavailable'

function SignOut() {
  return (
    <form action={signOutStaff}>
      <button
        type="submit"
        className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4 hover:decoration-2"
      >
        Cerrar sesión
      </button>
    </form>
  )
}

/**
 * Navigation and account of the staff area. NOT the access control: every page, action and route
 * handler checks the session itself, and RLS checks it again (RFC-003).
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  // Always the outermost element: the result of an operation survives any answer of the refresh.
  return <OperationFeedback>{await panel(children)}</OperationFeedback>
}

async function panel(children: React.ReactNode) {
  const access = await getStaffAccess()
  if (access.kind === 'backend-unavailable')
    return (
      <div>
        <OperationNotice />
        <BackendUnavailable />
      </div>
    )
  if (access.kind === 'not-staff') {
    return (
      <div className="flex flex-col items-start gap-6">
        <h1 className="font-poster text-display">Sin acceso</h1>
        <p className="max-w-text" data-testid="staff-denied">
          Tu cuenta no tiene acceso al equipo interno. Si creés que es un error, pedile a un
          administrador que revise tu cuenta.
        </p>
        <SignOut />
      </div>
    )
  }
  // Each page redirects to sign-in or to the second factor.
  if (access.kind !== 'staff') return children

  const db = await createSessionClient()
  const [profile, notices] = await Promise.all([
    db?.from('profiles').select('display_name').eq('id', access.userId).maybeSingle(),
    db ? unreadNotices(db) : 0,
  ])
  return (
    <div className="flex flex-col gap-10" data-testid="staff-area">
      <div className="border-line -mt-8 flex flex-col border-b print:hidden">
        {/* The account on its own line: the navigation keeps the whole width for its groups. */}
        <div className="border-line flex flex-wrap items-center justify-end gap-x-3 border-b sm:gap-x-4">
          <Link
            href="/admin/notificaciones"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
            data-testid="notices-link"
          >
            Avisos
            {notices ? (
              <span className="bg-signal text-on-signal tabular px-1.5 font-black no-underline">
                {notices > 99 ? '99+' : notices}
                <span className="sr-only"> sin ver</span>
              </span>
            ) : null}
          </Link>
          <Link
            href="/admin/seguridad"
            className="text-ink-muted inline-flex min-h-11 max-w-28 sm:max-w-36 items-center text-sm"
          >
            <span className="sr-only">Seguridad de la cuenta de </span>
            <span className="truncate underline underline-offset-4">
              {profile?.data?.display_name || 'Personal interno'}
            </span>
          </Link>
          <SignOut />
        </div>
        <AdminNav />
      </div>
      <div>
        <div className="print:hidden">
          <PendingOperations />
          <OperationNotice />
        </div>
        {children}
      </div>
    </div>
  )
}
