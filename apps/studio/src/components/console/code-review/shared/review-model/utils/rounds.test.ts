import { expect, test } from 'bun:test'
import { finding, review } from '../../review-fixtures'
import { roundLines } from './rounds'

test('each round says what it settled and what it raised, the newest first', () => {
  const lines = roundLines(
    [
      review('c', 3, {
        round: 2,
        fixedSinceLastRound: ['wf_1'],
        withdrawnSinceLastRound: ['wf_2'],
      }),
      review('b', 2, { status: 'superseded', summary: null }),
      review('a', 1, { round: 1 }),
    ],
    [
      finding('a', 'Race in retry loop', { fingerprint: 'wf_1' }),
      finding('a', 'Unchecked refund total', { fingerprint: 'wf_2' }),
      finding('a', 'Retries for ever', { fingerprint: 'wf_4' }),
      finding('c', 'Retries for ever', { fingerprint: 'wf_4' }),
      finding('c', 'Leaks the session token', { fingerprint: 'wf_3' }),
    ],
  )
  expect(lines).toMatchObject([
    { review: { id: 'c' }, round: 2, fixed: 1, withdrawn: 1, raised: 1 },
    { review: { id: 'b' }, round: null, fixed: 0, raised: 0 },
    { review: { id: 'a' }, round: 1, fixed: 0, raised: 3 },
  ])
})

test('a docs-only pass is no round, and reviews from before the loop are counted', () => {
  const lines = roundLines(
    [review('c', 3), review('b', 2, { diffScope: 'docs' }), review('a', 1)],
    [],
  )
  expect(lines.map(({ round }) => round)).toEqual([2, null, 1])
})

test('a review that was asked for again on its commit leaves its line to the later one', () => {
  const again = { headSha: 'b5c1582' }
  const dropped = review('a', 1, { ...again, status: 'superseded' })
  const failed = review('b', 2, { ...again, status: 'failed' })
  const running = review('c', 3, { ...again, status: 'running' })
  const ids = (...reviews: ReturnType<typeof review>[]) =>
    roundLines(reviews, []).map((line) => line.review.id)
  expect(ids(running, dropped)).toEqual(['c'])
  expect(ids(running, failed)).toEqual(['c', 'b'])
  expect(ids(review('d', 4, { status: 'superseded' }), dropped)).toEqual(['d', 'a'])
})
