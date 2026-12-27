import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ridge, samples, study, trace } from './index.ts'
import { lighting, lettering, color } from './daylight.ts'

// Signatures from the approved prototype. Round to millionths of viewport
// height to avoid asserting noise in the last few bits of floating point.
const signatures = {
  双峰: [314, 553531, 550638, 500953, 456379],
  乱涂: [94, 577370, 576017, 571264, 453973],
  打圈: [357, 551515, 551945, 526177, 434407],
  尖刺: [529, 678744, 670655, 549191, 454941],
  竖线: [264, 618842, 612288, 531223, 470343],
  短划: [427, 704232, 700658, 638646, 444718],
}

test('the six studies retain their peaks and the shape of copies 1, 37 and 100', () => {
  for (const [id, signature] of Object.entries(signatures)) {
    const source = ridge(samples(id))
    const lines = trace(source)
    assert.equal(lines.length, 100)
    assert.equal(lines.filter((c) => c.upper).length, 34)
    for (const { line, depth } of lines) {
      assert.equal(line.length, 641)
      assert.ok(depth > 0 && depth <= 1)
      assert.ok(line.every((y) => y >= 0.35 && y <= 0.87))
    }
    const peak = source.line.indexOf(Math.min(...source.line))
    const center = [source, lines[0], lines[36], lines[99]].map((c) => Math.round(c.line[320] * 1e6))
    assert.deepEqual([peak, ...center], signature, id)
  }
})

test('saving only normalized points and detail reproduces the same 100 lines', () => {
  const stroke = { points: samples('乱涂'), detail: 0.83 }
  const serialized = JSON.stringify(stroke)
  const source = ridge(stroke.points, stroke.detail)
  const lines = trace(source)
  assert.equal(JSON.stringify(stroke), serialized)
  const copy = JSON.parse(serialized)
  const restored = ridge(copy.points, copy.detail)
  assert.deepEqual(source, restored)
  assert.deepEqual(lines, trace(restored))
  assert.notDeepEqual(source.line, ridge(stroke.points, 0.03).line)
})

test('pauses, overlapping strokes and strokes at the edges remain finite', () => {
  for (const points of [
    [[0, 0]],
    [
      [1, 1],
      [1, 1],
      [1, 1],
    ],
    [
      [0, 0],
      [0, 1],
      [0, 0],
      [1, 1],
    ],
    [
      [0, 1],
      [1, 0],
      [0, 0],
      [1, 1],
      [0, 1],
    ],
  ]) {
    for (const detail of [0, 0.55, 1]) {
      const { line } = ridge(points, detail)
      assert.ok(line.every((y) => Number.isFinite(y) && y >= 0 && y <= 1))
    }
  }
  assert.throws(() => ridge([]), RangeError)
})

test('sky and paper meet at midnight and the cover light returns on the correct side', () => {
  for (let minute = 0; minute < 1440; minute++) {
    const frame = study(minute)
    assert.ok(Object.values(frame).flat().every(Number.isFinite))
    for (const value of [frame.morning, frame.sunset, frame.brightness, frame.disk]) {
      assert.ok(value >= 0 && value <= 1)
    }
    for (const key of ['zenith', 'horizon', 'foot', 'paper']) {
      assert.equal(frame[key].length, 3)
      assert.ok(frame[key].every((c) => Number.isInteger(c) && c >= 0 && c <= 255))
    }
  }
  assert.deepEqual(study(1440), study(0))
  assert.deepEqual(study(-1), study(1439))
  assert.equal(study(432).side, -1)
  assert.equal(study(1068).side, 1)
  assert.equal(study(432).morning, 1)
  assert.equal(study(1068).sunset, 1)
  assert.equal(study(1166).blue, 1)
  assert.ok(study(820).disk < study(432).disk)
})

test('the 22:14 preview preserves the sky and changes only the summit light', () => {
  const { moonlight: warm, ...first } = lighting(1334, 21000, 0)
  const { moonlight: silver, ...next } = lighting(1334, 21000, 1)
  assert.deepEqual(first, next)
  assert.equal(warm, 0)
  assert.equal(silver, 1)
  assert.deepEqual(lighting(1440, 21000), lighting(0, 21001))
})

test('text contrast against paper and the upper sky at every minute of the day', () => {
  function lightness(rgb) {
    const [r, g, b] = rgb.map((value) => (value <= 10 ? value / 3294.6 : ((value + 14.025) / 269.025) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05
  }
  for (let m = 0; m < 1440; m++) {
    const air = study(m)
    for (const bg of [air.paper, color(air.zenith, air.horizon, 0.1)]) {
      const { ink, soft, light } = lettering(bg)
      for (const value of [ink, soft, light]) {
        const rgb = value.match(/[a-f0-9]{2}/g).map((hex) => parseInt(hex, 16))
        const ratio = lightness(bg) / lightness(rgb)
        assert.ok(Math.max(ratio, 1 / ratio) >= 4.5, 'minute ' + m + ' ink ' + value)
      }
    }
  }
  assert.equal(lettering(study(1334).paper).ink, '#f9e9d3')
  assert.equal(lettering(study(432).paper).ink, '#102643')
})

test('stepping back from the final thread reuses the first 99 and both mountain layers', async () => {
  const { Painter } = await import('./painter.ts')
  let strokes = 0
  const gradient = () => ({ addColorStop() {} })
  const make = () => {
    const canvas = { ownerDocument: { createElement: make }, style: {}, getContext: () => brush }
    const brush = {
      canvas,
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      stroke() {
        strokes++
      },
    }
    for (const method of [
      'beginPath',
      'moveTo',
      'lineTo',
      'closePath',
      'fill',
      'fillRect',
      'clearRect',
      'save',
      'restore',
      'drawImage',
      'scale',
      'translate',
    ])
      brush[method] = () => {}
    return canvas
  }
  const painter = new Painter({ sky: make(), moon: make(), back: make(), ink: make() })
  painter.resize(390, 844, 2)
  painter.scene(820, 21000)
  painter.setStroke({ points: samples('双峰'), detail: 0.55 })
  painter.paint(37)
  painter.paint(100)
  assert.ok(strokes > 1000)
  strokes = 0
  painter.paint(99)
  assert.equal(strokes, 6) // only the gold ridge
  strokes = 0
  painter.paint(100)
  assert.equal(strokes, 8) // the gold ridge plus the deepest thread and its glow
  painter.destroy()
})
