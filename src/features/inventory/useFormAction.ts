'use client'

import { startTransition, useActionState, type FormEvent } from 'react'
import type { ActionState } from './actions'

const INITIAL: ActionState = { ok: true, message: '' }

/** useActionState through onSubmit: keeps what was typed (React resets forms that use `action`). */
export function useFormAction(
  action: (previous: ActionState, form: FormData) => Promise<ActionState>,
  initial: ActionState = INITIAL,
) {
  const [state, dispatch, pending] = useActionState(action, initial)
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const form = new FormData(event.currentTarget, submitter)
    startTransition(() => dispatch(form))
  }
  return { state, pending, onSubmit }
}
