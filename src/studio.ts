import { animate } from 'motion/mini'
import { Painter, samples, type Point, type Stroke } from './art/index.ts'
import { Layout, clamp, element } from './layout.ts'
import { addPoint, fileName, key, readStroke, remember, type Clock } from './visit.ts'
import moonUrl from './assets/moon.webp'

type Phase = 'empty' | 'drawing' | 'making' | 'done'
export type Desk = {
  phase: Phase
  stroke: Stroke | null
  saved: Stroke | null
  sessionStroke: Stroke | null
  mine: boolean
  armed: boolean
  paused: boolean
  raw: boolean
  detail: number
  speed: number
}

const initialDesk = (): Desk => {
  const saved = readStroke()
  return {
    phase: saved ? 'done' : 'empty',
    stroke: saved,
    saved,
    sessionStroke: null,
    mine: !!saved,
    detail: saved?.detail ?? 0.55,
    speed: 1,
    armed: false,
    paused: false,
    raw: false,
  }
}

// Canvas updates stay outside React. Subscribers only receive discrete UI changes.
export class Studio {
  private state = initialDesk()
  private listeners = new Set<() => void>()
  snapshot = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  private update(patch: Partial<Desk>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }

  private painter!: Painter
  private layout!: Layout
  private light!: Clock
  private moon = new Image()
  private animation = 0
  private count = 0
  private elapsed = 0
  private origin: number | null = null
  private pointer: number | null = null
  private path: Point[] = []
  private pending = 0
  private demo: Stroke | null = null
  private fade: HTMLCanvasElement | null = null
  private error: (zh: string, en: string) => void = () => {}

  mount(clock: Clock, notify: (zh: string, en: string) => void) {
    this.error = notify
    this.layout = new Layout()
    this.painter = new Painter(this.layout)
    this.light = clock
    this.count = this.state.stroke ? 100 : 0
    this.painter.setStroke(this.state.stroke)
    this.moon.onload = () => this.painter.setMoon(this.moon)
    this.moon.onerror = () =>
      this.error('月亮暂时未能加载，请刷新重试', 'Could not load the moon. Try reloading.')
    this.moon.src = moonUrl
    if (this.moon.complete && this.moon.naturalWidth) this.painter.setMoon(this.moon)
    const abort = new AbortController()
    const { signal } = abort
    const initial = location.hash.slice(1)
    const route = () => {
      const id = location.hash.slice(1)
      if (['work', 'two-steps', 'directory', 'thought', 'map', 'wind', 'home', ''].includes(id))
        this.visit(id || 'home', true)
    }
    let resize = 0
    let scroll = 0
    const measure = () => {
      this.removeFade()
      if (!this.layout.measure()) return
      this.painter.resize(this.layout.width, this.layout.height, devicePixelRatio)
      this.drawScene()
      this.position()
    }
    const prevRestoration = history.scrollRestoration
    history.scrollRestoration = 'manual'
    window.scrollTo({ top: 0, behavior: 'instant' })
    measure()
    const start = initial ? requestAnimationFrame(route) : 0
    window.addEventListener('hashchange', route, { signal })
    window.addEventListener(
      'scroll',
      () => {
        this.removeFade()
        if (!scroll)
          scroll = requestAnimationFrame(() => {
            scroll = 0
            this.position()
          })
      },
      { signal, passive: true },
    )
    window.addEventListener(
      'resize',
      () => {
        window.clearTimeout(resize)
        resize = window.setTimeout(measure, 110)
      },
      { signal },
    )
    window.addEventListener(
      'storage',
      (e) => {
        if (e.key !== key && e.key !== null) return
        this.syncSaved()
      },
      { signal },
    )
    window.addEventListener('blur', () => this.cancelPen(), { signal })
    return () => {
      abort.abort()
      window.clearTimeout(resize)
      ;[start, this.animation, this.pending, scroll].forEach((n) => cancelAnimationFrame(n))
      this.moon.onload = this.moon.onerror = null
      this.removeFade()
      this.painter.destroy()
      history.scrollRestoration = prevRestoration
    }
  }

  private removeFade() {
    const fade = this.fade
    if (!fade) return
    this.fade = null
    fade.remove()
    fade.width = 1
  }

  // Crossfade only when the drawing desk fills the viewport. Scroll never waits for it.
  private crossfade() {
    const { position, sky, back, ink, reduced } = this.layout
    if (
      typeof ink.animate !== 'function' ||
      reduced.matches ||
      position.approach < 1 ||
      position.leaving ||
      this.state.phase !== 'done'
    )
      return
    const image = document.createElement('canvas')
    image.className = 'layer'
    image.setAttribute('aria-hidden', 'true')
    image.width = back.width
    image.height = back.height
    const g = image.getContext('2d')
    if (!g) return
    g.drawImage(sky, 0, back.height - sky.height)
    g.drawImage(back, 0, 0)
    g.drawImage(ink, 0, 0)
    ink.after(image)
    this.fade = image
    void animate(image, { opacity: [1, 0] }, { duration: 1.25, ease: 'easeInOut' }).then(() => {
      if (image === this.fade) this.removeFade()
    })
  }

