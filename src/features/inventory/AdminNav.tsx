'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { cx } from '@/ui/cx'

/** What the team opens every day goes first; on a phone the rest waits under «Más». */
const DAILY = [
  { href: '/admin', label: 'Panel' },
  { href: '/admin/consultas', label: 'Consultas' },
  { href: '/admin/oportunidades', label: 'Oportunidades' },
  { href: '/admin/seguimientos', label: 'Agenda' },
] as const
const REST = [
  { href: '/admin/ventas', label: 'Ventas' },
  { href: '/admin/asesorias', label: 'Asesorías' },
  { href: '/admin/captacion', label: 'Captación' },
  { href: '/admin/propuestas', label: 'Propuestas' },
  { href: '/admin/servicios', label: 'Servicios' },
  { href: '/admin/inventario', label: 'Inventario' },
  { href: '/admin/moderacion', label: 'Revisión' },
  { href: '/admin/publicaciones', label: 'Publicaciones' },
  { href: '/admin/reportes', label: 'Reportes' },
] as const

export function AdminNav() {
  const path = usePathname()
  const [openOn, setOpenOn] = useState<string | null>(null)
  // Belongs to the page where it was opened: navigating closes it.
  const open = openOn === path
  const isCurrent = (href: string) => (href === '/admin' ? path === href : path.startsWith(href))
  const hidden = REST.find(({ href }) => isCurrent(href))
  const item =
    'inline-flex min-h-11 items-center border-b-4 px-1 text-xs font-semibold sm:text-sm lg:px-2'
  const link = ({ href, label }: { href: string; label: string }) => (
    <li key={href}>
      <Link
        href={href}
        aria-current={isCurrent(href) ? 'page' : undefined}
        className={cx(
          item,
          isCurrent(href) ? 'border-signal' : 'hover:border-line-strong border-transparent',
        )}
      >
        {label}
      </Link>
    </li>
  )
  return (
    <nav aria-label="Equipo interno" className="flex w-full flex-wrap items-center xl:w-auto">
      <ul className="-ml-1 flex flex-wrap gap-x-1">{DAILY.map(link)}</ul>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="admin-mas"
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
      <ul
        id="admin-mas"
        className={cx(
          '-mx-1 w-full flex-wrap gap-x-1 lg:mx-0 lg:ml-2 lg:flex lg:w-auto',
          open ? 'flex' : 'hidden',
        )}
      >
        {REST.map(link)}
      </ul>
    </nav>
  )
}
