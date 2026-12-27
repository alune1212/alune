import { N, limit, smooth } from './math.ts'
import { color, rgb, type Lighting } from './daylight.ts'
import type { Point } from './model.ts'
import type { Bank } from './banks.ts'

type Context = CanvasRenderingContext2D

export function palette(air: Lighting, base: number[], bright: number[], warm?: number[]) {
  const c = color(base, bright, air.brightness)
  return rgb(warm ? color(c, warm, air.rose) : c)
}

export function gradient(g: Context, w: number, h: number, items: [number, string][]) {
  const gr = g.createLinearGradient(0, 0, w, h)
  for (const [pos, c] of items) gr.addColorStop(pos, c)
  return gr
}

export function skyPaint(g: Context, w: number, h: number, air: Lighting, headroom = 0) {
  const { zenith, horizon, foot, side } = air
  g.save()
  g.translate(0, headroom)
  const gr = gradient(g, 0, h, [
    [0, rgb(zenith)],
    [0.405, rgb(horizon)],
    [0.69, rgb(color(horizon, foot, 0.58))],
    [0.95, rgb(foot)],
  ])
  g.fillStyle = gr
  g.fillRect(0, -headroom, w, h + headroom)
  // The two edges catch the light at different times of day.
  if (Math.abs(side) > 0.002) {
    g.save()
    g.translate(w * (0.5 + 0.49 * side), h * 0.414)
    g.scale(w, h * 0.58)
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 0.6)
    glow.addColorStop(0, side > 0 ? '#ffdaad' : '#fff2c9')
    glow.addColorStop(0.26, side > 0 ? '#ffb29b82' : '#ffd9ba8a')
    glow.addColorStop(1, '#ffe8ed00')
    g.globalAlpha = Math.abs(side) * (0.92 - 0.38 * air.blue)
    g.fillStyle = glow
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  g.restore()
}

// The unlabelled moon from the approved artwork. Only a change of framing.
// Under daylight the same lunar geography borrows its blue from the sky.
export function lunar(g: Context, d: number, air: Lighting, moonImage: HTMLImageElement) {
  const cx = d / 2,
    cy = d / 2
  const { brightness: light, rose: twilight } = air
  if (!moonImage.naturalWidth) return
  g.save()
  g.beginPath()
  g.arc(cx, cy, d * 0.498, 0, Math.PI * 2)
  g.clip()
  g.globalAlpha = air.disk
  // The 1672 × 941 reference includes the gallery UI. Crop the lunar disk only.
  const sx = moonImage.naturalWidth / 1672,
    sy = moonImage.naturalHeight / 941
  g.drawImage(moonImage, 685 * sx, 278 * sy, 296 * sx, 297 * sy, 0, 0, d, d)
  if (light > 0) {
    g.globalCompositeOperation = 'source-atop'
    g.globalAlpha = 0.74 * light
    g.fillStyle = twilight > 0.32 ? '#ffe6cc' : '#dde7ee'
    g.fillRect(cx - d / 2, cy - d / 2, d, d)
  }
  g.restore()
  if (light > 0.05) {
    g.save()
    g.globalCompositeOperation = 'destination-in'
    const mask = gradient(g, d, -d * 0.4, [
      [0.05, 'rgba(0,0,0,' + (1 - light) + ')'],
      [0.6, '#000'],
    ])
    g.fillStyle = mask
    g.fillRect(0, 0, d, d)
    g.restore()
  }
}

export function drawLine(g: Context, a: Float64Array | Float32Array, w: number, h: number) {
  g.beginPath()
  g.moveTo(0, a[0] * h)
  for (let i = 1; i <= N; i++) g.lineTo((i * w) / N, a[i] * h)
}

export function under(
  g: Context,
  a: Float64Array,
  w: number,
  h: number,
  fill: CanvasGradient,
  opacity: number,
) {
  drawLine(g, a, w, h)
  g.lineTo(w, h)
  g.lineTo(0, h)
  g.closePath()
  g.globalAlpha = opacity
  g.fillStyle = fill
  g.fill()
}

export function rawPath(
  g: Context,
  p: Point[],
  w: number,
  h: number,
  stroke: string,
  width: number,
  opacity = 1,
) {
  if (!p || !p.length) return
  g.save()
  g.globalAlpha = opacity
  g.lineWidth = width
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = stroke
  g.beginPath()
  g.moveTo(p[0][0] * w, p[0][1] * h)
  for (const q of p) g.lineTo(q[0] * w, q[1] * h)
  if (p.length === 1) g.lineTo(p[0][0] * w + 0.1, p[0][1] * h)
  g.stroke()
  g.restore()
}

