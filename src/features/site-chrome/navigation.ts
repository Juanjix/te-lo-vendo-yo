/** Public navigation. */
export const PRIMARY_NAV = [
  { href: '/maquinaria', label: 'Maquinaria' },
  { href: '/vehiculos', label: 'Carros y camionetas' },
  { href: '/vender', label: 'Vender' },
] as const

/** Only while the owner portal is on (RFC-005). */
export const ACCOUNT_LINK = { href: '/cuenta', label: 'Mi cuenta' } as const
