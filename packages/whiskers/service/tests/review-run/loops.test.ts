import { expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { startReviewLoops, stopReviews } from '../../src/review'
import { LOST_AFTER_MS } from '../../src/review/run/constants'
import { allDone, github, openPull, sha, statuses, until, useFakeWorld } from './support'

useFakeWorld()

test('a worker that starts takes up at once what the one before it left', async () => {
  openPull()
  await db.insert(reviewTable).values({
    owner: 'acme',
    repo: 'shop',
    prNumber: 1,
    headSha: sha('a'),
    status: 'running',
    heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS),
  })
  startReviewLoops()
  await until('a verdict', () => github.reviews.length === 1)
  await allDone()
  await stopReviews()
  expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
})
