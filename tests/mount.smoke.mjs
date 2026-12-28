import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { JSDOM, VirtualConsole } from 'jsdom'
import { bundle } from '../scripts/bundle.mjs'
import { key } from '../src/visit.ts'

const { html } = bundle()

// Exercise the built React tree without a network or GPU. DOM geometry,
// canvas rasterization and pointer capture are supplied by the browser suite.
async function open(t, width, height, initial = null, { reduced = true, denyStorage = false } = {}) {
  const errors = []
  const console = new VirtualConsole()
  console.on('jsdomError', (err) => errors.push(err.cause?.stack ?? err.message))
  const dom = new JSDOM(html, {
    url: 'https://alune.test/gallery/',
    pretendToBeVisual: true,
    runScripts: 'outside-only',
    virtualConsole: console,
  })
  const w = dom.window
  t.after(() => {
    w.close()
    assert.deepEqual(errors, [])
  })
  if (initial) w.localStorage.setItem(key, initial)
  w.innerWidth = width
  w.innerHeight = height

  if (denyStorage)
    Object.defineProperty(w, 'localStorage', {
      get() {
        throw new w.DOMException('Storage denied', 'SecurityError')
      },
    })
  const narrow = new w.EventTarget()
  narrow.matches = width <= 700
  w.matchMedia = (query) => (query.includes('max-width') ? narrow : { matches: reduced })

  w.scrollTo = (opt) => {
    w.scrollY = opt.top ?? 0
  }
  w.HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true
  }
  w.HTMLDialogElement.prototype.close ??= function () {
    this.open = false
  }
  w.addEventListener('error', (e) => errors.push(e.message))
  const el = w.HTMLElement.prototype
  Object.defineProperties(el, { clientWidth: { get: () => width }, clientHeight: { get: () => height } })
  el.setPointerCapture = () => {}
  el.hasPointerCapture = () => false
  const blank = () => {}
  const gradient = () => ({ addColorStop: blank })
  w.HTMLCanvasElement.prototype.getContext = function () {
    return {
      canvas: this,
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      save: blank,
      restore: blank,
      beginPath: blank,
      closePath: blank,
      lineTo: blank,
      moveTo: blank,
      stroke: blank,
      fill: blank,
      clearRect: blank,
      fillRect: blank,
      translate: blank,
      scale: blank,
      clip: blank,
      arc: blank,
      drawImage: blank,
    }
  }
  const find = (selector) => w.document.querySelector(selector)
  const frame = () => new Promise((resolve) => w.requestAnimationFrame(resolve))
  async function settle() {
    await frame()
    await frame()
    assert.deepEqual(errors, [])
  }
  async function click(selector) {
    const node = find(selector)
    assert.ok(node, 'Missing ' + selector)
    node.click()
    await settle()
  }
  function pen(type, x, y) {
    find('#paper').dispatchEvent(
      new w.PointerEvent('pointer' + type, {
        bubbles: true,
        isPrimary: true,
        button: 0,
        pointerId: 9,
        pointerType: width < 700 ? 'touch' : 'mouse',
        clientX: x * width,
        clientY: y * height,
      }),
    )
  }
  w.eval(find('script').textContent)
  await settle()
  return { find, click, settle, pen, w, narrow, record: () => w.localStorage.getItem(key) }
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(
    'mounted production app, ' + width + ' × ' + height + ': pen, sample, interrupted pen, revisit and clear',
    async (t) => {
      const { find, click, settle, pen, record, w } = await open(t, width, height)
      assert.equal(find('#title').textContent, '一线成山')
      await click('#scrollCue')
      assert.equal(find('#title').style.opacity, '1')
      await click('#start')
      pen('down', 0.2, 0.67)
      pen('move', 0.4, 0.39)
      pen('move', 0.7, 0.55)
      pen('up', 0.81, 0.64)
      await settle()
      const saved = record()
      assert.equal(JSON.parse(saved).points.length, 4)
      assert.ok(find('#save'))
      await click('#tools')
      await click('#sample')
      await click('[data-id="打圈"]')
      assert.equal(record(), saved)
      await click('#tools')
      await click('#recover')
      await click('#again')
      pen('down', 0.2, 0.5)
      pen('move', 0.6, 0.4)
      pen('cancel', 0.6, 0.4)
      await settle()
      assert.equal(record(), saved)
      assert.ok(find('#start'))
      await click('#time')
      await click('[data-time="432"]')
      assert.equal(find('#time span').textContent, '07:12')
      assert.equal(record(), saved)
      if (width < 700) await click('#menu')
      await click('#lang')
      assert.equal(find('#title').textContent, 'Mountains from a Line')
      if (width < 700) await click('#menu')
      await click('#about')
      assert.equal(find('#colophon').hidden, false)
      await click('#brand')
      assert.equal(find('#colophon').hidden, true)
      assert.equal(w.scrollY, 0)

      const revisit = await open(t, width, height, saved)
      await revisit.click('#scrollCue')
      assert.ok(revisit.find('#save'))
      await revisit.click('#tools')
      await revisit.click('#forget')
      await revisit.click('#keep')
      assert.equal(revisit.record(), saved)
      await revisit.click('#tools')
      await revisit.click('#forget')
      await revisit.click('#forgetNow')
      assert.equal(revisit.record(), null)
      assert.ok(revisit.find('#start'))
    },
  )
}

