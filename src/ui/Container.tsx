import type { ElementType, ReactNode } from 'react'
import { cx } from './cx'

type Width = 'page' | 'narrow' | 'text'
const widths: Record<Width, string> = {
  page: 'max-w-page',
  narrow: 'max-w-narrow',
  text: 'max-w-text',
}

export function Container({
  as: Tag = 'div',
  width = 'page',
  className,
  children,
}: {
  as?: ElementType
  width?: Width
  className?: string
  children: ReactNode
}) {
  return <Tag className={cx('px-gutter mx-auto w-full', widths[width], className)}>{children}</Tag>
}
