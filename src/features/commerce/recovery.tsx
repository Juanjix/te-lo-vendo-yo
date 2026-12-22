'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { checkOperation } from './actions'

/**
 * Operations whose answer can be lost on the way back (RFC-006.1 §F): a payment, a new record, the
 * acceptance of a proposal. Before sending, the tab writes down only the operation key and what kind
 * of operation it was —no amounts, names or phones—. If the answer never arrives and the page is
 * reloaded, the panel asks the database whether that key was used, and only the person who sent it
 * gets an answer (public.operation_result).
 */
const STORE = 'tlv:pending-operations'
const MAX_AGE_MS = 24 * 60 * 60 * 1000
/** Younger than this, the request may still be running on the server: ask again before saying no. */
const IN_FLIGHT_MS = 45_000

export const RECOVERABLE = {
  'acq-create': { label: 'Anotar un propietario', open: '/admin/captacion/' },
  'acq-proposal-create': { label: 'Preparar una propuesta', open: '/admin/propuestas/' },
  'acq-proposal-revise': { label: 'Revisar una propuesta', open: '/admin/propuestas/' },
  'acq-renewal': { label: 'Preparar una renovación', open: '/admin/propuestas/' },
  'acq-proposal-accept': { label: 'Aceptar una propuesta', open: '/admin/servicios/' },
  'acq-payment': { label: 'Registrar un cobro', open: null },
  'acq-payment-reverse': { label: 'Revertir un cobro', open: null },
  'acq-contact-add': { label: 'Agregar un contacto', open: null },
} as const satisfies Record<string, { label: string; open: string | null }>
type Recoverable = keyof typeof RECOVERABLE
const isRecoverable = (value: unknown): value is Recoverable =>
  typeof value === 'string' && Object.hasOwn(RECOVERABLE, value)

interface Pending {
  readonly key: string
  readonly action: Recoverable
  readonly at: number
}

function read(): Pending[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(STORE) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (p): p is Pending =>
        typeof p?.key === 'string' &&
        /^[0-9a-f-]{36}$/.test(p.key) &&
        isRecoverable(p.action) &&
        typeof p.at === 'number' &&
        Date.now() - p.at < MAX_AGE_MS,
    )
  } catch {
    return []
  }
}
function write(list: readonly Pending[]) {
  try {
    if (list.length) sessionStorage.setItem(STORE, JSON.stringify(list))
    else sessionStorage.removeItem(STORE)
  } catch {
    // Private mode or full storage: the operation key still protects against a double record.
  }
}

/** Called just before sending. Only for the operations listed above. */
export function rememberOperation(key: string, action: string) {
  if (!isRecoverable(action)) return
  write([...read().filter((p) => p.key !== key), { key, action, at: Date.now() }])
}
/** Called when the answer arrived, whatever it said. */
export function forgetOperation(key: string) {
  const list = read()
  if (list.some((p) => p.key === key)) write(list.filter((p) => p.key !== key))
}

type Found = {
  readonly pending: Pending
  readonly state: 'saved' | 'missing' | 'unknown'
  readonly result?: string
}

/** Shown above the page after a reload when an operation was left without an answer. */
export function PendingOperations() {
  const router = useRouter()
  const [found, setFound] = useState<readonly Found[]>([])

  useEffect(() => {
    let stopped = false
    const check = async (pending: Pending, tries = 0): Promise<Found> => {
      const answer = await checkOperation(pending.key).catch(() => ({ state: 'unknown' as const }))
      if (answer.state === 'missing' && Date.now() - pending.at < IN_FLIGHT_MS && tries < 3) {
        await new Promise((resolve) => setTimeout(resolve, 5_000))
        return check(pending, tries + 1)
      }
      return { pending, ...answer }
    }
    const list = read()
    if (!list.length) return
    void Promise.all(list.map((p) => check(p))).then((results) => {
      if (stopped) return
      // What is known is forgotten; what could not be checked stays for the next load.
      write(
        read().filter((p) => results.some((r) => r.pending.key === p.key && r.state === 'unknown')),
      )
      setFound(results)
      if (results.some((r) => r.state === 'saved')) router.refresh()
    })
    return () => {
      stopped = true
    }
  }, [router])

  if (!found.length) return null
  return (
    <ul className="mb-6 flex flex-col gap-2" data-testid="pending-operations">
      {found.map(({ pending, state, result }) => {
        const { label, open } = RECOVERABLE[pending.action]
        return (
          <li
            key={pending.key}
            data-state={state}
            className={
              state === 'saved'
                ? 'border-success bg-success-bg border-l-4 px-4 py-3 text-sm font-semibold'
                : 'border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold'
            }
          >
            <p role="status">
              {state === 'saved'
                ? `«${label}», que había quedado sin respuesta, sí se guardó.`
                : state === 'missing'
                  ? `«${label}», que había quedado sin respuesta, no quedó registrado con tu cuenta. Si hace falta, hacelo de nuevo.`
                  : `No pudimos comprobar si «${label}» se guardó. Lo volvemos a revisar cuando recargues la página.`}
            </p>
            {state === 'saved' && open && result ? (
              <Link
                href={`${open}${result}`}
                className="inline-flex min-h-11 items-center underline underline-offset-4"
              >
                Abrirlo
              </Link>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
