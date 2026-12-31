import Link from 'next/link'
import { Logo } from './Logo'
import { PRIMARY_NAV } from './navigation'

export function SiteFooter() {
  return (
    <footer data-surface="night" className="border-signal border-t-4">
      <div className="px-gutter max-w-page mx-auto grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="flex flex-col gap-4">
          <Logo tone="night" />
          <p className="text-on-night-muted max-w-text text-sm">
            Intermediación comercial de maquinaria pesada, equipos de construcción, carros y
            camionetas de terceros en Colombia.
          </p>
        </div>
        <nav aria-label="Pie de página">
          <h2 className="text-signal mb-3 text-sm font-semibold">Sitio</h2>
          <ul className="flex flex-col gap-1 text-sm">
            {PRIMARY_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="text-signal mb-3 text-sm font-semibold">Legal</h2>
          <ul className="flex flex-col gap-1 text-sm">
            <li>
              <Link
                href="/privacidad"
                className="inline-flex min-h-11 items-center hover:underline"
              >
                Tratamiento de datos (en revisión legal)
              </Link>
            </li>
            <li>
              <Link href="/creditos" className="inline-flex min-h-11 items-center hover:underline">
                Créditos de las fotos de ejemplo
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-line-night border-t">
        <p className="px-gutter max-w-page text-on-night-muted mx-auto py-5 text-xs">
          Sitio en preparación. Las marcas citadas pertenecen a sus titulares.
        </p>
      </div>
    </footer>
  )
}
