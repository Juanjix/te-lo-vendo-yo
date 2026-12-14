/**
 * ⚠️ REFERENCE / COMPATIBILITY CONTEXT ONLY — NOT A CONFIRMED COMMERCIAL RULE.
 *
 * Reproduces the V5 landing calculator ("Calculá cuánto recibirías") exactly as delivered:
 *   commission = round(price × 4%), production = COP 1.000.000, net = price − commission − production.
 *
 * Why it is isolated here:
 * - The commission basis is undecided (D-COM-01): V5 publishes both "4% sobre el precio final de venta"
 *   and "4% sobre la venta concretada con un comprador referido".
 * - Rounding (D-COM-05), payment timing (D-COM-03) and vehicle fees (D-COM-02) are open.
 *
 * Rules: must not be imported from app/, src/ui or src/features (enforced by ESLint),
 * must not be shown to users, must not feed persisted data. Use it only to compare future
 * implementations against V5 behaviour.
 */
export const V5_REFERENCE_COMMISSION_RATE_PERCENT = 4
export const V5_REFERENCE_PRODUCTION_FEE_COP = 1_000_000

export interface V5SellerEstimate {
  readonly referenceOnly: true
  readonly priceCop: number
  readonly commissionCop: number
  readonly productionFeeCop: number
  readonly netCop: number
}

export function v5ReferenceSellerEstimate(priceCop: number): V5SellerEstimate {
  const commissionCop = Math.round((priceCop * V5_REFERENCE_COMMISSION_RATE_PERCENT) / 100)
  return {
    referenceOnly: true,
    priceCop,
    commissionCop,
    productionFeeCop: V5_REFERENCE_PRODUCTION_FEE_COP,
    netCop: priceCop - commissionCop - V5_REFERENCE_PRODUCTION_FEE_COP,
  }
}
