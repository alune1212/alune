import { limit, mix, smooth } from './math.ts'

export type Light = {
  zenith: number[]
  horizon: number[]
  foot: number[]
  paper: number[]
  brightness: number
  rose: number
  disk: number
  side: number
  morning: number
  sunset: number
  depth: number
  blue: number
}

export type Lighting = Light & { moonlight: number }

export function color(start: number[], end: number[], fraction: number) {
  return start.map((v, i) => Math.round(mix(v, end[i], fraction)))
}

export function rgb(channels: number[]) {
  return (
    '#' +
    channels
      .map((v) =>
        Math.round(limit(v, 0, 255))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

function channels(hex: string) {
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

// Minute, sky at three heights, reading paper, sun, rose wash, moon,
// light direction, morning and dusk water, night depth and blue hour.
type Study = [
  minute: number,
  zenith: string,
  horizon: string,
  foot: string,
  paper: string,
  brightness: number,
  rose: number,
  disk: number,
  side: number,
  morning: number,
  sunset: number,
  depth: number,
  blue: number,
]
// prettier-ignore
const studies: Study[] = [
  [0,    '010817','041224','020d1c','020d1d',0,0,.92,0,0,0,.4,0],
  [150,  '000410','021022','000917','010917',0,0,.80,0,0,0,1,0],
  [330,  '061630','46597f','031328','0d213e',.07,.28,.61,-.97,.28,0,0,0],
  [432,  '92c6e9','e1ebf2','fff5e6','f9f6ef',.91,0,.42,-1,1,0,0,0],
  [820,  '66b2f5','bce1ff','d3eafb','eaf3fa',1,0,.115,-.05,1,0,0,0],
  [1068, 'ada3c1','f4b9b2','f8e2dd','f6e5de',.74,.86,.50,1,0,1,0,0],
  [1166, '011448','284db1','010f39','071a3c',.025,.05,.88,.55,0,0,0,1],
  [1334, '010a1d','041329','020f23','020d20',0,0,1,0,0,0,0,0],
]

export function study(minutes: number): Light {
  const minute = Number.isFinite(minutes) ? ((minutes % 1440) + 1440) % 1440 : 0
  const end = studies.findIndex((frame) => frame[0] > minute)
  const from = end === -1 ? studies[studies.length - 1] : studies[end - 1]
  const to = end === -1 ? studies[0] : studies[end]
  const k = smooth((minute - from[0]) / ((to[0] || 1440) - from[0]))
  const shade = (i: 1 | 2 | 3 | 4) => color(channels(from[i]), channels(to[i]), k)
  const value = (i: 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12) => mix(from[i], to[i], k)
  return {
    zenith: shade(1),
    horizon: shade(2),
    foot: shade(3),
    paper: shade(4),
    brightness: value(5),
    rose: value(6),
    disk: value(7),
    side: value(8),
    morning: value(9),
    sunset: value(10),
    depth: value(11),
    blue: value(12),
  }
}

// The preview's two nights share the same silhouette, with a warm and a silver summit.
export function lighting(minutes: number, calendarDay: number, previewNight?: 0 | 1 | null): Lighting {
  const air = study(minutes)
  const phase = previewNight == null ? calendarDay + minutes / 1440 : previewNight + (minutes - 1334) / 1440
  const moonlight = (1 - air.brightness) * (1 - Math.cos(Math.PI * phase)) * 0.5
  return { ...air, moonlight }
}

// At dawn and dusk the reading paper becomes bright before the sky does.
// Keep the original ink wherever it has enough contrast with its own surface.
function luminance(background: number[]) {
  return background.reduce((sum, value, index) => {
    const c = value / 255
    const linear = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    return sum + [0.2126, 0.7152, 0.0722][index] * linear
  }, 0)
}

export function lettering(background: number[]) {
  const base = luminance(background) + 0.05
  const day = base >= Math.sqrt(1.05 * 0.05)
  function pick(dark: string, light: string) {
    const ink = day ? dark : light
    const ratio = base / (luminance(channels(ink)) + 0.05)
    if (Math.max(ratio, 1 / ratio) >= 4.5) return '#' + ink
    return day ? '#000000' : '#ffffff'
  }
  return {
    day,
    ink: pick('102643', 'f9e9d3'),
    soft: pick('294663', 'bfccde'),
    light: pick('804214', 'ffdda7'),
  }
}
