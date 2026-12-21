import { expect, test } from '@playwright/test'
import {
  api,
  enterCode,
  jpeg,
  NO_STACK,
  ownerSignIn,
  PASSWORD,
  photo,
  staffPassword,
  staffSignIn,
} from './support/local'

/** RFC-005 §D: what must NOT be possible, through the app and straight through the API. */
test.skip(NO_STACK, 'requiere el stack local de Supabase')
test.use({ actionTimeout: 8_000 })

const OWNER_A = 'propietaria.a@tlv.test'
const OWNER_B = 'propietario.b@tlv.test'
type Row = Record<string, string>

/** A fresh draft of owner A, created through the public API like any browser would. */
async function draftOfA() {
  const a = await api(OWNER_A)
  const started = await a('rpc/start_owner_listing', {
    p_client_key: crypto.randomUUID(),
    p_kind: 'vehicle',
    p_category_code: 'carros',
  })
  expect(started.status, JSON.stringify(started.data)).toBe(200)
  const asset = started.data as string
  const [revision] = (await a(`asset_revisions?asset_id=eq.${asset}&select=id,updated_at`))
    .data as Row[]
  const discard = () => a('rpc/discard_owner_draft', { p_revision_id: revision!.id })
  return { a, asset, revision: revision!, discard }
}

test('el equipo sin segundo factor no ve ni hace nada, ni por la API', async ({ page }) => {
  // Repeated if another suite signs in with this account meanwhile (see staffSignIn).
  await expect(async () => {
    await staffPassword(page)
    await expect(page).toHaveURL(/\/admin\/verificacion/)
    for (const path of ['/admin', '/admin/moderacion', '/admin/consultas', '/admin/inventario']) {
      await page.goto(path)
      await expect(page, path).toHaveURL(/\/admin\/verificacion/)
    }
  }).toPass({ timeout: 25_000 })
  await page.getByLabel(/Código de 6 números/).fill('000000')
  await page.getByRole('button', { name: 'Verificar' }).click()
  await expect(page.locator('main').getByRole('alert')).toBeVisible()

  const passwordOnly = await api('personal.demo@tlv.test', false)
  for (const view of ['staff_inventory', 'moderation_queue', 'lead_inbox', 'leads', 'audit_events'])
    expect((await passwordOnly(`${view}?limit=1`)).data, view).toEqual([])
  for (const [fn, body] of [
    ['approve_revision', { p_revision_id: crypto.randomUUID() }],
    ['set_lead_status', { p_lead_id: crypto.randomUUID(), p_status: 'archived' }],
    ['owner_contact', { p_asset_id: crypto.randomUUID() }],
  ] as const)
    expect((await passwordOnly(`rpc/${fn}`, body)).data.code, fn).toBe('42501')

  await enterCode(page)
  await expect(page.getByTestId('staff-area')).toBeVisible()
})

test('una cuenta del equipo sin factor tiene que activarlo antes de entrar', async ({ page }) => {
  await staffPassword(page, 'personal.nuevo@tlv.test')
  await expect(page).toHaveURL(/\/admin\/verificacion/, { timeout: 15_000 })
  await page.goto('/admin/consultas')
  await expect(page).toHaveURL(/\/admin\/verificacion/)
  await page.getByRole('button', { name: 'Configurar el autenticador' }).click()
  await expect(page.getByLabel(/Escribí los 6 números/)).toBeVisible()
  await expect(page.locator('main img, main svg').first()).toBeVisible()
  await page.goto('/admin')
  await expect(page).toHaveURL(/\/admin\/verificacion/) // started is not verified
})

