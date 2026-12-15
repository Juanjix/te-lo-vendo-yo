/**
 * RFC-002.1 review decision: ESLint 10 is kept provisionally although eslint-plugin-react,
 * eslint-plugin-import and eslint-plugin-jsx-a11y do not declare ESLint 10 as a supported peer.
 * This test proves that the rules we rely on still fire, so a silent plugin breakage fails CI.
 */
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const eslint = new ESLint({ cwd: process.cwd() })

async function rulesFor(code: string, filePath: string) {
  const [result] = await eslint.lintText(code, { filePath })
  return new Set(result!.messages.map((m) => m.ruleId))
}

describe('ESLint rules remain operational', { timeout: 60_000 }, () => {
  it('React, hooks, Next.js and accessibility rules fire on a probe component', async () => {
    const rules = await rulesFor(
      `import { useState } from 'react'
export function Probe({ show }: { show: boolean }) {
  if (show) { useState(0) }
  return <div><img src="/x.png" /><a href="#" onClick={() => {}}>x</a><div aria-invented="x" /></div>
}
`,
      'src/features/zz-probe.tsx',
    )
    expect(rules).toContain('react-hooks/rules-of-hooks')
    expect(rules).toContain('@next/next/no-img-element')
    expect(rules).toContain('jsx-a11y/alt-text')
    expect(rules).toContain('jsx-a11y/aria-props')
  })

  it('project boundaries are enforced', async () => {
    const domain = await rulesFor(
      `import React from 'react'\nexport const x = React\n`,
      'src/domain/zz-probe.ts',
    )
    expect(domain).toContain('no-restricted-imports')
    const reference = await rulesFor(
      `import { estimate } from '@/domain/reference/v5-seller-estimate'\nexport const y = estimate\n`,
      'src/features/zz-probe.ts',
    )
    expect(reference).toContain('no-restricted-imports')
  })
})
