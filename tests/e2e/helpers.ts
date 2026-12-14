import type { Page, TestInfo } from '@playwright/test'

export const isMobile = (testInfo: TestInfo) => testInfo.project.name.startsWith('mobile')

/** Collects CSP violations and uncaught errors on a page. */
export function watchConsole(page: Page) {
  const problems: string[] = []
  page.on('console', (message) => {
    const text = message.text()
    if (/Content Security Policy|Refused to/i.test(text) || message.type() === 'error')
      problems.push(text)
  })
  page.on('pageerror', (error) => problems.push(String(error)))
  return problems
}

/** Scrolls to the bottom so lazy images load (for screenshots and layout checks). */
export async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((resolve) => setTimeout(resolve, 60))
    }
    window.scrollTo(0, 0)
  })
}
