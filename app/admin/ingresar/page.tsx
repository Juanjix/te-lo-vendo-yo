import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { safeStaffRedirect } from '@/domain/auth/staff-access'
import { getStaffAccess } from '@/server/auth/staff'
import { BackendUnavailable } from '../BackendUnavailable'
import { StaffSignInForm } from './StaffSignInForm'

export const metadata: Metadata = { title: 'Ingresar' }

export default async function StaffSignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = safeStaffRedirect(params.siguiente)
  const access = await getStaffAccess()
  if (access.kind === 'staff') redirect(next)
  if (access.kind === 'needs-second-factor')
    redirect(`/admin/verificacion?siguiente=${encodeURIComponent(next)}`)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="font-poster text-display">Ingreso del equipo</h1>
        <p className="text-ink-muted max-w-text">
          Solo para el personal interno de TE LO VENDO YO. Las cuentas del equipo las habilita un
          administrador; no se pueden crear desde acá.
        </p>
      </div>
      {params.salida ? (
        <p role="status" className="border-success border-l-4 px-4 py-3 text-sm font-semibold">
          Cerraste la sesión.
        </p>
      ) : null}
      {access.kind === 'backend-unavailable' ? (
        <BackendUnavailable />
      ) : (
        <StaffSignInForm next={next} />
      )}
    </div>
  )
}
