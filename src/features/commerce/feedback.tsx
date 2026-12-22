'use client'

import {
  unstable_isUnrecognizedActionError,
  unstable_rethrow,
  usePathname,
  useRouter,
} from 'next/navigation'
import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from 'react'
import { UNCONFIRMED_SAFE } from '@/domain/workflow/outcome'
import type { ActionState } from '@/features/inventory/actions'
import { Button } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { runCommerce } from './actions'
import { forgetOperation, rememberOperation } from './recovery'

/**
 * One commercial operation has two moments, and Next.js only announces the first one: the answer of
 * the action («saved») arrives before the new data of the page. The pending transition ends when that
 * data is on screen. This keeps both apart, above the page: the notice survives a page that could not
 * be read again (docs/architecture/commercial-consistency.md).
 */
const SLOW_MS = 8_000

type Notice = { readonly kind: 'saved' | 'unconfirmed'; readonly text: string }
interface Operations {
  readonly busy: boolean
  /** The form whose operation is in progress. */
  readonly active: string
  readonly notice: Notice | null
  readonly slow: boolean
  readonly offline: boolean
  readonly box: React.RefObject<HTMLDivElement | null>
  /** With recover, the key is written down until an answer arrives (recovery.tsx). */
  send(
    formId: string,
    form: FormData,
    finish: (result: ActionState) => void,
    recover?: boolean,
  ): void
  update(): void
}
const Context = createContext<Operations | null>(null)

/**
 * The result while its page has not arrived. If what arrives is broken, the whole panel is replaced,
 * this provider included: the error screen and the next panel take it from here.
 */
let unsettled: (Notice & { readonly path: string }) | null = null
const watchers = new Set<() => void>()
function settle(value: typeof unsettled) {
  unsettled = value
  watchers.forEach((notify) => notify())
}
const watch = (notify: () => void) => {
  watchers.add(notify)
  return () => void watchers.delete(notify)
}
/** For the error screen: the page can break before or after the result is known. */
export const useUnsettled = () =>
  useSyncExternalStore(
    watch,
    () => unsettled?.text ?? '',
    () => '',
  )

export function useOperations(): Operations {
  const operations = use(Context)
  if (!operations) throw new Error('OperationFeedback is missing above this form.')
  return operations
}

async function ask(form: FormData): Promise<ActionState> {
  try {
    return await runCommerce(form)
  } catch (error) {
    // A redirect to the new record travels as an exception that the router handles.
    unstable_rethrow(error)
    if (unstable_isUnrecognizedActionError(error))
      return {
        ok: false,
        message: 'Hay una versión nueva de esta página y no se guardó nada. Recargala para seguir.',
      }
    return { ok: false, message: UNCONFIRMED_SAFE, unconfirmed: true }
  }
}

/** Without network, Next.js would replace a failed refresh with a full load and lose the form. */
const reachable = () =>
  fetch('/robots.txt', { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    .then(() => true)
    .catch(() => false)

export function OperationFeedback({ children }: { children: ReactNode }) {
  const router = useRouter()
  const path = usePathname()
  const [busy, startTransition] = useTransition()
  const [active, setActive] = useState('')
  const [notice, setNotice] = useState<Notice | null>(() =>
    unsettled?.path === path ? unsettled : null,
  )
  const [offline, setOffline] = useState(false)
  const [slow, setSlow] = useState(false)
  const [shownAt, setShownAt] = useState(path)
  const box = useRef<HTMLDivElement>(null)
  const sending = useRef(false)

  // The result belongs to the page where it happened.
  if (shownAt !== path) {
    setShownAt(path)
    setNotice(null)
    setOffline(false)
  }

  useEffect(() => {
    if (!busy) return
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [busy, notice])

  // The page is on screen: from now on the notice lives here.
  useEffect(() => {
    if (!busy) settle(null)
  }, [busy])

  const update = () => {
    startTransition(async () => {
      const online = await reachable()
      setOffline(!online)
      if (online) startTransition(() => router.refresh())
    })
  }

  const send: Operations['send'] = (formId, form, finish, recover = false) => {
    if (sending.current || busy) return
    sending.current = true
    const key = String(form.get('key') ?? '')
    if (recover) rememberOperation(key, String(form.get('do') ?? ''))
    setActive(formId)
    setNotice(null)
    setOffline(false)
    startTransition(async () => {
      let result: ActionState
      try {
        result = await ask(form)
      } catch (redirect) {
        // ask() only lets the redirect to the new record through: that is an answer, so the key goes.
        forgetOperation(key)
        throw redirect
      } finally {
        sending.current = false
      }
      // Only an operation without an answer stays written down.
      if (!result?.unconfirmed) forgetOperation(key)
      // Undefined while the router follows a redirect.
      if (!result) return
      finish(result)
      if (!result.ok && !result.unconfirmed) return
      const kind = result.ok ? 'saved' : 'unconfirmed'
      settle({ kind, text: result.message, path })
      setNotice({ kind, text: result.message })
      requestAnimationFrame(() => box.current?.focus())
      if (result.unconfirmed) update()
    })
  }

  return (
    <Context value={{ busy, active, notice, slow, offline, box, send, update }}>{children}</Context>
  )
}

/** Where the result of any commercial form is announced: its form may no longer exist. */
export function OperationNotice() {
  const { busy, notice, slow, offline, box, update } = useOperations()
  const waiting = busy && !notice && slow
  const text = waiting
    ? 'Está tardando más de lo normal. Seguimos esperando la respuesta: no hace falta volver a tocar el botón.'
    : notice?.text
  return (
    <div
      ref={box}
      tabIndex={-1}
      data-testid="commerce-notice"
      data-state={busy ? (notice ? 'refreshing' : 'saving') : (notice?.kind ?? 'idle')}
      className={cx(
        'scroll-mt-24 text-sm font-semibold',
        text && 'mb-6 flex flex-col items-start gap-2 border-l-4 px-4 py-3',
        text &&
          (notice?.kind === 'saved'
            ? 'border-success bg-success-bg'
            : 'border-danger bg-danger-bg'),
      )}
    >
      <p role="status">
        {text}
        {offline ? ' Ahora no hay conexión.' : null}
        {busy && notice ? ' Actualizando los datos de la pantalla…' : null}
        {slow && notice ? ' Lo que ves abajo todavía puede ser lo anterior.' : null}
      </p>
      {waiting ? (
        <Button variant="secondary" onClick={() => window.location.reload()}>
          Recargar y ver si quedó guardado
        </Button>
      ) : notice && (busy ? slow : notice.kind === 'unconfirmed') ? (
        <Button variant="secondary" onClick={update}>
          Ver los datos actuales
        </Button>
      ) : null}
    </div>
  )
}