test('mobile gallery: closing the menu on rotation restores the desk and reading', async (t) => {
  const { w, narrow, find, settle, click } = await open(t, 390, 844)
  await click('#menu')
  assert.ok(find('#studio').hasAttribute('inert'))
  narrow.matches = false
  narrow.dispatchEvent(new w.Event('change'))
  await settle()
  assert.equal(find('#menu').getAttribute('aria-expanded'), 'false')
  assert.ok(!find('#studio').hasAttribute('inert'))
  assert.ok(!find('#flow').hasAttribute('inert'))
})

test('blocked storage: touch scroll stays free before arming, a stroke can still be painted', async (t) => {
  const { find, click, settle, pen } = await open(t, 390, 844, null, { denyStorage: true })
  await click('#scrollCue')
  const gesture = () => {
    pen('down', 0.2, 0.68)
    pen('move', 0.5, 0.32)
    pen('up', 0.8, 0.5)
  }
  gesture()
  await settle()
  assert.ok(find('#start'))
  await click('#start')
  gesture()
  await settle()
  assert.ok(find('#save'))
  assert.match(find('#notice').textContent, /无法记住/)
  await click('#tools')
  assert.equal(find('#forget'), null)
})

test('normal motion: pause, scrub, resume, finish, preview the day and return to the original line', async (t) => {
  const { w, find, click, settle, record } = await open(t, 1440, 900, null, { reduced: false })
  await click('#tools')
  await click('#sample')
  await click('[data-id="双峰"]')
  await click('#pause')
  const bar = find('#scrub')
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(bar, '72')
  bar.dispatchEvent(new w.Event('input', { bubbles: true }))
  await settle()
  assert.match(find('#progress').textContent, /072\s+\/\s+100/)
  await click('#pause')
  await click('#finish')
  assert.ok(find('#save'))
  await click('#tools')
  await click('#showRaw')
  await click('#toArt')
  await click('#time')
  await click('#tour')
  assert.equal(find('#time').getAttribute('data-mode'), 'tour')
  await click('#time')
  await click('#now')
  assert.equal(find('#time').getAttribute('data-mode'), 'live')
  assert.equal(record(), null)
})

test('keyboard study, interrupted drawing and changes in a second tab preserve the saved stroke contract', async (t) => {
  const saved = JSON.stringify({
    points: [
      [0.12, 0.4],
      [0.81, 0.69],
    ],
    detail: 0.28,
  })
  const { find, click, settle, pen, w, record } = await open(t, 1440, 900, saved)
  await click('#scrollCue')
  await click('#again')
  pen('down', 0.15, 0.44)
  pen('move', 0.65, 0.32)
  find('#paper').dispatchEvent(new w.PointerEvent('lostpointercapture', { pointerId: 9, bubbles: true }))
  pen('up', 0.73, 0.44)
  await settle()
  assert.equal(record(), saved)
  assert.ok(find('#start'))
  find('#paper').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await settle()
  assert.ok(find('#save'))
  assert.equal(record(), saved)
  await click('#tools')
  await click('#recover')
  w.localStorage.removeItem(key)
  w.dispatchEvent(new w.StorageEvent('storage', { key, oldValue: saved }))
  await settle()
  assert.ok(find('#start'))
  assert.equal(record(), null)
})

test('跨页通知尚未到达时，旧的清除确认和调节草稿也不能改写新笔迹', async (t) => {
  const first = JSON.stringify({ points: [[0.1, 0.7], [0.8, 0.3]], detail: 0.5 })
  const next = JSON.stringify({ points: [[0.2, 0.4], [0.6, 0.7]], detail: 0.9 })
  const { click, find, w, record } = await open(t, 1440, 900, first)
  await click('#tools')
  await click('#forget')
  // 在同一窗口改写存储不会收到 storage 事件，模拟另一页写入后通知仍在排队。
  w.localStorage.setItem(key, next)
  await click('#forgetNow')
  assert.equal(record(), next)
  await click('#tools')
  await click('#tune')
  const detail = find('#detail')
  assert.equal(detail.value, '90')
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(detail, '25')
  detail.dispatchEvent(new w.Event('input', { bubbles: true }))
  await click('[data-rate="2"]')
  assert.equal(find('#amount').textContent, '25%')
  w.localStorage.setItem(key, first)
  await click('#apply')
  assert.equal(record(), first)
})
