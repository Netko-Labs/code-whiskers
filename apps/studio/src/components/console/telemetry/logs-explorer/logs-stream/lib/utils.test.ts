import { describe, expect, test } from 'bun:test'
import type { WhiskersLog } from '@/integrations/whiskers'
import type { TailInput, TailState } from './types'
import {
  dayBands,
  isPauseOf,
  newestId,
  nextTail,
  startTail,
  waitingLines,
  withNewest,
  withOlder,
  withToggled,
} from './utils'

const HOUR = 3_600_000
const NOW = new Date(2026, 11, 23, 12).getTime()
const LIVE = { sinceMs: HOUR }

const line = (id: number, at = NOW - id): WhiskersLog => ({
  id,
  projectId: 'p',
  service: 'api',
  level: 'INFO',
  message: `line ${id}`,
  attributes: {},
  traceId: null,
  spanId: null,
  environment: null,
  timestamp: new Date(at),
})
const lines = (...ids: number[]) => ids.map((id) => line(id))

const read = (tail: TailState, patch: Partial<TailInput> = {}) =>
  nextTail(
    tail,
    {
      filterKey: 'a',
      window: LIVE,
      lines: lines(9, 8),
      isSettled: true,
      isAway: false,
      ...patch,
    },
    NOW,
  )
const following = read(startTail('a', LIVE))

describe('following the newest lines', () => {
  test('at the top nothing is held, and what was there first does not count as new', () => {
    expect(following.held).toBeNull()
    expect(following.seenId).toBe(9)
    expect(read(following, { lines: lines(11, 10, 9) }).seenId).toBe(9)
  })

  test('the newest id is the highest one, not the first: a late line stands lower down', () => {
    expect(newestId(lines(4, 12, 7))).toBe(12)
  })
})

describe('reading', () => {
  test('scrolling away holds the lines, and later ones wait until the reader is back', () => {
    const away = read(following, { isAway: true })
    expect(away.held).toEqual(lines(9, 8))
    const later = read(away, { isAway: true, lines: lines(12, 11, 9, 8) })
    expect(later.held).toEqual(lines(9, 8))
    expect(waitingLines(later, lines(12, 11, 9, 8))).toBe(2)
    expect(read(later).held).toBeNull()
  })

  test('an empty list is not held: its first line is shown, not announced as waiting', () => {
    const empty = read(startTail('a', LIVE), { lines: [], isAway: true })
    expect(empty.held).toBeNull()
    const first = read(empty, { lines: lines(12), isAway: true })
    expect(waitingLines(first, lines(12))).toBe(0)
  })

  test('lines being read stay when the last hour has run out of them', () => {
    const away = read(following, { isAway: true })
    expect(read(away, { isAway: true, lines: [] }).held).toEqual(lines(9, 8))
  })

  test('an open line holds the list too, even at the top', () => {
    const open = read(withToggled(following, 8))
    expect(open.held).not.toBeNull()
    expect(read(withToggled(open, 8)).held).toBeNull()
  })

  test('older lines continue from the last one on screen, whatever arrived since', () => {
    const away = read(following, { isAway: true })
    expect(withOlder(away, lines(12, 11)).before).toBe(8)
  })

  test('older lines asked for with the top in sight stay until the reader left it and is back', () => {
    const asked = read(withOlder(following, lines(9, 8)), { lines: lines(12, 9, 8) })
    expect(asked).toMatchObject({ held: lines(9, 8), before: 8 })
    expect(read(asked)).toBe(asked)

    const away = read(asked, { isAway: true })
    expect(away).toMatchObject({ held: lines(9, 8), before: 8 })
    expect(read(away)).toMatchObject({ held: null, before: undefined })
  })

  test('letting the new lines in lets go of the older ones, and the new still stand out', () => {
    const asked = withOlder(read(withToggled(following, 8)), lines(9, 8))
    const newest = read(withNewest(asked), { lines: lines(12, 9, 8) })
    expect(newest).toMatchObject({ held: null, before: undefined, seenId: 9 })
    expect(newest.openIds.size).toBe(0)
  })

  test('closing a line at the top leaves the older ones where they are', () => {
    const open = withOlder(read(withToggled(following, 8)), lines(9, 8))
    expect(read(withToggled(open, 8))).toMatchObject({ held: lines(9, 8), before: 8 })
  })
})

describe('changing what is shown', () => {
  test('another filter starts over and does not hold the lines of the last one', () => {
    const away = read(withToggled(read(following, { isAway: true }), 9), { isAway: true })
    const next = read(away, { filterKey: 'b', isAway: true, isSettled: false })
    expect(next).toMatchObject({ filterKey: 'b', held: null, seenId: null })
    expect(next.openIds.size).toBe(0)
  })

  test('pausing keeps every line where it is', () => {
    const paused = { from: NOW - HOUR, to: NOW }
    const away = withOlder(read(following, { isAway: true }), lines(9, 8))
    const next = read(away, { window: paused, lines: lines(12, 9, 8), isSettled: false })
    expect(next.held).toEqual(lines(9, 8))
    expect(next.before).toBe(8)
    expect(next.readWindow).toEqual(LIVE)
  })

  test('the lines of the last filter are not held while the next ones are on their way', () => {
    const loading = { filterKey: 'b', isSettled: false }
    const next = read(following, loading)
    expect(withOlder(next, lines(9, 8))).toBe(next)

    const window = { from: NOW - HOUR, to: NOW }
    const paused = read(next, { ...loading, window })
    expect(paused).toMatchObject({ window, held: null })
    expect(read(paused, { filterKey: 'b', window, lines: lines(7, 5) }).held).toBeNull()
  })

  test('a range picked from the menu or the chart is not a pause', () => {
    expect(isPauseOf(LIVE, { from: NOW - HOUR, to: NOW - 200 }, NOW)).toBe(true)
    expect(isPauseOf(LIVE, { from: NOW - 5 * HOUR, to: NOW }, NOW)).toBe(false)
    expect(isPauseOf(LIVE, { from: NOW - 2 * HOUR, to: NOW - HOUR }, NOW)).toBe(false)
    expect(isPauseOf({ from: 1, to: 2 }, { from: NOW - HOUR, to: NOW }, NOW)).toBe(false)
  })

  test('changes nothing when nothing changed, or it would render forever', () => {
    expect(read(following)).toBe(following)
    const away = read(following, { isAway: true })
    expect(read(away, { isAway: true })).toBe(away)
  })
})

describe('days', () => {
  test('are named once a line is not from today', () => {
    const now = new Date(NOW)
    expect(dayBands([line(1), line(2)], now).map((day) => day.label)).toEqual([undefined])
    const days = dayBands([line(3), line(2, NOW - 13 * HOUR), line(1, NOW - 60 * HOUR)], now)
    expect(days.map((day) => day.label)).toEqual(['Today', 'Yesterday', 'Dec 21'])
  })
})
