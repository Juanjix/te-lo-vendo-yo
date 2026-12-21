import type { NextRequest } from 'next/server'
import { createAnonymousClient } from '@/lib/supabase/server'
import { isSameOrigin, readBody } from '@/server/media/upload-request'

/** Clicks on WhatsApp (sendBeacon). The body is the public address of the listing, nothing else. */
export async function POST(request: NextRequest) {
  const done = new Response(null, { status: 204 })
  if (!isSameOrigin(request)) return new Response(null, { status: 403 })
  const slug = (await readBody(request, 100))?.toString('utf8') ?? ''
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return done
  await createAnonymousClient()
    ?.rpc('record_public_signal', { p_name: 'whatsapp_clicked', p_slug: slug })
    .then(
      () => null,
      () => null,
    )
  return done
}
