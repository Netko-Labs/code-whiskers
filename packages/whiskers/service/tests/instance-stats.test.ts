import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getInstanceStats } from '../src/queries'

const DAY_MS = 24 * 60 * 60 * 1000

const reviewed = (patch: Partial<Review>) =>
  db.insert(reviewTable).values({
    owner: 'acme',
    repo: 'shop',
    prNumber: 1,
    headSha: 'a'.repeat(40),
    status: 'completed',
    inputTokens: 100,
    ...patch,
  })

beforeEach(async () => {
  await emptyTestDatabase(db)
})

describe('a week of reviews', () => {
  test('costs what the providers that name a price asked for', async () => {
    await reviewed({ costUsd: 0.25, turns: 10 })
    await reviewed({ costUsd: 0.5, turns: 20, status: 'failed' })
    await reviewed({ costUsd: null })
    await reviewed({ costUsd: 9, turns: 90, createdAt: new Date(Date.now() - 8 * DAY_MS) })
    const { reviewer } = await getInstanceStats()
    expect(reviewer).toMatchObject({
      costUsd7d: 0.75,
      pricedReviews7d: 2,
      meteredReviews7d: 3,
      turnsPerReview7d: 15,
    })
  })

  test('has an unknown cost, not a free one, while no provider names a price', async () => {
    await reviewed({ costUsd: null })
    const { reviewer } = await getInstanceStats()
    expect(reviewer).toMatchObject({ costUsd7d: null, pricedReviews7d: 0, turnsPerReview7d: null })
  })

  test('remembers that a review ever finished, which one that failed or still runs does not', async () => {
    await reviewed({ status: 'failed' })
    await reviewed({ status: 'running' })
    await reviewed({ status: 'superseded' })
    expect((await getInstanceStats()).activity.completedReviews).toBe(0)
    await reviewed({ createdAt: new Date(Date.now() - 400 * DAY_MS) })
    expect((await getInstanceStats()).activity.completedReviews).toBe(1)
  })

  test('leaves out pushes that were never reviewed, but not what was spent on them', async () => {
    await reviewed({})
    await reviewed({ status: 'superseded', costUsd: 0.1 })
    const { activity, reviewer } = await getInstanceStats()
    expect(activity).toMatchObject({ reviews24h: 1, reviews7d: 1, failed7d: 0, inFlight: 0 })
    expect(reviewer).toMatchObject({ costUsd7d: 0.1 })
  })
})

test('what waits for its turn is under way as much as what is being read', async () => {
  await reviewed({ status: 'pending' })
  await reviewed({ status: 'running' })
  await reviewed({ status: 'failed' })
  expect((await getInstanceStats()).activity.inFlight).toBe(2)
})
