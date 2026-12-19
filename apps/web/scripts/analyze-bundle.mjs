import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const manifest = JSON.parse(readFileSync(join(dist, '.vite/manifest.json'), 'utf8'))
const entries = Object.keys(manifest).filter((key) => manifest[key].isEntry)
if (!entries.length) throw new Error('No Vite entry found. Run npm run build first.')

const visited = new Set()
function visit(key) {
  if (visited.has(key)) return
  const item = manifest[key]
  if (!item) throw new Error(`Missing manifest import: ${key}`)
  visited.add(key)
  for (const dependency of item.imports ?? []) visit(dependency)
}

for (const entry of entries) visit(entry)
const initial = new Set(
  [...visited].map((key) => manifest[key].file).filter((file) => /\.(?:m?js)$/.test(file)),
)
const all = new Set(
  Object.values(manifest)
    .map((item) => item.file)
    .filter((file) => /\.(?:m?js)$/.test(file)),
)
const deferred = [...all].filter((file) => !initial.has(file))
const initialCss = new Set(
  [...visited].flatMap((key) => {
    const item = manifest[key]
    return [...(item.css ?? []), ...(item.file.endsWith('.css') ? [item.file] : [])]
  }),
)

function totals(files) {
  let bytes = 0
  let gzip = 0
  for (const file of files) {
    const content = readFileSync(join(dist, file))
    bytes += content.length
    gzip += gzipSync(content).length
  }
  return { bytes, gzip }
}
const kb = (bytes) => (bytes / 1000).toFixed(2) + ' kB'
const first = totals(initial)
const rest = totals(deferred)
const css = totals(initialCss)
console.log(
  `Initial JavaScript: ${initial.size} files, ${kb(first.bytes)} minified, ${kb(first.gzip)} gzip`,
)
console.log(
  `Deferred JavaScript: ${deferred.length} files, ${kb(rest.bytes)} minified, ${kb(rest.gzip)} gzip`,
)
console.log(
  `Initial CSS: ${initialCss.size} files, ${kb(css.bytes)} minified, ${kb(css.gzip)} gzip`,
)
console.log('Previous single main bundle: 681.38 kB minified / 193.81 kB gzip (reference).')
if (!deferred.length)
  throw new Error('No deferred JavaScript found; route splitting was not detected.')
if (!initial.size || !initialCss.size) throw new Error('Missing initial JavaScript or CSS.')

// Release regression budgets, not a guarantee of browser performance.
const budgets = [
  ['Initial JavaScript (minified)', first.bytes, 500_000],
  ['Initial JavaScript (gzip)', first.gzip, 160_000],
  ['Initial CSS (minified)', css.bytes, 100_000],
  ['Initial CSS (gzip)', css.gzip, 20_000],
]
for (const [label, actual, limit] of budgets) {
  if (actual > limit) {
    console.error(`${label}: ${kb(actual)} exceeds budget ${kb(limit)}.`)
    process.exitCode = 1
  }
}
if (!process.exitCode) console.log('Initial asset budgets passed.')
