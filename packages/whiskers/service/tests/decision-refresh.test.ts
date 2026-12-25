import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { PullRequestListQuerySchema, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequests } from '../src/queries'
import * as realtime from '../src/realtime/announce'
import { applyDecision } from '../src/review'
import { CART_DIFF, nameOf, ROUNDS, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'

let pull: PullRequest

const openBlockers = async () => {
  const { pullRequests } = await getPullRequests(PullRequestListQuerySchema.parse({}))
  return pullRequests[0]?.open?.high
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  await db.insert(pullRequestTable).values({
    owner: REF.owner,
    repo: REF.repo,
    number: REF.prNumber,
    state: 'open',
    headSha: pull.head,
  })
  await reviewPush(pull)
})
afterEach(() => mock.restore())

test('one blocker less has the lists read again, though the verdict stays what it was', async () => {
  expect(await openBlockers()).toBe(2)
  const announce = spyOn(realtime, 'announce').mockImplementation(() => {})
  pull.dismissed = [nameOf(SKIPS)]
  expect(await applyDecision(REF)).toMatchObject({
    state: 'updated',
    contract: { verdict: 'needs_changes' },
  })
  expect(announce.mock.calls).toEqual([['reviews']])
  expect(await openBlockers()).toBe(1)

  expect((await applyDecision(REF)).state).toBe('unchanged')
  expect(announce).toHaveBeenCalledTimes(1)
})
