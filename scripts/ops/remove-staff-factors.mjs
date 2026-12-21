/**
 * Lost authenticator: removes the factors of ONE account with the official Auth admin API
 * (what auth.admin.mfa.deleteFactor does). For the database administrator, on their own computer.
 *
 *   node scripts/ops/remove-staff-factors.mjs
 *
 * Needs a secret key (sb_secret_…), typed and never stored. Create one for this and revoke it after.
 * Verify the person's identity through a known channel first.
 */
import { ask, authApi, close, target } from './auth-cli.mjs'

try {
  const url = await target()
  const auth = authApi(url, await ask('Clave secreta (no se muestra): ', { hidden: true }))
  const id = await ask('UID de la cuenta (Authentication → Users): ')
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('El UID no es válido.')
  const user = await auth(`/admin/users/${id}`)
  const factors = await auth(`/admin/users/${id}/factors`)
  console.log(`Cuenta: ${user.email} · autenticadores: ${factors.length}`)
  for (const f of factors) console.log(`  - ${f.friendly_name ?? 'sin nombre'} (${f.status})`)
  if (!factors.length) throw new Error('No hay nada para borrar.')
  if ((await ask('Para confirmar, escribí el correo de la cuenta: ')) !== user.email)
    throw new Error('No coincide. No se borró nada.')
  for (const f of factors) await auth(`/admin/users/${id}/factors/${f.id}`, { method: 'DELETE' })
  console.log('✔ Listo. La persona tiene que ingresar y activar uno nuevo ahora mismo.')
  console.log('  Revocá la clave secreta si la creaste para esto.')
} catch (error) {
  console.error(`✖ ${error.message}`)
  process.exitCode = 1
} finally {
  close()
}
