import Link from 'next/link'

export function Pagination({
  page,
  pages,
  href,
}: {
  page: number
  pages: number
  href: (page: number) => string
}) {
  if (pages <= 1) return null
  const link = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-4'
  return (
    <nav
      aria-label="Páginas"
      className="border-ink flex items-center justify-between gap-4 border-t-2 pt-4 text-sm"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={link}>
          Anterior
        </Link>
      ) : (
        <span />
      )}
      <p className="tabular">
        Página {page} de {pages}
      </p>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={link}>
          Siguiente
        </Link>
      ) : (
        <span />
      )}
    </nav>
  )
}
