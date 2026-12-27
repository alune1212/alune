import { N, at, bell, limit, mix, noise, random, row, smooth, soften, terrain } from './math.ts'

export type Point = [number, number]
export type Stroke = { points: Point[]; detail: number }
export type Ridge = { line: Float64Array; seed: number; chaos: number }
export type Contour = { line: Float64Array; upper: boolean; depth: number }

export function samples(id: string): Point[] {
  let p: Point[] = []
  const append = (x: number, y: number) => p.push([x, y])
  if (id === '乱涂') {
    let start: Point = [0.15, 0.65]
    p.push(start)
    for (let k = 0; k < 30; k++) {
      const x = 0.49 + 0.39 * random(169 + k * 19),
        y = 0.52 + 0.27 * random(442 + k)
      const bend = 0.12 * random(k * 719 + 17)
      for (let j = 1; j <= 30; j++)
        append(
          mix(start[0], x, j / 30) + bend * Math.sin((j / 30) * Math.PI),
          mix(start[1], y, j / 30) + 0.065 * Math.sin((j / 30) * Math.PI),
        )
      start = [x, y]
    }
  } else if (id === '尖刺') {
    for (let i = 0; i < 33; i++)
      append(0.08 + i * 0.026, i % 2 ? 0.38 + random(i + 28) * 0.18 : 0.71 + random(85 + i) * 0.1)
  } else if (id === '竖线') {
    p = [
      [0.39, 0.73],
      [0.392, 0.28],
      [0.393, 0.56],
    ]
  } else if (id === '短划') {
    p = [
      [0.63, 0.58],
      [0.66, 0.535],
      [0.675, 0.55],
    ]
  } else {
    for (let i = 0; i <= 400; i++) {
      const t = i / 400,
        a = 10 * Math.PI * t
      if (id === '打圈')
        append(0.16 + 0.67 * t - 0.116 * Math.sin(a), 0.57 + 0.15 * Math.cos(a) + 0.06 * Math.sin(9 * t))
      else
        append(
          0.09 + 0.8 * t,
          0.71 -
            0.033 * bell(t, 0.09, 0.08) -
            0.115 * bell(t, 0.54, 0.217) -
            0.079 * bell(t, 0.496, 0.046) -
            0.054 * bell(t, 0.598, 0.04) -
            0.018 * bell(t, 0.76, 0.14),
        )
    }
  }
  return p
}

// Regulate sampling density by arc length, so a slow pen doesn't outweigh a fast pass.
function resample(p: Point[], n: number): Point[] {
  const d = [0]
  for (let i = 1; i < p.length; i++)
    d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  const total = d[d.length - 1]
  let j = 1
  if (total < 0.0001) return [p[0]]
  return Array.from({ length: n }, (_, i) => {
    const v = (total * i) / (n - 1)
    while (j < d.length - 1 && d[j] < v) j++
    const k = limit((v - d[j - 1]) / (d[j] - d[j - 1] || 1))
    return [mix(p[j - 1][0], p[j][0], k), mix(p[j - 1][1], p[j][1], k)]
  })
}

// Interpolate skipped columns, then give more weight to the upper part of
// the stroke in each column. A scribble retains a recognizable silhouette.
function upperEnvelope(p: Point[]): Float64Array {
  const bins = Array.from({ length: N + 1 }, (): number[] => [])
  for (let j = 0; j < p.length; j++) {
    const i = Math.round(limit(p[j][0]) * N)
    bins[i].push(p[j][1])
    if (j > 0) {
      const px = p[j - 1][0],
        py = p[j - 1][1],
        i0 = Math.round(limit(px) * N),
        d = i >= i0 ? 1 : -1
      for (let b = i0 + d; d * (i - b) > 0; b += d) bins[b].push(mix(py, p[j][1], (b - i0) / (i - i0)))
    }
  }
  // A soft upper silhouette: trim outliers on repeated x crossings.
  const line = new Float64Array(N + 1)
  let last = -1
  for (let i = 0; i <= N; i++) {
    const a = bins[i]
    if (!a.length) continue
    a.sort((a, b) => a - b)
    let q = 0,
      w = 0
    for (let j = 0; j < a.length; j++) {
      const weight = bell((j + 0.5) / a.length, 0.28, 0.235)
      q += a[j] * weight
      w += weight
    }
    line[i] = q / w
    if (last < 0) line.fill(line[i], 0, i)
    else for (let j = last + 1; j < i; j++) line[j] = mix(line[last], line[i], (j - last) / (i - last))
    last = i
  }
  line.fill(line[last], last + 1)
  return line
}

