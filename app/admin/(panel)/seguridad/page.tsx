import type { Metadata } from 'next'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { EnrolForm, RemoveFactorButton } from '../../SecondFactor'
import { requireStaffSession } from '@/server/auth/staff'
import { Button } from '@/ui/Button'
import { signOutEverywhere } from '../../actions'

export const metadata: Metadata = { title: 'Seguridad' }

export default async function SecurityPage() {
  const session = await requireStaffSession('/admin/seguridad')
  if (!session) return null
  const { data, error } = await session.db.auth.mfa.listFactors()
  if (error) return <LoadError />
  return (
    <div className="flex max-w-2xl flex-col gap-10">
      <h1 className="font-poster text-3xl">Seguridad de tu cuenta</h1>
      <section aria-labelledby="autenticadores" className="flex flex-col gap-4">
        <h2 id="autenticadores" className="text-2xl">
          Autenticadores
        </h2>
        <ul className="border-ink border-t-2">
          {data.totp.map((factor) => (
            <li
              key={factor.id}
              className="border-line flex flex-wrap items-center justify-between gap-3 border-b py-3"
            >
              <span>
                <span className="font-semibold">{factor.friendly_name ?? 'Autenticador'}</span>
                <span className="text-ink-muted block text-sm">
                  Desde el {dateTime.format(new Date(factor.created_at))}
                </span>
              </span>
              {data.totp.length > 1 ? (
                <RemoveFactorButton id={factor.id} name={factor.friendly_name ?? 'autenticador'} />
              ) : null}
            </li>
          ))}
        </ul>
        {data.totp.length < 2 ? (
          <p className="border-signal border-l-4 pl-4">
            Tenés un solo autenticador. Agregá otro en un segundo teléfono: si perdés el primero, no
            quedás afuera.
          </p>
        ) : null}
        <EnrolForm next="/admin/seguridad" label="Agregar otro autenticador" />
      </section>
      <section aria-labelledby="sesiones" className="flex flex-col items-start gap-3">
        <h2 id="sesiones" className="text-2xl">
          Sesiones
        </h2>
        <p className="text-ink-muted">Si usaste un equipo ajeno, cerrá la sesión en todos lados.</p>
        <form action={signOutEverywhere}>
          <Button type="submit" variant="secondary">
            Cerrar todas las sesiones
          </Button>
        </form>
      </section>
    </div>
  )
}
