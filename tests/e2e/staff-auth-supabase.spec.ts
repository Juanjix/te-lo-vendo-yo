import { expect, test } from '@playwright/test'

/**
 * Staff authentication against the REAL local Supabase stack (RFC-003 §9).
 * Opt-in: requires Docker + `pnpm db:start && pnpm db:reset`, then
 *   TLV_E2E_SUPABASE=1 SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=<publishable> pnpm e2e tests/e2e/staff-auth-supabase.spec.ts
 * Accounts and password come from supabase/seed.sql (synthetic, local only).
 */
test.skip(
  process.env.TLV_E2E_SUPABASE !== '1',
  'requiere el stack local de Supabase (TLV_E2E_SUPABASE=1)',
)

const PASSWORD = 'TlvLocal-2026-Demo'

async function signIn(page: import('@playwright/test').Page, email: string, password = PASSWORD) {
  await page.goto('/admin/ingresar')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

test.describe('Equipo interno · Supabase real', () => {
  test('staff: ingresa, ve datos protegidos por RLS y cierra sesión', async ({ page }) => {
    await signIn(page, 'personal.demo@tlv.test')
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByTestId('staff-area')).toBeVisible()
    await expect(
      page.getByRole('link', { name: '[Sintético] Camioneta doble cabina en revisión' }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Actividad reciente' }).getByRole('listitem').first(),
    ).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('staff-area')).toBeVisible() // session persists across requests
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/admin\/ingresar\?salida=1$/)
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/ingresar/)
  })

  test('contraseña incorrecta: mensaje genérico', async ({ page }) => {
    await signIn(page, 'personal.demo@tlv.test', 'Incorrecta-2026-x')
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      'Correo o contraseña incorrectos.',
    )
  })

  test('una propietaria con contraseña correcta no entra al equipo', async ({ page }) => {
    await signIn(page, 'propietaria.a@tlv.test')
    await expect(page.locator('main').getByRole('alert')).toHaveText(
      'Esta cuenta no tiene acceso al equipo interno.',
    )
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/ingresar/)
  })

  test('sesión alterada: el token manipulado deja de valer', async ({ page, context }) => {
    await signIn(page, 'personal.demo@tlv.test')
    await expect(page.getByTestId('staff-area')).toBeVisible()
    const cookies = await context.cookies()
    const auth = cookies.filter((c) => /^sb-.*-auth-token/.test(c.name))
    expect(auth.length).toBeGreaterThan(0)
    await context.clearCookies()
    await context.addCookies(auth.map((c) => ({ ...c, value: c.value.slice(0, -8) + 'AAAAAAAA' })))
    await page.goto('/admin')
    await expect(page).toHaveURL(/\/admin\/ingresar/)
  })

  test('proyección pública: un visitante solo ve la publicación aprobada', async ({ page }) => {
    await page.goto('/preview/publicaciones')
    const list = page.getByTestId('projection')
    await expect(list).toContainText('[Sintético] Excavadora sobre orugas de ejemplo')
    await expect(list).not.toContainText('precio nuevo')
  })
})
