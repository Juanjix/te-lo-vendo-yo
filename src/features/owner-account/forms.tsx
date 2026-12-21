'use client'

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { REGISTRATION_CONSENT } from '@/config/consents'
import { PASSWORD_HINT } from '@/domain/auth/owner-auth'
import { COLOMBIAN_DEPARTMENTS } from '@/domain/smart-listing/categories'
import { Button } from '@/ui/Button'
import { Checkbox, Input, Select } from '@/ui/form-controls'
import { FormField } from '@/ui/FormField'
import { TextLink } from '@/ui/TextLink'
import {
  confirmLink,
  register,
  registrationStarted,
  requestRecovery,
  saveProfile,
  setPassword,
  signIn,
  type AccountState,
} from './actions'

const INITIAL: AccountState = { message: null }

/** Error first, focus on what has to be fixed. Works without JavaScript too. */
function Form({
  action,
  state,
  children,
}: {
  action: (form: FormData) => void
  state: AccountState
  children: ReactNode
}) {
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.message && !state.ok)
      (
        ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        ref.current?.querySelector<HTMLElement>('[role="alert"]')
      )?.focus()
  }, [state])
  return (
    <form ref={ref} action={action} noValidate className="flex max-w-xl flex-col gap-5">
      {state.message ? (
        <p
          role={state.ok ? 'status' : 'alert'}
          tabIndex={-1}
          className={
            state.ok
              ? 'border-success bg-success-bg border-l-4 px-4 py-3 text-sm font-semibold'
              : 'border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold'
          }
        >
          {state.message}
        </p>
      ) : null}
      {children}
    </form>
  )
}

function PasswordField({
  label,
  isNew,
  error,
}: {
  label: string
  isNew?: boolean
  error?: string | undefined
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="flex flex-col items-start">
      <div className="w-full">
        <FormField
          id="password"
          label={label}
          required
          error={error}
          {...(isNew ? { hint: PASSWORD_HINT } : {})}
        >
          <Input
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            maxLength={200}
          />
        </FormField>
      </div>
      <button
        type="button"
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
        className="min-h-11 text-sm font-semibold underline underline-offset-4"
      >
        {visible ? 'Ocultar la contraseña' : 'Ver la contraseña'}
      </button>
    </div>
  )
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, INITIAL)
  const { errors = {}, values = {} } = state
  const started = useRef(false)
  return (
    <div
      onFocus={() => {
        if (started.current) return
        started.current = true
        void registrationStarted()
      }}
    >
      <Form action={action} state={state}>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="name" label="Nombre" required error={errors.name}>
            <Input
              name="name"
              defaultValue={values.name}
              autoComplete="given-name"
              maxLength={80}
            />
          </FormField>
          <FormField id="surname" label="Apellido" required error={errors.surname}>
            <Input
              name="surname"
              defaultValue={values.surname}
              autoComplete="family-name"
              maxLength={80}
            />
          </FormField>
        </div>
        <FormField
          id="email"
          label="Correo"
          required
          error={errors.email}
          hint="Te enviamos un enlace para confirmarlo."
        >
          <Input
            name="email"
            type="email"
            defaultValue={values.email}
            autoComplete="email"
            maxLength={120}
          />
        </FormField>
        <FormField
          id="phone"
          label="Celular"
          required
          error={errors.phone}
          hint="Para que el equipo te contacte por tus publicaciones. No se publica."
        >
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={values.phone}
            autoComplete="tel"
            maxLength={25}
          />
        </FormField>
        <PasswordField label="Contraseña" isNew error={errors.password} />
        <div className="flex flex-col gap-1.5">
          <Checkbox
            id="consent"
            name="consent"
            defaultChecked={values.consent === 'on'}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? 'consent-error' : undefined}
            label={
              <>
                {REGISTRATION_CONSENT.text}{' '}
                <TextLink href="/privacidad">Cómo tratamos tus datos</TextLink>
              </>
            }
          />
          {errors.consent ? (
            <p id="consent-error" className="text-danger text-sm font-medium">
              <span aria-hidden="true">✕ </span>
              {errors.consent}
            </p>
          ) : null}
        </div>
        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? 'Creando la cuenta…' : 'Crear mi cuenta'}
          </Button>
        </div>
      </Form>
    </div>
  )
}

export function SignInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(signIn, INITIAL)
  return (
    <Form action={action} state={state}>
      <input type="hidden" name="siguiente" value={next} />
      <FormField id="email" label="Correo" required>
        <Input
          name="email"
          type="email"
          defaultValue={state.values?.email}
          autoComplete="username"
          maxLength={120}
        />
      </FormField>
      <PasswordField label="Contraseña" />
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </div>
    </Form>
  )
}

export function RecoveryForm() {
  const [state, action, pending] = useActionState(requestRecovery, INITIAL)
  return (
    <Form action={action} state={state}>
      <FormField id="email" label="Correo de tu cuenta" required error={state.errors?.email}>
        <Input
          name="email"
          type="email"
          defaultValue={state.values?.email}
          autoComplete="username"
          maxLength={120}
        />
      </FormField>
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Enviando…' : 'Enviarme el enlace'}
        </Button>
      </div>
    </Form>
  )
}

export function NewPasswordForm() {
  const [state, action, pending] = useActionState(setPassword, INITIAL)
  return (
    <Form action={action} state={state}>
      <PasswordField label="Contraseña nueva" isNew error={state.errors?.password} />
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar la contraseña'}
        </Button>
      </div>
    </Form>
  )
}

export function ConfirmLinkForm({ token, recovery }: { token: string; recovery: boolean }) {
  const [state, action, pending] = useActionState(confirmLink, INITIAL)
  return (
    <Form action={action} state={state}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="type" value={recovery ? 'recovery' : 'email'} />
      {state.message ? (
        <p className="flex flex-wrap gap-x-6">
          <TextLink href={recovery ? '/cuenta/recuperar' : '/cuenta/ingresar'}>
            {recovery ? 'Pedir otro enlace' : 'Ingresar'}
          </TextLink>
        </p>
      ) : (
        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? 'Un momento…' : recovery ? 'Continuar' : 'Confirmar mi correo'}
          </Button>
        </div>
      )}
    </Form>
  )
}

export function ProfileForm({ initial }: { initial: Readonly<Record<string, string>> }) {
  const [state, action, pending] = useActionState(saveProfile, INITIAL)
  const { errors = {}, values = initial } = state
  return (
    <Form action={action} state={state} key={JSON.stringify(values)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="name" label="Nombre" required error={errors.name}>
          <Input name="name" defaultValue={values.name} autoComplete="given-name" maxLength={80} />
        </FormField>
        <FormField id="surname" label="Apellido" required error={errors.surname}>
          <Input
            name="surname"
            defaultValue={values.surname}
            autoComplete="family-name"
            maxLength={80}
          />
        </FormField>
        <FormField
          id="phone"
          label="Celular"
          required
          error={errors.phone}
          hint="Solo lo ve el equipo."
        >
          <Input
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={values.phone}
            autoComplete="tel"
            maxLength={25}
          />
        </FormField>
        <FormField
          id="location_department"
          label="Departamento donde operás"
          error={errors.location_department}
        >
          <Select name="location_department" defaultValue={values.location_department}>
            <option value="">Sin indicar</option>
            {COLOMBIAN_DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </FormField>
        <FormField id="location_city" label="Municipio o ciudad" error={errors.location_city}>
          <Input name="location_city" defaultValue={values.location_city} maxLength={80} />
        </FormField>
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar mis datos'}
        </Button>
      </div>
    </Form>
  )
}
