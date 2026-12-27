import { distant } from './banks.ts'
import { lighting } from './daylight.ts'
import { blank, Buffers, buildLayers, context, foreground } from './etching.ts'
import { limit } from './math.ts'
import type { Point, Stroke } from './model.ts'
import { drawLine, lunar, paintBanks, rawPath, skyPaint } from './paint.ts'

type Layers = {
  sky: HTMLCanvasElement
  moon: HTMLCanvasElement
  back: HTMLCanvasElement
  ink: HTMLCanvasElement
}

function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  if (canvas.width !== width) canvas.width = width
  if (canvas.height !== height) canvas.height = height
}

function clear(canvas: HTMLCanvasElement) {
  const g = context(canvas)
  g.clearRect(0, 0, canvas.width, canvas.height)
  return g
}

/**
 * The application positions four independent layers. Scrolling them never
 * requires a redraw. The only inputs to the terrain are the stroke and detail.
 */
export class Painter {
  private layers: Layers
  private readonly range = distant()
  private readonly buffers = new Buffers()
  private moonImage: HTMLImageElement | null = null
  private air = lighting(0, 0)
  private sceneKey = ''
  private ratio = 1
  private stroke: Stroke | null = null
  private geometry: ReturnType<typeof buildLayers> | null = null
  private lastPaint = ''
  private disposed = false

  constructor({ sky, moon, back, ink }: Layers) {
    this.layers = { sky, moon, back, ink }
  }

  resize(width: number, height: number, dpr: number) {
    if (this.disposed || !(width > 0 && height > 0)) return
    // Cap the backing stores independently of CSS size. The sky extends 32%
    // above the scene to accommodate the transition from the moon.
    this.ratio = Math.min(
      limit(dpr || 1, 1, 2),
      Math.sqrt(3_500_000 / (width * height)),
      4096 / width,
      4096 / (height * 1.32),
    )
    const w = Math.max(1, Math.round(width * this.ratio))
    const h = Math.max(1, Math.round(height * this.ratio))
    const diameter = Math.max(1, Math.round(Math.min(w, h) * (height > width * 1.2 ? 0.365 : 0.318)))
    const { sky, moon, back, ink } = this.layers
    sky.style.height = height * 1.32 + 'px'
    moon.style.width = moon.style.height = diameter / this.ratio + 'px'
    if (this.sceneKey && w === ink.width && h === ink.height && diameter === moon.width) return
    resizeCanvas(sky, w, h + Math.round(h * 0.32))
    resizeCanvas(moon, diameter, diameter)
    resizeCanvas(back, w, h)
    resizeCanvas(ink, w, h)
    this.sceneKey = ''
    this.invalidateInk()
  }

  setMoon(image: HTMLImageElement) {
    if (this.disposed) return
    this.moonImage = image
    this.drawMoon()
  }

  private drawMoon() {
    const { moon } = this.layers
    const g = clear(moon)
    if (this.moonImage) lunar(g, moon.width, this.air, this.moonImage)
  }

  scene(minutes: number, calendarDay: number, previewNight?: 0 | 1 | null) {
    const key = [minutes, calendarDay, previewNight].join('/')
    if (this.disposed || this.sceneKey === key) return
    const { sky, back } = this.layers
    const { width, height } = back
    this.air = lighting(minutes, calendarDay, previewNight)
    skyPaint(context(sky), width, height, this.air, sky.height - height)
    this.drawMoon()
    paintBanks(clear(back), width, height, this.air, this.range)
    this.sceneKey = key
    this.invalidateInk()
  }

  private invalidateInk() {
    this.lastPaint = ''
    this.buffers.clear()
  }

  setStroke(stroke: Stroke | null) {
    if (this.disposed) return
    const next = stroke?.points.length ? stroke : null
    if (this.stroke?.points === next?.points && this.stroke?.detail === next?.detail) return
    this.invalidateInk()
    this.stroke = next
    this.geometry = next && buildLayers(next)
  }

  paint(count: number, morph = 1, raw = false) {
    if (this.disposed) return
    const n = limit(Math.floor(count || 0), 0, 100)
    const phase = limit(morph)
    const key = [n, phase, raw].join('/')
    if (key === this.lastPaint) return
    this.lastPaint = key
    const { ink } = this.layers
    const { width: w, height: h } = ink
    const g = clear(ink)
    if (!this.stroke || !this.geometry) return
    const day = this.air.brightness > 0.41
    if (raw) {
      g.fillStyle = day ? '#eef3f5a8' : '#020b1fac'
      g.fillRect(0, 0, w, h)
      rawPath(g, this.stroke.points, w, h, day ? '#7b440d' : '#ffdfaa', 1.75 * this.ratio)
    } else if (phase < 1) {
      rawPath(g, this.stroke.points, w, h, day ? '#924d20' : '#ffdfa6', 1.5 * this.ratio, 1 - phase)
      if (phase > 0) {
        g.save()
        drawLine(g, this.geometry.source.line, w, h)
        g.globalAlpha = phase
        g.lineWidth = 1.5 * this.ratio
        g.strokeStyle = day ? '#bf7326' : '#ffdda2'
        g.stroke()
        g.restore()
      }
    } else {
      const replay = n < 100 || this.buffers.steps > 0
      foreground(g, w, h, this.air, this.geometry, n, replay ? this.buffers : undefined)
    }
  }

  finishReplay() {
    this.paint(100)
    // The finished picture is on the ink canvas. Drop the scrub buffers until replay.
    this.buffers.clear()
  }

  drawLive(points: Point[]) {
    if (this.disposed) return
    this.lastPaint = ''
    const { ink } = this.layers
    const { width, height } = ink
    const g = clear(ink)
    const tip = points.at(-1)
    if (!tip) return
    const color = this.air.brightness > 0.41 ? '#864516' : '#ffdaa2'
    rawPath(g, points, width, height, color, this.ratio * 1.6)
    g.fillStyle = color
    g.beginPath()
    g.arc(tip[0] * width, tip[1] * height, this.ratio * 3.1, 0, Math.PI * 2)
    g.fill()
  }

  exportArt(vertical: boolean, large: boolean): HTMLCanvasElement {
    if (this.disposed || !this.geometry) throw new Error('A stroke is required for export')
    const w = vertical ? (large ? 1440 : 160) : large ? 3200 : 320
    const h = vertical ? (large ? 3120 : 346) : large ? 1800 : 180
    const out = blank(this.layers.sky.ownerDocument, w, h)
    const g = context(out)
    skyPaint(g, w, h, this.air)
    if (vertical && this.moonImage) {
      const d = Math.round(w * 0.29)
      const disk = blank(out.ownerDocument, d, d)
      lunar(context(disk), d, this.air, this.moonImage)
      g.drawImage(disk, (w - d) / 2, h * 0.321 - d / 2)
      disk.width = disk.height = 1
    }
    const terrainHeight = Math.round(h * (vertical ? 0.63 : 1.23))
    g.save()
    g.translate(0, h * (vertical ? 0.368 : -0.19))
    paintBanks(g, w, terrainHeight, this.air, this.range)
    foreground(g, w, terrainHeight, this.air, this.geometry, 100)
    g.restore()
    return out
  }

  destroy() {
    if (this.disposed) return
    this.disposed = true
    this.moonImage = null
    this.stroke = this.geometry = null
    this.range.length = 0
    this.invalidateInk()
    for (const canvas of Object.values(this.layers)) resizeCanvas(canvas, 1, 1)
  }
}
