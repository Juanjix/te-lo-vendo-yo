import { areInquiriesEnabled, isOwnerPortalEnabled } from '@/config/flags'

/** Permanent banner until the public launch is approved. */
export function PrototypeNotice() {
  const working = isOwnerPortalEnabled() || areInquiriesEnabled()
  return (
    <aside aria-label="Aviso de prototipo" className="bg-signal text-on-signal">
      <p className="px-gutter max-w-page mx-auto py-1.5 text-xs font-semibold">
        Sitio en preparación: los catálogos muestran solo activos aprobados.{' '}
        {working ? null : 'Todavía no recibimos publicaciones ni consultas.'}
      </p>
    </aside>
  )
}
