/**
 * Amounts of offers, sales and commissions. The database computes and adds (numeric); here they are
 * only read from a form and written on screen. Up to 11 digits and 2 decimals, a JavaScript number
 * holds them exactly, and nothing in this file operates with them.
 */
export const CURRENCIES = ['COP', 'USD'] as const
export type Currency = (typeof CURRENCIES)[number]
export const isCurrency = (value: string): value is Currency =>
  (CURRENCIES as readonly string[]).includes(value)

const MAX = 99_999_999_999
/** «12.500.000», «12500000»; in dollars also «88.000,55». Rejects anything ambiguous. */
const COP = /^(\d{1,3}(\.\d{3})+|\d{1,11})$/
const USD = /^(\d{1,3}(\.\d{3})+|\d{1,11})(,\d{1,2})?$/

export function parseAmount(raw: string, currency: Currency): number | null {
  const text = raw.replace(/^\s*(\$|COP|USD|US\$)\s*/i, '').replace(/\s/g, '')
  if (!(currency === 'COP' ? COP : USD).test(text)) return null
  const value = Number(text.replaceAll('.', '').replace(',', '.'))
  return value > 0 && value <= MAX ? value : null
}

/** «3,75» → 375 basis points. At most two decimals. */
export function parseRate(raw: string): number | null {
  const match = /^(\d{1,3})(?:[,.](\d{1,2}))?$/.exec(raw.replace('%', '').trim())
  if (!match) return null
  const bp = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return bp >= 1 && bp <= 10_000 ? bp : null
}
export const formatRate = (bp: number): string =>
  `${Math.floor(bp / 100)}${
    bp % 100
      ? `,${String(bp % 100)
          .padStart(2, '0')
          .replace(/0$/, '')}`
      : ''
  }%`

/** The currency always goes with the amount: «$ 12.500.000 COP», «US$ 88.000,55». */
export function formatMoney(amount: number, currency: string): string {
  const cop = currency === 'COP'
  const cents = !cop && !Number.isInteger(amount)
  const text = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cop ? 0 : 2,
  }).format(amount)
  return cop ? `$\u00a0${text}\u00a0COP` : `US$\u00a0${text}`
}
/** How the amount is typed, to fill in a form. */
export const amountInput = (amount: number, currency: string): string =>
  formatMoney(amount, currency).replace(/^(US\$|\$)\u00a0|\u00a0COP$/g, '')
