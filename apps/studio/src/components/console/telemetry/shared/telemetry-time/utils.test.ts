import { describe, expect, test } from 'bun:test'
import { DAY_MS } from '@/shared/format-date'
import {
  formatClock,
  formatDuration,
  formatLimit,
  formatMoment,
  formatStamp,
  formatWindow,
} from './format'
import { boundsOf, parseRangeSearch, presetReaching, presetsWithin, windowSpecOf } from './utils'

describe('parseRangeSearch', () => {
  test('a known preset survives; an unknown one is dropped', () => {
    expect(parseRangeSearch({ range: '6h' })).toEqual({ range: '6h' })
    expect(parseRangeSearch({ range: '3y' })).toEqual({})
  })

  test('an exact window needs both ends in order, and keeps the preset to go back to', () => {
    expect(parseRangeSearch({ range: '6h', from: '1000', to: 2000 })).toEqual({
      range: '6h',
      from: 1000,
      to: 2000,
    })
    expect(parseRangeSearch({ range: '1h', from: 3000, to: 2000 })).toEqual({ range: '1h' })
    expect(parseRangeSearch({ from: 1000 })).toEqual({})
  })

  test('nothing refused shows through when the router lays the answer over what was typed', () => {
    const refused: Record<string, unknown>[] = [
      { range: '3y', from: 'yesterday', to: 'today' },
      { from: 1e20, to: 2e20 },
    ]
    for (const typed of refused) expect({ ...typed, ...parseRangeSearch(typed) }).toEqual({})
  })
})

describe('windowSpecOf', () => {
  test('a preset slides with now; a pinned window wins over the preset beside it', () => {
    expect(windowSpecOf({ range: '15m' }, '1h')).toEqual({ sinceMs: 900_000 })
    expect(windowSpecOf({ range: '15m', from: 1, to: 2 }, '1h')).toEqual({ from: 1, to: 2 })
  })

  test('bounds turn a sliding window into concrete ends', () => {
    expect(boundsOf({ range: '1h' }, '24h', 4_000_000)).toEqual({ from: 400_000, to: 4_000_000 })
  })
})

describe('how far back a page can look', () => {
  const keysFor = (days: number) => presetsWithin(days).map((preset) => preset.key)

  test('the long presets are there only when telemetry is kept that long', () => {
    expect(keysFor(7).at(-1)).toBe('7d')
    expect(keysFor(30).slice(-3)).toEqual(['7d', '14d', '30d'])
    expect(keysFor(20).at(-1)).toBe('14d')
  })

  test('a quiet window offers the shortest range that has something to show', () => {
    const now = 100 * DAY_MS
    const ago = (days: number) => new Date(now - days * DAY_MS)
    expect(presetReaching(ago(0.5), 7, now)?.key).toBe('24h')
    expect(presetReaching(ago(3), 7, now)?.key).toBe('7d')
    expect(presetReaching(ago(9), 30, now)?.key).toBe('14d')
    expect(presetReaching(ago(9), 7, now)).toBeUndefined()
  })
})

describe('formatting', () => {
  test('durations pick a unit that keeps three significant figures', () => {
    expect(formatDuration(0.25)).toBe('0.25ms')
    expect(formatDuration(4.26)).toBe('4.3ms')
    expect(formatDuration(412.4)).toBe('412ms')
    expect(formatDuration(1520)).toBe('1.52s')
    expect(formatDuration(64_000)).toBe('1m 4s')
    expect(formatDuration(11_250_000)).toBe('3h 7m')
  })

  test('a duration that rounds up to the next unit is written in it', () => {
    const written = [0.002, 0.999, 9.96, 999.6, 59_999, 119_999, 3_599_999].map(formatDuration)
    expect(written).toEqual(['<0.01ms', '1.0ms', '10ms', '1.00s', '1m 0s', '2m 0s', '1h 0m'])
  })

  test('a limit somebody chose is written as they would say it', () => {
    expect([100, 500, 1000, 1500, 5000, 90_000].map(formatLimit)).toEqual([
      '100ms',
      '500ms',
      '1s',
      '1.5s',
      '5s',
      '1m 30s',
    ])
  })

  test('the hour after midnight is 00, not 24', () => {
    expect(formatClock(new Date(2026, 11, 23, 0, 4, 5, 6))).toBe('00:04:05.006')
  })

  test('a date and its clock are parted as in every other tooltip', () => {
    const at = new Date(2026, 11, 23, 14, 2, 7, 381)
    expect(formatStamp(at)).toBe('Dec 23, 2026, 14:02:07.381')
    expect(formatMoment(at, new Date(2026, 11, 24))).toBe('Dec 23, 14:02')
    expect(formatMoment(at, at)).toBe('14:02:07')
  })

  test('a window names its second day only when it crosses into it', () => {
    const at = (day: number, hour: number, second = 0) => new Date(2026, 11, day, hour, 30, second)
    expect(formatWindow(at(23, 21), at(23, 22))).toBe('Dec 23, 21:30–22:30')
    expect(formatWindow(at(22, 21), at(23, 9))).toBe('Dec 22, 21:30 – Dec 23, 09:30')
    expect(formatWindow(at(23, 21), at(23, 21, 15))).toBe('Dec 23, 21:30:00–21:30:15')
  })
})
