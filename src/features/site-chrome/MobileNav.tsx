'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClasses } from '@/ui/Button'

/**
 * Disclosure-pattern mobile menu (V5 audit D2: V5 had no mobile navigation at all).
 * Escape closes and returns focus to the toggle; choosing a link closes the panel.
 */
export function MobileNav({
  items,
}: {
  items: readonly { readonly href: string; readonly label: string }[]
}) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <div className="lg:hidden">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        data-menu-toggle
        className="border-ink text-ink hover:bg-ink hover:text-paper transition-standard inline-flex min-h-11 items-center gap-2 border-2 px-3 text-sm font-semibold"
      >
        <span aria-hidden="true" className="font-mono">
          {open ? '✕' : '≡'}
        </span>
        Menú
      </button>
      <nav
        id={panelId}
        aria-label="Principal (móvil)"
        hidden={!open}
        className="border-ink bg-paper shadow-menu absolute inset-x-0 top-full z-40 border-b-2"
      >
        <ul className="px-gutter flex flex-col py-2">
          {items.map((item) => (
            <li key={item.href} className="border-line border-b last:border-b-0">
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex min-h-13 items-center text-lg font-semibold"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="px-gutter pb-5">
          <Link
            href="/vender"
            onClick={() => setOpen(false)}
            className={buttonClasses('primary', 'lg', 'w-full')}
          >
            Quiero vender
          </Link>
        </div>
      </nav>
    </div>
  )
}
