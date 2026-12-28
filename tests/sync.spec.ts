import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import type { Stroke } from '../src/art/index'
import { key } from '../src/visit'
import { expect, test } from './fixture'

const first: Stroke = { points: [[0.1, 0.7], [0.4, 0.35], [0.7, 0.7]], detail: 0.55 }
const next: Stroke = { points: [[0.75, 0.6], [0.76, 0.3]], detail: 0.833 }

async function openDesk(page: Page) {
  // 第二页只负责写入，使用和画桌相同的来源，让浏览器派发真实的 storage 事件。
  const writer = await page.context().newPage()
  await writer.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await writer.goto('./')
  const write = (stroke: Stroke | null) =>
    writer.evaluate(
      ({ name, stroke }) => {
        if (stroke) localStorage.setItem(name, JSON.stringify(stroke))
        else localStorage.removeItem(name)
      },
      { name: key, stroke },
    )

  await write(first)
  await page.bringToFront()
  await page.clock.setFixedTime(new Date('2026-12-25T14:14:00Z'))
  await page.goto('./#work')
  await expect(page.locator('#save')).toBeVisible()

  return async (stroke: Stroke | null) => {
    await expect(page.locator('#sheet')).toBeVisible()
    await write(stroke)
    await expect(page.locator('#sheet')).toBeHidden()
    await expect(page.locator(stroke ? '#save' : '#start')).toBeVisible()
  }
}

const stored = (page: Page) => page.evaluate((name) => localStorage.getItem(name), key)

test('另一页换笔后，旧的清除确认失效，新笔迹需重新确认才能清除', async ({ page }) => {
  const replace = await openDesk(page)
  await page.locator('#tools').click()
  await page.locator('#forget').click()
  await expect(page.locator('#forgetNow')).toBeEnabled()
  await replace(next)
  await expect(page.locator('#forgetNow')).toBeHidden()
  expect(await stored(page)).toBe(JSON.stringify(next))

  await page.locator('#tools').click()
  await page.locator('#forget').click()
  await page.locator('#forgetNow').click()
  await expect(page.locator('#start')).toBeVisible()
  expect(await stored(page)).toBeNull()
})

test('另一页换笔后放弃旧的调节草稿，只改临摹速度保留新笔迹的细节', async ({ page }) => {
  const replace = await openDesk(page)
  const tune = async () => {
    await page.locator('#tools').click()
    await page.locator('#tune').click()
  }
  await tune()
  await page.locator('#detail').press('Home')
  await expect(page.locator('#detail')).toHaveValue('0')
  await replace(next)
  await tune()
  await expect(page.locator('#detail')).toHaveValue('83')
  await page.locator('[data-rate="2"]').click()
  await page.locator('#apply').click()
  await expect(page.locator('#sheet')).toBeHidden()
  await tune()
  await expect(page.locator('[data-rate="2"]')).toHaveAttribute('aria-pressed', 'true')
  expect(await stored(page)).toBe(JSON.stringify(next))
  await replace(null)
})

async function previews(page: Page) {
  await page.locator('#save').click()
  await expect(page.locator('#pv')).toHaveAttribute('width', '160')
  await expect(page.locator('#ph')).toHaveAttribute('width', '320')
  return previewImages(page)
}

const previewImages = (page: Page) =>
  page.locator('#savePanel canvas').evaluateAll((nodes) =>
    nodes.map((node) => (node as HTMLCanvasElement).toDataURL()),
  )

async function downloadWide(page: Page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#wide').click()])
  return readFile(await download.path())
}

test('另一页换笔后重开保存面板预览新画，清除后不再提供旧画下载', async ({ page }) => {
  test.slow()
  const replace = await openDesk(page)
  const before = await previews(page)
  await replace(next)
  const after = await previews(page)
  const image = await downloadWide(page)
  // 固定天色后，重开面板与刷新后从新笔迹生成的两张预览和下载文件应当一致。
  await page.reload()
  const restored = await previews(page)
  for (const i of [0, 1]) {
    expect(after[i] !== before[i]).toBe(true)
    expect(after[i] === restored[i]).toBe(true)
  }
  expect(image.equals(await downloadWide(page))).toBe(true)
  await page.locator('#save').click()
  await replace(null)
  await expect(page.locator('#save, #portrait, #wide')).toHaveCount(0)
  expect(await stored(page)).toBeNull()
})

test('跟随本地时间时，重新显示页面后两张导出预览同步天色', async ({ page }) => {
  await openDesk(page)
  const night = await previews(page)
  await page.clock.setFixedTime(new Date('2026-12-26T05:40:00Z'))
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await expect(page.locator('#time')).toHaveText('13:40')
  await expect.poll(async () => {
    const current = await previewImages(page)
    return current.length === 2 && current.every((image, i) => image !== night[i])
  }).toBe(true)
  expect(await stored(page)).toBe(JSON.stringify(first))
})
