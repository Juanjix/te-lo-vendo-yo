import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The V5 commission reference is not a confirmed commercial rule (D-COM-01).
    files: ['app/**', 'src/ui/**', 'src/features/**', 'proxy.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/domain/reference', '@/domain/reference/*', '**/domain/reference/**'],
              message:
                'src/domain/reference is a V5 compatibility context, not a confirmed commercial rule. Do not use it in the product.',
            },
          ],
        },
      ],
    },
  },
  {
    // Domain logic must stay framework-independent.
    files: ['src/domain/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-dom', 'next', 'next/*'],
              message: 'src/domain must not depend on React or Next.js.',
            },
            {
              group: ['@/ui/*', '@/features/*', '@/config/*'],
              message: 'src/domain must not depend on presentation or app config.',
            },
          ],
        },
      ],
    },
  },
  {
    // Secrets must never be exposed to the browser bundle.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.object.name='process'][property.name=/^NEXT_PUBLIC_.*(SECRET|SERVICE_ROLE|PRIVATE|TOKEN|PASSWORD)/]",
          message: 'Secrets must never use the NEXT_PUBLIC_ prefix.',
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'evidence/**',
    'playwright-report/**',
    'test-results/**',
  ]),
])
