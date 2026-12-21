/**
 * What is known after sending an operation. A rejection means that the database answered no and
 * nothing changed. Without that answer nobody knows: «it was not saved» would be a guess.
 */
export const UNCONFIRMED =
  'No pudimos confirmar si se guardó. Fijate en los datos actuales antes de repetirlo.'
/** Commercial operations carry a key or are checked by the database, so repeating them is safe. */
export const UNCONFIRMED_SAFE =
  'No pudimos confirmar si se guardó. Fijate en los datos actuales: si el cambio no aparece, podés repetirlo. No se va a duplicar.'
export const DENIED_MESSAGE = 'Tu sesión terminó. Volvé a ingresar. No se guardó nada.'
export const UNAVAILABLE_MESSAGE =
  'No pudimos comprobar tu sesión, así que no se guardó nada. Probá de nuevo en un momento.'

/**
 * Codes that only the database or PostgREST give when they refuse, undoing everything. Class 08 and
 * PGRST0 are lost connections, and network errors bring codes of their own (EPIPE, UND_ERR…).
 */
export function isRejection(error: { code?: string | null }): boolean {
  const code = error.code ?? ''
  return (
    /^([0-9][0-9A-Z]{4}|P0\d{3}|XX\d{3}|TLV\d{2}|PGRST[1-9]\d{2})$/.test(code) &&
    !code.startsWith('08')
  )
}
