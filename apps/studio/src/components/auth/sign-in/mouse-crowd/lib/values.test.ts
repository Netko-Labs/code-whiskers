import { expect, test } from 'bun:test'
import { LONGEST_LINE } from './constants'
import { SNIPPETS } from './values'

test('every bug stands once in its line, and its fix changes it', () => {
  for (const { file, lines, flaw } of SNIPPETS) {
    if (!flaw) continue
    expect(lines[flaw.at]?.split(flaw.bug), file).toHaveLength(2)
    expect(flaw.fix, file).not.toBe(flaw.bug)
  }
})

test('every line fits two tiles, also once it is fixed', () => {
  for (const { file, lines, flaw } of SNIPPETS) {
    expect(lines.length, file).toBeLessThanOrEqual(3)
    for (const line of lines) {
      const fixed = flaw ? line.replace(flaw.bug, () => flaw.fix) : line
      expect(Math.max(line.length, fixed.length), `${file}: ${fixed}`).toBeLessThanOrEqual(
        LONGEST_LINE,
      )
    }
  }
})

test('no file is on the wall twice', () => {
  expect(new Set(SNIPPETS.map(({ file }) => file)).size).toBe(SNIPPETS.length)
})
