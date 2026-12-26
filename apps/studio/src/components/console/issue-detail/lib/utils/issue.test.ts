import { describe, expect, test } from 'bun:test'
import { spreadOf } from './spread'
import { firstPeriodOf, lastChangeOf, standingOf } from './standing'
import { detailWith, issueWith } from './test-fixtures'

const NOW = new Date('2026-12-24T10:00:00Z')
const DAY = 24 * 60 * 60 * 1_000

const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY)

describe('standingOf', () => {
  test('an open issue says whether it still happens', () => {
    expect(standingOf(issueWith(), NOW).lead).toBe('Still happening')
    expect(standingOf(issueWith({ lastSeen: daysAgo(3) }), NOW).lead).toBe('Quiet for 3d')
  })

  test('one event is not something that keeps happening, nor two moments', () => {
    const once = issueWith({ eventCount: 1, firstRelease: 'shop@1', lastRelease: 'shop@1' })
    expect(standingOf(once, NOW)).toEqual({
      lead: 'Happened once',
      isOnce: true,
      isOneRelease: false,
    })
    expect(standingOf({ ...once, status: 'resolved', resolvedAt: daysAgo(2) }, NOW)).toMatchObject({
      lead: 'Resolved 2d ago',
      isOnce: true,
    })
    expect(standingOf({ ...once, eventCount: 2 }, NOW)).toEqual({
      lead: 'Still happening',
      isOnce: false,
      isOneRelease: true,
    })
  })

  test('a decision outranks the clock', () => {
    expect(standingOf(issueWith({ status: 'resolved', resolvedAt: daysAgo(2) }), NOW).lead).toBe(
      'Resolved 2d ago',
    )
    expect(
      standingOf(issueWith({ badges: ['regressed'], regressedAt: daysAgo(1) }), NOW).lead,
    ).toBe('Came back 1d ago')
    expect(
      standingOf(issueWith({ badges: ['returned'], unarchivedAt: daysAgo(1) }), NOW).lead,
    ).toBe('Back from the archive 1d ago')
  })

  test('the first look fits the issue: a day for one that began today, a fortnight for the rest', () => {
    expect(firstPeriodOf(issueWith({ firstSeen: daysAgo(0.5) }), NOW)).toBe('24h')
    expect(firstPeriodOf(issueWith({ firstSeen: daysAgo(5) }), NOW)).toBe('14d')
    expect(firstPeriodOf(undefined, NOW)).toBe('14d')
  })
})

describe('spreadOf', () => {
  const spread = spreadOf(
    detailWith({
      environments: [
        { name: 'staging', count: 1 },
        { name: 'production', count: 3 },
      ],
      releases: [{ name: 'shop@1', count: 4, firstSeen: NOW }],
      tags: [
        { key: 'os', values: [{ value: 'Linux', count: 4 }] },
        {
          key: 'browser',
          values: [
            { value: 'Chrome', count: 5 },
            { value: 'Safari', count: 3 },
            { value: 'Firefox', count: 1 },
            { value: 'Edge', count: 1 },
          ],
        },
      ],
    }),
  )

  test('what differs is shared out, largest first, the tail as one', () => {
    expect(spread.varied).toEqual([
      {
        key: 'environment',
        shares: [
          { value: 'production', percent: 75 },
          { value: 'staging', percent: 25 },
        ],
      },
      {
        key: 'browser',
        shares: [
          { value: 'Chrome', percent: 50 },
          { value: 'Safari', percent: 30 },
          { value: 'other', percent: 20 },
        ],
      },
    ])
  })

  test('what never differs is told apart', () => {
    expect(spread.constant).toEqual([
      { key: 'release', value: 'shop@1' },
      { key: 'os', value: 'Linux' },
    ])
  })
})

test('what was done with it last is what a press that came too late is told', () => {
  const words = (patch: Parameters<typeof issueWith>[0]) => lastChangeOf(issueWith(patch))
  expect(words({ status: 'resolved' })).toBe('resolved')
  expect(words({ status: 'archived' })).toBe('archived')
  expect(words({ status: 'archived', archivedUntil: NOW })).toBe('snoozed')
  expect(words({})).toBe('reopened')
})