  relight(clock: Clock) {
    if (this.light === clock) return
    this.removeFade()
    if (clock.mode === 'tour') this.crossfade()
    this.light = clock
    this.drawScene()
  }

  private drawScene() {
    const { minutes, calendarDay, frame } = this.light
    this.painter.scene(minutes, calendarDay, frame === null ? null : frame ? 1 : 0)
    if (this.pointer !== null) this.painter.drawLive(this.path)
    else this.painter.paint(this.demo ? 100 : this.count, 1, this.state.raw)
  }

  private position() {
    const { phase, armed, raw } = this.state
    const p = this.layout.update(phase === 'empty', phase === 'drawing')
    if (phase === 'making' && p.leaving > 0.25) this.finish()
    if (!p.atDesk && armed && this.pointer === null) this.update({ armed: false })
    if (raw && !p.atDesk) this.raw(false)
    if (phase === 'empty' && p.leaving > 0 && p.leaving < 0.92 && !this.demo) {
      this.demo = { points: samples('双峰'), detail: 0.55 }
      this.painter.setStroke(this.demo)
      this.painter.paint(100)
    }
  }

  visit(id: string, instant = false) {
    this.disarm()
    this.layout.go(id, instant)
    this.position()
  }

  prepareTour() {
    if (this.layout.position.leaving > 0.1) return
    this.visit('work', true)
    if (!this.state.stroke) this.load({ points: samples('双峰'), detail: 0.55 }, false, false)
    else if (this.state.raw) this.raw(false)
  }

  private load(stroke: Stroke | null, mine: boolean, replay: boolean) {
    this.removeFade()
    cancelAnimationFrame(this.animation)
    this.count = replay || !stroke ? 0 : 100
    this.elapsed = 0
    this.origin = null
    this.demo = null
    this.update({
      phase: !stroke ? 'empty' : replay ? 'making' : 'done',
      mine,
      stroke,
      raw: false,
      armed: false,
      paused: false,
      detail: stroke?.detail ?? this.state.detail,
    })
    this.painter.setStroke(stroke)
    this.painter.paint(this.count, replay ? 0 : 1)
    this.position()
    if (replay) {
      if (this.layout.reduced.matches) this.finish()
      else this.animation = requestAnimationFrame(this.frame)
    }
  }

  // 操作可能早于其他标签页的 storage 事件到达，写入前也要核对原笔。
  private syncSaved() {
    const saved = readStroke()
    if (JSON.stringify(saved) === JSON.stringify(this.state.saved)) return
    if (this.state.mine && !this.state.sessionStroke && this.pointer === null)
      this.load(saved, Boolean(saved), false)
    this.update({ saved })
  }

  private commit(stroke: Stroke) {
    if (remember(stroke)) this.update({ saved: stroke, sessionStroke: null })
    else {
      this.update({ sessionStroke: stroke })
      this.error('浏览器无法记住笔迹，可保存成画', 'Storage unavailable. You can still save a print.')
    }
  }

  sample(id: string) {
    this.visit('work', true)
    this.load({ points: samples(id), detail: this.state.detail }, false, true)
  }

  again() {
    this.visit('work', true)
    this.load(null, false, false)
    this.arm()
  }

  recover() {
    this.syncSaved()
    const saved = this.state.sessionStroke ?? this.state.saved
    if (!saved) return
    this.visit('work', true)
    this.load(saved, true, false)
  }

  forget(expected: Stroke | null) {
    this.syncSaved()
    if (!expected || this.state.saved !== expected) return
    if (!remember(null)) {
      this.error('请确认浏览器允许清除笔迹', 'Could not clear the saved stroke.')
      return
    }
    this.update({ saved: null })
    if (this.state.mine && !this.state.sessionStroke) {
      this.update({ detail: 0.55 })
      this.load(null, false, false)
    }
  }

  tune(detail: number, speed: number, expected: Stroke | null) {
    this.syncSaved()
    const { stroke, mine } = this.state
    if (stroke !== expected) return
    this.update({ detail, speed })
    if (!stroke || detail === stroke.detail) return
    const next = { ...stroke, detail }
    if (mine) this.commit(next)
    this.visit('work', true)
    this.load(next, mine, true)
  }

  replay() {
    const { stroke, mine } = this.state
    if (!stroke) return
    this.visit('work', true)
    this.load(stroke, mine, true)
  }

