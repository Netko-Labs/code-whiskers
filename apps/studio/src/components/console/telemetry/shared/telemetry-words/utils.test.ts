import { describe, expect, test } from 'bun:test'
import { countOf, formatRate, formatShare, lineText } from './utils'

const HOUR = 3_600_000
const DAY = 24 * HOUR

describe('numbers in words', () => {
  test('one is one, not one things', () => {
    expect(countOf(1, 'line')).toBe('1 line')
    expect(countOf(1_926, 'line')).toBe('1,926 lines')
    expect(countOf(0, 'trace')).toBe('0 traces')
  })

  test('a share never rounds a failure away, nor a success', () => {
    expect(formatShare(0, 500)).toBe('0%')
    expect(formatShare(1, 100_000)).toBe('<0.1%')
    expect(formatShare(5, 200)).toBe('2.5%')
    expect(formatShare(1, 2)).toBe('50%')
    expect(formatShare(999, 1_000)).toBe('>99%')
    expect(formatShare(3, 3)).toBe('100%')
    expect(formatShare(0, 0)).toBe('0%')
  })

  test('a rate is told in the unit that counts to one', () => {
    expect(formatRate(90_000, HOUR)).toBe('1,500/min')
    expect(formatRate(140, HOUR)).toBe('2.3/min')
    expect(formatRate(60, HOUR)).toBe('1/min')
    expect(formatRate(160, DAY)).toBe('6.7/h')
    expect(formatRate(2, HOUR)).toBe('2/h')
    expect(formatRate(3, 7 * DAY)).toBe('0.4/day')
    expect(formatRate(1, 30 * DAY)).toBe('<0.1/day')
    expect(formatRate(0, HOUR)).toBe('0/h')
    expect(formatRate(0, 30_000)).toBe('0/min')
  })
})

describe('lineText', () => {
  test('is the message, whatever else the line carries', () => {
    expect(lineText({ message: 'paid', attributes: { order: 7 } })).toBe('paid')
  })

  test('a line that only carries attributes shows them, without those of its process', () => {
    const attributes = { 'service.version': '2.1.0', event: 'paid', order: 7, 'host.name': 'a' }
    expect(lineText({ message: ' ', attributes })).toBe('event=paid order=7')
  })

  test('a line that says nothing at all is told apart from one that does', () => {
    expect(lineText({ message: '', attributes: { 'service.version': '1' } })).toBeUndefined()
  })
})
