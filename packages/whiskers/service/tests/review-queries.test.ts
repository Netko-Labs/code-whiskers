import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { Review } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { completeReview, createFindings } from '../src/mutations'
import {
  getPullRequestsOfFinding,
  getReviewedPullRequests,
  getReviewRound,
  isReviewRunning,
} from '../src/queries'
import { insertReview } from './support/reviews'

const PR = { owner: 'acme', repo: 'shop', prNumber: 41 }

async function ended(over: Partial<Pick<Review, 'round' | 'diffScope' | 'status'>> = {}) {
  const { status = 'completed', diffScope = 'full', round } = over
  const { id } = await insertReview({ ...PR, headSha: 'aaaaaaa1', status: 'running', round })
  await completeReview(id, {
    status,
    diffScope,
    verdict: 'approve',
    summary: null,
    model: null,
  })
}

const nextRound = () => getReviewRound(PR.owner, PR.repo, PR.prNumber, new Date(Date.now() + 1_000))

beforeEach(async () => await emptyTestDatabase(db))

describe('getReviewRound', () => {
  test('only a push that was read is a round', async () => {
    expect(await nextRound()).toBe(1)
    await ended({ round: 1 })
    await ended({ round: 2, status: 'failed' })
    await ended({ round: 1, diffScope: 'docs' })
    await ended({ round: 1, diffScope: 'delta' })
    expect(await nextRound()).toBe(2)
  })

  test('reviews from before rounds were stored are counted', async () => {
    await ended()
    await ended()
    expect(await nextRound()).toBe(3)
    await ended({ round: 3 })
    expect(await nextRound()).toBe(4)
  })
})

describe('isReviewRunning', () => {
  test.each(['pending', 'running'] as const)(
    'a %s one counts however old it is, since a worker that stops hands it on',
    async (status) => {
      const createdAt = new Date(Date.now() - 86_400_000)
      await insertReview({ ...PR, headSha: 'aaaaaaa1', status, createdAt })
      expect(await isReviewRunning(PR)).toBe(true)
    },
  )

  test('one that ended does not, nor one of another pull request', async () => {
    await ended()
    await ended({ status: 'failed' })
    await ended({ status: 'superseded' })
    await insertReview({ ...PR, prNumber: 42, headSha: 'aaaaaaa1', status: 'running' })
    expect(await isReviewRunning(PR)).toBe(false)
  })
})

describe('the pull requests a decision about a finding reaches', () => {
  const File = 'src/cart.ts'

  let minute = 0

  async function raisedOn(prNumber: number, title: string, file = File, repo = PR.repo) {
    minute += 1
    const createdAt = new Date(Date.UTC(2026, 11, 20, 10, minute))
    const review = await insertReview({ ...PR, repo, prNumber, headSha: 'aaaaaaa1', createdAt })
    await createFindings([
      {
        reviewId: review.id,
        file,
        title,
        line: 1,
        severity: 'high',
        category: 'bug',
        body: 'Why.',
      },
    ])
  }

  test('those that had it come first, then those with others in the file', async () => {
    await raisedOn(1, 'Totals skip the last item')
    await raisedOn(2, 'Totals leave out an item')
    await raisedOn(3, 'Totals skip the last item', 'src/tax.ts')
    await raisedOn(4, 'Totals skip the last item', File, 'docs')
    await raisedOn(1, 'Rate is never read')
    const finding = { file: File, title: 'Totals skip the last item' }
    expect(await getPullRequestsOfFinding(PR.owner, PR.repo, finding)).toEqual([1, 2])
    expect(await getReviewedPullRequests(PR.owner, PR.repo)).toEqual([1, 3, 2])
  })
})
