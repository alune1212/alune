import { N, at, bell, limit, mix, random, row, smooth, terrain } from './math.ts'
import type { Ridge } from './model.ts'

// Normalized geometry survives both changes of light and backing-store resizes.
// Use 32-bit samples for the decorative banks. The user's own trace keeps full precision.
export type Bank = {
  min: number
  max: number
  top: Float64Array
  base: number
  kind: number
  intensity: number
  opacity: number
  high: boolean
  wash: Float32Array[]
  contours: { line: Float32Array; gain: number; width: number; glow: boolean }[]
}

function bank(
  top: Float64Array,
  base: number,
  seed: number,
  intensity: number,
  kind: number,
  count: number,
  opacity: number,
): Bank {
  const high = kind === 1 && count >= 60
  const low = row((x) => base + 0.012 * terrain(x, seed + 175))
  const scratch = row((x) => terrain(x * 3.5, seed + 789))
  const lines = Array.from({ length: 10 }, (_, i) => row((x) => terrain(x + i * 0.023, seed + i * 101)))

  const wash = Array.from({ length: 24 }, (_, j) => {
    const t = j / 24,
      env = Math.sin(Math.PI * t),
      offset = high ? 0.071 * t : 0.028 * t
    const line = new Float32Array(N + 1)
    for (let i = 0; i <= N; i++) {
      const ridge = at(top, i + N * offset)
      line[i] = mix(ridge, low[i], t * 0.86) + (0.014 * lines[7][i] + 0.004 * scratch[i]) * env
    }
    return line
  })
  const contours = Array.from({ length: count + 1 }, (_, k) => {
    const t = Math.pow(k / count, 1.19),
      z = t * 8,
      idx = Math.floor(z),
      n1 = lines[idx],
      n2 = lines[idx + 1],
      blend = smooth(z - idx),
      env = Math.sin(Math.PI * t)
    const phase = 0.002 * random(seed + 31 * k)
    const grain = 0.003 * random(seed + k * 19)
    const amplitude = Math.sqrt(env)
    const line = new Float32Array(N + 1)
    for (let i = 0; i <= N; i++) {
      const u = limit(t + (n1[i] * 0.004 + phase) * env)
      const drift = (mix(n1[i], n2[i], blend) * 0.044 + 0.009 * scratch[i]) * env
      line[i] =
        mix(high ? at(top, i + N * 0.063 * env * 0.55) : top[i], low[i], u) +
        drift +
        (scratch[i] * grain + lines[6][i] * 0.0016) * amplitude
    }
    return {
      line,
      gain: intensity * ((high ? 0.36 : 0.22) + 0.12 * random(k + seed)) * Math.pow(1 - t, 0.85),
      width: k === 0 ? 1.18 : 0.77 + 0.23 * random(seed * 23 + k),
      glow: k % 4 === 0,
    }
  })
  let min = 1,
    max = 0
  for (const line of [...wash, ...contours.map((strand) => strand.line)]) {
    for (let i = 0; i <= N; i++) {
      min = Math.min(min, line[i])
      max = Math.max(max, line[i])
    }
  }
  return { min, max, top, base, kind, intensity, opacity, high, wash, contours }
}

export function distant(): Bank[] {
  // This distant range is the gallery's fixed point of reference.
  const s = 17629,
    l = 0.24,
    r = 0.74
  const mountain = (x: number, p: number, b: number) => Math.exp(-Math.pow(Math.abs((x - p) / b), 1.27))
  const a = 0.058,
    b = 0.126
  const top = row(
    (x) =>
      0.425 -
      a * mountain(x, l, 0.082) -
      b * mountain(x, r, 0.107) -
      0.045 * bell(x, 0.62, 0.11) -
      0.03 * bell(x, 0.09, 0.1) +
      0.029 * terrain(x, s) +
      0.011 * terrain(3 * x, s + 1221),
  )
  const z = row(
    (x) =>
      0.446 -
      0.055 * mountain(x, l - 0.063, 0.073) -
      0.065 * bell(x, r + 0.07, 0.093) -
      0.035 * bell(x, 0.56, 0.08) +
      0.039 * terrain(x, s + 1137),
  )
  const low = row(
    (x) =>
      0.474 -
      0.035 * bell(x, 0.27, 0.09) -
      0.055 * mountain(x, 0.8, 0.103) -
      0.027 * bell(x, 0.52, 0.12) +
      0.031 * terrain(x * 1.3, s + 2031),
  )
  const distantPeak = row(
    (x) =>
      0.423 - 0.047 * bell(x, 0.095, 0.14) - 0.066 * bell(x, r - 0.02, 0.133) + 0.04 * terrain(x, s + 3261),
  )
  return [
    bank(distantPeak, 0.498, s + 3304, 0.66, 0, 44, 0.3),
    bank(top, 0.519, s + 1, 1.08, 1, 65, 0.65),
    bank(z, 0.521, s + 519, 0.81, 1, 43, 0.52),
    bank(low, 0.548, s + 1037, 0.59, 0, 47, 0.54),
  ]
}

export function middle(r: Ridge): Bank[] {
  const s = r.seed
  return Array.from({ length: 5 }, (_, b) => {
    const step = b / 4,
      k = 291 * b + s
    const crest = row(
      (x, i) =>
        0.466 +
        step * 0.125 +
        0.072 * terrain(x, k + 8) +
        0.017 * terrain(2.2 * x, k + 22) +
        0.024 * Math.sin(14 * x + b * 1.96) -
        0.047 * bell(x, 0.48 + 0.29 * Math.sin(b * 2.6), 0.108) +
        0.32 * step * (r.line[i] - 0.64),
    )
    return bank(crest, 0.62 + 0.139 * step, k + 351, 0.79, b % 2 ? 2 : 0, 47, 0.74)
  })
}

export function foothills(r: Ridge): Bank[] {
  const s = r.seed
  return Array.from({ length: 3 }, (_, b) => {
    const crest = row((x, i) => {
      const y =
        0.76 +
        0.046 * b +
        0.049 * terrain(x, s + 441 * b + 98) +
        0.013 * terrain(x * 2.4, s + 18 * b + 573) -
        0.044 * bell(x, 0.27 + b * 0.184, 0.073) -
        0.046 * bell(x, 0.59 + b * 0.089, 0.11) -
        0.077 * bell(x, 0.041 + b * 0.1, 0.115) -
        0.098 * bell(x, 0.982 - b * 0.125, 0.108)
      const gap = Math.min(0.766, r.line[i] + 0.026) - y
      return y + 0.5 * (gap + Math.sqrt(gap * gap + 0.00042)) * smooth(Math.min(x, 1 - x) / 0.24)
    })
    return bank(crest, 0.866 + 0.015 * b, s + 88 * b, 0.82 - b * 0.095, b === 0 ? 2 : 3, 51, 0.93)
  })
}