export function pigment(g: Context, w: number, id: number, air: Lighting) {
  const { brightness: light, rose: twilight, moonlight } = air
  const warm = id === 1
  const stops: [number, number[], number[]][] = warm
    ? [
        [0, [33, 69, 110], [68, 106, 150]],
        [0.1, [129, 165, 196], [49, 100, 154]],
        [0.23, [255, 207, 144], [208, 155, 90]],
        [0.38, [159, 192, 209], [70, 117, 155]],
        [0.52, [145, 194, 230], [26, 91, 139]],
        [0.64, [187, 204, 219], [52, 106, 146]],
        [0.742, [255, 182, 141], [195, 116, 84]],
        [0.836, [174, 152, 186], [118, 111, 147]],
        [1, [43, 68, 117], [54, 105, 155]],
      ]
    : id === 2
      ? [
          [0, [56, 89, 142], [39, 83, 144]],
          [0.24, [232, 239, 234], [92, 131, 168]],
          [0.51, [240, 218, 186], [43, 99, 160]],
          [0.73, [229, 212, 223], [65, 112, 147]],
          [1, [83, 100, 151], [45, 92, 140]],
        ]
      : [
          [0, [55, 89, 131], [57, 96, 134]],
          [0.2, [132, 171, 206], [37, 95, 155]],
          [0.475, [185, 214, 229], [43, 100, 145]],
          [0.73, [151, 173, 210], [70, 120, 169]],
          [1, [61, 97, 144], [40, 82, 140]],
        ]
  return gradient(
    g,
    w,
    0,
    stops.map(([p, b, d]) => {
      let c = color(b, d, light)
      const peak = warm && (p === 0.23 || p === 0.742)
      if (peak) {
        const east = p < 0.5
        c = color(c, [231, 241, 251], (east ? 0.17 : 1) * moonlight)
        const rim = east ? -air.side : air.side
        c = color(c, [255, 221, 170], limit(rim) * 0.9)
        c = color(c, [235, 246, 255], smooth((light - 0.92) / 0.08))
      }
      c = color(
        c,
        peak ? [252, 192, 163] : [100 + 68 * p, 81 + 60 * p, 122 + 45 * p],
        twilight * (peak ? 0.6 : 0.77),
      )
      c = color(c, peak ? [245, 216, 245] : [117, 165, 254], air.blue * 0.71)
      if (!peak && id === 2) c = color(c, [247, 236, 218], twilight * 0.61)
      if (!peak && id === 0) c = color(c, [53, 81, 145], air.blue * 0.38)
      if (!peak && id === 1) c = color(c, [228, 237, 249], 0.45 * light)
      if (peak && p > 0.5) c = color(c, [225, 231, 238], limit(-air.side) * 0.96)
      c = color(c, peak ? [134, 159, 185] : [57, 94, 141], air.depth * 0.73)
      return [p, rgb(c)]
    }),
  )
}

