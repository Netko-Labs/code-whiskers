import { beforeAll, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  deployTable,
  eventTable,
  issueTable,
  projectTable,
  releaseTable,
  reviewTable,
  TEST_EVENT_FINGERPRINT,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getOverview, overviewWindowOf } from '../src/queries/tracker'
import { OVERVIEW_DEPLOYS } from '../src/queries/tracker/constants'

const NOW = new Date('2026-10-04T12:34:56.000Z')
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

describe('overviewWindowOf', () => {
  test('24h is hourly and ends with the hour holding now', () => {
    const window = overviewWindowOf('24h', NOW)
    expect(window.length).toBe(24)
    expect(window.stepMs).toBe(HOUR)
    expect(window.start.toISOString()).toBe('2026-10-03T13:00:00.000Z')
    expect(window.start.getTime() + 23 * HOUR).toBe(new Date('2026-10-04T12:00:00.000Z').getTime())
  })

  test('7d is 28 six-hour buckets aligned to the step', () => {
    const window = overviewWindowOf('7d', NOW)
    expect(window.length).toBe(28)
    expect(window.start.getTime() % (6 * HOUR)).toBe(0)
    expect(window.start.toISOString()).toBe('2026-09-27T18:00:00.000Z')
  })

  test('30d is daily, starting at a UTC midnight', () => {
    const window = overviewWindowOf('30d', NOW)
    expect(window.length).toBe(30)
    expect(window.start.toISOString()).toBe('2026-09-05T00:00:00.000Z')
  })

  test("30d follows the reader's midnight, west or east of UTC", () => {
    const evening = new Date('2026-12-24T02:00:00.000Z')
    const bogota = overviewWindowOf('30d', evening, 300)
    expect(bogota.start.toISOString()).toBe('2026-11-24T05:00:00.000Z')
    expect(overviewWindowOf('30d', evening, -540).start.toISOString()).toBe(
      '2026-11-24T15:00:00.000Z',
    )
  })

  test('the same bucket answers for any instant inside it', () => {
    const later = new Date('2026-10-04T12:59:59.000Z')
    expect(overviewWindowOf('24h', later).start).toEqual(overviewWindowOf('24h', NOW).start)
  })
})

