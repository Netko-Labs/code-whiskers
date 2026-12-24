import { describe, expect, test } from 'bun:test'
import type { UsageDay, WhiskersInstance } from '@/integrations/whiskers'
import { columnAt, describeDay, hasUncountedDays, lanesOf, reviewReport, ticksOf } from '.'

const day = (at: string, counts: Partial<UsageDay> = {}): UsageDay => ({
  day: at,
  events: null,
  logs: null,
  spans: null,
  reviews: null,
  ...counts,
})

const activity: WhiskersInstance['activity'] = {
  reviews24h: 1,
  reviews7d: 4,
  failed7d: 1,
  inFlight: 2,
  medianReviewSeconds: 80,
  events24h: 0,
  events7d: 0,
}

const week = {
  model: 'm',
  meteredReviews7d: 4,
  inputTokens7d: 1000,
  outputTokens7d: 100,
  reasoningTokens7d: 0,
}

describe('lanesOf', () => {
  const days = [
    day('2026-12-21'),
    day('2026-12-22', { events: 0, logs: 1 }),
    day('2026-12-23', { events: 7, logs: 0, reviews: 4 }),
  ]
  const laneOf = (kind: string) => lanesOf(days, undefined).find((lane) => lane.kind === kind)

  test('sums the counted days and keeps the peak', () => {
    expect(laneOf('events')).toMatchObject({ total: 7, peak: 7, label: 'errors' })
    expect(laneOf('logs')).toMatchObject({ total: 1, label: 'log line' })
  })

  test('a kind that was never counted has no total instead of a zero', () => {
    expect(laneOf('spans')).toMatchObject({ total: null, peak: 0, fact: 'not counted yet' })
  })

  test('carries what the worker knows beside each total', () => {
    const worker = { activity, errorEventRetentionDays: 90, telemetryRetentionDays: 1 }
    expect(lanesOf(days, worker).map((lane) => lane.fact)).toEqual([
      '2 in progress',
      'kept 90 days',
      'kept 1 day',
      'not counted yet',
    ])
  })
})

describe('days', () => {
  test('shading is explained when any one kind was counted for only part of the window', () => {
    const logsBeganLater = [
      day('2026-12-21', { events: 3 }),
      day('2026-12-22', { events: 0, logs: 5 }),
    ]
    expect(hasUncountedDays(logsBeganLater)).toBe(true)
  })

  test('a kind that was never counted says so in its own row, so the shading needs no note', () => {
    expect(hasUncountedDays([day('2026-12-21', { logs: 0 })])).toBe(false)
    expect(hasUncountedDays([day('2026-12-21')])).toBe(false)
  })

  test('days are UTC days wherever the reader is, and ticks count back from today', () => {
    const month = Array.from({ length: 11 }, (_, index) =>
      day(`2026-12-${String(index + 10).padStart(2, '0')}`),
    )
    expect(ticksOf(month)).toEqual([
      { index: 0, label: 'Dec 10' },
      { index: 5, label: 'Dec 15' },
      { index: 10, label: 'Dec 20' },
    ])
  })

  test('a column in words keeps none and unknown apart', () => {
    const today = day('2026-12-23', { reviews: 1, events: 0, logs: 1200, costUsd: 0.4 })
    expect(describeDay(today, true)).toBe(
      'Wed, Dec 23, so far: 1 review for $0.40, 0 errors, 1,200 log lines, spans not counted',
    )
  })

  test('a pointer past either edge still reads the nearest day', () => {
    expect([columnAt(-0.2, 30), columnAt(0.5, 30), columnAt(1.4, 30)]).toEqual([0, 15, 29])
    expect(columnAt(0.5, 0)).toBeNull()
  })
})

describe('reviewReport', () => {
  const idle = { ...activity, medianReviewSeconds: null }

  test('leaves out what nobody reported, and is nothing when nothing was measured', () => {
    const report = reviewReport({ activity, reviewer: week })
    expect(report?.facts).toEqual([
      { value: '80s', label: 'median time' },
      { value: '250', label: 'tokens read' },
      { value: '25', label: 'written' },
    ])
    expect(report?.basis).toBe('From 4 reviews in the last 7 days, 1 failed.')
    expect(reviewReport({ activity: idle, reviewer: null })).toBeNull()
    expect(reviewReport({ activity: idle, reviewer: { ...week, meteredReviews7d: 0 } })).toBeNull()
  })

  test('turns and cost join once a worker reports them', () => {
    const reviewer = { ...week, turnsPerReview7d: 8.6, costUsd7d: 1.2, pricedReviews7d: 4 }
    const report = reviewReport({ activity, reviewer })
    expect(report?.facts.slice(-2)).toEqual([
      { value: '9', label: 'turns' },
      { value: '$0.30', label: 'paid' },
    ])
    expect(report?.basis).toEndWith('The week cost $1.20.')
  })

  test('a review without a price is counted out, not averaged in as free', () => {
    const reviewer = { ...week, costUsd7d: 1.2, pricedReviews7d: 3 }
    const report = reviewReport({ activity, reviewer })
    expect(report?.facts.at(-1)?.value).toBe('$0.40')
    expect(report?.basis).toEndWith('$1.20, not counting 1 review without a price.')
  })

  test('no price is said while no provider names one, nor by a worker from before', () => {
    for (const cost of [{ costUsd7d: null, pricedReviews7d: 0 }, {}]) {
      const report = reviewReport({ activity, reviewer: { ...week, ...cost } })
      expect(JSON.stringify(report)).not.toContain('$')
    }
  })
})
