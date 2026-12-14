/** Domain and e-mail checks ported from V5 `validadores.js → esDominio() / esCorreo()`. */
const DOMAIN = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i
const EMAIL = /^[^\s@<>"'()[\],;:\\]+@[^\s@<>"'()[\],;:\\]+\.[A-Za-z]{2,24}$/
const EMAIL_MAX = 120

export function isDomainName(value: unknown): boolean {
  return typeof value === 'string' && DOMAIN.test(value)
}

export function isEmailAddress(value: unknown): boolean {
  return typeof value === 'string' && value.length <= EMAIL_MAX && EMAIL.test(value)
}
