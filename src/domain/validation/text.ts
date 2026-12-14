/**
 * Text normalization ported from V5 `validadores.js → txt()`.
 * Removes C0 control chars, DEL and bidirectional override/isolate marks,
 * collapses whitespace, trims and truncates.
 */
const CONTROL_AND_BIDI = /[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g

export const DEFAULT_TEXT_MAX = 200

export function sanitizeText(value: unknown, max: number = DEFAULT_TEXT_MAX): string {
  if (typeof value !== 'string') return ''
  const cleaned = value.replace(CONTROL_AND_BIDI, ' ').replace(/\s+/g, ' ').trim()
  return cleaned.slice(0, max)
}
