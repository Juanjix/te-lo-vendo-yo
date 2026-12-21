import type {
  ComponentProps,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cx } from './cx'

const control =
  'block w-full rounded-sm border-2 border-line-strong bg-paper-raised px-3 py-2.5 text-base text-ink ' +
  'placeholder:text-ink-muted transition-standard transition-colors hover:border-ink ' +
  'aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-bg ' +
  'disabled:cursor-not-allowed disabled:bg-paper-sunken'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cx(control, 'min-h-12', className)} {...props} />
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(control, 'min-h-28 resize-y', className)} {...props} />
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      className={cx(control, 'min-h-12 cursor-pointer appearance-auto', className)}
      {...props}
    >
      {children}
    </select>
  )
}

export function Checkbox({
  id,
  label,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { id: string; label: ReactNode }) {
  return (
    <div className={cx('flex items-start gap-3', className)}>
      <input
        id={id}
        type="checkbox"
        className="accent-ink mt-0.5 size-6 shrink-0 cursor-pointer aria-[invalid=true]:outline-2 aria-[invalid=true]:outline-danger"
        {...props}
      />
      <label htmlFor={id} className="cursor-pointer text-sm">
        {label}
      </label>
    </div>
  )
}
