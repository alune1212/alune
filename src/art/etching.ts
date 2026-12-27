import { foothills, middle, type Bank } from './banks.ts'
import { type Lighting } from './daylight.ts'
import { random, smooth } from './math.ts'
import { ridge, trace, type Stroke } from './model.ts'
import { drawLine, gradient, paintBanks, palette, pigment, under } from './paint.ts'

type Context = CanvasRenderingContext2D
type BufferName = 'middle' | 'front' | 'copies'

export function context(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  return ctx
}

export function blank(document: Document, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

/** A replay can be inspected in either direction until the scene or stroke changes. */
export class Buffers {
  private layers: Partial<Record<BufferName, HTMLCanvasElement>> = {}
  steps = 0

  get(name: BufferName, target: Context, render?: (brush: Context) => void) {
    const cached = this.layers[name]
    if (cached) return cached
    const { ownerDocument, width, height } = target.canvas
    const canvas = blank(ownerDocument, width, height)
    if (render) render(context(canvas))
    this.layers[name] = canvas
    return canvas
  }

  clear() {
    for (const canvas of Object.values(this.layers)) {
      canvas.width = canvas.height = 1
    }
    this.layers = {}
    this.steps = 0
  }
}

/** Immutable normalized ridges. All outputs, at every size, use this exact geometry. */
export function buildLayers(stroke: Stroke) {
  const source = ridge(stroke.points, stroke.detail)
  return {
    source,
    copies: trace(source),
    middle: middle(source),
    front: foothills(source),
  }
}

type Geometry = ReturnType<typeof buildLayers>

function paintLayer(
  target: Context,
  width: number,
  height: number,
  air: Lighting,
  name: 'middle' | 'front',
  shapes: Bank[],
  alpha: number,
  buffers?: Buffers,
) {
  if (alpha <= 0) return
  const draw = (g: Context) => paintBanks(g, width, height, air, shapes)
  // Direct composition saves two full-resolution temporary canvases when printing.
  if (!buffers) {
    draw(target)
    return
  }
  const layer = buffers.get(name, target, draw)
  target.save()
  target.globalAlpha = alpha
  target.drawImage(layer, 0, 0)
  target.restore()
}

function etch(
  target: Context,
  w: number,
  h: number,
  air: Lighting,
  geometry: Geometry,
  count: number,
  gold: CanvasGradient,
  scale: number,
  buffers?: Buffers,
) {
  const { copies, source } = geometry
  const brush = buffers ? context(buffers.get('copies', target)) : target
  if (buffers && buffers.steps > count) {
    brush.clearRect(0, 0, w, h)
    buffers.steps = 0
  }
  const threads = pigment(brush, w, 2, air)
  const cool = pigment(brush, w, 0, air)
  brush.save()
  brush.lineJoin = 'round'
  // As the pen advances, additional contours are placed behind the previous
  // ones. A direct print paints the same stack in reverse without a buffer.
  if (buffers) brush.globalCompositeOperation = 'destination-over'
  for (let i = buffers?.steps ?? 0; i < count; i++) {
    const j = buffers ? i : count - i - 1
    const { line, depth } = copies[j]
    const gain = (0.63 + random(j + source.seed) * 0.22) * Math.pow(1 - 0.96 * depth, 0.71)
    const tone = depth < 0.315 || j % 7 === 0 ? threads : cool
    const width = (0.94 + 0.29 * random(31 * j)) * scale
    // Keep the penultimate stack so stepping back from 100 is just a blit.
    // The very last (deepest) thread goes directly under that stack.
    const finalThread = buffers && j === copies.length - 1
    const pen = finalThread ? target : brush
    if (finalThread) {
      pen.save()
      pen.lineJoin = 'round'
    }
    drawLine(pen, line, w, h)
    const stroke = (pigment: CanvasGradient, opacity: number, weight: number) => {
      pen.strokeStyle = pigment
      pen.globalAlpha = opacity
      pen.lineWidth = weight
      pen.stroke()
    }
    const glint = 0.4 * (1 - depth / 0.18)
    if (buffers && !finalThread) {
      if (glint > 0) stroke(gold, glint, 1.4 * scale)
      if (j % 2 === 0) stroke(tone, gain * 0.107, 10 * scale)
      stroke(tone, gain * 0.22, 3.6 * scale)
      stroke(tone, gain, width)
    } else {
      stroke(tone, gain, width)
      stroke(tone, gain * 0.22, 3.6 * scale)
      if (j % 2 === 0) stroke(tone, gain * 0.107, 10 * scale)
      if (glint > 0) stroke(gold, glint, 1.4 * scale)
    }
    if (finalThread) pen.restore()
  }
  brush.restore()
  if (buffers) {
    buffers.steps = Math.min(count, copies.length - 1)
    target.globalAlpha = 1
    target.drawImage(brush.canvas, 0, 0)
  }
}

export function foreground(
  g: Context,
  w: number,
  h: number,
  air: Lighting,
  geometry: Geometry,
  count: number,
  buffers?: Buffers,
) {
  paintLayer(g, w, h, air, 'middle', geometry.middle, smooth((count - 16) / 79), buffers)
  const { line } = geometry.source
  const scale = Math.max(0.67, Math.min(w / 1300, h / 745))
  const gold = gradient(g, w, 0, [
    [0, 'rgba(220,166,97,0)'],
    [0.096, palette(air, [226, 187, 133], [195, 131, 53])],
    [0.35, palette(air, [255, 216, 165], [218, 153, 67])],
    [0.56, palette(air, [255, 233, 197], [254, 191, 104])],
    [0.82, palette(air, [255, 209, 149], [186, 129, 60])],
    [1, 'rgba(226,163,96,0)'],
  ])
  const base = palette(air, [8, 19, 38], [135, 170, 207], [93, 89, 125])
  const body = gradient(g, 0, h, [
    [0.2, base],
    [0.69, base],
    [0.842, base + '00'],
  ])
  g.save()
  under(g, line, w, h, body, smooth(count / 56) * 0.85)
  if (count > 0) etch(g, w, h, air, geometry, count, gold, scale, buffers)

  // Keep the visitor's original ridge legible at every depth.
  drawLine(g, line, w, h)
  g.lineJoin = 'round'
  g.strokeStyle = gold
  for (const [opacity, width] of [
    [0.046, 24],
    [0.094, 14],
    [0.16, 7.5],
    [0.29, 4.2],
    [1, 1.9],
  ]) {
    g.lineWidth = width * scale
    g.globalAlpha = opacity
    g.stroke()
  }
  g.strokeStyle = gradient(g, w, 0, [
    [0, '#ffe6be00'],
    [0.18, '#ffe6be99'],
    [0.495, '#fff7d5'],
    [0.82, '#ffd6a690'],
    [1, '#ffe6be00'],
  ])
  g.lineWidth = scale * 1.14
  g.globalAlpha = 0.84
  g.stroke()
  g.restore()
  paintLayer(g, w, h, air, 'front', geometry.front, smooth((count - 50) / 50), buffers)
}
