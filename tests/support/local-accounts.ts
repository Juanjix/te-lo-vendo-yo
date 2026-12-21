import { createHmac } from 'node:crypto'

/**
 * Synthetic accounts of supabase/seed.sql (local stack only). The staff factor is as public as the
 * password: both exist only in databases created by the local seed.
 * Plain erasable TypeScript: Node also runs it directly (tests/integration/backend-boundaries.mjs).
 */
export const PASSWORD = 'TlvLocal-2026-Demo'
export const STAFF = 'personal.demo@tlv.test'
const STAFF_SECRET = 'TLVLOCALDEMOSECRETNOTREAL234567A'

/** RFC 6238 code, as an authenticator app shows it. */
export function totp(secret: string = STAFF_SECRET): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...secret].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('')
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const hash = createHmac('sha1', key).update(counter).digest()
  const offset = (hash[19] ?? 0) & 15
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1e6).padStart(6, '0')
}

interface Session {
  access_token: string
  id: string
  user: { factors?: { id: string; status: string }[] }
}

/** Access token through the real Auth API; `secondFactor` raises it to aal2. */
export async function accessToken(
  url: string,
  key: string,
  email: string,
  secondFactor = false,
): Promise<string> {
  const post = async (path: string, body: unknown, token?: string): Promise<Session> => {
    const response = await fetch(new URL(`/auth/v1/${path}`, url), {
      method: 'POST',
      headers: {
        apikey: key,
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
    const data = (await response.json()) as Session
    if (!response.ok) throw new Error(`${path}: ${JSON.stringify(data)}`)
    return data
  }
  const session = await post('token?grant_type=password', { email, password: PASSWORD })
  if (!secondFactor) return session.access_token
  const factor = session.user.factors?.find((f) => f.status === 'verified')
  if (!factor) throw new Error(`${email} has no verified factor`)
  const challenge = await post(`factors/${factor.id}/challenge`, {}, session.access_token)
  const raised = await post(
    `factors/${factor.id}/verify`,
    { challenge_id: challenge.id, code: totp() },
    session.access_token,
  )
  return raised.access_token
}
