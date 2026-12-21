import type { MetadataRoute } from 'next'
import { isIndexingAllowed } from '@/config/flags'

export const dynamic = 'force-dynamic'

/** robots.txt is a crawler hint, NOT access control. Previews and staging must also be protected. */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexingAllowed()) return { rules: [{ userAgent: '*', disallow: '/' }] }
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/design-lab', '/preview', '/cuenta', '/auth'],
      },
    ],
  }
}
