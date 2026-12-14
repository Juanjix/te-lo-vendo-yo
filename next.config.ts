import type { NextConfig } from 'next'
import { isIndexingAllowed } from './src/config/flags'
import { buildStaticSecurityHeaders } from './src/security/headers'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      '*.css': { loaders: ['@tailwindcss/turbopack'] },
    },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: buildStaticSecurityHeaders({
          isProduction: process.env.NODE_ENV === 'production',
          indexingAllowed: isIndexingAllowed(),
        }),
      },
    ]
  },
}

export default nextConfig
