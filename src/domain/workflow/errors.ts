/**
 * Maps database error codes raised by the workflow functions and integrity triggers
 * (supabase/migrations/20261215120200_workflow_functions.sql) to Spanish messages.
 * Framework-independent; the UI never shows raw database messages.
 */
export type WorkflowErrorKind =
  | 'not-authorized'
  | 'integrity'
  | 'invalid-transition'
  | 'incomplete'
  | 'publication-preconditions'
  | 'photos-not-ready'
  | 'stale'
  | 'limit'
  | 'closed'
  | 'commercial-conflict'
  | 'not-found'
  | 'conflict'
  | 'unknown'

const BY_CODE: Record<string, WorkflowErrorKind> = {
  '42501': 'not-authorized',
  TLV01: 'integrity',
  TLV02: 'invalid-transition',
  TLV03: 'incomplete',
  TLV04: 'publication-preconditions',
  TLV05: 'photos-not-ready',
  TLV06: 'stale',
  TLV07: 'limit',
  TLV08: 'closed',
  TLV09: 'commercial-conflict',
  P0002: 'not-found',
  '23505': 'conflict',
  '23503': 'integrity',
  '23514': 'integrity',
  '22P02': 'integrity',
}

export const WORKFLOW_ERROR_MESSAGES: Record<WorkflowErrorKind, string> = {
  'not-authorized': 'Tu cuenta no tiene permiso para hacer esto.',
  integrity: 'La operación no respeta las reglas del registro y no se aplicó.',
  'invalid-transition': 'El activo ya no está en el estado esperado. Actualizá la página.',
  incomplete: 'Faltan datos obligatorios para continuar.',
  'publication-preconditions':
    'Todavía no se puede publicar: falta una autorización comercial vigente o el activo no está disponible.',
  'photos-not-ready':
    'Las fotos aprobadas todavía no están listas para el público. Volvé a intentar la publicación.',
  stale: 'Alguien cambió este activo mientras lo editabas. Actualizá la página antes de guardar.',
  limit: 'Llegaste al límite permitido por ahora. Probá más tarde.',
  closed: 'Esta función está cerrada por ahora. Lo que ya guardaste no se pierde.',
  'commercial-conflict': 'La operación choca con otra que ya existe. Actualizá la página.',
  'not-found': 'No encontramos ese registro.',
  conflict: 'Ya hay una versión abierta para este activo.',
  unknown: 'No pudimos completar la operación. Probá de nuevo en unos minutos.',
}

export function classifyWorkflowError(error: { code?: string | null } | null | undefined) {
  const kind: WorkflowErrorKind = (error?.code && BY_CODE[error.code]) || 'unknown'
  return { kind, message: WORKFLOW_ERROR_MESSAGES[kind] }
}
