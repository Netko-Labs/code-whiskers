import { describe, expect, test } from 'bun:test'
import type { TriageActivity } from '@/integrations/studio-api'
import { issueRing } from '../../../shared/ring-state'
import { activityView, newestFirst } from './activity'
import { spreadOf } from './spread'
import { firstPeriodOf, standingOf } from './standing'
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

describe('activityView', () => {
  const entry = (overrides: Partial<TriageActivity>): TriageActivity => ({
    id: '1',
    kind: 'resolved',
    actorUserId: 'u1',
    actorName: 'Ana',
    actorImage: null,
    data: null,
    body: null,
    createdAt: NOW,
    ...overrides,
  })

  test('a person resolving in the next release, with the release it waits on', () => {
    const view = activityView(
      entry({ data: { mode: 'next_release', release: 'a1b2c3d4e5f6a7b8' } }),
    )
    expect(view).toMatchObject({
      who: 'Ana',
      ring: null,
      text: 'resolved this in the release after a1b2c3d',
    })
    expect(activityView(entry({ data: { mode: 'next_release' } })).text).toBe(
      'resolved this in the next release',
    )
  })

  test('assigning says who has it now, and taking it is not assigning it to oneself', () => {
    const assigned = (data: Record<string, unknown>) =>
      activityView(entry({ kind: 'assigned', data })).text
    expect(assigned({ assigneeUserId: 'u2', assigneeName: 'Teo' })).toBe('assigned this to Teo')
    expect(assigned({ assigneeUserId: 'u1', assigneeName: 'Ana' })).toBe('took this')
    expect(assigned({ assigneeUserId: null, assigneeName: null })).toBe('unassigned this')
  })

  test('what nobody did is Whiskers saying what it saw', () => {
    const view = activityView(
      entry({
        kind: 'regressed',
        actorUserId: null,
        actorName: null,
        data: { eventId: 'e1', release: 'v2.0.0' },
      }),
    )
    expect(view).toMatchObject({
      who: 'Whiskers',
      ring: { state: 'broken' },
      text: 'saw it again in v2.0.0',
    })
  })

  test('what brought an issue back has the ring the issue got by it', () => {
    const back = entry({ kind: 'unarchived', actorUserId: null, actorName: null })
    const issue = issueWith({ badges: ['returned'], unarchivedAt: NOW, level: 'warning' })
    expect(activityView(back, issue.level).ring).toEqual(issueRing(issue))
    expect(activityView(back, 'error').ring).toMatchObject({ state: 'open', tone: 'error' })
  })

  test('someone who left is still not Whiskers', () => {
    expect(activityView(entry({ actorName: null }))).toMatchObject({
      who: 'Former member',
      ring: null,
    })
  })

  test('a comment carries its body; archiving says what it waits for', () => {
    const archived = (data: Record<string, unknown>) =>
      activityView(entry({ kind: 'archived', data })).text
    expect(activityView(entry({ kind: 'commented', body: 'on it' })).body).toBe('on it')
    expect(archived({ mode: 'events', count: 100 })).toBe('archived this until 100 more events')
    expect(archived({ mode: 'until', until: '2026-12-28T10:00:00Z' })).toStartWith(
      'snoozed this until Mon',
    )
  })

  test('the newest entry comes first', () => {
    const entries = [entry({ id: 'old', createdAt: daysAgo(2) }), entry({ id: 'new' })]
    expect(newestFirst(entries).map(({ id }) => id)).toEqual(['new', 'old'])
  })
})
