import { describe, expect, test } from 'bun:test'
import { countOf, formatCount, formatInteger, nounFor, sparkBars, sparklineGeometry } from './utils'

describe('sparklineGeometry', () => {
  test('nothing to draw for no values', () => {
    expect(sparklineGeometry([], 100, 20)).toEqual({ line: '', area: '' })
  })

  test('maps the max to the top and the min to the bottom, inset by the stroke', () => {
    const { line } = sparklineGeometry([0, 10], 100, 20)
    expect(line).toBe('M1.5,18.5 L98.5,1.5')
  })

  test('a flat series sits in the middle', () => {
    expect(sparklineGeometry([4, 4, 4], 10, 20).line).toBe('M1.5,10 L5,10 L8.5,10')
  })

  test('the area closes along the bottom edge', () => {
    expect(sparklineGeometry([0, 10], 100, 20).area.endsWith('L98.5,20 L1.5,20 Z')).toBe(true)
  })
})

describe('sparkBars', () => {
  test('scales to the tallest bar and keeps a stub for zero', () => {
    const bars = sparkBars([0, 5, 10], 32, 10, 1)
    expect(bars.map((bar) => bar.height)).toEqual([1, 5, 10])
    expect(bars[2]?.y).toBe(0)
  })

  test('a shared scale keeps two series comparable, and one event still shows', () => {
    const quiet = sparkBars([0, 1, 50], 32, 10, 1, 100)
    expect(quiet.map((bar) => bar.height)).toEqual([1, 2, 5])
    expect(sparkBars([0, 0], 32, 10, 1, 0).map((bar) => bar.height)).toEqual([1, 1])
  })
})

describe('number formats', () => {
  test('a count is written out until a column has no room for it', () => {
    expect([1_204, 99_999, 128_412].map(formatCount)).toEqual(['1,204', '99,999', '128.4K'])
    expect(formatInteger(1234.6)).toBe('1,235')
  })

  test('one is one, not one things', () => {
    expect(countOf(1, 'line')).toBe('1 line')
    expect(countOf(1_926, 'line')).toBe('1,926 lines')
    expect(countOf(0, 'trace')).toBe('0 traces')
    expect(countOf(1, 'repository', 'repositories')).toBe('1 repository')
    expect(countOf(3, 'repository', 'repositories')).toBe('3 repositories')
  })

  test('a total nobody knows yet is not one', () => {
    expect(nounFor(undefined, 'trace')).toBe('traces')
  })
})
