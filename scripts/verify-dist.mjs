import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { bundle } from './bundle.mjs'

const index = readFileSync('dist/index.html', 'utf8')
const assets = readdirSync('dist/assets')
const all = readdirSync('dist', { recursive: true, encoding: 'utf8' })
assert.ok(all.every((path) => !/(?:\.map|\.html\.bak|\.ts|\.env|\.zip)$/.test(path)))
assert.match(index, /<title>ALUNE · 一线成山与两步<\/title>/)
assert.doesNotMatch(index, /(?:localhost|127\.0\.0\.1|\/src\/|一日成山|data:image\/png)/)
for (const [, path] of index.matchAll(/(?:href|src)="([^"]+)"/g)) {
  assert.ok(path.startsWith('./') && readFileSync('dist/' + path).length > 0, path)
}
const images = assets.filter((file) => file.endsWith('.webp'))
assert.equal(images.length, 4)
assert.equal(images.filter((image) => index.includes(image)).length, 1)
assert.ok(index.includes('moon-'))
for (const file of images) {
  const bytes = readFileSync('dist/assets/' + file)
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
  assert.ok(bytes.length < 150_000, file)
}
const { html } = bundle()
assert.ok(html.length < 1_400_000)
const bytes = assets.map((file) => readFileSync('dist/assets/' + file))
const total = bytes.reduce((n, b) => n + b.length, Buffer.byteLength(index))
const first = assets.reduce(
  (sum, file, i) =>
    sum + (!index.includes(file) ? 0 : file.endsWith('.webp') ? bytes[i].length : gzipSync(bytes[i]).length),
  gzipSync(index).length,
)
assert.ok(first < 240_000 && total < 900_000, 'Production asset budget exceeded')
console.log(
  'Static build verified. ' +
    total +
    ' bytes plus favicon. HTML, JS, CSS (gzip) and moon: ' +
    first +
    ' bytes.',
)