describe('getOverview', () => {
  const window = overviewWindowOf('24h', NOW)
  const at = (bucket: number, minutes = 30) =>
    new Date(window.start.getTime() + bucket * HOUR + minutes * MINUTE)
  const longAgo = new Date(NOW.getTime() - 90 * 24 * HOUR)

  const issue = async (
    fingerprint: string,
    fields: Partial<typeof issueTable.$inferInsert>,
    events: Date[],
  ) => {
    const [row] = await db
      .insert(issueTable)
      .values({ projectId: '1', fingerprint, title: fingerprint, lastSeen: NOW, ...fields })
      .returning({ id: issueTable.id, projectId: issueTable.projectId })
    if (!row) throw new Error('the issue was not stored')
    await db.insert(eventTable).values(
      events.map((receivedAt) => ({
        projectId: row.projectId,
        issueId: row.id,
        message: fingerprint,
        payload: {},
        receivedAt,
      })),
    )
  }

  const review = (fields: Partial<typeof reviewTable.$inferInsert>) => ({
    owner: 'acme',
    repo: 'web',
    prNumber: 7,
    headSha: 'abc1234',
    status: 'completed' as const,
    ...fields,
  })

  beforeAll(async () => {
    await emptyTestDatabase(db)
    await db.insert(projectTable).values({ id: '1', name: 'web', repository: 'acme/web' })
    await issue('new', { firstSeen: at(10) }, [at(10), at(10, 40), at(12)])
    await issue('back', { firstSeen: longAgo, regressedAt: at(12) }, [at(10), at(12), at(12, 45)])
    await issue('new but dealt with', { firstSeen: at(10), status: 'resolved' }, [at(10)])
    await issue(TEST_EVENT_FINGERPRINT, { firstSeen: at(10) }, [at(10)])
    await db
      .insert(reviewTable)
      .values([
        review({ createdAt: at(4, 55), completedAt: at(5, 5), verdict: 'request_changes' }),
        review({ createdAt: at(4), completedAt: at(4, 31), status: 'superseded' }),
        review({ createdAt: at(23, 5), status: 'running' }),
        review({ owner: 'Umbrella', repo: 'lab', createdAt: at(3), completedAt: at(3, 40) }),
      ])
    const [release] = await db
      .insert(releaseTable)
      .values({ projectId: '1', version: '1.4.2' })
      .returning({ id: releaseTable.id })
    if (!release) throw new Error('the release was not stored')
    await db.insert(deployTable).values(
      Array.from({ length: OVERVIEW_DEPLOYS + 5 }, () => ({
        releaseId: release.id,
        environment: 'production',
        deployedAt: at(8),
      })),
    )
  })

  test('says how much of a bucket came from an open issue that arrived in it', async () => {
    const { series, totals } = await getOverview({ range: '24h', projectIds: ['1'] }, NOW)
    expect(series[10]).toMatchObject({ events: 4, newIssues: 2, newEvents: 2 })
    expect(series[12]).toMatchObject({ events: 3, regressions: 1, newEvents: 2 })
    expect(totals).toMatchObject({ events: 7, newEvents: 4, unresolved: 2 })
  })

  test('back from the archive is back too, and an issue counts where it came back last', async () => {
    await db.insert(projectTable).values({ id: '2', name: 'api' })
    const both = { firstSeen: longAgo, regressedAt: at(3), unarchivedAt: at(14) }
    await issue('back twice', { ...both, projectId: '2' }, [at(3), at(14), at(14, 45), at(16)])
    const { series, totals } = await getOverview({ range: '24h', projectIds: ['2'] }, NOW)
    expect(series[14]).toMatchObject({ events: 2, regressions: 1, newEvents: 2 })
    expect(totals).toMatchObject({ events: 4, regressions: 1, newEvents: 2 })
  })

  test('a review counts when it finished; one a newer push overtook never happened', async () => {
    const { series, totals } = await getOverview({ range: '24h', repository: 'acme/web' }, NOW)
    expect(series[4]?.reviews).toBe(0)
    expect(series[5]).toMatchObject({ reviews: 1, blockingReviews: 1 })
    expect(series[23]?.reviews).toBe(1)
    expect(totals.reviews).toBe(2)
  })

  test('an organization counts its own reviews, also with no project linked to any of them', async () => {
    const reviewsOf = async (scope: { owner?: string; projectIds?: string[] }) =>
      (await getOverview({ range: '24h', ...scope }, NOW)).totals.reviews
    expect(await reviewsOf({})).toBe(3)
    expect(await reviewsOf({ owner: 'umbrella', projectIds: ['none'] })).toBe(1)
    expect(await reviewsOf({ owner: 'acme', projectIds: ['1'] })).toBe(2)
  })

  test('the test event proves a connection: it is no error, no new issue and nothing open', async () => {
    const { series, totals } = await getOverview({ range: '24h', projectIds: ['1'] }, NOW)
    expect(series[10]).toMatchObject({ events: 4, newIssues: 2 })
    expect(totals.unresolved).toBe(2)
  })

  test('counts every deploy, also past the ones it lists', async () => {
    const { deploys, series, totals } = await getOverview({ range: '24h' }, NOW)
    expect(deploys).toHaveLength(OVERVIEW_DEPLOYS)
    expect(series[8]?.deployCount).toBe(OVERVIEW_DEPLOYS + 5)
    expect(totals.deployCount).toBe(OVERVIEW_DEPLOYS + 5)
  })

  test('a scope that names no project reads nothing instead of failing', async () => {
    const { totals, deploys } = await getOverview({ range: '24h', projectIds: ['none'] }, NOW)
    expect(totals).toMatchObject({ events: 0, newEvents: 0, reviews: 0, deployCount: 0 })
    expect(deploys).toEqual([])
  })
})
