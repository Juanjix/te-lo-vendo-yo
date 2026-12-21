/** Owner account forms (framework-independent). Messages never reveal whether an account exists. */
import { isEmailAddress } from '../validation/identifiers'
import { parseColombianPhone } from '../validation/phone'
import { sanitizeText } from '../validation/text'

/** Same rule as supabase/config.jsonc → auth.minimum_password_length and password_requirements. */
export const PASSWORD_MIN = 12
export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN} caracteres, con mayúsculas, minúsculas y números. Una frase corta sirve.`

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Usá al menos ${PASSWORD_MIN} caracteres.`
  if (password.length > 72) return 'Usá como máximo 72 caracteres.'
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password))
    return 'Incluí al menos una mayúscula, una minúscula y un número.'
  return null
}

export function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase().slice(0, 254) : ''
}

export interface RegistrationData {
  readonly name: string
  readonly surname: string
  readonly email: string
  readonly phone: string
  readonly password: string
}
export type FieldErrors = Record<string, string>

export function parseRegistration(
  raw: Readonly<Record<string, string>>,
): { ok: true; data: RegistrationData } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {}
  const name = sanitizeText(raw.name, 80)
  const surname = sanitizeText(raw.surname, 80)
  const email = normalizeEmail(raw.email)
  const phone = parseColombianPhone(raw.phone)
  if (name.length < 2) errors.name = 'Escribí tu nombre.'
  if (surname.length < 2) errors.surname = 'Escribí tu apellido.'
  if (!isEmailAddress(email))
    errors.email = 'Escribí un correo válido, por ejemplo nombre@correo.com.'
  if (!phone) errors.phone = 'Escribí un celular o fijo de Colombia, por ejemplo 300 123 4567.'
  const password = passwordProblem(raw.password ?? '')
  if (password) errors.password = password
  if (raw.consent !== 'on') errors.consent = 'Para crear la cuenta necesitamos tu autorización.'
  if (Object.keys(errors).length || !phone) return { ok: false, errors }
  return {
    ok: true,
    data: { name, surname, email, phone: `+57${phone.digits}`, password: raw.password! },
  }
}

/** Only same-site relative paths inside the owner area are accepted as post-login targets. */
export function safeOwnerRedirect(target: unknown): string {
  if (typeof target !== 'string') return '/cuenta'
  return /^\/cuenta(\/[a-z0-9-]+)*$/.test(target) && !/^\/cuenta\/(ingresar|registro)/.test(target)
    ? target
    : '/cuenta'
}
