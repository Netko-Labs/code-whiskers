import { describe, expect, test } from 'bun:test'
import { describeVolume, peakOf, volumeBars, volumeColumns } from './utils'

const bucket = (
  start: number,
  counts: Partial<Record<'error' | 'warn' | 'info' | 'debug', number>>,
) => ({ start: new Date(start), error: 0, warn: 0, info: 0, debug: 0, ...counts })

const BUCKETS = [bucket(0, { error: 1, info: 3 }), bucket(1_000, {}), bucket(2_000, { warn: 2 })]

describe('the volume chart', () => {
  test('errors stand on the axis, whatever is on top of them', () => {
    expect(volumeBars(BUCKETS, [])[0]?.map((segment) => segment.key)).toEqual([
      'error',
      'warn',
      'info',
      'debug',
    ])
    expect(peakOf(BUCKETS)).toBe(4)
  })

  test('a level switched off is a shadow, not a hole: the hour still shows how busy it was', () => {
    const [first] = volumeBars(BUCKETS, ['error'])
    expect(first?.map((segment) => segment.className.includes('opacity'))).toEqual([
      false,
      true,
      true,
      true,
    ])
    expect(first?.find((segment) => segment.key === 'info')?.value).toBe(3)
  })

  test('says its numbers in words, and nothing for a level nobody used', () => {
    expect(describeVolume(BUCKETS)).toBe('6 lines: 1 error, 2 warnings, 3 info')
    expect(describeVolume([bucket(0, {})])).toBe('no lines')
  })

  test('has no columns before there is an answer', () => {
    expect(volumeColumns(undefined).count).toBe(0)
  })
})
