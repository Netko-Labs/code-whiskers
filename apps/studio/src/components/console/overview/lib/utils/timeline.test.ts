import { describe, expect, test } from 'bun:test'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { WhiskersIssue, WhiskersOverview, WhiskersProject } from '@/integrations/whiskers'
import { itemOf, pullRow, reviewRow } from '../../../shared/console-fixtures'
import type { ConsoleItem } from '../../../shared/console-model'
import { resolveScope, UNSCOPED } from '../../../shared/console-scope'
import { barOf, freshEventsOf, isFiringInScope, lanesOf, markOf, timelineOf } from './timeline'

const HOUR = 60 * 60 * 1000
const QUIET = {
  events: 0,
  newEvents: 0,
  newIssues: 0,
  regressions: 0,
  reviews: 0,
  blockingReviews: 0,
  failedReviews: 0,
}
const start = new Date(2026, 11, 20, 0, 0)
const hourAt = (hours: number) => new Date(start.getTime() + hours * HOUR)

/** Four six-hour buckets. */
function overview(patch: Partial<WhiskersOverview> = {}) {
  return {
    range: '7d',
    stepMs: 6 * HOUR,
    series: Array.from({ length: 4 }, (_, index) => ({ ...QUIET, bucket: hourAt(index * 6) })),
    deploys: [],
    totals: { ...QUIET, unresolved: 0 },
    ...patch,
  } satisfies WhiskersOverview
}

const deploy = (id: string, deployedAt: Date) => ({
  id,
  projectId: '1',
  version: id,
  environment: 'production',
  deployedAt,
})
const firing = (createdAt: Date, projectId: string | null = '1') =>
  ({ id: createdAt.toISOString(), createdAt, projectId }) as AlertFiring
const timeline = (patch: Partial<Parameters<typeof timelineOf>[0]> = {}) =>
  timelineOf({ overview: overview(), firings: [], attention: [], ...patch })

const CALM = { alertsFiring: 0, alertsArmed: 2 }

describe('isFiringInScope', () => {
  const organizations = [
    { installationId: 1, login: 'Acme' },
    { installationId: 2, login: 'other' },
  ]
  const ofProject = { projectId: '1', installationId: 1 }
  const ofReview = { projectId: null, installationId: 1 }

  test('an organization shows its own firings, also those that name no project', () => {
    const projects = [{ id: '1', repository: 'acme/web' }] as WhiskersProject[]
    const isIn = (login: string, firing: Parameters<typeof isFiringInScope>[0]) =>
      isFiringInScope(firing, resolveScope(null, projects, login), organizations)
    expect([isIn('acme', ofProject), isIn('acme', ofReview)]).toEqual([true, true])
    expect([isIn('other', ofProject), isIn('other', ofReview)]).toEqual([false, false])
  })

  test('without a scope every firing shows', () => {
    expect(isFiringInScope(ofProject, UNSCOPED, [])).toBe(true)
    expect(isFiringInScope(ofReview, UNSCOPED, [])).toBe(true)
  })
})

describe('timelineOf', () => {
  test("deploys and firings land in the worker's buckets; what is outside is dropped", () => {
    const { buckets, firings } = timeline({
      overview: overview({
        deploys: [
          deploy('late', hourAt(23)),
          deploy('early', hourAt(-1)),
          deploy('first', hourAt(6)),
        ],
      }),
      firings: [firing(hourAt(40)), firing(hourAt(5))],
    })
    expect(buckets.map((bucket) => bucket.deploys.map(({ id }) => id))).toEqual([
      [],
      ['first'],
      [],
      ['late'],
    ])
    expect(buckets[0]?.firings).toHaveLength(1)
    expect(firings).toBe(1)
  })

  test('what still needs someone stands where it started, not where it was last seen', () => {
    const issue = (badges: string[], patch: Partial<WhiskersIssue>) =>
      ({
        id: badges.join(),
        kind: 'error',
        at: hourAt(23),
        issue: { badges, firstSeen: hourAt(1), ...patch },
      }) as ConsoleItem
    const { buckets } = timeline({
      attention: [
        issue(['new'], {}),
        issue(['new', 'regressed'], { regressedAt: hourAt(13) }),
        issue(['returned'], { unarchivedAt: hourAt(19) }),
        { id: 'pr', kind: 'review', at: hourAt(7) } as ConsoleItem,
      ],
    })
    expect(buckets.map((bucket) => bucket.open.map((item) => item.id))).toEqual([
      ['new'],
      ['pr'],
      ['new,regressed'],
      ['returned'],
    ])
  })

  test('nothing loaded yet is an empty clock, not a crash', () => {
    expect(timeline({ overview: undefined }).buckets).toEqual([])
  })

  test('firings that did not load are unknown; a full list says there may be more', () => {
    expect(timeline({ firings: null }).firings).toBeNull()
    const full = Array.from({ length: 100 }, () => firing(hourAt(1)))
    expect(timeline({ firings: full }).isFiringsCapped).toBe(true)
    expect(timeline({ firings: [...full, firing(hourAt(-9))] }).isFiringsCapped).toBe(false)
  })
})

