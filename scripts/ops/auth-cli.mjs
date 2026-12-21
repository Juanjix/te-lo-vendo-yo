/** Shared by the staff second-factor tools. Secrets are typed, never passed as arguments. */
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

let muted = false
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding)
    done()
  },
})
const lines = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY })
const queue = []
const waiting = []
lines.on('line', (line) => (waiting.length ? waiting.shift()(line) : queue.push(line)))

export async function ask(question, { hidden = false } = {}) {
  process.stdout.write(question)
  muted = hidden
  const answer = queue.length ? queue.shift() : await new Promise((r) => waiting.push(r))
  muted = false
  if (hidden) process.stdout.write('\n')
  return answer.trim()
}
export const close = () => lines.close()

export async function target() {
  const url = new URL(await ask('URL del proyecto Supabase: '))
  const local = ['127.0.0.1', 'localhost'].includes(url.hostname)
  if (!local && url.protocol !== 'https:') throw new Error('La URL tiene que ser https.')
  console.log(`→ Vas a trabajar sobre ${url.host}`)
  return url
}

export function authApi(url, key) {
  return async (path, { method = 'GET', body, token = key } = {}) => {
    const response = await fetch(new URL(`/auth/v1${path}`, url), {
      method,
      headers: {
        apikey: key,
        ...(token.startsWith('sb_') ? {} : { authorization: `Bearer ${token}` }),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok)
      throw new Error(`Auth respondió ${response.status}: ${data?.msg ?? data?.message ?? ''}`)
    return data
  }
}
