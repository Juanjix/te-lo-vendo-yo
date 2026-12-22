import type { Metadata } from 'next'
import { Logo } from '@/features/site-chrome/Logo'

export const metadata: Metadata = {
  title: { default: 'Equipo interno', template: '%s · Equipo interno · TE LO VENDO YO' },
  robots: { index: false, follow: false },
}

/**
 * Internal staff area (RFC-003). Authentication and authorization are enforced per page on
 * the server (src/server/auth/staff.ts) and, independently, by RLS in the database.
 * RFC-005 requires a second factor: without it the database answers as to any other visitor.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-ink bg-paper border-b-2">
        <div className="px-gutter max-w-page mx-auto flex h-16 items-center justify-between gap-4">
          <Logo />
          <p className="text-sm font-semibold print:hidden">Equipo interno</p>
        </div>
      </header>
      <main
        id="contenido"
        tabIndex={-1}
        className="px-gutter max-w-page mx-auto py-12 focus:outline-none print:py-6"
      >
        {children}
      </main>
    </>
  )
}
