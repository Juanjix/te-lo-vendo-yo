'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cx } from '@/ui/cx'

const ITEMS = [
  { href: '/admin', label: 'Panel' },
  { href: '/admin/moderacion', label: 'Revisión' },
  { href: '/admin/consultas', label: 'Consultas' },
  { href: '/admin/inventario', label: 'Inventario' },
  { href: '/admin/publicaciones', label: 'Publicaciones' },
] as const

export function AdminNav() {
  const path = usePathname()
  return (
    <nav aria-label="Equipo interno">
      <ul className="-mx-1 flex flex-wrap sm:mx-0 sm:gap-x-1">
        {ITEMS.map(({ href, label }) => {
          const current = href === '/admin' ? path === href : path.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center border-b-4 px-1 text-xs font-semibold sm:px-3 sm:text-sm',
                  current ? 'border-signal' : 'hover:border-line-strong border-transparent',
                )}
              >
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
