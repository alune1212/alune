import { test, expect } from './fixture'
import type { Page, TestInfo } from '@playwright/test'
import { key } from '../src/visit'

const stored = (page: Page) => page.evaluate((name) => localStorage.getItem(name), key)
const evidence = (page: Page, info: TestInfo, name: string) =>
  page.screenshot({ path: info.outputPath(name + '.png'), fullPage: false })

async function paintedInk(page: Page) {
  return page.locator('#ink').evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas
    const band = canvas.getContext('2d')!.getImageData(Math.floor(width / 2), 0, 1, height).data
    return band.some((v, i) => i % 4 === 3 && v > 32)
  })
}

async function toDesk(page: Page) {
  await page.locator('#scrollCue').click()
  await expect(page.locator('#title')).toHaveCSS('opacity', '1')
  await expect(page.locator('#center')).toBeVisible()
}

async function dragLine(page: Page, endY: number) {
  const { width, height } = page.viewportSize()!
  await page.mouse.move(width * 0.2, height * 0.5)
  await page.mouse.down()
  await page.mouse.move(width * 0.8, height * endY, { steps: 5 })
  await expect(page.locator('#studio')).toHaveAttribute('data-drawing', 'true')
}

async function drawOriginal(page: Page) {
  await page.goto('./')
  await toDesk(page)
  await page.locator('#start').click()
  await dragLine(page, 0.35)
  await page.mouse.up()
  await expect(page.locator('#save')).toBeVisible()
}

test('月下首屏、创作、选择天色、刷新恢复、清除后重访', async ({ page }, info) => {
  const mobile = info.project.name === 'phone'
  await page.setViewportSize(mobile ? { width: 426, height: 923 } : { width: 1672, height: 941 })
  await page.clock.setFixedTime(new Date('2026-12-25T14:14:00Z'))
  await page.goto('./')
  await expect(page).toHaveTitle('ALUNE · 一线成山与两步')
  await expect(page.locator('#time')).toContainText('22:14')
  await expect(page.locator('#moon')).toBeInViewport()
  await expect
    .poll(() =>
      page
        .locator('#moon')
        .evaluate(
          (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data[3],
        ),
    )
    .toBeGreaterThan(0)
  await evidence(page, info, '01-moon')
  await toDesk(page)
  await expect(page.locator('#title')).toHaveText('一线成山')
  const { width: w, height: h } = page.viewportSize()!
  if (mobile) {
    await page.touchscreen.tap(w / 2, h / 2)
    await expect(page.locator('#start')).toHaveAttribute('aria-pressed', 'false')
    expect(await stored(page)).toBeNull()
  }
  await page.locator('#start').click()
  if (mobile) {
    await page.touchscreen.tap(w / 2, h / 2)
    await expect(page.locator('#start')).toHaveAttribute('aria-pressed', 'true')
    expect(await stored(page)).toBeNull()
  }
  await page.mouse.move(0.1 * w, 0.67 * h)
  await page.mouse.down()
  for (const [x, y] of [
    [0.29, 0.61],
    [0.48, 0.45],
    [0.54, 0.55],
    [0.6, 0.49],
    [0.89, 0.67],
  ]) {
    await page.mouse.move(x * w, y * h, { steps: 4 })
  }
  await page.mouse.up()
  await expect(page.locator('#save')).toBeVisible()
  const record = await stored(page)
  expect(JSON.parse(record!).points.length).toBeGreaterThan(4)
  expect(await paintedInk(page)).toBe(true)
  await evidence(page, info, '02-ridge')
  await page.locator('#time').click()
  await page.locator('[data-time="432"]').click()
  await expect(page.locator('#time')).toHaveText('07:12')
  expect(await stored(page)).toBe(record)
  await evidence(page, info, '03-morning')
  await page.locator('#again').click()
  await page.locator('#paper').click()
  expect(await stored(page)).toBe(record)
  await page.reload()
  await toDesk(page)
  await expect(page.locator('#save')).toBeVisible()
  expect(await stored(page)).toBe(record)
  await page.locator('#tools').click()
  await page.locator('#forget').click()
  await page.locator('#forgetNow').click()
  await expect(page.locator('#start')).toBeVisible()
  await page.reload()
  await toDesk(page)
  await expect(page.locator('#start')).toBeVisible()
  expect(await stored(page)).toBeNull()
})

test('一昼夜预演期间按 Esc 取消重画，松开鼠标后原笔不变', async ({ page }) => {
  await drawOriginal(page)
  const original = await stored(page)
  expect(original).not.toBeNull()
  await page.locator('#time').click()
  await page.locator('#tour').click()
  await expect(page.locator('#time')).toHaveAttribute('data-mode', 'tour')
  await page.locator('#again').click()
  await dragLine(page, 0.65)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(page.locator('#start')).toBeVisible()
  expect(await stored(page)).toBe(original)
})

test('拒绝本地存储后，试用示例仍能恢复本次手绘并导出', async ({ page }) => {
  test.slow()
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('禁止本地存储', 'SecurityError')
      },
    })
  })
  await page.clock.setFixedTime(new Date('2026-12-25T14:14:00Z'))
  await drawOriginal(page)
  const ink = () => page.locator('#ink').evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL())
  const original = await ink()
  await page.locator('#tools').click()
  await page.locator('#sample').click()
  await page.locator('[data-id="打圈"]').click()
  await expect.poll(async () => (await ink()) === original).toBe(false)
  await page.locator('#tools').click()
  await page.getByRole('button', { name: '看上次的一笔' }).click()
  await expect.poll(async () => (await ink()) === original).toBe(true)
  await page.locator('#save').click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#wide').click()])
  expect(await download.failure()).toBeNull()
})