export function ridge(points: Point[], detail = 0.55): Ridge {
  if (!points.length) throw new RangeError('A ridge requires at least one point')
  const p = resample(points, 1800)
  let left = 1,
    right = 0,
    top = 1,
    bottom = 0,
    travelX = 0,
    travelY = 0,
    seed = 7741
  for (let j = 0; j < p.length; j++) {
    const [x, y] = p[j]
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
    if (j) {
      travelX += Math.abs(x - p[j - 1][0])
      travelY += Math.abs(y - p[j - 1][1])
    }
    if (!(j % 90)) seed = (Math.imul(seed, 31) + Math.round(x * 113 + y * 149)) | 0
  }
  const span = right - left,
    height = bottom - top,
    center = (left + right) * 0.5
  const back = limit((travelX / (span + 0.003) - 1) * 0.3),
    jitter = limit((travelY / (span + 0.15) - 1.5) * 0.22)
  const chaos = limit(back * 0.76 + jitter * 0.66)
  const line = upperEnvelope(p)
  const d = limit(detail),
    blurRadius = 2 + (1 - d) * 10 + chaos * (6 + 12 * (1 - d))
  const base = soften(line, blurRadius),
    wide = soften(base, 32)
  let ymax = -Infinity,
    ymin = Infinity
  for (let i = 0; i <= N; i++) {
    ymin = Math.min(ymin, base[i])
    ymax = Math.max(ymax, base[i])
  }
  const amp = ymax - ymin,
    range = Math.min(0.205, 0.125 * Math.sqrt(amp / 0.13) + amp * 0.17)
  const shortness = limit((0.17 - span) / 0.16),
    stretch = limit(center * 0.93 + 0.035, 0.065, 0.935)
  const origin = 0.63 + 0.07 * Math.tanh(((ymin + ymax) * 0.5 - 0.58) * 4)
  const output = row((x, i) => {
    const edge = smooth(Math.min(x, 1 - x) / 0.155)
    const shoulder = (1 - smooth(Math.max(left - x, x - right) / 0.135)) * edge
    const small = 0.087 * bell(x, stretch, 0.094 + span * 0.17) + 0.05 * bell(x, stretch + 0.13, 0.16)
    const y = (mix(base[i], wide[i], 0.19 * chaos * (1 - d)) - ymin) / Math.max(0.012, amp)
    const flat = 0.029 * bell(x, center, 0.21) * limit(1 - amp / 0.085)
    const body = origin + (y - 0.5) * range - flat
    const single = 0.704 - (small * (0.8 + 0.4 * limit(height * 2)) + 0.02 * terrain(x, seed))
    let v = mix(0.709 + 0.013 * terrain(x, seed + 25), body, shoulder)
    v = mix(v, single, shortness)
    return limit(v + (0.004 + chaos * 0.013) * terrain(x, seed + 173) * edge, 0.455, 0.748)
  })
  // Enforce a finite slope in both directions. Preserve the positions of broad crests.
  const step = (1.18 + 1.67 * d) / N
  for (let j = 1; j <= N; j++) output[j] = limit(output[j], output[j - 1] - step, output[j - 1] + step)
  for (let j = N - 1; j >= 0; j--) output[j] = limit(output[j], output[j + 1] - step, output[j + 1] + step)
  return { line: soften(output, Math.max(1, 4 - 3 * d), 2), seed, chaos }
}

// Each new contour inherits the last one. Evolve a bounded relief separately
// from its projection onto the far and near slopes.
export function trace(r: Ridge): Contour[] {
  const { line, seed } = r
  const curves: Contour[] = []
  let prev = line
  const drift = row((x) => noise(6 * x, seed + 27)),
    fold = row((x) => terrain(x, seed + 131)),
    crag = row((x) => terrain(x * 1.7, seed + 872)),
    detail = row((x) => terrain(x * 4, seed + 1218))
  const far = row(
    (x) => 0.473 + 0.08 * terrain(x, seed + 358) + 0.029 * Math.sin(12 * x) - 0.019 * bell(x, 0.52, 0.13),
  )
  const near = row((x) => 0.827 + 0.038 * terrain(x, seed + 432) + 0.016 * Math.cos(x * 17))
  for (let g = 1; g <= 100; g++) {
    const t = g / 100,
      upper = g % 3 === 1,
      depth = upper ? Math.ceil(g / 3) / 34 : (g - Math.ceil(g / 3)) / 66
    const driftFactor = Math.cos(t * 5.8)
    const spread = Math.sin(Math.PI * depth)
    const distance = Math.pow(depth, 1.06) * 0.95
    const next = row((x, i) => {
      const dx = drift[i] * 0.58 + noise(9 * x + t * 2, seed + 220) * 0.49
      const center = at(prev, i + dx)
      const adjacent = (prev[Math.max(0, i - 1)] + prev[Math.min(N, i + 1)]) * 0.5
      const variation =
        (fold[i] * 0.0022 + crag[i] * 0.0017 + detail[i] * 0.0011) * driftFactor +
        noise(x * 12 + t * 3.7, seed + 31) * 0.0011 +
        noise(x * 47 - t * 5, seed + 168) * 0.00038 +
        random(seed + 519 * g + i) * 0.00036
      const height = mix(mix(center, adjacent, 0.13), line[i], 0.023) + variation
      return limit(height, Math.max(0.41, line[i] - 0.075), Math.min(0.795, line[i] + 0.075))
    })
    const projected = row((x, i) => {
      const z = upper ? far[i] : near[i]
      const sweep = spread * (0.041 * Math.sin(10 * x + depth * 1.28) + 0.012 * fold[i])
      let v = mix(at(next, i + N * sweep), z, distance)
      v += spread * (0.048 * noise(x * 6 + depth * 0.9, seed + (upper ? 83 : 121)) + 0.023 * crag[i])
      return limit(v, 0.35, 0.87)
    })
    curves.push({ line: projected, upper, depth })
    prev = next
  }
  return curves
}
