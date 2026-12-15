/**
 * Mirror of the colour tokens in app/globals.css, used by the Design Lab and the contrast tests.
 * tests/unit/design-tokens.test.ts fails if this file and globals.css drift apart.
 */
export const COLOR_TOKENS = {
  paper: '#f2f1ee',
  'paper-raised': '#fbfbf9',
  'paper-sunken': '#e6e4df',
  ink: '#141414',
  'ink-muted': '#5c5a55',
  'ink-subtle': '#737373',
  line: '#d2cfc8',
  'line-strong': '#7d786e',
  signal: '#ffc400',
  'signal-ink': '#6b4e00',
  'on-signal': '#141414',
  night: '#141414',
  'night-raised': '#24272a',
  studio: '#0b0d10',
  'on-night': '#f3f1ec',
  'on-night-muted': '#b5b0a6',
  'line-night': '#6b7075',
  success: '#1f6b3a',
  'success-bg': '#e3efe5',
  danger: '#a3261b',
  'danger-bg': '#fbe9e6',
} as const
export type ColorToken = keyof typeof COLOR_TOKENS

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (l1 + 0.05) / (l2 + 0.05)
}

/**
 * Semantic pairings and the WCAG 2.2 AA threshold each must meet:
 * 4.5 normal text · 3 large text (≥ 24 px, or ≥ 18.66 px bold) and non-text UI (1.4.11).
 */
export const CONTRAST_PAIRINGS: ReadonlyArray<{
  fg: ColorToken
  bg: ColorToken
  min: number
  use: string
}> = [
  { fg: 'ink', bg: 'paper', min: 4.5, use: 'Texto principal' },
  { fg: 'ink', bg: 'paper-raised', min: 4.5, use: 'Texto en tarjetas' },
  { fg: 'ink', bg: 'paper-sunken', min: 4.5, use: 'Texto en secciones hundidas' },
  { fg: 'ink-muted', bg: 'paper', min: 4.5, use: 'Texto secundario' },
  { fg: 'ink-muted', bg: 'paper-raised', min: 4.5, use: 'Texto secundario en tarjetas' },
  { fg: 'ink-muted', bg: 'paper-sunken', min: 4.5, use: 'Texto secundario en secciones hundidas' },
  { fg: 'ink-subtle', bg: 'paper', min: 3, use: 'Solo texto grande, íconos y decoración' },
  { fg: 'line-strong', bg: 'paper-raised', min: 3, use: 'Borde de controles de formulario' },
  { fg: 'on-signal', bg: 'signal', min: 4.5, use: 'Texto sobre amarillo' },
  { fg: 'signal-ink', bg: 'paper', min: 4.5, use: 'Texto de la familia amarilla sobre papel' },
  { fg: 'on-night', bg: 'night', min: 4.5, use: 'Texto en secciones oscuras' },
  { fg: 'on-night-muted', bg: 'night', min: 4.5, use: 'Texto secundario en secciones oscuras' },
  { fg: 'on-night', bg: 'night-raised', min: 4.5, use: 'Texto en superficies oscuras elevadas' },
  { fg: 'signal', bg: 'night', min: 4.5, use: 'Amarillo como texto o foco sobre oscuro' },
  { fg: 'line-night', bg: 'night', min: 3, use: 'Bordes informativos en oscuro' },
  { fg: 'on-night-muted', bg: 'night-raised', min: 4.5, use: 'Texto secundario sobre asfalto' },
  { fg: 'signal', bg: 'night-raised', min: 4.5, use: 'Amarillo sobre asfalto' },
  { fg: 'on-night', bg: 'studio', min: 4.5, use: 'Texto sobre el estudio cinematográfico' },
  { fg: 'on-night-muted', bg: 'studio', min: 4.5, use: 'Texto secundario sobre el estudio' },
  { fg: 'signal', bg: 'studio', min: 4.5, use: 'Amarillo sobre el estudio' },
  { fg: 'success', bg: 'success-bg', min: 4.5, use: 'Mensajes de éxito' },
  { fg: 'success', bg: 'paper-raised', min: 4.5, use: 'Estado «Disponible»' },
  { fg: 'danger', bg: 'danger-bg', min: 4.5, use: 'Mensajes de error' },
  { fg: 'danger', bg: 'paper', min: 4.5, use: 'Errores de campo' },
  { fg: 'ink', bg: 'paper', min: 3, use: 'Indicador de foco en superficies claras' },
]

/** Pairings that are explicitly forbidden because they fail AA. */
export const FORBIDDEN_PAIRINGS: ReadonlyArray<{ fg: string; bg: ColorToken; reason: string }> = [
  { fg: '#ffffff', bg: 'signal', reason: 'Texto blanco sobre amarillo: 1,6:1' },
  {
    fg: COLOR_TOKENS.signal,
    bg: 'paper',
    reason: 'Amarillo sobre papel: 1,4:1 (ni texto ni indicador único)',
  },
  {
    fg: COLOR_TOKENS['ink-subtle'],
    bg: 'paper',
    reason: 'Gris industrial #737373 en texto pequeño: 4,2:1',
  },
]
