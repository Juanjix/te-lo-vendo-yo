import type { ReactNode } from 'react'
import { Container } from '@/ui/Container'

/** Frame of the pages before signing in: one task, one column. */
export function AccountPage({
  title,
  lead,
  notice,
  children,
}: {
  title: string
  lead?: ReactNode
  notice?: ReactNode
  children: ReactNode
}) {
  return (
    <Container className="flex flex-col gap-8 py-10 lg:py-16">
      <div className="flex flex-col gap-3">
        <h1 className="font-poster text-display measure-heading">{title}</h1>
        {lead ? <p className="text-ink-muted max-w-text text-lg">{lead}</p> : null}
      </div>
      {notice ? (
        <p
          role="status"
          className="border-success bg-success-bg max-w-xl border-l-4 px-4 py-3 text-sm font-semibold"
        >
          {notice}
        </p>
      ) : null}
      {children}
    </Container>
  )
}

export function AccountUnavailable() {
  return (
    <p
      role="alert"
      className="border-danger bg-danger-bg max-w-xl border-l-4 px-4 py-3 font-semibold"
    >
      Las cuentas no están disponibles en este momento. Probá de nuevo en unos minutos.
    </p>
  )
}
