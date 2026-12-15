#!/usr/bin/env node
/**
 * Fallback type generator for environments WITHOUT Docker.
 * Official command (preferred, same output shape): `pnpm db:types`
 *   → supabase gen types typescript --local --schema public
 *
 * Introspects the `public` schema through psql and writes
 * src/lib/supabase/database.types.ts in the `Database` shape that
 * @supabase/supabase-js expects (Tables/Views/Functions/Enums).
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const out = path.join(root, 'src/lib/supabase/database.types.ts')
const url = process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'

function query(sql) {
  const raw = execFileSync(
    'psql',
    ['-X', '-q', '-At', url, '-c', `select coalesce(json_agg(t), '[]') from (${sql}) t`],
    {
      encoding: 'utf8',
    },
  )
  return JSON.parse(raw.trim())
}

const enums = query(`
  select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder) as values
  from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
  where n.nspname = 'public' group by t.typname order by t.typname`)
const enumNames = new Set(enums.map((e) => e.name))

const relations = query(`
  select c.relname as name, c.relkind as kind
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v') order by c.relname`)

const columns = query(`
  select c.relname as table, a.attname as name, t.typname as type, et.typname as elem_type,
         not a.attnotnull as nullable, a.atthasdef as has_default,
         a.attidentity as identity, a.attgenerated as generated
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
  join pg_type t on t.oid = a.atttypid left join pg_type et on et.oid = t.typelem and t.typcategory = 'A'
  where n.nspname = 'public' and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped
  order by c.relname, a.attnum`)

const fks = query(`
  select con.conname as name, src.relname as table, tgt.relname as referenced,
         array(select attname from unnest(con.conkey) with ordinality k(n, i) join pg_attribute on attrelid = con.conrelid and attnum = k.n order by k.i) as columns,
         array(select attname from unnest(con.confkey) with ordinality k(n, i) join pg_attribute on attrelid = con.confrelid and attnum = k.n order by k.i) as referenced_columns,
         exists (select 1 from pg_index i where i.indrelid = con.conrelid and i.indisunique and i.indkey::int2[] @> con.conkey and cardinality(i.indkey::int2[]) = cardinality(con.conkey)) as one_to_one
  from pg_constraint con
  join pg_class src on src.oid = con.conrelid join pg_namespace sn on sn.oid = src.relnamespace
  join pg_class tgt on tgt.oid = con.confrelid join pg_namespace tn on tn.oid = tgt.relnamespace
  where con.contype = 'f' and sn.nspname = 'public' and tn.nspname = 'public'
  order by src.relname, con.conname`)

const functions = query(`
  select p.proname as name, coalesce(p.proargnames, '{}') as arg_names,
         array(select format_type(x, null) from unnest(p.proargtypes) x) as arg_types,
         p.pronargdefaults as defaults, format_type(p.prorettype, null) as returns, p.proretset as returns_set
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f'
  order by p.proname`)

const scalar = (type) => {
  if (enumNames.has(type)) return `Database['public']['Enums']['${type}']`
  if (
    [
      'int2',
      'int4',
      'int8',
      'float4',
      'float8',
      'numeric',
      'smallint',
      'integer',
      'bigint',
    ].includes(type)
  )
    return 'number'
  if (['bool', 'boolean'].includes(type)) return 'boolean'
  if (['json', 'jsonb'].includes(type)) return 'Json'
  if (type === 'void') return 'undefined'
  return 'string'
}
const tsType = (col) => (col.elem_type ? `${scalar(col.elem_type)}[]` : scalar(col.type))
const formatted = (type) => {
  const map = {
    'timestamp with time zone': 'timestamptz',
    'character varying': 'text',
    'double precision': 'float8',
    'public.': '',
  }
  let t = type
  for (const [k, v] of Object.entries(map)) t = t.replace(k, v)
  if (t.endsWith('[]')) return `${scalar(t.slice(0, -2))}[]`
  return scalar(t)
}

const lines = []
const w = (s = '') => lines.push(s)
w('/**')
w(' * Generated from the local database schema — do not edit by hand.')
w(
  ' * Regenerate: `pnpm db:types` (Supabase CLI) or `scripts/db/local-postgres.sh types` (no Docker).',
)
w(' */')
w(
  'export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]',
)
w()
w('export type Database = {')
w('  public: {')
for (const kind of ['r', 'v']) {
  w(`    ${kind === 'r' ? 'Tables' : 'Views'}: {`)
  for (const rel of relations.filter((r) => r.kind === kind)) {
    const cols = columns.filter((c) => c.table === rel.name)
    w(`      ${rel.name}: {`)
    w('        Row: {')
    for (const c of cols) w(`          ${c.name}: ${tsType(c)}${c.nullable ? ' | null' : ''}`)
    w('        }')
    if (kind === 'r') {
      for (const op of ['Insert', 'Update']) {
        w(`        ${op}: {`)
        for (const c of cols) {
          if (c.identity === 'a' || c.generated === 's') {
            w(`          ${c.name}?: never`)
            continue
          }
          const optional = op === 'Update' || c.nullable || c.has_default || c.identity === 'd'
          w(`          ${c.name}${optional ? '?' : ''}: ${tsType(c)}${c.nullable ? ' | null' : ''}`)
        }
        w('        }')
      }
    }
    w('        Relationships: [')
    for (const fk of fks.filter((f) => f.table === rel.name)) {
      w('          {')
      w(`            foreignKeyName: '${fk.name}'`)
      w(`            columns: [${fk.columns.map((c) => `'${c}'`).join(', ')}]`)
      w(`            isOneToOne: ${fk.one_to_one}`)
      w(`            referencedRelation: '${fk.referenced}'`)
      w(`            referencedColumns: [${fk.referenced_columns.map((c) => `'${c}'`).join(', ')}]`)
      w('          },')
    }
    w('        ]')
    w('      }')
  }
  w('    }')
}
w('    Functions: {')
for (const fn of functions) {
  const required = fn.arg_types.length - fn.defaults
  w(`      ${fn.name}: {`)
  if (fn.arg_types.length === 0) w('        Args: never')
  else {
    w('        Args: {')
    fn.arg_types.forEach((t, i) =>
      w(`          ${fn.arg_names[i]}${i >= required ? '?' : ''}: ${formatted(t)}`),
    )
    w('        }')
  }
  w(`        Returns: ${formatted(fn.returns)}${fn.returns_set ? '[]' : ''}`)
  w('      }')
}
w('    }')
w('    Enums: {')
for (const e of enums) w(`      ${e.name}: ${e.values.map((v) => `'${v}'`).join(' | ')}`)
w('    }')
w('    CompositeTypes: { [_ in never]: never }')
w('  }')
w('}')
w()
w(`type PublicSchema = Database['public']`)
w(`export type Tables<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Row']`)
w(
  `export type TablesInsert<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Insert']`,
)
w(
  `export type TablesUpdate<T extends keyof PublicSchema['Tables']> = PublicSchema['Tables'][T]['Update']`,
)
w(`export type Views<T extends keyof PublicSchema['Views']> = PublicSchema['Views'][T]['Row']`)
w(`export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]`)
w()
w('export const Constants = {')
w('  public: {')
w('    Enums: {')
for (const e of enums) w(`      ${e.name}: [${e.values.map((v) => `'${v}'`).join(', ')}],`)
w('    },')
w('  },')
w('} as const')

writeFileSync(out, lines.join('\n') + '\n')
execFileSync(path.join(root, 'node_modules/.bin/prettier'), ['--write', out], { stdio: 'ignore' })
console.log(
  `types written: ${path.relative(root, out)} (${relations.length} relations, ${functions.length} functions, ${enums.length} enums)`,
)
