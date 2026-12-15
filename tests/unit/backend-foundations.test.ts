import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseSupabaseEnv, SupabaseEnvError } from '@/config/supabase-env'
import { decideStaffAccess, safeStaffRedirect } from '@/domain/auth/staff-access'
import { classifyWorkflowError } from '@/domain/workflow/errors'

const jwt = (payload: object) =>
  ['e30', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'firma'].join('.')
const PUBLISHABLE = 'sb_publishable_ejemploLocal123'

describe('validación estricta del entorno de Supabase', () => {
  it('sin variables, el backend queda "no configurado" (el sitio público sigue funcionando)', () => {
    expect(parseSupabaseEnv({})).toEqual({ configured: false, reason: 'missing' })
  })

  it('acepta un Supabase local con clave publicable o anon', () => {
    expect(
      parseSupabaseEnv({
        SUPABASE_URL: 'http://127.0.0.1:54321',
        SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE,
      }),
    ).toEqual({ configured: true, url: 'http://127.0.0.1:54321', publishableKey: PUBLISHABLE })
    const anon = jwt({ role: 'anon' })
    expect(
      parseSupabaseEnv({ SUPABASE_URL: 'http://localhost:54321', SUPABASE_PUBLISHABLE_KEY: anon })
        .configured,
    ).toBe(true)
  })

  it.each([
    ['solo una de las dos variables', { SUPABASE_URL: 'http://127.0.0.1:54321' }],
    ['URL inválida', { SUPABASE_URL: 'no-es-url', SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE }],
    [
      'http fuera de localhost',
      { SUPABASE_URL: 'http://ejemplo.co', SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE },
    ],
    [
      'URL con credenciales',
      { SUPABASE_URL: 'https://u:p@ejemplo.co', SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE },
    ],
    [
      'URL con ruta',
      { SUPABASE_URL: 'https://ejemplo.co/rest/v1', SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE },
    ],
    [
      'clave secreta nueva',
      { SUPABASE_URL: 'https://ejemplo.co', SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' },
    ],
    [
      'clave service_role',
      {
        SUPABASE_URL: 'https://ejemplo.co',
        SUPABASE_PUBLISHABLE_KEY: jwt({ role: 'service_role' }),
      },
    ],
    [
      'clave irreconocible',
      { SUPABASE_URL: 'https://ejemplo.co', SUPABASE_PUBLISHABLE_KEY: 'abc' },
    ],
    [
      'build de producción contra Supabase local',
      {
        NODE_ENV: 'production',
        SUPABASE_URL: 'http://127.0.0.1:54321',
        SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE,
      },
    ],
  ])('rechaza: %s', (_name, env) => {
    expect(() => parseSupabaseEnv(env)).toThrow(SupabaseEnvError)
  })
})

describe('decisión de acceso del equipo', () => {
  const user = '00000000-0000-4000-8000-0000000000a1'
  it('sin backend no decide nada', () => {
    expect(
      decideStaffAccess({ backendAvailable: false, userId: user, membership: null }).kind,
    ).toBe('backend-unavailable')
  })
  it('sin sesión verificada es anónimo', () => {
    expect(decideStaffAccess({ backendAvailable: true, userId: null, membership: null }).kind).toBe(
      'anonymous',
    )
  })
  it('solo una membresía activa del mismo usuario habilita el acceso', () => {
    expect(
      decideStaffAccess({
        backendAvailable: true,
        userId: user,
        membership: { user_id: user, active: true },
      }).kind,
    ).toBe('staff')
    expect(
      decideStaffAccess({
        backendAvailable: true,
        userId: user,
        membership: { user_id: user, active: false },
      }).kind,
    ).toBe('not-staff')
    expect(
      decideStaffAccess({
        backendAvailable: true,
        userId: user,
        membership: { user_id: '00000000-0000-4000-8000-0000000000b1', active: true },
      }).kind,
    ).toBe('not-staff')
    expect(decideStaffAccess({ backendAvailable: true, userId: user, membership: null }).kind).toBe(
      'not-staff',
    )
  })
  it('el destino después de ingresar solo puede ser una ruta del área interna', () => {
    expect(safeStaffRedirect('/admin')).toBe('/admin')
    expect(safeStaffRedirect('/admin/revisiones')).toBe('/admin/revisiones')
    for (const bad of [
      'https://malo.co',
      '//malo.co',
      '/vender',
      '/admin/../vender',
      '/admin?x=1',
      42,
      undefined,
    ]) {
      expect(safeStaffRedirect(bad)).toBe('/admin')
    }
  })
})

describe('errores del flujo de trabajo', () => {
  it.each([
    ['42501', 'not-authorized'],
    ['TLV01', 'integrity'],
    ['TLV02', 'invalid-transition'],
    ['TLV03', 'incomplete'],
    ['TLV04', 'publication-preconditions'],
    ['P0002', 'not-found'],
    ['23505', 'conflict'],
    ['XX000', 'unknown'],
  ])('%s → %s, con mensaje en español sin detalles internos', (code, kind) => {
    const result = classifyWorkflowError({ code })
    expect(result.kind).toBe(kind)
    expect(result.message).not.toMatch(/revision|listing|sql|exception/i)
  })
})

describe('límites cliente/servidor', () => {
  const root = path.resolve(__dirname, '../..')
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name)
      if (statSync(full).isDirectory())
        return name === 'node_modules' || name.startsWith('.') ? [] : files(full)
      return /\.(ts|tsx)$/.test(name) ? [full] : []
    })
  const sources = [...files(path.join(root, 'app')), ...files(path.join(root, 'src'))]

  it('ningún componente de cliente importa Supabase ni el código de autenticación del servidor', () => {
    const offenders = sources.filter((f) => {
      const text = readFileSync(f, 'utf8')
      return (
        /^['"]use client['"]/m.test(text) && /@supabase\/|@\/lib\/supabase|@\/server\//.test(text)
      )
    })
    expect(offenders).toEqual([])
  })

  it('los módulos de servidor están marcados server-only', () => {
    for (const f of ['src/lib/supabase/server.ts', 'src/server/auth/staff.ts']) {
      expect(readFileSync(path.join(root, f), 'utf8')).toMatch(/^import 'server-only'/m)
    }
  })

  it('no hay variables NEXT_PUBLIC_ de Supabase ni lectura de claves privilegiadas', () => {
    const offenders = sources.filter((f) =>
      /NEXT_PUBLIC_SUPABASE|SUPABASE_SECRET_KEY|SERVICE_ROLE_KEY/.test(readFileSync(f, 'utf8')),
    )
    expect(offenders).toEqual([])
  })
})
