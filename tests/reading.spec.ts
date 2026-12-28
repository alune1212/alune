import type { Page } from '@playwright/test'
import { test, expect } from './fixture'

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#brand')).toBeVisible()
})

async function navigate(page: Page, id: 'essays' | 'about' | 'lang') {
  const menu = page.locator('#menu')
  if ((await menu.isVisible()) && (await menu.getAttribute('aria-expanded')) !== 'true') {
    await menu.click()
  }
  await page.locator('#' + id).click()
}

async function checkReadingWidth(page: Page) {
  // Overflow: clip can conceal a misplaced column even when the page has no scrollbar.
  const outside = await page.evaluate(() => {
    const limit = document.documentElement.clientWidth
    const selectors = '.story, #echo a, .shelf, #thought p, .essay, .water, #windCaption'
    const clipped = [...document.querySelectorAll(selectors)]
      .filter((node) => {
        const { left, right } = node.getBoundingClientRect()
        return left < -1 || right > limit + 1
      })
      .map((node) => node.id || node.className || node.tagName)
    if (document.documentElement.scrollWidth > limit) clipped.push('html')
    return clipped
  })
  expect(outside).toEqual([])
}

test('思考目录可直达《两步》，再从文末的一问进入《第一百零一次》', async ({ page }) => {
  await navigate(page, 'essays')
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await expect(page.locator('#directory .entry span')).toHaveText(['两步', '第一百零一次', '地图之外'])
  await checkReadingWidth(page)

  await page.locator('#directory a[href="#two-steps"]').click()
  await expect(page).toHaveURL(/#two-steps$/)
  const opening = page.locator('#beginning')
  await expect(opening).toBeInViewport()
  await expect(opening).toHaveText('月亮原本被屋檐遮住了一半。')
  await expect(page.locator('#signature')).toBeInViewport()
  await expect(page.locator('#rest')).toHaveCSS('opacity', '1')
  // At both reference sizes the deliberate breaks must fit without a trailing orphan.
  await page.evaluate(() => document.fonts.ready.then(() => true))
  const lines = await page
    .locator('.story p')
    .evaluateAll((paragraphs) =>
      paragraphs.map((p) =>
        Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)),
      ),
    )
  expect(lines).toEqual([1, 2, 1, 2])

  await page.locator('#echo a').click()
  await expect(page).toHaveURL(/#thought$/)
  await expect(page.locator('#thought p')).toBeInViewport()
  await expect(page.locator('#thought p')).toContainText('最后一幅画，究竟是谁画的？')
})

