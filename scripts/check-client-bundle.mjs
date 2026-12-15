#!/usr/bin/env node
/**
 * RFC-003 §13: no sensitive data or Supabase client code in browser bundles.
 * Run after `pnpm build`. Scans .next/static (everything the browser can download).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const dir = path.resolve('.next/static')
const files = (d) =>
  readdirSync(d).flatMap((n) => {
    const f = path.join(d, n)
    return statSync(f).isDirectory() ? files(f) : f.endsWith('.js') ? [f] : []
  })

const forbidden = [
  ['Supabase Auth client', /GoTrueClient/],
  ['Supabase PostgREST client', /PostgrestClient/],
  ['secret key', /sb_secret_/],
  ['service role', /service_role/],
  ['server env name', /SUPABASE_PUBLISHABLE_KEY|SUPABASE_URL/],
  ...(process.env.SUPABASE_PUBLISHABLE_KEY
    ? [
        [
          'configured publishable key value',
          new RegExp(process.env.SUPABASE_PUBLISHABLE_KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
        ],
      ]
    : []),
]

const all = files(dir)
const hits = []
for (const f of all) {
  const text = readFileSync(f, 'utf8')
  for (const [name, re] of forbidden)
    if (re.test(text)) hits.push(`${name}: ${path.relative(dir, f)}`)
}
console.log(`scanned ${all.length} client files`)
if (hits.length) {
  console.error(hits.join('\n'))
  process.exit(1)
}
console.log('client bundles: no Supabase client code, keys or server env names')
