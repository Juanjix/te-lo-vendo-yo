/** Integer-in-range check ported from V5 `validadores.js → intIn()`. Accepts numbers or digit-only strings. */
export function integerInRange(value: unknown, min: number, max: number): number | null {
  let candidate = value
  if (typeof candidate === 'string' && /^\d+$/.test(candidate.trim())) {
    candidate = Number.parseInt(candidate, 10)
  }
  return typeof candidate === 'number' &&
    Number.isFinite(candidate) &&
    Math.floor(candidate) === candidate &&
    candidate >= min &&
    candidate <= max
    ? candidate
    : null
}
