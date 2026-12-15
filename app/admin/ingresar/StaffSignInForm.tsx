'use client'

import { useActionState } from 'react'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input } from '@/ui/form-controls'
import { signInStaff, type SignInState } from '../actions'

const INITIAL: SignInState = { error: null, email: '' }

/** Plain HTML form backed by a Server Action: works without client JavaScript too. */
export function StaffSignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signInStaff, INITIAL)
  return (
    <form action={action} className="flex max-w-sm flex-col gap-5" noValidate>
      <input type="hidden" name="siguiente" value={next} />
      {state.error ? (
        <p
          role="alert"
          className="border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold"
        >
          {state.error}
        </p>
      ) : null}
      <FormField id="staff-email" label="Correo" required>
        <Input
          name="email"
          type="email"
          autoComplete="username"
          defaultValue={state.email}
          required
          maxLength={120}
        />
      </FormField>
      <FormField id="staff-password" label="Contraseña" required>
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
        />
      </FormField>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </div>
    </form>
  )
}
