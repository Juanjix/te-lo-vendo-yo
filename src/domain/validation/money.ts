/**
 * COP amount parsing ported from V5 `validadores.js → price()` and `fmt()`.
 * Strict: integer pesos only. Accepts "400000000", "400.000.000" and "$ 400.000.000".
 * Rejects decimals, scientific notation, signs, commas, letters and any non-ASCII digit.
 * It never "guesses" what the user meant.
 */
export interface AmountRange {
  readonly min: number
  readonly max: number
}

/** Range used by V5 calculators (CALC_MIN / CALC_MAX). */
export const V5_CALCULATOR_RANGE: AmountRange = { min: 10_000_000, max: 9_999_999_999 }
/** Range used by V5 for listing prices and buyer budgets (PRECIO_MIN / PRECIO_MAX). */
export const V5_LISTING_PRICE_RANGE: AmountRange = { min: 1_000_000, max: 99_999_999_999 }

export type AmountParseResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly reason: 'empty'; readonly message: '' }
  | { readonly ok: false; readonly reason: 'format' | 'range'; readonly message: string }

const STRICT_INTEGER_PESOS = /^(\d{1,3}(\.\d{3})+|\d+)$/

export function formatCop(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function parseCopAmount(raw: unknown, range: AmountRange): AmountParseResult {
  let input = String(raw ?? '').replace(/\s+/g, '')
  if (input === '') return { ok: false, reason: 'empty', message: '' }
  input = input.replace(/^\$/, '')
  if (!STRICT_INTEGER_PESOS.test(input)) {
    return {
      ok: false,
      reason: 'format',
      message: 'Ingresá solo números enteros en pesos, sin letras ni decimales (ej. 400.000.000).',
    }
  }
  const value = Number.parseInt(input.replace(/\./g, ''), 10)
  if (!Number.isFinite(value) || value < range.min || value > range.max) {
    return {
      ok: false,
      reason: 'range',
      message: `Ingresá un valor entre $${formatCop(range.min)} y $${formatCop(range.max)}.`,
    }
  }
  return { ok: true, value }
}
