import { execFileSync } from 'node:child_process'
import { mkdirSync, renameSync, writeFileSync, readFileSync, mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { bundle } from './bundle.mjs'

const dir = resolve('output/release')
mkdirSync(dir, { recursive: true })
const tmp = mkdtempSync(dir + '/build-')
function archive(name, cwd, entries) {
  const file = tmp + '/' + name
  execFileSync('zip', ['-q', '-X', file, ...entries], { cwd })
  execFileSync('unzip', ['-tq', file])
}

function filesIn(folder, allowed) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile() && allowed.test(item.name))
    .map((item) => item.parentPath + '/' + item.name)
    .filter((file) => !file.split('/').some((part) => part.startsWith('.')))
    .sort()
}

try {
  const names = ['ALUNE.html', 'ALUNE-dist.zip', 'ALUNE-source.zip']
  writeFileSync(tmp + '/' + names[0], bundle().html)
  archive(names[1], 'dist', [
    'index.html',
    'moon.svg',
    ...filesIn('dist/assets', /\.(js|css|webp)$/).map((file) => file.slice(5)),
  ])
  const source = [
    '.github/workflows/gallery.yml',
    '.gitignore',
    '.node-version',
    'AGENTS.md',
    'README.md',
    'docs/gallery.md',
    'docs/release.md',
    'index.html',
    'package.json',
    'package-lock.json',
    'playwright.config.ts',
    'public/moon.svg',
    'tsconfig.json',
    'vite.config.ts',
    ...filesIn('scripts', /\.mjs$/),
    ...filesIn('src', /\.(ts|tsx|css|md|webp|mjs)$/),
    ...filesIn('tests', /\.(mjs|ts)$/),
  ]
  archive(names[2], '.', source)
  const hashes = names.map(
    (name) =>
      createHash('sha256')
        .update(readFileSync(tmp + '/' + name))
        .digest('hex') +
      '  ' +
      name,
  )
  writeFileSync(tmp + '/SHA256SUMS', hashes.join('\n') + '\n')
  for (const name of [...names, 'SHA256SUMS']) renameSync(tmp + '/' + name, dir + '/' + name)
  console.log('Packaged in output/release')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
