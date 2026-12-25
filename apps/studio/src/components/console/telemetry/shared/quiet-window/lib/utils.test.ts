import { describe, expect, test } from 'bun:test'
import { DAY_MS } from '@/shared/format-date'
import { lastHeardOf, quietDescription, quietReasonOf, quietTitle, widerPreset } from './utils'

const NOW = new Date('2026-12-23T12:00:00Z').getTime()
const ago = (days: number) => new Date(NOW - days * DAY_MS)
const reasonFor = (lastAt: Date | null | undefined, isFiltered = false) =>
  quietReasonOf({ isFiltered, lastAt, retentionDays: 7 }, NOW)

describe('why a page is empty', () => {
  test('only a project that never sent anything is told to set up', () => {
    expect(reasonFor(null).kind).toBe('never')
    expect(reasonFor(ago(3)).kind).toBe('earlier')
    expect(reasonFor(ago(20)).kind).toBe('expired')
  })

  test('a read that failed is unknown, not never', () => {
    expect(reasonFor(undefined)).toEqual({ kind: 'unknown' })
  })

  test('with a filter on, the filter is the reason, unless there was never anything to filter', () => {
    expect(reasonFor(ago(3), true)).toEqual({ kind: 'filtered' })
    expect(reasonFor(ago(20), true)).toEqual({ kind: 'filtered' })
    expect(reasonFor(undefined, true)).toEqual({ kind: 'filtered' })
    expect(reasonFor(null, true)).toEqual({ kind: 'never' })
  })

  test('a quiet hour offers the shortest range with something in it', () => {
    expect(reasonFor(ago(3))).toMatchObject({ preset: { key: '7d' } })
    expect(reasonFor(ago(0.1))).toMatchObject({ preset: { key: '6h' } })
  })
})

describe('when a scope was last heard from', () => {
  const latest = { lastLogAt: ago(2), lastSpanAt: ago(1) }

  test('logs and traces each look at their own; a service is either', () => {
    expect(lastHeardOf('logs', latest)).toEqual(ago(2))
    expect(lastHeardOf('traces', latest)).toEqual(ago(1))
    expect(lastHeardOf('services', latest)).toEqual(ago(1))
    expect(lastHeardOf('services', { lastLogAt: ago(2), lastSpanAt: null })).toEqual(ago(2))
    expect(lastHeardOf('services', { lastLogAt: null, lastSpanAt: null })).toBeNull()
  })
})

describe('what it says', () => {
  test('the title names the range the way the picker does', () => {
    expect(quietTitle('logs', {}, '1h')).toBe('No lines in the last hour')
    expect(quietTitle('traces', { range: '7d' }, '24h')).toBe('No traces in the last 7 days')
    expect(quietTitle('logs', { from: 1, to: 2 }, '1h')).toBe('No lines in this window')
  })

  test('an expired project is told when it went quiet, not to start over', () => {
    const text = quietDescription('logs', reasonFor(new Date('2026-12-03T00:00:00Z')), 7)
    expect(text).toContain('Dec 3')
    expect(text).toContain('7 days')
  })

  test('a wider range is only offered when there is one', () => {
    expect(widerPreset({}, '1h', 7)?.key).toBe('7d')
    expect(widerPreset({ range: '7d' }, '1h', 7)).toBeUndefined()
    expect(widerPreset({ range: '7d', from: 1, to: 2 }, '1h', 7)?.key).toBe('7d')
  })
})