test('nadie llega a las publicaciones ni a las fotos de otra cuenta', async ({ page, request }) => {
  const { a, asset, revision, discard } = await draftOfA()
  await ownerSignIn(page, OWNER_A)
  const origin = new URL(page.url()).origin
  const slot = 'vehicle.left'
  const upload = (extra = '') =>
    `/cuenta/publicaciones/${asset}/fotos?version=${revision.id}&toma=${slot}&carga=${crypto.randomUUID()}${extra}`
  const image = await photo('aislamiento')
  const stored = await page.request.post(upload(), { data: image, headers: { origin } })
  expect(stored.status()).toBe(201)
  const { id: media } = (await stored.json()) as Row
  expect((await page.request.get(`/cuenta/fotos/${media}`)).status()).toBe(200)

  // Without a session.
  expect((await request.get(`/cuenta/fotos/${media}`)).status()).toBe(401)
  expect((await request.post(upload(), { data: image })).status()).toBe(401)
  const redirect = await request.get(`/cuenta/publicaciones/${asset}`, { maxRedirects: 0 })
  expect(redirect.status()).toBe(307)

  // Own session, hostile requests.
  const bad = { origin: 'https://malo.example' }
  expect((await page.request.post(upload(), { data: image, headers: bad })).status()).toBe(403)
  const full = await page.request.post(upload(), { data: image, headers: { origin } })
  expect(full.status()).toBe(409) // one photo per step
  const svg = await page.request.post(upload(), { data: '<svg/>', headers: { origin } })
  expect(svg.status()).toBe(422)

  // Another account.
  const b = await api(OWNER_B)
  expect((await b(`my_listings?asset_id=eq.${asset}`)).data).toEqual([])
  expect((await b(`asset_media?id=eq.${media}`)).data).toEqual([])
  for (const [fn, body] of [
    [
      'save_owner_draft',
      {
        p_revision_id: revision.id,
        p_expected_version: revision.updated_at,
        p_patch: { brand: 'Intruso' },
      },
    ],
    ['discard_owner_draft', { p_revision_id: revision.id }],
    ['detach_owner_media', { p_revision_id: revision.id, p_media_id: media }],
    ['owner_listing_missing', { p_revision_id: revision.id }],
  ] as const) {
    const answer = await b(`rpc/${fn}`, body)
    expect(answer.status, `${fn} ${JSON.stringify(answer.data)}`).toBeGreaterThanOrEqual(400)
  }
  const other = await page.context().browser()!.newContext()
  const pageB = await other.newPage()
  await ownerSignIn(pageB, OWNER_B)
  expect((await pageB.request.get(`/cuenta/fotos/${media}`)).status()).toBe(404)
  expect((await pageB.goto(`/cuenta/publicaciones/${asset}`))!.status()).toBe(404)
  const cross = await pageB.request.post(`/cuenta/publicaciones/${asset}/borrador`, {
    data: {
      revision: revision.id,
      version: revision.updated_at,
      kind: 'vehicle',
      values: { brand: 'Intruso' },
    },
    headers: { origin },
  })
  expect(cross.status()).toBe(409)
  await other.close()
  expect((await a(`asset_revisions?id=eq.${revision.id}&select=brand`)).data).toEqual([
    { brand: '' },
  ])
  await discard()
})

test('una propietaria no publica, no se aprueba ni cambia su rol', async () => {
  const { a, asset, revision, discard } = await draftOfA()
  for (const [fn, body] of [
    ['approve_revision', { p_revision_id: revision.id }],
    ['publish_revision', { p_revision_id: revision.id }],
    ['record_commercial_authorization', { p_asset_id: asset, p_agreement_reference: 'x' }],
    ['request_listing_corrections', { p_revision_id: revision.id, p_items: [] }],
    ['submit_revision', { p_revision_id: revision.id }],
  ] as const) {
    const answer = await a(`rpc/${fn}`, body)
    expect(answer.data.code, `${fn} ${JSON.stringify(answer.data)}`).toBe('42501')
  }
  const status = await a(`asset_revisions?id=eq.${revision.id}`, { status: 'approved' }, 'PATCH')
  expect(status.status).toBeGreaterThanOrEqual(400)
  const member = await a('staff_members', { user_id: crypto.randomUUID(), granted_by: 'yo' })
  expect(member.status).toBeGreaterThanOrEqual(400)
  const incomplete = await a('rpc/submit_owner_listing', {
    p_revision_id: revision.id,
    p_expected_version: revision.updated_at,
    p_declaration_version: 'x',
  })
  expect(incomplete.data.code).toBe('TLV03')
  await discard()
})

test('las consultas: solo el equipo las lee, sin duplicados y solo en lo publicado', async () => {
  const anonymous = await api(null)
  const owner = await api(OWNER_A)
  const [listing] = (await anonymous('public_listings?availability=eq.available&limit=1'))
    .data as Row[]
  const phone = `+5731${String(Date.now()).slice(-8)}`
  const ask = (changes: Row = {}) =>
    anonymous('rpc/submit_listing_inquiry', {
      p_slug: listing!.slug,
      p_idempotency_key: crypto.randomUUID(),
      p_interest: 'information',
      p_name: 'Prueba de seguridad',
      p_phone: phone,
      p_message: '',
      p_consent_version: 'prueba',
      ...changes,
    })
  const first = await ask()
  expect(first.data).toMatch(/^CON-/)
  expect((await ask()).data).toBe(first.data) // same person, same day, same question
  expect((await ask({ p_slug: 'tlv-999999' })).data.code).toBe('P0002')
  expect((await ask({ p_consent_version: ' ' })).data.code).toBe('TLV03')
  for (const [who, session] of [
    ['anónimo', anonymous],
    ['propietaria', owner],
  ] as const)
    for (const table of ['leads', 'lead_inbox', 'lead_notes']) {
      const { status, data } = await session(`${table}?limit=1`)
      expect(status >= 400 || (data as unknown[]).length === 0, `${who} ${table}`).toBe(true)
    }
  const direct = await anonymous('leads', { name: 'x', phone_e164: phone })
  expect(direct.status).toBeGreaterThanOrEqual(400)
})

