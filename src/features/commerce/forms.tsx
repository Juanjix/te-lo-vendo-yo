'use client'

import {
  createContext,
  use,
  useId,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react'
import type { ActionState } from '@/features/inventory/actions'
import { FormMessage } from '@/features/inventory/FormMessage'
import { Button, type ButtonVariant } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { FormField } from '@/ui/FormField'
import { Input, Select, Textarea } from '@/ui/form-controls'
import { runCommerce } from './actions'

/**
 * Small form kit of the commercial screens. Server pages describe the fields; this sends them,
 * shows errors next to each one and, when it worked, says so at the top of the page, closes the panel
 * and leaves the form empty.
 */
const Notify = createContext<(message: string) => void>(() => {})
const ClosePanel = createContext<() => void>(() => {})
const FormState = createContext<{ readonly errors: Readonly<Record<string, string>>; id: string }>({
  errors: {},
  id: '',
})

/** Where the result of any form of the page is announced (its form may no longer exist). */
export function CommerceNotice({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const box = useRef<HTMLParagraphElement>(null)
  const notify = (text: string) => {
    setMessage(text)
    requestAnimationFrame(() => box.current?.focus())
  }
  return (
    <Notify value={notify}>
      <p
        ref={box}
        role="status"
        tabIndex={-1}
        data-testid="commerce-notice"
        className={cx(
          'scroll-mt-24 text-sm font-semibold',
          message && 'border-success bg-success-bg mb-6 border-l-4 px-4 py-3',
        )}
      >
        {message}
      </p>
      {children}
    </Notify>
  )
}

/** One secondary task, closed until somebody needs it. */
export function Panel({
  title,
  open = false,
  children,
}: {
  title: string
  open?: boolean
  children: ReactNode
}) {
  const [shown, setShown] = useState(open)
  const id = useId()
  return (
    <section className="border-line border-b">
      <h3>
        <button
          type="button"
          aria-expanded={shown}
          aria-controls={id}
          onClick={() => setShown(!shown)}
          className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 text-left text-base font-bold hover:underline"
        >
          {title}
          <span aria-hidden="true" className="text-xl leading-none">
            {shown ? '−' : '+'}
          </span>
        </button>
      </h3>
      <div id={id} hidden={!shown} className="pt-2 pb-6">
        <ClosePanel value={() => setShown(false)}>{children}</ClosePanel>
      </div>
    </section>
  )
}

/** Alternatives for one item of a list, side by side: opening one closes the other. */
export function PanelRow({
  label,
  panels,
}: {
  label: string
  panels: readonly { readonly title: string; readonly content: ReactNode }[]
}) {
  const [shown, setShown] = useState('')
  const id = useId()
  return (
    <div role="group" aria-label={label}>
      <div className="flex flex-wrap gap-x-5">
        {panels.map(({ title }) => (
          <button
            key={title}
            type="button"
            aria-expanded={shown === title}
            aria-controls={id}
            onClick={() => setShown(shown === title ? '' : title)}
            className={cx(
              'min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4 hover:decoration-2',
              shown === title && 'decoration-signal decoration-4',
            )}
          >
            {title}
          </button>
        ))}
      </div>
      <div id={id} className={cx(shown && 'pt-3 pb-4')}>
        <ClosePanel value={() => setShown('')}>
          {panels.map(({ title, content }) =>
            title === shown ? <div key={title}>{content}</div> : null,
          )}
        </ClosePanel>
      </div>
    </div>
  )
}

export function CommerceForm({
  action,
  id,
  values = {},
  submit,
  variant = 'secondary',
  confirm,
  children,
  className = 'flex flex-col gap-4',
}: {
  action: string
  id?: string | undefined
  /** Fixed values sent with the form. */
  values?: Readonly<Record<string, string>>
  submit: string
  variant?: ButtonVariant
  /** Question asked once before an operation that is hard to undo. */
  confirm?: string
  children?: ReactNode
  className?: string
}) {
  const notify = use(Notify)
  const close = use(ClosePanel)
  const fieldId = useId()
  const [pending, startTransition] = useTransition()
  const [state, setState] = useState<ActionState>({ ok: true, message: '' })
  const [asking, setAsking] = useState(false)
  const [round, setRound] = useState(0)
  // One key per operation: a double tap or a retry without signal cannot record it twice.
  const key = useRef('')
  const element = useRef<HTMLFormElement>(null)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    if (confirm && !asking) {
      setAsking(true)
      return
    }
    key.current ||= crypto.randomUUID()
    const form = new FormData(event.currentTarget)
    form.set('do', action)
    form.set('key', key.current)
    startTransition(async () => {
      let result: ActionState
      try {
        result = await runCommerce(form)
      } catch (error) {
        // A redirect to the new record travels as an exception that the router handles.
        if (error && typeof error === 'object' && 'digest' in error) throw error
        result = { ok: false, message: 'No hay conexión. No se guardó nada: probá de nuevo.' }
      }
      if (!result) return
      setAsking(false)
      if (result.ok) {
        key.current = ''
        setState({ ok: true, message: '' })
        setRound((n) => n + 1)
        close()
        notify(result.message)
        return
      }
      setState(result)
      requestAnimationFrame(() =>
        (
          element.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
          element.current?.querySelector<HTMLElement>('[data-error]')
        )?.focus(),
      )
    })
  }

  return (
    <form ref={element} key={round} noValidate onSubmit={onSubmit} className={className}>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {state.ok ? null : (
        <div tabIndex={-1} data-error="">
          <FormMessage state={state} />
        </div>
      )}
      <FormState value={{ errors: state.errors ?? {}, id: fieldId }}>{children}</FormState>
      {asking ? (
        <div
          role="group"
          aria-label={confirm}
          className="border-danger flex flex-col gap-3 border-l-4 pl-4"
        >
          <p className="text-sm font-semibold">{confirm}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant={variant} disabled={pending} autoFocus>
              {pending ? 'Guardando…' : `Sí, ${submit.charAt(0).toLowerCase()}${submit.slice(1)}`}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setAsking(false)}>
              Volver
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button type="submit" variant={variant} disabled={pending}>
            {pending ? 'Guardando…' : submit}
          </Button>
        </div>
      )}
    </form>
  )
}

