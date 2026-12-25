import { describe, expect, test } from 'bun:test'
import type { ConsoleItem } from '../../../shared/console-model'
import { axisTicksOf, bucketSpan, describeBucket } from './axis'

const HOUR = 60 * 60 * 1000
const midnight = new Date(2026, 11, 20, 0, 0)

const buckets = (stepMs: number, length: number, start = midnight) =>
  Array.from({ length }, (_, index) => ({ at: new Date(start.getTime() + index * stepMs) }))

describe('axisTicksOf', () => {
  const ticks = (stepMs: number, length: number, start?: Date) =>
    axisTicksOf(buckets(stepMs, length, start), stepMs)

  test('midnights on a week, every fifth day on a month, every sixth hour on a day', () => {
    expect(ticks(6 * HOUR, 28).map((tick) => tick.index)).toEqual([0, 4, 8, 12, 16, 20, 24])
    expect(ticks(24 * HOUR, 30).map((tick) => tick.index)).toEqual([2, 7, 12, 17, 22, 27])
    expect(ticks(HOUR, 24).map((tick) => tick.index)).toEqual([0, 6, 12, 18])
    expect(ticks(6 * HOUR, 28)[0]?.label).toBe('Sun 20')
    expect(ticks(24 * HOUR, 30)[0]?.label).toBe('Dec 22')
  })

  test('a day that has only just begun keeps its guide, without words running off the end', () => {
    const last = ticks(6 * HOUR, 28, new Date(2026, 11, 20, 6, 0)).at(-1)
    expect(last).toEqual({ index: 27, label: null })
  })

  test('past a clock change, days start an hour off midnight and keep their name', () => {
    const early = new Date(2026, 11, 19, 23, 0)
    expect(ticks(6 * HOUR, 28, early).map((tick) => tick.index)).toEqual([0, 4, 8, 12, 16, 20, 24])
    expect(ticks(6 * HOUR, 28, early)[0]?.label).toBe(ticks(6 * HOUR, 28)[0]?.label)
    expect(bucketSpan({ at: early }, 24 * HOUR)).toBe(bucketSpan({ at: midnight }, 24 * HOUR))
  })
})

describe('bucketSpan', () => {
  test('hours run to 24, as on the chart of an issue and of the traces', () => {
    const at = new Date(2026, 11, 23, 12, 0)
    expect(bucketSpan({ at }, 6 * HOUR)).toBe('Wed, Dec 23, 12:00–18:00')
    expect(bucketSpan({ at: midnight }, HOUR)).toBe('Sun, Dec 20, 00:00–01:00')
    expect(axisTicksOf(buckets(HOUR, 24), HOUR).map((tick) => tick.label)).toEqual([
      '00:00',
      '06:00',
      '12:00',
      '18:00',
    ])
  })
})

describe('describeBucket', () => {
  test('a screen reader hears what the tooltip shows, names included', () => {
    const spoken = describeBucket(
      {
        at: midnight,
        events: 12,
        newIssues: 1,
        regressions: 0,
        reviews: 2,
        blockingReviews: 1,
        failedReviews: 0,
        deploys: [
          { id: 'd', projectId: '1', version: '1.4.2', environment: 'live', deployedAt: midnight },
        ],
        firings: [],
        open: [{ title: 'TypeError in checkout' } as ConsoleItem],
      },
      24 * HOUR,
    )
    expect(spoken).toEndWith(
      ': 12 errors, 1 new, 1 deploy, 2 reviews, 1 needed changes. Still open: TypeError in checkout',
    )
  })
})