  raw(show: boolean) {
    if (!this.state.stroke) return
    if (show) this.visit('work', true)
    this.update({ raw: show })
    this.painter.paint(100, 1, show)
  }

  private progress() {
    const bar = element<HTMLInputElement>('scrub')
    bar.value = String(this.count)
    element('progress').textContent = String(this.count).padStart(3, '0') + '  /  100'
  }

  private frame = (now: number) => {
    if (this.state.phase !== 'making' || this.state.paused) return
    this.origin ??= now - this.elapsed / this.state.speed
    this.elapsed = (now - this.origin) * this.state.speed
    if (this.elapsed >= 3150 || this.layout.reduced.matches) return this.finish()
    const count = Math.max(0, Math.floor((this.elapsed - 650) / 25))
    if (!count || count !== this.count) {
      this.count = count
      this.progress()
      this.painter.paint(count, clamp((this.elapsed - 230) / 400))
    }
    this.animation = requestAnimationFrame(this.frame)
  }

  finish() {
    if (this.state.phase !== 'making') return
    cancelAnimationFrame(this.animation)
    this.count = 100
    this.update({ phase: 'done', paused: false })
    this.painter.finishReplay()
  }

  pause(paused: boolean) {
    if (this.state.phase !== 'making' || this.state.paused === paused) return
    cancelAnimationFrame(this.animation)
    if (!paused && this.count === 100) return this.finish()
    this.update({ paused })
    this.origin = null
    if (!paused) this.animation = requestAnimationFrame(this.frame)
  }

  seek(count: number) {
    this.pause(true)
    this.count = count
    this.elapsed = 650 + count * 25
    this.painter.paint(count)
    this.progress()
  }

  arm() {
    if (this.state.armed) return this.disarm()
    if (this.layout.position.lift !== 0) this.visit('work', true)
    this.update({ armed: true })
    this.error('按住画面拖动，松开后临摹', 'Draw a line, then release')
  }

  disarm() {
    this.cancelPen()
    if (this.state.armed) this.update({ armed: false })
    this.removeFade()
    this.finish()
  }

  private point(e: PointerEvent) {
    const { width: w, height: h } = this.layout
    addPoint(this.path, [clamp(e.clientX / w), clamp(e.clientY / h)], w, h)
  }

  startPen(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || this.pointer !== null || this.state.phase !== 'empty') return
    if (!this.layout.position.atDesk || (e.pointerType === 'touch' && !this.state.armed)) return
    e.preventDefault()
    // Settle the moving layers before sampling pointer coordinates in viewport space.
    if (this.layout.position.lift !== 0) this.visit('work', true)
    this.layout.paper.setPointerCapture(e.pointerId)
    this.pointer = e.pointerId
    this.path = []
    this.point(e)
    this.update({ phase: 'drawing', armed: false })
    this.position()
    this.painter.drawLive(this.path)
  }

  movePen(e: PointerEvent) {
    if (this.pointer !== e.pointerId) return
    for (const sample of e.getCoalescedEvents?.() ?? []) this.point(sample)
    this.point(e)
    if (!this.pending)
      this.pending = requestAnimationFrame(() => {
        this.pending = 0
        if (this.pointer !== null) this.painter.drawLive(this.path)
      })
  }

  endPen(e: PointerEvent) {
    if (this.pointer !== e.pointerId) return
    this.point(e)
    const points = this.path
    this.pointer = null
    this.path = []
    // A tap, OS interruption or loss of capture must not replace yesterday's drawing.
    if (points.length < 2) {
      this.load(null, false, false)
      this.arm()
      return
    }
    const stroke = { points, detail: this.state.detail }
    this.commit(stroke)
    this.load(stroke, true, true)
  }

  cancelPen(id?: number) {
    if (this.pointer === null || (id !== undefined && id !== this.pointer)) return
    const active = this.pointer
    this.pointer = null
    this.path = []
    if (this.layout.paper.hasPointerCapture(active)) this.layout.paper.releasePointerCapture(active)
    this.load(null, false, false)
  }

  exportArt = (vertical: boolean, large: boolean) => this.painter.exportArt(vertical, large)

  async download(vertical: boolean) {
    const stroke = this.state.stroke
    const name = fileName(this.light, vertical)
    if (vertical && !this.moon.naturalWidth) await this.moon.decode()
    if (!stroke || stroke !== this.state.stroke) throw Error('导出期间画作已变化')
    const picture = this.exportArt(vertical, true)
    const file = await new Promise<Blob | null>((resolve) => picture.toBlob(resolve, 'image/png'))
    picture.width = picture.height = 1
    if (!file) throw Error('PNG encoding failed')
    const anchor = document.createElement('a')
    anchor.href = URL.createObjectURL(file)
    anchor.download = name
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(anchor.href), 60000)
  }
}