export function Field({
  name,
  label,
  hint,
  required = false,
  optionalLabel,
  type = 'text',
  options,
  rows = false,
  defaultValue,
  ...rest
}: {
  name: string
  label: string
  hint?: string
  required?: boolean
  optionalLabel?: string
  type?: string
  options?: readonly (readonly [value: string, label: string])[]
  rows?: boolean
  defaultValue?: string | undefined
  maxLength?: number
  min?: string
  max?: string
  placeholder?: string
  inputMode?: 'decimal' | 'numeric' | 'tel' | 'text'
}) {
  const { errors, id } = use(FormState)
  return (
    <FormField
      id={`${id}-${name}`}
      label={label}
      hint={hint}
      required={required}
      error={errors[name]}
      {...(optionalLabel ? { optionalLabel } : {})}
    >
      {options ? (
        <Select name={name} defaultValue={defaultValue}>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </Select>
      ) : rows ? (
        <Textarea name={name} defaultValue={defaultValue} className="min-h-20" {...rest} />
      ) : (
        <Input name={name} type={type} defaultValue={defaultValue} autoComplete="off" {...rest} />
      )}
    </FormField>
  )
}

/** Shows some fields only for some values of a select (contact with or without answer, methods…). */
export function Choice({
  name,
  label,
  options,
  initial,
  cases,
  hint,
}: {
  name: string
  label: string
  options: readonly (readonly [value: string, label: string])[]
  initial: string
  cases: Readonly<Record<string, ReactNode>>
  hint?: string
}) {
  const { errors, id } = use(FormState)
  const [value, setValue] = useState(initial)
  return (
    <>
      <FormField id={`${id}-${name}`} label={label} required error={errors[name]} hint={hint}>
        <Select name={name} value={value} onChange={(e) => setValue(e.currentTarget.value)}>
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </Select>
      </FormField>
      {cases[value] ?? null}
    </>
  )
}
