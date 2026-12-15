'use server'

import { redirect } from 'next/navigation'
import { safeStaffRedirect } from '@/domain/auth/staff-access'
import { isEmailAddress } from '@/domain/validation/identifiers'
import { createSessionClient } from '@/lib/supabase/server'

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

  const membership = await supabase
    .from('staff_members')
    .select('active')
    .eq('user_id', data.user.id)
    .maybeSingle()
  if (membership.error || membership.data?.active !== true) {
    await supabase.auth.signOut({ scope: 'local' })
    return { error: 'Esta cuenta no tiene acceso al equipo interno.', email }
  }

  redirect(safeStaffRedirect(formData.get('siguiente')))
}

export async function signOutStaff(): Promise<void> {
  try {
    const supabase = await createSessionClient()
    await supabase?.auth.signOut({ scope: 'local' })
  } finally {
    redirect('/admin/ingresar?salida=1')
  }
}
