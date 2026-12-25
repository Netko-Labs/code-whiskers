import { beforeEach, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { asc } from 'drizzle-orm'
import { createFindings, restartReview } from '../src/mutations'
import { getReview } from '../src/queries'
import { MAX_RESTARTS } from '../src/review/run/constants'
import { insertReview } from './support/reviews'

let lost: Review

beforeEach(async () => {
  await emptyTestDatabase(db)
  lost = await insertReview({
    owner: 'acme',
    repo: 'shop',
    prNumber: 41,
    headSha: 'aaaaaaa1',
    status: 'running',
    diffScope: 'full',
  })
})

test('a lost review is queued again where nothing says what became of its pull request', async () => {
  expect(await restartReview(lost, MAX_RESTARTS)).toBe('restarted')
  const rows = await db.select().from(reviewTable).orderBy(asc(reviewTable.createdAt))
  expect(rows).toMatchObject([
    { id: lost.id, status: 'superseded' },
    { headSha: lost.headSha, status: 'pending', diffScope: 'full' },
  ])
})

test('a lost review keeps none of the findings its worker had stored', async () => {
  await createFindings([
    {
      reviewId: lost.id,
      file: 'src/cart.ts',
      line: 11,
      severity: 'high',
      category: 'bug',
      title: 'Totals skip the last item',
      body: 'Why.',
    },
  ])
  await restartReview(lost, MAX_RESTARTS)
  expect((await getReview(lost.id))?.findings).toEqual([])
})
