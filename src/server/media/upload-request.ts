import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'

/** Shared checks of the write endpoints that are not Server Actions (photos and autosave). */
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
export const reject = (status: number, message: string, code?: string) =>
  NextResponse.json({ message, ...(code ? { code } : {}) }, { status })

/** Cookies travel with cross-site requests in some browsers; these endpoints only accept our pages. */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  return Boolean(origin) && URL.parse(origin!)?.host === request.headers.get('host')
}

/** Reads at most `limit` bytes, whatever Content-Length says. */
export async function readBody(request: NextRequest, limit: number): Promise<Buffer | null> {
  const reader = request.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(chunks)
    size += value.byteLength
    if (size > limit) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
}
