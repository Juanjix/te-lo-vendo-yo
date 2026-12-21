import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { safeStaffRedirect } from '@/domain/auth/staff-access'
import { CodeForm, EnrolForm } from '../SecondFactor'
import { createSessionClient } from '@/lib/supabase/server'
import { getStaffAccess } from '@/server/auth/staff'
import { Button } from '@/ui/Button'
import { signOutStaff } from '../actions'
import { BackendUnavailable } from '../BackendUnavailable'

export const metadata: Metadata = { title: 'Segundo paso' }

/** Between the password and the panel. Members without an authenticator set it up here. */
export default async function SecondFactorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const next = safeStaffRedirect((await searchParams).siguiente)
  const access = await getStaffAccess()
  if (access.kind === 'staff') redirect(next)
  if (access.kind === 'anonymous' || access.kind === 'not-staff') redirect('/admin/ingresar')
  if (access.kind === 'backend-unavailable') return <BackendUnavailable />

  const db = await createSessionClient()
  const { data, error } = (await db?.auth.mfa.listFactors()) ?? { data: null, error: true }
  if (error || !data) return <BackendUnavailable />
  const factors = data.totp.map((f) => ({ id: f.id, name: f.friendly_name ?? 'Autenticador' }))

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h1 className="font-poster text-display">
          {factors.length ? 'Segundo paso' : 'Protegé tu cuenta'}
        </h1>
        <p className="text-ink-muted max-w-text">
          {factors.length
            ? 'Abrí tu app de autenticación y escribí el código. Te lo volvemos a pedir cada 12 horas.'
            : 'El panel tiene datos de propietarios y compradores. Por eso, además de la contraseña, pedimos un código que cambia cada 30 segundos en tu teléfono.'}
        </p>
      </div>
      {factors.length ? (
        <CodeForm factors={factors} next={next} />
      ) : (
        <EnrolForm next={next} label="Configurar el autenticador" />
      )}
      <div className="border-line flex max-w-text flex-col items-start gap-1 border-t pt-4 text-sm">
        <p className="text-ink-muted">
          ¿Perdiste el teléfono? Pedile a quien administra el sistema que restablezca tu segundo
          paso. Nadie del equipo te va a pedir el código.
        </p>
        <form action={signOutStaff}>
          <Button type="submit" variant="ghost">
            Salir
          </Button>
        </form>
      </div>
    </div>
  )
}
