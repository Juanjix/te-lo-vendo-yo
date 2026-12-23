'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { cx } from '@/ui/cx'

interface Item {
  readonly href: string
  readonly label: string
  /** Opened every day: always visible, also on a phone. */
  readonly daily?: true
}

/**
 * Grouped by the part of the business each screen serves. What the team opens every day goes
 * first; on a phone the rest waits under «Más», with the same groups.
 */
const GROUPS: readonly { readonly label: string; readonly items: readonly Item[] }[] = [
  {
    label: 'Compradores',
    items: [
      { href: '/admin', label: 'Panel', daily: true },
      { href: '/admin/consultas', label: 'Consultas', daily: true },
      { href: '/admin/oportunidades', label: 'Oportunidades', daily: true },
      { href: '/admin/seguimientos', label: 'Agenda', daily: true },
      { href: '/admin/ventas', label: 'Ventas' },
    ],
  },
  {
    label: 'Propietarios',
    items: [
      { href: '/admin/captacion', label: 'Captación' },
      { href: '/admin/propuestas', label: 'Propuestas' },
      { href: '/admin/servicios', label: 'Servicios' },
      { href: '/admin/asesorias', label: 'Asesorías' },
    ],
  },
  {
    label: 'Inventario',
    items: [
      { href: '/admin/inventario', label: 'Inventario' },
      { href: '/admin/moderacion', label: 'Revisión' },
      { href: '/admin/publicaciones', label: 'Publicaciones' },
    ],
  },
  { label: 'Resultados', items: [{ href: '/admin/reportes', label: 'Reportes' }] },
]

export function AdminNav() {
  const path = usePathname()
  const [openOn, setOpenOn] = useState<string | null>(null)
  // Belongs to the page where it was opened: navigating closes it.
  const open = openOn === path
  const isCurrent = (href: string) => (href === '/admin' ? path === href : path.startsWith(href))
  const hidden = GROUPS.flatMap((g) => g.items).find((i) => !i.daily && isCurrent(i.href))
  const item =
    'inline-flex min-h-11 items-center border-b-4 px-1 text-xs font-semibold sm:text-sm lg:px-2'
  return (
    <nav
      aria-label="Equipo interno"
      className="flex w-full flex-wrap items-end gap-x-3 lg:flex-nowrap lg:gap-x-0"
    >
      {GROUPS.map((group, index) => {
        const id = `admin-grupo-${index}`
        const hasDaily = group.items.some((i) => i.daily)
        return [
          <div
            key={group.label}
            id={hasDaily ? undefined : `admin-mas-${index}`}
            className={cx(
              'flex flex-col',
              index > 0 && 'lg:border-line lg:ml-3 lg:border-l lg:pl-3',
              open ? 'max-lg:w-full' : !hasDaily && 'max-lg:hidden',
            )}
          >
            <p
              id={id}
              className={cx('text-ink-muted px-1 pt-2 text-xs lg:block lg:px-2', !open && 'hidden')}
            >
              {group.label}
            </p>
            <ul aria-labelledby={id} className="-ml-1 flex flex-wrap gap-x-1 lg:ml-0">
              {group.items.map(({ href, label, daily }) => (
                <li key={href} className={cx(!daily && !open && 'max-lg:hidden')}>
                  <Link
                    href={href}
                    aria-current={isCurrent(href) ? 'page' : undefined}
                    className={cx(
                      item,
                      isCurrent(href)
                        ? 'border-signal'
                        : 'hover:border-line-strong border-transparent',
                    )}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>,
          index === 0 ? (
            <button
              key="mas"
              type="button"
              aria-expanded={open}
              aria-controls={GROUPS.map((_, i) => `admin-mas-${i}`)
                .slice(1)
                .join(' ')}
              onClick={() => setOpenOn(open ? null : path)}
              className={cx(
                item,
                'cursor-pointer gap-1 lg:hidden',
                hidden ? 'border-signal' : 'border-transparent',
              )}
            >
              {hidden?.label ?? 'Más'}
              <span aria-hidden="true">{open ? '−' : '+'}</span>
            </button>
          ) : null,
        ]
      })}
    </nav>
  )
}