describe('lanesOf', () => {
  test('each lane carries its totals and what in them was new or went wrong', () => {
    const data = overview({
      totals: {
        ...QUIET,
        events: 1,
        newIssues: 1,
        deployCount: 140,
        reviews: 3,
        blockingReviews: 1,
        unresolved: 9,
      },
    })
    const [errors, deploys, reviews, alerts] = lanesOf(data, timeline({ overview: data }), CALM)
    expect(errors).toMatchObject({ total: '1', label: 'error', facts: ['1 new'], isLoud: true })
    expect(deploys).toMatchObject({ total: '140', label: 'deploys', facts: [] })
    expect(reviews).toMatchObject({ facts: ['1 needed changes'], isLoud: false })
    expect(alerts).toMatchObject({ total: '0', facts: ['none firing now'], isLoud: false })
  })

  test('errors nobody has to look at say so', () => {
    const data = overview({ totals: { ...QUIET, events: 40, unresolved: 2 } })
    expect(lanesOf(data, timeline(), CALM)[0]).toMatchObject({ facts: ['nothing new'] })
  })

  test('what is not known is never a zero', () => {
    const data = overview({ deploys: undefined })
    const unknown = { alertsFiring: null, alertsArmed: null }
    const [, deploys, , alerts] = lanesOf(data, timeline({ firings: null }), unknown)
    expect(deploys?.total).toBe('—')
    expect(alerts).toMatchObject({ total: '—', facts: [] })
    const full = timeline({ firings: Array.from({ length: 100 }, () => firing(hourAt(1))) })
    expect(lanesOf(data, full, { alertsFiring: 2, alertsArmed: 0 })[3]).toMatchObject({
      total: '100+',
      facts: ['2 firing now'],
      isLoud: true,
    })
  })

  test('alerts that nothing could raise are not calm', () => {
    const none = { alertsFiring: 0, alertsArmed: 0 }
    expect(lanesOf(overview(), timeline(), none)[3]?.facts).toEqual(['no rule armed'])
  })
})

describe('marks', () => {
  const [empty] = timeline().buckets
  const bucket = (patch: object) => ({ ...(empty as NonNullable<typeof empty>), ...patch })

  test('only the events of what is new or back are red', () => {
    expect(barOf(bucket({ events: 50, newEvents: 10 }), 100)).toEqual({ fresh: 10, known: 40 })
    expect(barOf(bucket({ events: 0 }), 0)).toEqual({ fresh: 0, known: 0 })
  })

  test('a worker that does not split a bucket yet: new trouble colors all of it', () => {
    const older = { events: 50, newEvents: undefined, newIssues: 0, regressions: 1 }
    expect(freshEventsOf(older)).toBe(50)
    expect(freshEventsOf({ ...older, regressions: 0 })).toBe(0)
  })

  test('what is over is a dot, bigger for more; what still needs someone is its ring', () => {
    expect(markOf('reviews', bucket({}))).toBeNull()
    expect(markOf('reviews', bucket({ reviews: 1, failedReviews: 1 }))?.kind).toBe('dot')
    const [few, many] = [1, 9].map((reviews) => markOf('reviews', bucket({ reviews })))
    expect(few).not.toEqual(many)
    const blocked = itemOf({ pulls: [pullRow({ latest: reviewRow({ loopVerdict: 'blocked' }) })] })
    expect(markOf('reviews', bucket({ reviews: 3, open: [blocked] }))).toMatchObject({
      kind: 'ring',
      ring: { state: 'open', tone: 'error' },
    })
    expect(markOf('alerts', bucket({ open: [blocked] }))).toBeNull()
  })
})
