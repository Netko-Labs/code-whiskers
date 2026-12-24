import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getOverview } from '../src/queries'
import { reviewVerdictsOf } from '../src/queries/releases/release-commits'

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000)

const pushed = (patch: Partial<Review>) =>
  db
    .insert(reviewTable)
    .values({ owner: 'acme', repo: 'shop', prNumber: 1, headSha: 'a'.repeat(40), ...patch })

beforeEach(async () => {
  await emptyTestDatabase(db)
})

describe('a push that a newer one, or the merge, took the point from', () => {
  test('is no review in the overview', async () => {
    await pushed({ status: 'completed' })
    await pushed({ status: 'failed' })
    await pushed({ status: 'superseded' })
    const { totals } = await getOverview({ range: '24h' })
    expect(totals).toMatchObject({ reviews: 2, failedReviews: 1 })
  })

  test('leaves the verdict before it standing in the release that has the merge', async () => {
    await pushed({ status: 'completed', verdict: 'approve', createdAt: minutesAgo(5) })
    await pushed({ status: 'superseded', createdAt: minutesAgo(1) })
    await pushed({ prNumber: 2, status: 'superseded' })
    const verdicts = await reviewVerdictsOf('acme/shop', [1, 2])
    expect([...verdicts]).toMatchObject([[1, { status: 'completed', verdict: 'approve' }]])
  })
})