test('dos pestañas: la segunda no pisa lo que guardó la primera', async ({ page, context }) => {
  const { asset, discard } = await draftOfA()
  await ownerSignIn(page, OWNER_A)
  const url = `/cuenta/publicaciones/${asset}`
  await page.goto(url)
  const second = await context.newPage()
  await second.goto(url)
  await expect(second.getByLabel(/^Modelo/)).toBeEnabled()
  const state = (p: typeof page) => p.getByTestId('save-state').filter({ visible: true })
  await page.getByLabel(/^Marca/).fill('Primera')
  await expect(state(page)).toHaveAttribute('data-status', 'saved', { timeout: 15_000 })
  await second.getByLabel(/^Modelo/).fill('Segundo')
  await expect(state(second)).toHaveAttribute('data-status', 'conflict', { timeout: 15_000 })
  second.once('dialog', (dialog) => void dialog.accept())
  await second.getByRole('button', { name: 'Actualizar la página' }).click()
  await expect(second.getByLabel(/^Marca/)).toHaveValue('Primera')
  await second.getByRole('button', { name: 'Poner esos cambios' }).click()
  await expect(state(second)).toHaveAttribute('data-status', 'saved', { timeout: 15_000 })
  await second.reload()
  await expect(second.getByLabel(/^Marca/)).toHaveValue('Primera')
  await expect(second.getByLabel(/^Modelo/)).toHaveValue('Segundo')
  await discard()
})

test('cuentas: mismas respuestas para correos conocidos y desconocidos', async ({ page }) => {
  for (const email of [OWNER_A, 'nadie@tlv.test']) {
    await page.goto('/cuenta/ingresar')
    await page.getByLabel('Correo').fill(email)
    await page.getByLabel(/^Contraseña/).fill('Incorrecta-2026-x')
    await page.locator('main').getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      /Correo o contraseña incorrectos/,
    )
    await page.goto('/cuenta/recuperar')
    await page.getByLabel(/Correo de tu cuenta/).fill(email)
    await page.locator('main').getByRole('button').click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Revisá tu correo')
  }
  await page.goto('/cuenta/registro')
  await page.getByLabel(/^Nombre/).fill('Persona')
  await page.getByLabel(/^Apellido/).fill('De Prueba')
  await page.getByLabel(/^Correo/).fill(OWNER_A)
  await page.getByLabel(/^Celular/).fill('300 000 0102')
  await page.getByLabel(/^Contraseña/).fill(PASSWORD)
  await page.getByRole('checkbox', { name: /Autorizo/ }).check()
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click()
  await expect(page.getByTestId('registration-sent')).toBeVisible()
  // Links to other sites are never followed after signing in.
  await page.goto('/cuenta/ingresar?siguiente=https://malo.example')
  await page.getByLabel('Correo').fill(OWNER_A)
  await page.getByLabel(/^Contraseña/).fill(PASSWORD)
  await page.locator('main').getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL(/localhost:\d+\/cuenta$/)
})

test('el equipo no puede tocar el contenido que cargó una propietaria', async ({ page }) => {
  const { asset, revision, discard } = await draftOfA()
  const staff = await api('personal.demo@tlv.test')
  const edit = await staff('rpc/save_managed_draft', {
    p_revision_id: revision.id,
    p_expected_version: revision.updated_at,
    p_content: { title: 'Cambiado por el equipo' },
  })
  expect(edit.status).toBeGreaterThanOrEqual(400)
  await staffSignIn(page)
  await page.goto(`/admin/inventario/${asset}`)
  await expect(page.getByText('La está editando su propietario.')).toBeVisible()
  await expect(page.locator('#editor')).toHaveCount(0)
  const { origin } = new URL(page.url())
  const upload = await page.request.post(
    `/admin/inventario/${asset}/fotos?version=${revision.id}`,
    { data: jpeg('x', await photo('equipo')).buffer, headers: { origin } },
  )
  expect(upload.status()).toBeGreaterThanOrEqual(400)
  await discard()
})
