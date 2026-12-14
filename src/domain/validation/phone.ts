/**
 * Colombian phone parsing ported from V5 `validadores.js → phone()`.
 * Accepts mobile numbers 3XXXXXXXXX and landlines 60[1-8]XXXXXXX,
 * optionally prefixed with +57, 57 or 0057, with spaces, dots, dashes or parentheses.
 */
export type PhoneKind = 'mobile' | 'landline'

export interface ParsedPhone {
  /** National significant number, digits only (10 digits). */
  readonly digits: string
  readonly kind: PhoneKind
  /** Human-readable international format, e.g. "+57 300 123 4567". */
  readonly formatted: string
}

const ALLOWED_INPUT = /^[+\d\s().-]{7,25}$/

export function parseColombianPhone(raw: unknown): ParsedPhone | null {
  const input = String(raw ?? '').trim()
  if (!ALLOWED_INPUT.test(input)) return null
  let digits = input.replace(/\D/g, '')
  if (digits.startsWith('0057')) digits = digits.slice(4)
  else if (digits.length === 12 && digits.startsWith('57')) digits = digits.slice(2)

  if (/^3\d{9}$/.test(digits)) {
    return {
      digits,
      kind: 'mobile',
      formatted: `+57 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`,
    }
  }
  if (/^60[1-8]\d{7}$/.test(digits)) {
    return { digits, kind: 'landline', formatted: `+57 ${digits.slice(0, 3)} ${digits.slice(3)}` }
  }
  return null
}

/** Spanish label used by V5 in WhatsApp messages ("WhatsApp" / "Teléfono fijo"). */
export function phoneKindLabel(kind: PhoneKind): string {
  return kind === 'mobile' ? 'WhatsApp' : 'Teléfono fijo'
}
