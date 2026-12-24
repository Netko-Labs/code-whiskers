import { describe, expect, test } from 'bun:test'
import { excerptOf } from './excerpt'

const source = (lines: number) =>
  Array.from({ length: lines }, (_, at) => `const line${at + 1} = ${at + 1}`).join('\n')

describe('excerptOf', () => {
  test('shows a short file whole, with its numbers', () => {
    expect(excerptOf('a\nb', [2])).toBe('1: a\n2: b')
  })

  test('shows a long file around every line in question, within the room there is', () => {
    const shown = excerptOf(source(3_000), [40, 43, 2_500, 9_999], 4_000)
    expect(shown.length).toBeLessThanOrEqual(4_000 + '\n…\n'.length)
    for (const line of [40, 43, 2_500]) expect(shown).toContain(`${line}: const line${line} =`)
    expect(shown.split('\n…\n')).toHaveLength(2)
  })

  test('cuts a line that is longer than the room, and starts at the top when none is named', () => {
    expect(excerptOf('x'.repeat(50_000), [1], 1_000)).toHaveLength(1_000)
    expect(excerptOf(source(3_000), [], 1_000)).toStartWith('1: const line1 = 1')
  })
})
