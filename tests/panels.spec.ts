import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { test, expect } from './fixture'

test.use({ timezoneId: 'Asia/Shanghai' })

test.beforeEach(async ({ page }) => {
  // A time distinct from all presets, even on a runner outside China.
  await page.clock.setFixedTime(new Date('2026-12-27T03:03:00Z'))
  await page.goto('./')
  await expect(page.locator('#time')).toContainText('11:03')
})

async function sample(page: Page, name: string) {
  await page.locator('#tools').click()
  await page.locator('#sample').click()
  await expect(page.locator('#samples button')).toHaveCount(6)
  await page.locator('#samples [data-id="' + name + '"]').click()
  await expect(page.locator('#save')).toBeVisible()
}

test('天色可逐一停留，键盘可以选到午夜，恢复本地时间后退出', async ({ page }) => {
  const clock = page.locator('#time')
  for (const [minute, time] of [
    [150, '02:30'],
    [330, '05:30'],
    [432, '07:12'],
    [820, '13:40'],
    [1068, '17:48'],
    [1166, '19:26'],
    [1334, '22:14'],
  ] as const) {
    await clock.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.locator('button[data-time="' + minute + '"]').click()
    await expect(page.locator('#sheet')).toBeHidden()
    await expect(clock).toContainText(time)
  }

  await clock.click()
  await expect(page.locator('#now')).toHaveAttribute('aria-pressed', 'false')
  await page.locator('#clock').press('Home')
  await expect(page.locator('#readClock')).toHaveText('00:00')
  await page.keyboard.press('Escape')
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(clock).toContainText('00:00')

  await clock.click()
  await page.locator('#now').click()
  await expect(clock).toContainText('11:03')
  await clock.click()
  await expect(page.locator('#now')).toHaveAttribute('aria-pressed', 'true')
})

test('试画和重演能查看原笔，示例不会建立本机记录', async ({ page }) => {
  await sample(page, '打圈')
  await page.locator('#tools').click()
  await expect(page.locator('#forget')).toBeHidden()
  await page.locator('#showRaw').click()
  await expect(page.locator('#toArt')).toBeVisible()
  await page.locator('#toArt').click()
  await expect(page.locator('#save')).toBeVisible()
  await page.locator('#tools').click()
  await page.locator('#replay').click()
  await expect(page.locator('#save')).toBeVisible()

  await page.reload()
  await page.locator('#tools').click()
  await expect(page.locator('#sample')).toBeVisible()
  await expect(page.locator('#forget')).toBeHidden()
  await expect(page.locator('#showRaw')).toBeHidden()
})

test('笔迹细节与临摹速度仅在确认后生效', async ({ page }) => {
  await sample(page, '尖刺')
  const openTune = async () => {
    await page.locator('#tools').click()
    await page.locator('#tune').click()
  }
  await openTune()
  const detail = page.locator('#detail')
  const initial = await detail.inputValue()
  const fast = page.locator('#speeds [data-rate="2"]')
  await detail.press('Home')
  await fast.click()
  await page.keyboard.press('Escape')
  await openTune()
  await expect(detail).toHaveValue(initial)
  await expect(fast).toHaveAttribute('aria-pressed', 'false')

  await detail.press('End')
  await expect(page.locator('#amount')).toHaveText('100%')
  await fast.click()
  await page.locator('#apply').click()
  await expect(page.locator('#save')).toBeVisible()
  await openTune()
  await expect(detail).toHaveValue('100')
  await expect(fast).toHaveAttribute('aria-pressed', 'true')
})

test('下载的无字画作包含完整的手机竖图和横版 PNG', async ({ page }) => {
  test.slow()
  await sample(page, '双峰')
  for (const [id, width, height] of [
    ['portrait', 1440, 3120],
    ['wide', 3200, 1800],
  ] as const) {
    await page.locator('#save').click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#' + id).click()])
    expect(download.suggestedFilename()).toMatch(/\.png$/i)
    expect(await download.failure()).toBeNull()
    // Check the downloaded bytes, independently of the labels in the dialog.
    const png = await readFile(await download.path())
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(png.toString('ascii', 12, 16)).toBe('IHDR')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height])
    expect(png.includes('IDAT')).toBe(true)
    expect(png.toString('ascii', png.length - 8, png.length - 4)).toBe('IEND')
    await expect(page.locator('#sheet')).toBeHidden()
  }
})
