import { expect, test, type BrowserContext } from '@playwright/test'

/**
 * Staff authentication — negative paths (RFC-003 §9).
 * Runs against the rejection-only Auth stub (tests/e2e/support/supabase-auth-stub.mjs),
 * so every scenario here must END IN A REJECTION. Successful sign-in, logout and session
 * refresh run in staff-auth-supabase.spec.ts against the real local stack.
 */
test.skip(
  process.env.TLV_E2E_SUPABASE === '1',
  'con Supabase real corre staff-auth-supabase.spec.ts',
)

const STUB_COOKIE = 'sb-127-auth-token' // storage key derived from http://127.0.0.1:<port>

const STUB = `http://127.0.0.1:${process.env.E2E_AUTH_STUB_PORT ?? 54399}`
const stubCount = async (key: string) => {
  const seen = (await (await fetch(`${STUB}/__requests`)).json()) as Record<string, number>
  return seen[key] ?? 0
}

const b64url = (value: string) => Buffer.from(value).toString('base64url')
const forgedJwt = (exp: number) =>
  [
    b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })),
    b64url(
      JSON.stringify({
        sub: '00000000-0000-4000-8000-0000000000a1',
        role: 'authenticated',
        aud: 'authenticated',
        exp,
        app_metadata: { role: 'staff' },
        user_metadata: { role: 'staff' },
      }),
    ),
    b64url('firma-falsa'),
  ].join('.')

async function plantSession(context: BrowserContext, expiresAt: number) {
  const session = {
    access_token: forgedJwt(expiresAt),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    refresh_token: 'refresh-falso',
    user: {
      id: '00000000-0000-4000-8000-0000000000a1',
      aud: 'authenticated',
      role: 'authenticated',
    },
  }
  await context.addCookies([
    {
      name: STUB_COOKIE,
      value: `base64-${b64url(JSON.stringify(session))}`,
      domain: 'localhost',
      path: '/',
      sameSite: 'Lax',
    },
  ])
}

test.describe('Equipo interno · rechazos de autenticación', () => {
  test('sin sesión, /admin lleva al ingreso y no muestra datos', async ({ page }) => {
    const response = await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/ingresar\?siguiente=%2Fadmin$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ingreso del equipo')
    await expect(page.getByTestId('staff-area')).toHaveCount(0)
    expect(response?.headers()['cache-control']).toContain('no-store')
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })

  test('credenciales inválidas: mismo mensaje genérico para cualquier correo', async ({ page }) => {
    await page.goto('/admin/ingresar')
    for (const email of ['personal.demo@tlv.test', 'no-existe@tlv.test']) {
      await page.getByLabel('Correo').fill(email)
      await page.getByLabel('Contraseña').fill('Contraseña-Incorrecta-1')
      await page.getByRole('button', { name: 'Ingresar' }).click()
      await expect(page.locator('main').getByRole('alert')).toHaveText(
        'Correo o contraseña incorrectos.',
      )
      await expect(page).toHaveURL(/\/admin\/ingresar/)
    }
  })

  test('datos mal formados se rechazan antes de consultar al servidor', async ({ page }) => {
    await page.goto('/admin/ingresar')
    await page.getByLabel('Correo').fill('no-es-correo')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      'Escribí un correo válido y tu contraseña.',
    )
  })

  test('límite de intentos del servidor de autenticación', async ({ page }) => {
    await page.goto('/admin/ingresar')
    await page.getByLabel('Correo').fill('limite@tlv.test')
    await page.getByLabel('Contraseña').fill('Cualquiera-123')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.locator('main').getByRole('alert')).toContainText('Demasiados intentos')
  })

  test('una cookie de sesión falsificada (con "staff" en los metadatos) no da acceso', async ({
    page,
    context,
  }) => {
    await plantSession(context, Math.floor(Date.now() / 1000) + 3600)
    const before = await stubCount('GET /auth/v1/user')
    await page.goto('/admin')
    expect(await stubCount('GET /auth/v1/user')).toBeGreaterThan(before) // verified by Auth, not decoded
    await expect(page).toHaveURL(/\/admin\/ingresar/)
    await expect(page.getByTestId('staff-area')).toHaveCount(0)
  })

  test('una sesión vencida que no se puede renovar termina en el ingreso', async ({
    page,
    context,
  }) => {
    await plantSession(context, Math.floor(Date.now() / 1000) - 60)
    const before = await stubCount('POST /auth/v1/token?refresh_token')
    await page.goto('/admin')
    expect(await stubCount('POST /auth/v1/token?refresh_token')).toBeGreaterThan(before)
    await expect(page).toHaveURL(/\/admin\/ingresar/)
    await expect(page.getByTestId('staff-area')).toHaveCount(0)
  })

  test('el destino posterior al ingreso no admite redirecciones externas', async ({ page }) => {
    await page.goto('/admin/ingresar?siguiente=https%3A%2F%2Fmalo.example')
    await expect(page.locator('input[name="siguiente"]')).toHaveValue('/admin')
  })

  test('cerrar sesión siempre termina en el ingreso', async ({ page }) => {
    await page.goto('/admin/ingresar?salida=1')
    await expect(page.getByRole('status')).toHaveText('Cerraste la sesión.')
  })

  test('el área interna conserva la CSP estricta', async ({ request }) => {
    const res = await request.get('/admin/ingresar')
    const csp = res.headers()['content-security-policy'] ?? ''
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)
    expect(csp).not.toContain('unsafe-inline')
    expect(csp).not.toContain('unsafe-eval')
    expect(csp).toContain("form-action 'self'")
  })
})

test.describe('Equipo interno · sin JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('el formulario funciona como HTML y rechaza credenciales inválidas', async ({ page }) => {
    await page.goto('/admin/ingresar')
    await page.getByLabel('Correo').fill('personal.demo@tlv.test')
    await page.getByLabel('Contraseña').fill('Contraseña-Incorrecta-1')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      'Correo o contraseña incorrectos.',
    )
  })
})
