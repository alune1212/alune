// Coordinates are normalized, so rotating the device never changes the contour.
export const N = 640
export const limit = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export function smooth(x: number) {
  const t = limit(x)
  return t * t * (3 - 2 * t)
}
export const bell = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))
export function row(f: (x: number, index: number) => number) {
  const values = new Float64Array(N + 1)
  for (let i = 0; i <= N; i++) values[i] = f(i / N, i)
  return values
}

export function random(i: number) {
  i = Math.imul(i ^ (i >>> 16), 0x21f0aaad)
  i = Math.imul(i ^ (i >>> 15), 0x735a2d97)
  return ((i ^ (i >>> 15)) >>> 0) / 2147483648 - 1
}

export function noise(x: number, seed: number) {
  const a = Math.floor(x),
    f = x - a
  return mix(random(seed + a), random(seed + a + 1), smooth(f))
}

export function terrain(x: number, s: number) {
  return (
    0.5 * noise(x * 5, s) +
    0.23 * noise(x * 13, s + 64) +
    0.125 * noise(x * 30, s + 124) +
    0.08 * noise(x * 58, s + 273) +
    0.045 * noise(x * 132, s + 405) +
    0.02 * noise(x * 243, s + 654)
  )
}

export function at(a: Float64Array, q: number) {
  q = limit(q, 0, N)
  return mix(a[q | 0], a[Math.min(N, (q | 0) + 1)], q % 1)
}

export function soften(v: Float64Array, r: number, rounds = 3) {
  r = Math.max(1, Math.round(r))
  for (let j = 0; j < rounds; j++) {
    const next = new Float64Array(N + 1)
    let sum = v[0] * r
    for (let k = 0; k <= r; k++) sum += v[k]
    for (let i = 0; i <= N; i++) {
      next[i] = sum / (2 * r + 1)
      sum += v[Math.min(N, i + r + 1)] - v[Math.max(0, i - r)]
    }
    v = next
  }
  return v
}
