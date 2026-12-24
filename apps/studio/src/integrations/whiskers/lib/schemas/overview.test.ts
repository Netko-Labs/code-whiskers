import { describe, expect, test } from 'bun:test'
import { whiskersOverviewSchema } from './overview'

describe('whiskersOverviewSchema', () => {
  test("reads a worker that doesn't count deploys, blocks or new events yet", () => {
    const counts = { events: 3, newIssues: 1, regressions: 0, reviews: 2, failedReviews: 0 }
    const answer = whiskersOverviewSchema.parse({
      summary: { events: 3, issues: 1 },
      range: '7d',
      stepMs: 21_600_000,
      series: [{ ...counts, bucket: '2026-12-20T00:00:00.000Z' }],
      totals: { ...counts, unresolved: 1 },
    })
    expect(answer.deploys).toBeUndefined()
    expect(answer.totals.blockingReviews).toBeUndefined()
    expect(answer.series[0]?.events).toBe(3)
  })
})
