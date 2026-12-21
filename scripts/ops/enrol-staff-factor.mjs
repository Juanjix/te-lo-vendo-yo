/**
 * Enrols an authenticator for one's OWN staff account, before RFC-005 is applied.
 *
 *   node scripts/ops/enrol-staff-factor.mjs
 *
 * Needs only the publishable key and one's own password. It uses the public Auth API, so it works
 * with the database of RFC-004: when the migration starts requiring the second factor, the account
 * already has it. The old panel keeps working meanwhile. Run it again to add a second authenticator.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ask, authApi, close, target } from './auth-cli.mjs'

let folder
try {
  const url = await target()
  const auth = authApi(url, await ask('Clave publicable: '))
  const email = await ask('Tu correo: ')
  const password = await ask('Tu contraseña (no se muestra): ', { hidden: true })
  let session = await auth('/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  })
  const verify = async (id, question) => {
    const token = session.access_token
    const challenge = await auth(`/factors/${id}/challenge`, { method: 'POST', body: {}, token })
    return auth(`/factors/${id}/verify`, {
      method: 'POST',
      token,
      body: { challenge_id: challenge.id, code: (await ask(question)).replaceAll(' ', '') },
    })
  }
  const verified = (session.user.factors ?? []).filter((f) => f.status === 'verified')
  if (verified.length) {
    console.log(`Ya tenés ${verified.length} autenticador(es) activo(s).`)
    session = await verify(verified[0].id, 'Código actual, para agregar otro: ')
  }
  const name = (await ask('Nombre para este autenticador (por ejemplo, iPhone): ')) || 'Principal'
  const factor = await auth('/factors', {
    method: 'POST',
    token: session.access_token,
    body: { factor_type: 'totp', friendly_name: name, issuer: 'TE LO VENDO YO' },
  })
  folder = mkdtempSync(join(tmpdir(), 'tlv-mfa-'))
  const file = join(folder, 'codigo.svg')
  writeFileSync(file, factor.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, ''), {
    mode: 0o600,
  })
  console.log(`\nAbrí este archivo y escanealo (se borra al terminar):\n  ${file}`)
  console.log(`O escribí la clave en la app: ${factor.totp.secret}\n`)
  await verify(factor.id, 'Los 6 números que muestra la app: ')
  console.log('✔ Autenticador activo. Repetí el comando para agregar uno de respaldo.')
} catch (error) {
  console.error(`✖ ${error.message}`)
  process.exitCode = 1
} finally {
  if (folder) rmSync(folder, { recursive: true, force: true })
  close()
}
