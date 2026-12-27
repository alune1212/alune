import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addPoint, parseStroke, fileName, localTime, stepTour, tourMinutes, formatted } from '../src/visit.ts'
import { passage } from '../src/layout.ts'

test('a stored stroke contains only bounded normalized points and detail', () => {
  const good = {
    points: [
      [0, 1],
      [0.1, 0.4],
    ],
    detail: 0.32,
  }
  assert.deepEqual(parseStroke(JSON.stringify({ ...good, unrelated: 'no' })), good)
  for (const value of [
    null,
    '{',
    'null',
    '42',
    '{}',
    JSON.stringify({ ...good, points: [] }),
    JSON.stringify({ ...good, detail: -1 }),
    JSON.stringify({ ...good, points: [[0, 1.1]] }),
    JSON.stringify({ ...good, points: Array(4097).fill([0.25, 0.6]) }),
  ]) {
    assert.equal(parseStroke(value), null)
  }
})
test('dense pen samples stay bounded and keep the first and last valid points', () => {
  const points = []
  for (let i = 0; i <= 10000; i++) addPoint(points, [i / 10000, i % 2], 390, 844)
  assert.ok(points.length <= 4096)
  assert.deepEqual(points[0], [0, 0])
  assert.deepEqual(points.at(-1), [1, 0])
  const length = points.length
  addPoint(points, [1, 0], 390, 844)
  assert.equal(points.length, length)
})
test('the day preview retains the final night without changing device time', () => {
  const live = localTime(new Date(2026, 11, 27, 9, 8))
  let state = live
  for (const minute of tourMinutes) {
    state = stepTour(state)
    assert.equal(state.minutes, minute)
  }
  assert.equal(stepTour(state).mode, 'manual')
  assert.equal(formatted(live.minutes), '09:08')
  assert.equal(fileName(live, true), 'ALUNE-一线成山-20261227-0908-wallpaper.png')
  assert.equal(fileName(state, false), 'ALUNE-一线成山-20261227-2214-landscape.png')
})
test('moon, desk and first sentence occupy successive scroll positions', () => {
  const start = passage(0),
    work = passage(1.12),
    story = passage(2.29)
  assert.equal(start.ink + start.title + start.actions, 0)
  assert.equal(start.moon, 1)
  assert.ok(work.atDesk && !work.moon && work.title === 1 && work.actions === 1)
  assert.equal(story.prose, 1)
  assert.equal(story.overhang, 1)
  assert.equal(story.paper, 1)
  assert.equal(story.actions, 0)
  for (let i = 0; i <= 4000; i++) {
    const p = passage(i / 1000)
    for (const [key, value] of Object.entries(p)) {
      if (typeof value === 'number' && !['lift', 'leaving'].includes(key))
        assert.ok(value >= 0 && value <= 1, key)
    }
  }
})
