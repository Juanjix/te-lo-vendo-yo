/**
 * Testimonial validation ported from V5 `validadores.js → testimonial()`.
 * Feature status: DEFERRED. Testimonials may only be published with written authorization
 * (business rule from RFC-001). Kept for behavioural traceability, not used by the UI.
 */
import { sanitizeText } from './text'
import type { ValidationResult } from './asset-records'

export interface Testimonial {
  name: string
  text: string
  detail: string
}

export function validateTestimonial(raw: unknown): ValidationResult<Testimonial> {
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['El testimonio no es válido.'] }
  const record = raw as Record<string, unknown>
  const name = sanitizeText(record.nombre, 80)
  const text = sanitizeText(record.texto, 500)
  const detail = sanitizeText(record.detalle, 100)
  if (!name || !text) return { ok: false, errors: ['El testimonio necesita nombre y texto.'] }
  return { ok: true, value: { name, text, detail } }
}
