import { describe, expect, test } from 'bun:test'
import { columnParams, refreshEveryMs, windowParams } from './utils'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const NOON = Date.UTC(2026, 11, 23, 12, 0, 30)

describe('a window that slides with the clock', () => {
  test('asks for the same start a second later, so what is past does not redraw', () => {
    const first = windowParams({ sinceMs: HOUR }, NOON)
    const second = windowParams({ sinceMs: HOUR }, NOON + 1_000)
    expect(second).toEqual(first)
    expect(windowParams({ sinceMs: HOUR }, NOON + MINUTE)).not.toEqual(first)
  })

  test('never starts later than what was asked for, nor much earlier', () => {
    const from = Number(windowParams({ sinceMs: HOUR }, NOON).from)
    expect(from).toBeLessThanOrEqual(NOON - HOUR)
    expect(from).toBeGreaterThan(NOON - HOUR - MINUTE)
  })

  test('its columns begin with the list and end in the one still filling', () => {
    for (const buckets of [60, 30, 20]) {
      const columns = columnParams({ sinceMs: HOUR }, buckets, NOON)
      expect(columns.from).toBe(windowParams({ sinceMs: HOUR }, NOON).from ?? '')
      const step = HOUR / buckets
      expect(Number(columns.to) - Number(columns.from)).toBe(Number(columns.buckets) * step)
      expect(Number(columns.to)).toBeGreaterThanOrEqual(NOON)
      expect(Number(columns.to)).toBeLessThan(NOON + step)
    }
  })
})

describe('a pinned window', () => {
  test('is read exactly as it was picked', () => {
    const window = { from: NOON - HOUR, to: NOON }
    expect(columnParams(window, 60, NOON + HOUR)).toEqual({
      from: String(NOON - HOUR),
      to: String(NOON),
      buckets: '60',
    })
  })

  test('is not read again with every new line', () => {
    expect(refreshEveryMs({ from: NOON - HOUR, to: NOON }, 60)).toBe(MINUTE)
    expect(refreshEveryMs({ sinceMs: 15 * MINUTE }, 60)).toBe(1_500)
  })
})
