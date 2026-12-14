import Link from 'next/link'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'on-night'
export type ButtonSize = 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-sm border-2 font-semibold transition-standard transition-colors select-none ' +
  'disabled:cursor-not-allowed disabled:border-line-strong disabled:bg-paper-sunken disabled:text-ink-muted'

const variants: Record<ButtonVariant, string> = {
  // Yellow fill always carries ink text (11.5:1) and an ink border so it is visible on paper (yellow/paper is 1.4:1).
  primary: 'border-ink bg-signal text-on-signal hover:bg-ink hover:text-paper',
  secondary: 'border-ink bg-transparent text-ink hover:bg-ink hover:text-paper',
  ghost:
    'border-transparent bg-transparent text-ink underline underline-offset-4 hover:decoration-2',
  'on-night': 'border-on-night bg-transparent text-on-night hover:bg-on-night hover:text-night',
}

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 text-sm',
  lg: 'min-h-13 px-7 text-base',
}

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
) {
  return cx(base, variants[variant], sizes[size], className)
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />
}

/** Navigation that looks like a button. Use only for navigation, never for actions. */
export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
}: {
  href: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children: ReactNode
}) {
  return (
    <Link href={href} className={buttonClasses(variant, size, className)}>
      {children}
    </Link>
  )
}
