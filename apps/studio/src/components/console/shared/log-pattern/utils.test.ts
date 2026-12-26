import { describe, expect, test } from 'bun:test'
import { literalOf, patternFilter, patternParts, patternWords } from './utils'

describe('patterns', () => {
  test('every placeholder grouping writes splits out as a varying part', () => {
    const varying = (pattern: string) =>
      patternParts(pattern).filter((part) => part.isVariable).length
    expect(varying('user <n> failed to pay cus_<id> at <time>')).toBe(3)
    expect(varying('<uuid> <hex> <str> <email>')).toBe(4)
    expect(varying('<html> is not a placeholder')).toBe(0)
  })

  test('a title says what varies with an ellipsis, once for an address of several numbers', () => {
    expect(patternWords('user <n> failed to pay cus_<id>')).toBe('user … failed to pay cus_…')
    expect(patternWords('connect ECONNREFUSED <n>.<n>.<n>.<n>:<n>')).toBe('connect ECONNREFUSED …')
    expect(patternWords('<html> is not a placeholder')).toBe('<html> is not a placeholder')
    expect(patternWords('')).toBe('Log lines without a message')
  })
  test.each(['constructor', 'toString', '__proto__'])(
    '%s in a line is a word like any other: not dimmed, and searched for',
    (word) => {
      expect(patternParts(word)).toEqual([{ text: word, isVariable: false }])
      expect(patternFilter({ service: 'api', pattern: word })).toEqual({ service: 'api', q: word })
    },
  )

  test('the longest literal run becomes the search; too short means none', () => {
    expect(literalOf('user <n> failed to pay <hex>')).toBe('failed to pay')
    expect(literalOf('<n> ok <n>')).toBeUndefined()
  })

  test('a piece grouping rewrote is not searched for, because no line holds it', () => {
    const sample = 'retry 3:  upstream\ttimed out after 200ms'
    expect(literalOf('retry <n>: upstream timed out after <n>ms', sample)).toBe('retry')
    expect(literalOf('retry <n>: upstream timed out after <n>ms')).toBe(
      ': upstream timed out after',
    )
  })

  test('an error with a stack is searched by what it says, not by a frame others share', () => {
    const pattern = 'order failed: <str> at async handler (/srv/app/src/http.ts:<n>:<n>)'
    const sample = 'order failed: "x"\n    at async handler (/srv/app/src/http.ts:41:20)'
    expect(literalOf(pattern, sample)).toBe('order failed:')
    expect(literalOf('<n> <n> at async handler (/srv', '1 2\n    at async handler (/srv')).toBe(
      'at async handler (/srv',
    )
  })

  test('narrows the explorer to the service and the text', () => {
    expect(
      patternFilter({
        service: 'checkout',
        pattern: 'card <str> declined',
        sample: 'card "x" declined',
      }),
    ).toEqual({ service: 'checkout', q: 'declined' })
  })
})
