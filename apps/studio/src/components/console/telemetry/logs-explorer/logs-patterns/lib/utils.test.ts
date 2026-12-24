import { describe, expect, test } from 'bun:test'
import { loudestLevel, patternsNote } from './utils'

const samples = (...levels: string[]) =>
  levels.map((level) => ({ level, message: 'm', timestamp: new Date(0) }))

describe('pattern rows', () => {
  test('a shape that failed once is shown as an error, not as its newest line', () => {
    expect(loudestLevel(samples('INFO', 'ERROR', 'WARN'))).toBe('ERROR')
    expect(loudestLevel(samples('debug', 'info'))).toBe('info')
    expect(loudestLevel([])).toBe('info')
  })

  test('says how much of the log was read, and only when it was not all of it', () => {
    expect(patternsNote(12, 1_926)).toBe('12 patterns in 1,926 lines')
    expect(patternsNote(1, undefined)).toBe('1 pattern')
    expect(patternsNote(50, 28_400)).toBe(
      'The 50 most common patterns in the newest 5,000 of 28,400 lines',
    )
  })
})
