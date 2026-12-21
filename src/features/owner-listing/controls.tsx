'use client'

import { usePathname } from 'next/navigation'
import { useActionState, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { signOutOwner } from '@/features/owner-account/actions'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { discardDraft, newVersion, startListing, type OwnerResult } from './actions'

const INITIAL: OwnerResult = { ok: true, message: '' }

function Problem({ state }: { state: OwnerResult }) {
  return state.message ? (
    <p
      role="alert"
      className="border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold"
    >
      {state.message}
    </p>
  ) : null
}

const LINKS = [
  { href: '/cuenta', label: 'Mis publicaciones' },
  { href: '/cuenta/perfil', label: 'Mis datos' },
] as const

export function AccountNav() {
  const path = usePathname()
  return (
    <nav aria-label="Mi cuenta" className="border-line border-b-2">
      <ul className="px-gutter max-w-page mx-auto flex flex-wrap items-center gap-x-2">
        {LINKS.map(({ href, label }) => {
          const current = href === '/cuenta' ? !path.startsWith('/cuenta/perfil') : path === href
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={path === href ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center border-b-4 px-2 text-sm font-semibold',
                  current ? 'border-signal' : 'hover:border-line-strong border-transparent',
                )}
              >
                {label}
              </Link>
            </li>
          )
        })}
        <li className="ml-auto">
          <form
            action={signOutOwner}
            onSubmit={(event) => {
              // Safety copies of unsent text: nothing stays behind on a shared phone.
              const copies = Object.keys(localStorage).filter((k) => k.startsWith('tlv-borrador-'))
              if (
                copies.length &&
                !window.confirm(
                  'Hay cambios que todavía no se guardaron en tu cuenta. Si salís, se pierden. ¿Salir igual?',
                )
              )
                return event.preventDefault()
              copies.forEach((k) => localStorage.removeItem(k))
            }}
          >
            <Button type="submit" variant="ghost" className="px-2">
              Salir
            </Button>
          </form>
        </li>
      </ul>
    </nav>
  )
}

export function StartListingForm({
  groups,
}: {
  groups: readonly {
    kind: 'machinery' | 'vehicle'
    label: string
    options: readonly { code: string; label: string }[]
  }[]
}) {
  const [state, action, pending] = useActionState(startListing, INITIAL)
  // One key per visit: a double tap or a retry returns the same draft.
  const [key, setKey] = useState('')
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- random value, browser only
    setKey(crypto.randomUUID())
  }, [])
  const [chosen, setChosen] = useState('')
  return (
    <form action={action} className="flex flex-col gap-8">
      <Problem state={state} />
      <input type="hidden" name="key" value={key} />
      {groups.map((group) => (
        <fieldset key={group.kind} className="flex flex-col gap-3">
          <legend className="pb-3 text-2xl font-black font-condensed">{group.label}</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {group.options.map((option) => {
              const value = `${group.kind}:${option.code}`
              return (
                <label
                  key={value}
                  className={cx(
                    'flex min-h-14 cursor-pointer items-center gap-3 border-2 px-4 py-2 font-semibold transition-standard',
                    chosen === value
                      ? 'border-ink bg-paper-raised'
                      : 'border-line-strong hover:border-ink',
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={value}
                    checked={chosen === value}
                    onChange={() => setChosen(value)}
                    className="accent-ink size-5 shrink-0"
                  />
                  {option.label}
                </label>
              )
            })}
          </div>
        </fieldset>
      ))}
      <div>
        <Button type="submit" size="lg" disabled={pending || !chosen}>
          {pending ? 'Un momento…' : 'Empezar'}
        </Button>
      </div>
    </form>
  )
}

export function DiscardDraft({
  assetId,
  revisionId,
  isNew,
}: {
  assetId: string
  revisionId: string
  /** The whole listing disappears, not only a new version of a published one. */
  isNew: boolean
}) {
  const [state, action, pending] = useActionState(discardDraft, INITIAL)
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <div>
      <Button variant="ghost" className="-ml-5" onClick={() => dialog.current?.showModal()}>
        {isNew ? 'Descartar este borrador' : 'Descartar estos cambios'}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="discard-title"
        className="bg-paper text-ink border-ink m-auto max-w-md border-2 p-6 backdrop:bg-black/60"
      >
        <form action={action} className="flex flex-col gap-4">
          <h2 id="discard-title" className="text-xl">
            {isNew ? '¿Descartar el borrador?' : '¿Descartar los cambios?'}
          </h2>
          <p>
            {isNew
              ? 'Se borran los datos y las fotos de esta publicación. No se puede deshacer.'
              : 'Se borran los cambios que no enviaste. Lo publicado queda igual. No se puede deshacer.'}
          </p>
          <Problem state={state} />
          <input type="hidden" name="asset" value={assetId} />
          <input type="hidden" name="revision" value={revisionId} />
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => dialog.current?.close()}>
              Volver
            </Button>
            <Button
              type="submit"
              disabled={pending}
              onClick={() => localStorage.removeItem(`tlv-borrador-${revisionId}`)}
            >
              {pending ? 'Descartando…' : 'Sí, descartar'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  )
}

export function NewVersionForm({ assetId }: { assetId: string }) {
  const [state, action, pending] = useActionState(newVersion, INITIAL)
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <Problem state={state} />
      <input type="hidden" name="asset" value={assetId} />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? 'Un momento…' : 'Proponer cambios'}
      </Button>
    </form>
  )
}
