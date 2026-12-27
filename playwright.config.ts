import { defineConfig } from '@playwright/test'

const serve = process.env.ALUNE_HTTP === '1'
const preview = 'http://127.0.0.1:4173/gallery/'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  forbidOnly: true,
  workers: 2,
  reporter: 'list',
  outputDir: process.env.ALUNE_TEST_OUTPUT ?? 'test-results',
  webServer: serve
    ? {
        command: 'npm run preview -- --base /gallery/ --port 4173 --strictPort',
        url: preview,
        reuseExistingServer: false,
      }
    : undefined,
  use: {
    baseURL: serve ? preview : 'https://alune.test/gallery/',
    contextOptions: { reducedMotion: 'reduce' },
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: { mode: 'retain-on-failure', screenshots: false, snapshots: true },
  },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    {
      name: 'phone',
      // The Linux WebKit runner rasterizes two full-density scenes in parallel.
      timeout: 150_000,
      expect: { timeout: 25_000 },
      use: {
        browserName: 'webkit',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
})
