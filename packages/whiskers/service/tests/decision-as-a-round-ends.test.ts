import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract } from '../src/queries'
import { applyDecision, loopReadiness } from '../src/review'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART_DIFF, SKIPS } from './support/cart'
import { holdLongWaits } from './support/clock'
import { deliver } from './support/deliver'
import { eventually } from './support/eventually'
import { holdCall } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { insertReview } from './support/reviews'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const resolvedBy = (login: string) =>
  Object.assign(pull.threads[0] ?? {}, { isResolved: true, resolvedBy: { login } })
const lastCheck = () => pull.checks.at(-1)
const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)

describe('a decision made as a round ends', () => {
  test('is counted when that is out, also when it is the first of the pull request', async () => {
    holdLongWaits()
    const isVerdict = (route: string) => route.startsWith('PATCH') && route.includes('check')
    const verdict = await holdCall((route) => isVerdict(route) && pull.threads.length > 0)
    await deliver(pull)
    await eventually(() => expect(verdict.isOnItsWay()).toBe(true))
    resolvedBy('ana')
    expect(await applyDecision(REF)).toEqual({ state: 'running' })

    verdict.release()
    await allDone()
    await eventually(async () => expect(await contract()).toMatchObject({ verdict: 'mergeable' }))
    expect(lastCheck()).toMatchObject({ status: 'completed', conclusion: 'success' })
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
  })

  test('is told as a word on that round, not on the one before', async () => {
    const { tick } = holdLongWaits()
    await deliver(pull)
    await allDone()
    pull.insiders.push('mara')
    resolvedBy('mara')
    const permission = await holdCall((route) => route.endsWith('/permission'))
    const decision = applyDecision(REF)
    await eventually(() => expect(permission.isOnItsWay()).toBe(true))
    await insertReview({
      ...REF,
      headSha: pull.head,
      status: 'completed',
      verdict: 'request_changes',
      loopVerdict: 'needs_changes',
      round: 2,
    })
    permission.release()
    expect(await decision).toEqual({ state: 'running' })
    expect(pull.reviews.map(({ state }) => state)).toEqual(['CHANGES_REQUESTED'])
    expect(lastCheck()).toMatchObject({ status: 'completed', conclusion: 'failure' })

    await tick()
    const verdicts = async () => (await allReviews()).map(({ verdict }) => verdict)
    await eventually(async () => expect(await verdicts()).toEqual(['request_changes', 'approve']))
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })
})
