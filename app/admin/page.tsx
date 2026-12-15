import type { Metadata } from 'next'
import { createSessionClient } from '@/lib/supabase/server'
import { requireStaffPage } from '@/server/auth/staff'
import { Button } from '@/ui/Button'
import { signOutStaff } from './actions'
import { BackendUnavailable } from './BackendUnavailable'

export const metadata: Metadata = { title: 'Panel' }

const dateTime = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
})

function SignOut() {
  return (
    <form action={signOutStaff}>
      <Button type="submit" variant="secondary">
        Cerrar sesión
      </Button>
    </form>
  )
}

/**
 * Minimal protected staff area (RFC-003 §13): proves authentication, server-side
 * authorization and RLS-scoped reads. Not the moderation interface (later RFC).
 */
export default async function StaffHomePage() {
  const access = await requireStaffPage('/admin')

  if (access.kind === 'backend-unavailable') return <BackendUnavailable />
  if (access.kind === 'not-staff') {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="font-poster text-display">Sin acceso</h1>
        <p className="max-w-text" data-testid="staff-denied">
          Tu cuenta no tiene acceso al equipo interno. Si creés que es un error, pedile a un
          administrador que revise tu cuenta.
        </p>
        <SignOut />
      </div>
    )
  }

  const supabase = (await createSessionClient())!
  const [profile, pending, published, audit] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('id', access.userId).maybeSingle(),
    supabase
      .from('asset_revisions')
      .select('id, asset_id, title, revision_number, submitted_at')
      .eq('status', 'submitted')
      .order('submitted_at', { ascending: true })
      .limit(20),
    supabase
      .from('public_listings')
      .select('slug, reference_code, title, last_published_at')
      .order('last_published_at', { ascending: false })
      .limit(20),
    supabase
      .from('audit_events')
      .select('id, occurred_at, action, actor_kind, previous_state, new_state')
      .order('id', { ascending: false })
      .limit(10),
  ])
  const failed = [profile, pending, published, audit].some((r) => r.error)
  const assetIds = [...new Set((pending.data ?? []).map((r) => r.asset_id))]
  const codes = assetIds.length
    ? await supabase.from('assets').select('id, reference_code').in('id', assetIds)
    : { data: [] as { id: string; reference_code: string }[] }
  const codeOf = new Map((codes.data ?? []).map((a) => [a.id, a.reference_code]))

  return (
    <div className="flex flex-col gap-12" data-testid="staff-area">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-poster text-display">Panel del equipo</h1>
          <p className="text-ink-muted">
            Sesión de {profile.data?.display_name || 'personal interno'}. Lectura protegida por RLS:
            lo que ves acá lo decide la base de datos, no esta página.
          </p>
        </div>
        <SignOut />
      </div>

      {failed ? (
        <p role="alert" className="border-danger bg-danger-bg border-l-4 px-4 py-3 font-semibold">
          No pudimos leer todos los datos. Probá de nuevo en unos minutos.
        </p>
      ) : null}

      <section aria-labelledby="pendientes" className="flex flex-col gap-4">
        <h2 id="pendientes" className="text-2xl font-semibold">
          Enviados a revisión ({pending.data?.length ?? 0})
        </h2>
        {pending.data?.length ? (
          <table className="w-full max-w-4xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-ink border-b-2">
                <th className="py-2 pr-4">Referencia</th>
                <th className="py-2 pr-4">Título</th>
                <th className="py-2 pr-4">Versión</th>
                <th className="py-2">Enviado</th>
              </tr>
            </thead>
            <tbody>
              {pending.data.map((r) => (
                <tr key={r.id} className="border-line border-b">
                  <td className="tabular py-2 pr-4 font-mono">{codeOf.get(r.asset_id) ?? '—'}</td>
                  <td className="py-2 pr-4">{r.title}</td>
                  <td className="tabular py-2 pr-4">{r.revision_number}</td>
                  <td className="py-2">
                    {r.submitted_at ? dateTime.format(new Date(r.submitted_at)) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-ink-muted">No hay versiones esperando revisión.</p>
        )}
      </section>

      <section aria-labelledby="publicadas" className="flex flex-col gap-4">
        <h2 id="publicadas" className="text-2xl font-semibold">
          Publicadas ({published.data?.length ?? 0})
        </h2>
        <ul className="flex flex-col gap-1">
          {(published.data ?? []).map((l) => (
            <li key={l.slug}>
              <span className="tabular font-mono">{l.reference_code}</span> · {l.title}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="auditoria" className="flex flex-col gap-4">
        <h2 id="auditoria" className="text-2xl font-semibold">
          Últimos eventos de auditoría
        </h2>
        <ol className="flex flex-col gap-1 text-sm">
          {(audit.data ?? []).map((e) => (
            <li key={e.id}>
              <span className="text-ink-muted">{dateTime.format(new Date(e.occurred_at))}</span>{' '}
              <span className="font-mono">{e.action}</span> ({e.actor_kind})
              {e.previous_state ? ` ${e.previous_state} → ${e.new_state}` : ''}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
