'use client'

import { unstable_rethrow } from 'next/navigation'
import { startTransition, useActionState, useRef, type FormEvent } from 'react'
import { UNCONFIRMED } from '@/domain/workflow/outcome'
import type { ActionState } from './actions'

const INITIAL: ActionState = { ok: true, message: '' }

/** useActionState through onSubmit: keeps what was typed (React resets forms that use `action`). */
export function useFormAction(
  action: (previous: ActionState, form: FormData) => Promise<ActionState>,
  initial: ActionState = INITIAL,
) {
  // Kept until there is an answer, so a retry can be recognised as the same operation.
  const key = useRef('')
  const attempt = async (previous: ActionState, form: FormData): Promise<ActionState> => {
    try {
      const result = await action(previous, form)
      if (result?.ok || result?.spentKey) key.current = ''
      return result
    } catch (error) {
      unstable_rethrow(error)
      // Without this, a lost answer takes the whole page down with what was typed.
      return {
        ok: false,
        message: UNCONFIRMED,
        unconfirmed: true,
        ...(previous.version ? { version: previous.version } : {}),
      }
    }
  }
  const [state, dispatch, pending] = useActionState(attempt, initial)
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (pending) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const form = new FormData(event.currentTarget, submitter)
    key.current ||= crypto.randomUUID()
    form.set('key', key.current)
    startTransition(() => dispatch(form))
  }
  return { state, pending, onSubmit }
}