// Etch a translucent bank from a silhouette. The contour field varies slowly in depth.
function bank(g: Context, w: number, h: number, air: Lighting, shape: Bank, mask: Context) {
  const { high, top, base, kind, intensity, opacity, contours, wash } = shape
  const { brightness: light, rose: twilight, moonlight } = air
  const scale = Math.max(0.65, Math.min(w / 1400, h / 780))
  const bright = pigment(g, w, kind, air)

  const leftGlint = color(
    [255, 212, 158],
    [244, 250, 255],
    limit(light + air.depth + air.blue - 1.1 * limit(-air.side)),
  )
  const rightGlint = color([255, 183, 146], [207, 231, 255], limit(moonlight + light - twilight + air.depth))
  const glow = high
    ? gradient(g, w, 0, [
        [0, '#3c628200'],
        [0.134, '#6d8ba64d'],
        [0.222, rgb(leftGlint)],
        [0.246, '#ffcd8b91'],
        [0.314, '#cbd6e425'],
        [0.47, '#9eccdf4a'],
        [0.62, '#abcfe9a8'],
        [0.728, rgb(rightGlint)],
        [0.752, '#eea69533'],
        [0.96, '#786c9e0d'],
        [1, '#755d7400'],
      ])
    : bright
  g.save()
  g.lineJoin = 'round'
  g.lineCap = 'round'
  // Soft ink body, with a 100% transparent lower edge.
  const fog = (n: number[], d: number[], r: number[]) =>
    rgb(color(color(color(n, d, light), r, twilight), [17, 45, 129], air.blue * 0.66))
  const body = gradient(g, 0, h, [
    [0, fog([2, 13, 33], [145, 184, 220], [76, 72, 108])],
    [Math.max(0.02, base - 0.13), fog([4, 17, 34], [157, 189, 216], [129, 116, 143])],
    [base, fog([4, 17, 34], [220, 235, 246], [141, 122, 154]) + '00'],
  ])
  under(g, top, w, h, body, opacity)
  g.globalAlpha = 1
  // Accumulate the wash in a tight strip, then apply the silhouette once.
  // Away from the high summit every wash and strand uses the same opaque
  // horizontal gradient, so coverage can be drawn in solid ink and tinted once.
  const y = Math.floor(shape.min * h - h * 0.025 - 3 * scale) - 1
  const height = Math.ceil(shape.max * h + h * 0.025 + 3 * scale) + 1 - y
  mask.clearRect(0, 0, w, height)
  mask.save()
  mask.translate(0, -y)
  mask.lineCap = mask.lineJoin = 'round'
  // A wash gathers on one side of the high ridges and thins into the valley.
  const litho = kind === 3 ? 0.02 : high ? 0.116 : kind === 1 ? 0.092 : 0.047
  const strengthScale = intensity * (1 - 0.03 * light - 0.62 * air.depth)

  mask.strokeStyle = high ? glow : '#000'
  for (let j = 0; j < wash.length; j++) {
    drawLine(mask, wash[j], w, h)
    mask.globalAlpha = strengthScale * litho * Math.pow(1 - j / wash.length, 1.45)
    mask.lineWidth = h * (high ? 0.031 : 0.024)
    mask.stroke()
    if (j > 2 && j % 3 === 0) {
      mask.globalAlpha *= 0.45
      mask.lineWidth = h * 0.05
      mask.stroke()
    }
  }
  mask.globalAlpha = 1
  mask.globalCompositeOperation = 'destination-in'
  drawLine(mask, top, w, h)
  mask.lineTo(w, h)
  mask.lineTo(0, h)
  mask.closePath()
  mask.fill()
  mask.globalCompositeOperation = 'source-over'
  if (high) mask.strokeStyle = bright
  for (let k = contours.length - 1; k > 0; k--) {
    const strand = contours[k]
    const strength = strand.gain * (1 - 0.4 * air.depth)
    if (strength <= 0) continue
    drawLine(mask, strand.line, w, h)
    mask.globalAlpha = strength
    mask.lineWidth = scale * strand.width
    mask.stroke()
    if (strand.glow) {
      mask.globalAlpha = strength * 0.31
      mask.lineWidth = scale * 3.4
      mask.stroke()
    }
  }
  if (!high) {
    mask.globalAlpha = 1
    mask.globalCompositeOperation = 'source-in'
    mask.fillStyle = bright
    mask.fillRect(0, y, w, height)
  }
  mask.restore()
  g.drawImage(mask.canvas, 0, 0, w, height, 0, y, w, height)
  g.strokeStyle = bright
  const strand = contours[0]
  drawLine(g, strand.line, w, h)
  g.globalAlpha = limit(intensity * 0.76)
  g.lineWidth = scale * strand.width
  g.stroke()
  if (light > 0.015 || twilight > 0.02 || air.blue > 0.01) {
    g.save()
    g.strokeStyle = palette(air, [181, 211, 244], [255, 248, 227], [255, 211, 171])
    const rim = (light + 0.74 * twilight + 0.53 * air.blue) * intensity
    for (const [width, strength] of [
      [17, 0.036],
      [8, 0.068],
      [3, 0.15],
      [1, 0.4],
    ]) {
      g.lineWidth = width * scale
      g.globalAlpha = limit(strength * rim * (high ? 1.4 : kind === 3 ? 0.59 : 1))
      g.stroke()
    }
    g.restore()
  }
  if (strand.glow) {
    g.globalAlpha = limit(intensity * 0.15)
    g.lineWidth = scale * 5.7
    g.stroke()
  }
  g.restore()
}

export function paintBanks(g: Context, w: number, h: number, air: Lighting, shapes: Bank[]) {
  const strip = g.canvas.ownerDocument.createElement('canvas')
  strip.width = w
  const scale = Math.max(0.65, Math.min(w / 1400, h / 780))
  strip.height = Math.ceil(h * (Math.max(...shapes.map((s) => s.max - s.min)) + 0.05) + 6 * scale) + 4
  const mask = strip.getContext('2d')
  if (!mask) throw new Error('2D canvas unavailable')
  for (const shape of shapes) bank(g, w, h, air, shape, mask)
  strip.width = strip.height = 1
}
