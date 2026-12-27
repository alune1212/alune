import type { Point, Stroke } from './art/index.ts'

export const key = 'alune.yixian.stroke.v1'
const normalized = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1

export function parseStroke(value: string | null): Stroke | null {
  if (!value || value.length > 256_000) return null
  try {
    const { points, detail } = JSON.parse(value)
    if (!normalized(detail) || !Array.isArray(points) || points.length < 1 || points.length > 4096)
      return null
    if (!points.every((p) => Array.isArray(p) && p.length === 2 && p.every(normalized))) return null
    return { points, detail }
  } catch {
    return null
  }
}

export function readStroke() {
  try {
    return parseStroke(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function remember(stroke: Stroke | null) {
  try {
    if (stroke) localStorage.setItem(key, JSON.stringify(stroke))
    else localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function addPoint(points: Point[], next: Point, w: number, h: number) {
  const last = points.at(-1)
  if (last && Math.hypot((next[0] - last[0]) * w, (next[1] - last[1]) * h) < 0.8) return
  if (points.length >= 4096) {
    for (let i = 1; i < 2048; ++i) points[i] = points[2 * i]
    points.length = 2048
  }
  points.push(next)
}

export const tourMinutes = [1334, 150, 330, 432, 820, 1068, 1166, 1334] as const
export interface Clock {
  minutes: number
  calendarDay: number
  mode: 'live' | 'manual' | 'tour'
  frame: number | null
}

export function localTime(now = new Date()): Clock {
  return {
    minutes: 60 * now.getHours() + now.getMinutes(),
    calendarDay: Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000,
    mode: 'live',
    frame: null,
  }
}

export const formatted = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')

export function stepTour(clock: Clock): Clock {
  const frame = (clock.frame ?? -1) + 1
  if (frame === tourMinutes.length) return { ...clock, mode: 'manual' }
  return { ...clock, mode: 'tour', minutes: tourMinutes[frame], frame }
}

export function fileName(clock: Clock, vertical: boolean) {
  const date = new Date(clock.calendarDay * 86400000).toISOString().slice(0, 10).replaceAll('-', '')
  return (
    [
      'ALUNE-一线成山',
      date,
      formatted(clock.minutes).replace(':', ''),
      vertical ? 'wallpaper' : 'landscape',
    ].join('-') + '.png'
  )
}
