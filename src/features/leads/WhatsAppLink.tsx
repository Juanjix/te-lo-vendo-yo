'use client'

import type { ReactNode } from 'react'
import { buttonClasses } from '@/ui/Button'

/** Counts the click as a click, without any data of the person. It is never an inquiry. */
export function WhatsAppLink({
  href,
  slug,
  secondary = false,
  children,
}: {
  href: string
  slug: string
  secondary?: boolean
  children: ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => navigator.sendBeacon('/eventos', slug)}
      className={buttonClasses(secondary ? 'secondary' : 'primary', 'lg')}
    >
      {children}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  )
}
