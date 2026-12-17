import { describe, expect, it } from 'vitest'

// Guard against adding another fixed-width, unlabeled management table.
// This is a structure regression check, not a browser layout test.
const sources = import.meta.glob<string>('/src/features/**/*.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
})

describe('responsive management tables', () => {
  it('uses localized labels in the same order as the semantic table headers', () => {
    let count = 0
    for (const [path, source] of Object.entries(sources)) {
      const tables = source.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/g)
      for (const [table] of tables) {
        count += 1
        const headers = Array.from(
          table.matchAll(/<th\b[^>]*>\s*\{([\w.]+)\}\s*<\/th>/g),
          (match) => match[1],
        )
        const labels = Array.from(
          table.matchAll(/<ResponsiveCell\s+label=\{([\w.]+)\}/g),
          (match) => match[1],
        )
        expect(table, path).toContain('role="table"')
        expect(table, path).toContain('scope="col"')
        expect(headers.length, path).toBeGreaterThan(0)
        expect(labels, path).toEqual(headers)
        expect(table, path).not.toMatch(/<td\b/)
      }
    }
    expect(count).toBeGreaterThanOrEqual(9)
  })
})
