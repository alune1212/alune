import { test as base, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { readdirSync } from 'node:fs'

// The same production file allowlist applies to both the CI preview and offline tests.
const root = resolve('dist')
const files = new Set(
  readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')),
)
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors: string[] = []
    const base = new URL(baseURL!)
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      const localPath = decodeURIComponent(url.pathname.slice(base.pathname.length)) || 'index.html'
      if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || !files.has(localPath)) {
        errors.push('Unexpected request ' + url)
        await route.abort()
        return
      }
      if (process.env.ALUNE_HTTP === '1') await route.continue()
      else await route.fulfill({ path: resolve(root, localPath) })
    })
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }
