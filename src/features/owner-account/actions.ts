'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { REGISTRATION_CONSENT } from '@/config/consents'
import { isOwnerPortalEnabled } from '@/config/flags'
import {
  normalizeEmail,
  parseRegistration,
  passwordProblem,
  safeOwnerRedirect,
} from '@/domain/auth/owner-auth'
import { COLOMBIAN_DEPARTMENTS } from '@/domain/smart-listing/categories'
import { isEmailAddress } from '@/domain/validation/identifiers'
import { parseColombianPhone } from '@/domain/validation/phone'
import { sanitizeText } from '@/domain/validation/text'
import { createAnonymousClient, createSessionClient } from '@/lib/supabase/server'
import { getOwnerSession } from '@/server/auth/owner'

export interface AccountState {
  readonly message: string | null
  readonly ok?: boolean
  readonly errors?: Readonly<Record<string, string>>
  /** What was typed, except passwords, to fill the form again. */
  readonly values?: Readonly<Record<string, string>>
}

const UNAVAILABLE = 'No podemos atender esto ahora. Probá de nuevo en unos minutos.'
const TOO_MANY = 'Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.'
const CHECK = 'Revisá los campos marcados.'

const fields = (form: FormData): Record<string, string> =>
  Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === 'string'))
/** What goes back to the form after an error: everything but the password. */
const withoutPassword = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).filter(([key]) => key !== 'password'))

async function client() {
  if (!isOwnerPortalEnabled()) return null
  try {
    return await createSessionClient()
  } catch {
    return null
  }
}

/**
 * Creates the account. The answer is the same whether or not the e-mail already had one: whoever
 * tries addresses learns nothing. The account only works after confirming the e-mail.
 */
export async function register(_previous: AccountState, form: FormData): Promise<AccountState> {
  const raw = fields(form)
  const values = withoutPassword(raw)
  const parsed = parseRegistration(raw)
  if (!parsed.ok) return { message: CHECK, errors: parsed.errors, values }
  const supabase = await client()
  if (!supabase) return { message: UNAVAILABLE, values }
  const { name, surname, email, phone, password } = parsed.data
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: name,
        surname,
        phone,
        privacy_version: REGISTRATION_CONSENT.version,
      },
    },
  })
  if (error) {
    if (error.status === 429) return { message: TOO_MANY, values }
    if (error.code === 'signup_disabled')
      return { message: 'Por ahora no estamos abriendo cuentas nuevas.', values }
    if (error.code === 'weak_password')
      return { message: CHECK, errors: { password: 'Elegí una contraseña más difícil.' }, values }
    if (error.code !== 'user_already_exists' && error.code !== 'email_exists')
      return { message: UNAVAILABLE, values }
  }
  redirect('/cuenta/registro?enviado=1')
}

export async function signIn(_previous: AccountState, form: FormData): Promise<AccountState> {
  const email = normalizeEmail(form.get('email'))
  const password = String(form.get('password') ?? '')
  const values = { email }
  if (!isEmailAddress(email) || !password || password.length > 200)
    return { message: 'Escribí tu correo y tu contraseña.', values }
  const supabase = await client()
  if (!supabase) return { message: UNAVAILABLE, values }
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    if (error.status === 429) return { message: TOO_MANY, values }
    if (error.code === 'email_not_confirmed')
      return {
        message: 'Falta confirmar tu correo. Buscá el mensaje que te enviamos y abrí el enlace.',
        values,
      }
    if (!error.status || error.status >= 500) return { message: UNAVAILABLE, values }
    return { message: 'Correo o contraseña incorrectos.', values }
  }
  redirect(safeOwnerRedirect(form.get('siguiente')))
}

/** Same answer for every address, known or not. */
export async function requestRecovery(
  _previous: AccountState,
  form: FormData,
): Promise<AccountState> {
  const email = normalizeEmail(form.get('email'))
  if (!isEmailAddress(email))
    return { message: CHECK, errors: { email: 'Escribí un correo válido.' }, values: { email } }
  const supabase = await client()
  if (!supabase) return { message: UNAVAILABLE, values: { email } }
  const { error } = await supabase.auth.resetPasswordForEmail(email)
  if (error?.status === 429) return { message: TOO_MANY, values: { email } }
  if (error && (!error.status || error.status >= 500))
    return { message: UNAVAILABLE, values: { email } }
  redirect('/cuenta/recuperar?enviado=1')
}

/**
 * Uses the link of an e-mail. It runs on a button press, not on opening the link: mail scanners
 * that follow links do not consume it.
 */
export async function confirmLink(_previous: AccountState, form: FormData): Promise<AccountState> {
  const supabase = await client()
  if (!supabase) return { message: UNAVAILABLE }
  const recovery = form.get('type') === 'recovery'
  const { error } = await supabase.auth.verifyOtp({
    token_hash: String(form.get('token') ?? '').slice(0, 200),
    type: recovery ? 'recovery' : 'email',
  })
  if (error) {
    return {
      message: recovery
        ? 'Este enlace venció o ya se usó. Pedí uno nuevo.'
        : 'Este enlace venció o ya se usó. Si ya confirmaste tu correo, ingresá con tu contraseña.',
    }
  }
  redirect(recovery ? '/cuenta/nueva-clave' : '/cuenta?bienvenida=1')
}

export async function setPassword(_previous: AccountState, form: FormData): Promise<AccountState> {
  const session = await getOwnerSession()
  if (!session) return { message: 'El enlace venció. Pedí uno nuevo desde «Olvidé mi contraseña».' }
  const password = String(form.get('password') ?? '')
  const problem = passwordProblem(password)
  if (problem) return { message: CHECK, errors: { password: problem } }
  const { error } = await session.db.auth.updateUser({ password })
  if (error) {
    if (error.code === 'same_password')
      return {
        message: CHECK,
        errors: { password: 'Elegí una contraseña distinta de la anterior.' },
      }
    if (error.code === 'insufficient_aal')
      return {
        message: 'Tu cuenta usa un segundo paso: ingresá con él para cambiar la contraseña.',
      }
    if (error.code === 'reauthentication_needed')
      return { message: 'Por seguridad, pedí un enlace nuevo desde «Olvidé mi contraseña».' }
    return { message: UNAVAILABLE }
  }
  // Anyone who knew the old password loses their session.
  await session.db.auth.signOut({ scope: 'others' })
  redirect('/cuenta?clave=1')
}

export async function saveProfile(_previous: AccountState, form: FormData): Promise<AccountState> {
  const values = fields(form)
  const session = await getOwnerSession()
  if (!session) return { message: 'Tu sesión terminó. Volvé a ingresar.', values }
  const errors: Record<string, string> = {}
  const name = sanitizeText(values.name, 80)
  const surname = sanitizeText(values.surname, 80)
  const phone = parseColombianPhone(values.phone)
  const department = sanitizeText(values.location_department, 40)
  const city = sanitizeText(values.location_city, 80)
  if (name.length < 2) errors.name = 'Escribí tu nombre.'
  if (surname.length < 2) errors.surname = 'Escribí tu apellido.'
  if (!phone) errors.phone = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
  if (department && !(COLOMBIAN_DEPARTMENTS as readonly string[]).includes(department))
    errors.location_department = 'Elegí un departamento de la lista.'
  if (city.length === 1) errors.location_city = 'Escribí el nombre completo.'
  if (Object.keys(errors).length || !phone) return { message: CHECK, errors, values }
  const { error } = await session.db
    .from('profiles')
    .update({
      display_name: name,
      surname,
      phone_e164: `+57${phone.digits}`,
      location_department: department || null,
      location_city: city || null,
    })
    .eq('id', session.userId)
  if (error) return { message: UNAVAILABLE, values }
  revalidatePath('/cuenta')
  return { message: 'Guardamos tus datos.', ok: true, values }
}

export async function signOutOwner(): Promise<void> {
  const supabase = await client()
  await supabase?.auth.signOut({ scope: 'local' }).catch(() => null)
  redirect('/cuenta/ingresar?salida=1')
}

/** Intent only: somebody opened the registration form. No identifier of any kind. */
export async function registrationStarted(): Promise<void> {
  if (!isOwnerPortalEnabled()) return
  await createAnonymousClient()
    ?.rpc('record_public_signal', { p_name: 'owner_registration_started' })
    .then(
      () => null,
      () => null,
    )
}