test('中英文切换保留阅读章节，打开和关闭「关于」保留原位置', async ({ page }) => {
  await navigate(page, 'essays')
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await navigate(page, 'lang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('#indexTitle')).toHaveText('Thoughts')
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await expect(page.locator('#directory .entry span')).toHaveText([
    'Two Steps',
    'The Hundred and First Copy',
    'Beyond the Map',
  ])
  await checkReadingWidth(page)
  await page.locator('#directory a[href="#map"]').click()
  const title = page.locator('#mapTitle')
  await expect(title).toHaveText('Beyond the Map')
  await expect(title).toBeInViewport()
  // An exact chapter boundary would hide a reset to the start of the essay.
  await page.evaluate(() => window.scrollBy({ top: 48, behavior: 'instant' }))
  const position = () => title.evaluate((node) => node.getBoundingClientRect().top)
  const before = await position()

  await navigate(page, 'about')
  const note = page.locator('#colophon')
  await expect(note).toBeVisible()
  await expect(note).toContainText('A few of those moments live here.')
  await expect(page.locator('#flow')).toHaveAttribute('inert', '')
  await navigate(page, 'about')
  await expect(note).toBeHidden()
  await expect(page.locator('#flow')).not.toHaveAttribute('inert')
  await expect.poll(async () => Math.abs((await position()) - before)).toBeLessThanOrEqual(1)

  await navigate(page, 'lang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(title).toHaveText('地图之外')
  await expect(title).toBeInViewport()
})

test('三层水面图均可加载，图文是页面终点，点击 ALUNE 回到月下', async ({ page }) => {
  await page.locator('#tools').click()
  await page.locator('#windEntry').click()
  await expect(page.locator('#sheet')).toBeHidden()
  await expect(page.locator('#flow > :last-child')).toHaveAttribute('id', 'wind')
  await expect(page.locator('#windCaption')).toHaveText('风停以后，水面还记得它。')
  await expect(page.locator('#windCaption')).toBeInViewport()
  await expect(page.locator('.water')).toBeInViewport({ ratio: 0.99 })
  const images = page.locator('.water img')
  await expect(images).toHaveCount(3)
  await expect
    .poll(() =>
      images.evaluateAll((nodes) =>
        nodes.every(
          (node) =>
            node instanceof HTMLImageElement &&
            node.complete &&
            node.naturalWidth > 0 &&
            node.naturalHeight > 0,
        ),
      ),
    )
    .toBe(true)
  await checkReadingWidth(page)
  await expect
    .poll(() => page.evaluate(() => Math.abs(document.documentElement.scrollHeight - innerHeight - scrollY)))
    .toBeLessThanOrEqual(1)

  await page.locator('#brand').click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.locator('#moon')).toHaveCSS('opacity', '1')
  await expect(page.locator('#scrollCue')).toBeVisible()
})

test('目录链接支持分享、后退、前进和刷新', async ({ page }) => {
  await page.goto('./#directory')
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await page.locator('#directory a[href="#map"]').click()
  await expect(page.locator('#mapTitle')).toBeInViewport()
  await expect(page).toHaveURL(/#map$/)

  await page.goBack()
  await expect(page).toHaveURL(/#directory$/)
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await page.goForward()
  await expect(page).toHaveURL(/#map$/)
  await expect(page.locator('#mapTitle')).toBeInViewport()
  await page.reload()
  await expect(page.locator('#mapTitle')).toBeInViewport()
  await page.locator('#tools').click()
  await page.locator('#sample').click()
  await page.locator('[data-id="双峰"]').click()
  await expect(page.locator('#save')).toBeVisible()
  await expect(page).toHaveURL(/#work$/)
})

test('从月下自然滚到目录后点击文章，后退仍回到目录', async ({ page }) => {
  await page.locator('#directory').evaluate((node) => node.scrollIntoView())
  await expect(page.locator('#indexTitle')).toBeInViewport()
  await page.locator('#directory a[href="#map"]').click()
  await expect(page.locator('#mapTitle')).toBeInViewport()
  await page.goBack()
  await expect(page).toHaveURL(/#directory$/)
  await expect(page.locator('#indexTitle')).toBeInViewport()
})

test('键盘进入作品直接聚焦画布，成画后再次进入聚焦重画', async ({ page, browserName }) => {
  const works = page.locator('#works')
  if (browserName === 'chromium') {
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
    await expect(works).toBeFocused()
  } else {
    await page.locator('#menu').click()
    await works.focus()
  }
  await page.keyboard.press('Enter')
  await expect(page.locator('#paper')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#save')).toBeVisible()
  await page.locator('#brand').click()
  await expect(page.locator('#scrollCue')).toBeVisible()
  await page.locator('#scrollCue').press('Enter')
  await expect(page.locator('#again')).toBeFocused()
})

test('分享链接可直接进入章节，切换章节后仍能回到画桌', async ({ page }) => {
  for (const [id, selector] of [
    ['two-steps', '#beginning'],
    ['directory', '#indexTitle'],
    ['map', '#mapTitle'],
    ['wind', '#windCaption'],
  ]) {
    await page.goto('./#' + id)
    await expect(page.locator(selector)).toBeInViewport()
  }
  await page.goto('./#work')
  await expect(page.locator('#start')).toBeVisible()
  await page.locator('#paper').press('Enter')
  await expect(page.locator('#save')).toBeVisible()
})

async function resizeReading(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height })
  await expect(page.locator('html')).toHaveCSS('--vh', height + 'px')
}

test('在水面横竖屏切换后仍停留在最后一章', async ({ page }) => {
  await resizeReading(page, 844, 390)
  await page.goto('./#wind')
  const wind = page.locator('#wind')
  await expect(wind).toBeInViewport({ ratio: 0.99 })
  await resizeReading(page, 390, 844)
  await expect(wind).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('#windCaption')).toBeInViewport()
  await resizeReading(page, 844, 390)
  await expect(wind).toBeInViewport({ ratio: 0.99 })
})

test('窄屏切换语言后《地图之外》末段仍在视口中央', async ({ page }) => {
  await resizeReading(page, 568, 320)
  await page.goto('./#map')
  await expect(page.locator('#mapTitle')).toBeInViewport()
  await navigate(page, 'lang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const last = page.locator('#map p').last()
  await last.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const distance = () =>
    last.evaluate((node) => {
      const { top, height } = node.getBoundingClientRect()
      return Math.abs(top + height / 2 - innerHeight / 2)
    })
  await expect.poll(distance).toBeLessThanOrEqual(2)
  await navigate(page, 'lang')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect.poll(distance).toBeLessThanOrEqual(2)
})
