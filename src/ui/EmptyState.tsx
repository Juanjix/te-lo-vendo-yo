import type { ReactNode } from 'react'

/** Honest empty state: says what is missing and offers the next useful action. */
export function EmptyState({
  title,
  description,
  action,
  headingLevel = 3,
}: {
  title: string
  description: ReactNode
  action?: ReactNode
  headingLevel?: 2 | 3
}) {
  const Heading = `h${headingLevel}` as 'h2' | 'h3'
  return (
    <div className="border-line-strong bg-paper-raised flex flex-col items-start gap-3 border-2 border-dashed p-6 sm:p-8">
      <p className="text-ink-muted font-mono text-xs tracking-label uppercase">Sin resultados</p>
      <Heading className="text-xl">{title}</Heading>
      <div className="text-ink-muted max-w-text">{description}</div>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  )
}