test('画桌略微滚动后仍能一次取消落笔并恢复触摸滚动', async ({ page }) => {
  await page.goto('./')
  await toDesk(page)
  const start = page.locator('#start')
  await start.click()
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.33))
  await expect(page.locator('#title')).not.toHaveCSS('opacity', '1')
  await expect(start).toHaveAttribute('aria-pressed', 'true')
  await start.click()
  await expect(start).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#paper')).not.toHaveCSS('touch-action', 'none')
})

test('跳过创作照常读到《两步》，不留下示例笔迹', async ({ page }, info) => {
  await page.goto('./')
  await toDesk(page)
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.62))
  await expect(page.locator('#ink')).toHaveCSS('opacity', '1')
  expect(await paintedInk(page)).toBe(true)
  await page.evaluate(() => document.getElementById('two-steps')?.scrollIntoView())
  await expect(page.locator('#signature')).toBeInViewport()
  await expect(page.locator('#overhang')).toHaveCSS('opacity', '1')
  await evidence(page, info, '04-reading')
  expect(await stored(page)).toBeNull()
  await page.locator('#tools').click()
  await page.locator('#windEntry').click()
  await expect(page.locator('#windCaption')).toBeInViewport()
  await expect
    .poll(() =>
      page
        .locator('.water img')
        .evaluateAll((imgs) => imgs.every((e) => (e as HTMLImageElement).naturalWidth > 0)),
    )
    .toBeTruthy()
  await evidence(page, info, '05-water')
  expect(await stored(page)).toBeNull()
})

// Keep wall-clock delays from the software rasterizer out of the simulated time.
async function openWithClock(page: Page) {
  await page.clock.install({ time: new Date('2026-12-27T07:07:00Z') })
  await page.goto('./')
  await expect(page.locator('#time')).toBeVisible()
  await page.clock.pauseAt(new Date('2026-12-27T07:12:00Z'))
  await expect(page.locator('#time')).toHaveText('15:12')
}

test('一昼夜预演可以中止并回到本地时间', async ({ page }) => {
  await openWithClock(page)
  await page.locator('#time').click()
  await page.locator('#tour').click()
  await page.clock.runFor(48)
  await expect(page.locator('#time')).toHaveAttribute('data-mode', 'tour')
  await expect(page.locator('#time')).toHaveText('22:14')
  await expect(page.locator('#save')).toBeVisible()
  await page.clock.runFor(3200)
  await expect(page.locator('#time')).toHaveText('02:30')
  await page.locator('#time').click()
  await page.locator('#now').click()
  await expect(page.locator('#time')).toHaveAttribute('data-mode', 'live')
  await page.clock.runFor(3300)
  await expect(page.locator('#time')).toHaveText('15:12')
  expect(await stored(page)).toBeNull()
})

test('动画能暂停、逐笔查看并跳到成画', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openWithClock(page)
  await page.locator('#tools').click()
  await page.locator('#sample').click()
  await page.locator('[data-id="双峰"]').click()
  await page.clock.runFor(48)
  await page.clock.fastForward(750)
  await page.locator('#pause').click()
  await expect(page.locator('#pause')).toHaveText('继续')
  const stopped = await page.locator('#scrub').inputValue()
  expect(Number(stopped)).toBeGreaterThan(0)
  await page.clock.runFor(3500)
  await expect(page.locator('#scrub')).toHaveValue(stopped)
  await page.locator('#scrub').press('End')
  await expect(page.locator('#progress')).toContainText('100 / 100')
  await page.locator('#scrub').press('ArrowLeft')
  await expect(page.locator('#progress')).toContainText('099 / 100')
  await page.locator('#finish').click()
  await expect(page.locator('#save')).toBeVisible()
  expect(await stored(page)).toBeNull()
})

test('展开窄屏导航后旋转到宽屏，绘画与阅读恢复可用', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await page.locator('#menu').click()
  await expect(page.locator('#flow')).toHaveAttribute('inert', '')
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('#menu')).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#flow')).not.toHaveAttribute('inert')
  await expect(page.locator('#studio')).not.toHaveAttribute('inert')
  await page.locator('#works').click()
  await expect(page.locator('#start')).toBeVisible()
})
