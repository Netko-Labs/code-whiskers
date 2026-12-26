import { describe, expect, test } from 'bun:test'
import type { PreviewedRule, WeekHistory } from './types'
import {
  dayTicks,
  describeColumn,
  isSavable,
  latestText,
  peakText,
  quietReason,
  timesText,
} from './utils'

const STEP_MS = 6 * 3_600_000
const history = (volumes: number[], start = '2026-12-16T15:00:00'): WeekHistory => ({
  unit: 'events',
  stepMs: STEP_MS,
  buckets: volumes.map((volume, index) => ({
    at: new Date(new Date(start).getTime() + index * STEP_MS),
    volume,
    firings: 0,
  })),
})

test('timesText does not claim more than was counted', () => {
  expect(timesText({ count: 1, isCapped: false })).toBe('once')
  expect(timesText({ count: 200, isCapped: true })).toBe('at least 200 times')
})

test('a save is promised while the worker is away, never while studio is', () => {
  const rule = { projectIds: [] as string[] } as PreviewedRule
  expect(isSavable(rule, 'unreachable')).toBe(true)
  expect(isSavable(rule, 'away')).toBe(false)
  expect(isSavable({ ...rule, projectIds: ['7'] }, 'unreachable')).toBe(false)
})

test('a list of the latest few says how many it leaves out', () => {
  expect(latestText(3, { count: 9, isCapped: false })).toBe('The latest 3 of 9')
  expect(latestText(3, { count: 5000, isCapped: true })).toBe('The latest 3 of at least 5,000')
  expect(latestText(3, { count: 3, isCapped: false })).toBeNull()
})

test('the days are the reader’s own, and none hangs over the edge', () => {
  const week = Array.from({ length: 28 }, () => 1)
  const ticks = dayTicks(history(week))
  expect(ticks.map((tick) => tick.label)).toEqual(['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'])
  expect(ticks[0]?.offset).toBeCloseTo(9 / (7 * 24))
  // The seventh midnight is six hours from the right edge: no room for its name.
  expect(dayTicks(history(week, '2026-12-16T06:00:00'))).toHaveLength(6)
})

describe('quietReason', () => {
  const spike: PreviewedRule = {
    triggers: ['issue_frequency'],
    windowMinutes: 60,
    projectIds: [],
    environment: null,
    minLevel: null,
    release: null,
  }

  test('a bar nothing reached names what came closest', () => {
    expect(quietReason({ history: history([4, 2]), peak: 5 }, spike)).toBe(
      'The busiest issue got 5 events in 1 hour.',
    )
    const noisy: PreviewedRule = { ...spike, triggers: ['error_rate'], windowMinutes: 10 }
    expect(quietReason({ history: history([4, 2]), peak: 1 }, noisy)).toBe(
      'The busiest project got 1 error in 10 minutes.',
    )
  })

  test('the filters are only blamed for silence when the rule has some', () => {
    const silence = { history: history([0, 0]) }
    expect(quietReason(silence, spike)).toBe('No error arrived in 7 days.')
    expect(quietReason(silence, { ...spike, environment: 'production' })).toContain('the filters')
    expect(quietReason(silence, { ...spike, projectIds: ['1'] })).toContain('the filters')

    // An environment left over from an error rule does not narrow which reviews count.
    const reviews = { history: { ...history([0, 0]), unit: 'reviews' as const } }
    expect(quietReason(reviews, { ...spike, environment: 'production' })).toBe(
      'No review finished in 7 days.',
    )
  })

  test('an older worker’s answer has no history to explain', () => {
    expect(quietReason({}, spike)).toBeNull()
  })
})

test('the peak names the hours it was counted over, not the window of the rule', () => {
  expect(peakText(history([4, 1_200]))).toBe('peak 1,200 in 6h')
})

test('one column reads out as a span, its volume and what the rule makes of it', () => {
  const week = history([42])
  const [bucket] = week.buckets
  expect(bucket && describeColumn({ ...bucket, firings: 2 }, week)).toBe(
    'Wed 15:00–21:00 · 42 errors · fires 2 times',
  )
})
