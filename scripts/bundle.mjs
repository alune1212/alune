import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const read = (file) => readFileSync(join('dist', file))
const uri = (file, mime) => 'data:' + mime + ';base64,' + read(file).toString('base64')

// Bundle the same tested, minified build for offline viewing. Fail on a new
// asset type or split chunk rather than silently shipping dangling URLs.
export function bundle() {
  const files = readdirSync('dist/assets')
  const byExt = (ext) => {
    const entries = files.filter((f) => f.endsWith(ext))
    assert.equal(entries.length, 1, 'Expected one ' + ext + ' entry')
    return entries[0]
  }
  let script = read('assets/' + byExt('.js')).toString()
  const css = read('assets/' + byExt('.css')).toString()
  for (const file of files.filter((f) => f.endsWith('.webp'))) {
    const ref = 'new URL(`' + file + '`,import.meta.url).href'
    assert.ok(script.includes(ref), 'Expected resource reference ' + file)
    script = script.replaceAll(ref, () => JSON.stringify(uri('assets/' + file, 'image/webp')))
  }
  assert.doesNotMatch(script, /import\.meta|<\/script/i)
  const html = read('index.html')
    .toString()
    .replace(/<link rel="preload"[^>]+>/g, '')
    .replace('./moon.svg', uri('moon.svg', 'image/svg+xml'))
    .replace(/<script type="module"[^>]+><\/script>/, '')
    .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
    .replace('</body>', () => '<script>\n(() => {\n"use strict";\n' + script + '\n})();\n</script>\n</body>')
  assert.doesNotMatch(html, /<(?:link|script)\b[^>]*(?:href|src)="(?!data:)/i)
  return { html, script, css }
}
