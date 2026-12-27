import { test as base, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { readdirSync } from 'node:fs'

// Real production files under a subpath, with no external requests and no dev server.
const root = resolve('dist')
const files = new Set(
  readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')),
)
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors: string[] = []
    const base = new URL(baseURL!)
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
      await route.fulfill({ path: resolve(root, localPath) })
    })
    await use(page)
    expect(errors).toEqual([])
  },
})
export { expect }
