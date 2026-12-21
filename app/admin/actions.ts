'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { safeStaffRedirect } from '@/domain/auth/staff-access'
import { isEmailAddress } from '@/domain/validation/identifiers'
import { createSessionClient } from '@/lib/supabase/server'
import { getStaffAccess } from '@/server/auth/staff'

export interface SignInState {
  readonly error: string | null
  readonly email: string
}

const GENERIC_FAILURE = 'Correo o contraseña incorrectos.'

/** Staff sign-in. Messages never reveal whether an e-mail exists. */
export async function signInStaff(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 254)
  const password = String(formData.get('password') ?? '')
  if (!isEmailAddress(email) || password.length === 0 || password.length > 200) {
    return { error: 'Escribí un correo válido y tu contraseña.', email }
  }

  let supabase
  try {
    supabase = await createSessionClient()
  } catch {
    supabase = null
  }
  if (!supabase) return { error: 'El acceso no está disponible en este entorno.', email }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    if (error?.status === 429) {
      return { error: 'Demasiados intentos. Esperá unos minutos y probá de nuevo.', email }
    }
    if (error && (error.status === undefined || error.status === 0 || error.status >= 500)) {
      return {
        error: 'No pudimos verificar tus datos ahora. Probá de nuevo en unos minutos.',
        email,
      }
    }
    return { error: GENERIC_FAILURE, email }
  }

  // A correct password is only the first step: /admin asks for the second factor.
  const { data: state, error: stateError } = await supabase.rpc('staff_session_state')
  if (stateError) {
    await supabase.auth.signOut({ scope: 'local' })
    return {
      error: 'No pudimos verificar tus datos ahora. Probá de nuevo en unos minutos.',
      email,
    }
  }
  if (state === 'none') {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta cuenta no tiene acceso al equipo interno.', email }
  }

  redirect(safeStaffRedirect(formData.get('siguiente')))
}

export interface FactorState {
  readonly error: string | null
  /** Set while a new authenticator is being added. */
  readonly enrolment?: { readonly factorId: string; readonly qr: string; readonly secret: string }
}

const CODE = /^\d{6}$/
const readCode = (form: FormData) => String(form.get('code') ?? '').replace(/\s/g, '')

/** Active members only; the panel itself stays closed until the code is verified. */
async function memberSession() {
  const access = await getStaffAccess()
  if (access.kind !== 'staff' && access.kind !== 'needs-second-factor') return null
  return createSessionClient()
}

/** Starts adding an authenticator. The Auth server refuses it at aal1 if one is already verified. */
export async function startFactor(): Promise<FactorState> {
  const supabase = await memberSession()
  if (!supabase) return { error: 'Tu sesión terminó. Volvé a ingresar.' }
  // Attempts abandoned halfway would use up the limit of factors.
  const { data: factors } = await supabase.auth.mfa.listFactors()
  for (const factor of factors?.all ?? [])
    if (factor.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: factor.id })
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'TE LO VENDO YO',
    friendlyName: `Autenticador ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
  })
  if (error) return { error: 'No pudimos preparar el código. Probá de nuevo en unos minutos.' }
  return {
    error: null,
    enrolment: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret },
  }
}

/** Verifies a code: the session becomes aal2 and the panel opens. */
export async function verifyFactor(previous: FactorState, form: FormData): Promise<FactorState> {
  const supabase = await memberSession()
  if (!supabase) return { error: 'Tu sesión terminó. Volvé a ingresar.' }
  const code = readCode(form)
  const factorId = String(form.get('factor') ?? '')
  if (!CODE.test(code)) return { ...previous, error: 'Escribí los 6 números que muestra la app.' }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
  if (error) {
    return {
      ...previous,
      error:
        error.status === 429
          ? 'Demasiados intentos. Esperá unos minutos y probá de nuevo.'
          : 'Ese código no es válido. Usá el que se ve ahora y revisá la hora del teléfono.',
    }
  }
  redirect(safeStaffRedirect(form.get('siguiente')))
}

/** Removes one authenticator. Never the last one: that would leave the account without a way in. */
export async function removeFactor(_previous: FactorState, form: FormData): Promise<FactorState> {
  const access = await getStaffAccess()
  const supabase = access.kind === 'staff' ? await createSessionClient() : null
  if (!supabase) return { error: 'Tu sesión terminó. Volvé a ingresar.' }
  const { data } = await supabase.auth.mfa.listFactors()
  if ((data?.totp.length ?? 0) < 2)
    return { error: 'Es tu único autenticador. Agregá otro antes de quitarlo.' }
  const { error } = await supabase.auth.mfa.unenroll({ factorId: String(form.get('factor') ?? '') })
  if (error) return { error: 'No pudimos quitarlo. Probá de nuevo.' }
  revalidatePath('/admin/seguridad')
  return { error: null }
}

/** Lost phone or shared computer: closes every session of the account. */
export async function signOutEverywhere(): Promise<void> {
  const supabase = await memberSession()
  await supabase?.auth.signOut({ scope: 'global' })
  redirect('/admin/ingresar?salida=1')
}

export async function signOutStaff(): Promise<void> {
  try {
    const supabase = await createSessionClient()
    await supabase?.auth.signOut({ scope: 'local' })
  } finally {
    redirect('/admin/ingresar?salida=1')
  }
}
