import type { Metadata } from 'next'
import { Logo } from '@/features/site-chrome/Logo'

export const metadata: Metadata = {
  title: { default: 'Equipo interno', template: '%s · Equipo interno · TE LO VENDO YO' },
  robots: { index: false, follow: false },
}

/**
 * Internal staff area (RFC-003). Authentication and authorization are enforced per page on
 * the server (src/server/auth/staff.ts) and, independently, by RLS in the database.
 * Deliberately minimal: the administration system arrives in later RFCs.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <aside aria-label="Aviso de entorno" className="bg-ink text-paper">
        <p className="px-gutter max-w-page mx-auto py-1.5 text-xs font-semibold">
          Entorno local de desarrollo: datos sintéticos. El acceso con contraseña todavía no es la
          configuración de seguridad de producción (falta MFA).
        </p>
      </aside>
      <header className="border-ink bg-paper border-b-2">
        <div className="px-gutter max-w-page mx-auto flex h-16 items-center justify-between gap-4">
          <Logo />
          <p className="text-sm font-semibold">Equipo interno</p>
        </div>
      </header>
      <main
        id="contenido"
        tabIndex={-1}
        className="px-gutter max-w-page mx-auto py-12 focus:outline-none"
      >
        {children}
      </main>
    </>
  )
}
