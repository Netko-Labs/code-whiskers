import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { allReviews, endReviews } from './review-run/support'
import { CART_DIFF, cartFinding, nameOf, ROUNDS, SKIPS } from './support/cart'
import { keepDismissals } from './support/console'
import { blockers } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { runTyped, typeOnThread } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { resolveAs, sayOn, threadOn } from './support/threads'

let pull: PullRequest
let reviewId: string

/** Two blockers, and a console that keeps what it is told. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  reviewId = (await reviewPush(pull)).review.id
  keepDismissals(pull)
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const downvote = (line: number) =>
  threadOn(pull, line).root.nodes[0]?.reactions.nodes.push({
    createdAt: new Date().toISOString(),
    user: { login: 'ana' },
  })
async function resolve(line: number) {
  resolveAs('ana', threadOn(pull, line))
  await applyDecision(REF)
}
const titlesOn = async (id: string) => (await getReview(id))?.findings.map(({ title }) => title)

describe('a 👎 that counts before a scan has told the console of it', () => {
  test.each([
    ['another finding is ignored', () => typeOnThread(REF, threadOn(pull, 12), 'ignore: per line')],
    ['another conversation is resolved', () => resolve(12)],
    ['its own conversation is resolved', () => resolve(11)],
  ])('because %s leaves its finding on the review', async (_, decide) => {
    downvote(11)
    await decide()
    await scan()
    expect(pull.dismissed).toContain(nameOf(SKIPS))
    expect(await titlesOn(reviewId)).toContain(SKIPS.title)
    const told = structuredClone([pull.checks, pull.reviews, pull.comments])
    expect((await applyDecision(REF)).state).toBe('unchanged')
    expect([pull.checks, pull.reviews, pull.comments]).toEqual(told)
  })

  test('can be taken back in the console', async () => {
    downvote(11)
    await typeOnThread(REF, threadOn(pull, 12), 'ignore: per line')
    await scan()
    pull.dismissed = [nameOf(ROUNDS)]
    await applyDecision(REF)
    expect(await blockers()).toEqual([SKIPS.title])
  })
})

test('an `ignore` whose webhook comes late does not take its finding off the review', async () => {
  const body = '@code-whiskers ignore: by design'
  sayOn(threadOn(pull, 11), { by: 'ana', association: 'OWNER', body, at: new Date().toISOString() })
  await resolve(12)
  expect(await titlesOn(reviewId)).toEqual([])
  await runTyped(REF, threadOn(pull, 11))
  expect(pull.dismissed).toEqual([nameOf(SKIPS)])
  expect(await titlesOn(reviewId)).toEqual([SKIPS.title])
})

test('a round shows what was dismissed since it began, not what was dismissed before', async () => {
  downvote(12)
  await scan()
  pull.head = 'bbbbbbb2'
  pull.delta = CART_DIFF
  const { review } = await reviewPush(pull)
  expect(await titlesOn(review.id)).toEqual([SKIPS.title])

  downvote(11)
  await applyDecision(REF)
  expect(await titlesOn(review.id)).toEqual([])
  await scan()
  expect(await titlesOn(review.id)).toEqual([SKIPS.title])
})

test('nor does it lose what the console was told of while it was read', async () => {
  pull.head = 'bbbbbbb2'
  pull.delta = CART_DIFF
  pull.raises = () => {
    downvote(11)
    pull.dismissed.push(nameOf(SKIPS))
    return []
  }
  const { review } = await reviewPush(pull)
  expect(await titlesOn(review.id)).toEqual([ROUNDS.title])
  await applyDecision(REF)
  expect((await titlesOn(review.id))?.sort()).toEqual([ROUNDS.title, SKIPS.title].sort())
})

test('a round does not take over a suggestion that only an earlier one raised', async () => {
  const named = cartFinding(0, { severity: 'low', title: 'Name the slice' })
  const push = async (head: string, ...raised: LlmFinding[]) => {
    Object.assign(pull, { head, delta: CART_DIFF, raises: () => raised })
    return (await reviewPush(pull)).review.id
  }
  const raisedIn = await push('bbbbbbb2', named)
  await push('bbbbbbb3')
  const last = await push('bbbbbbb4')
  const comment = pull.threads.at(-1)?.root.nodes[0]
  comment?.reactions.nodes.push({ createdAt: new Date().toISOString(), user: { login: 'ana' } })
  await scan()
  expect(pull.dismissed).toEqual([nameOf(named)])
  expect(await titlesOn(raisedIn)).toContain(named.title)
  expect(await titlesOn(last)).not.toContain(named.title)
})

describe('a push that reads nothing', () => {
  const Docs = { settings: { isDocsOnlySkipped: true }, changedSince: ['README.md'] }
  const both = [ROUNDS.title, SKIPS.title].sort()

  const pushed = async (change: Partial<PullRequest>) => {
    Object.assign(pull, { head: 'bbbbbbb2', ...change })
    await deliverAndWait(pull)
    const newest = (await allReviews()).at(-1)
    if (newest?.headSha !== pull.head) throw new Error('not reviewed')
    return newest
  }

  test.each([
    ['only docs', Docs, 'docs'],
    ['nothing reviewable', { delta: '' }, 'delta'],
  ])('since it changes %s, keeps findings with a 👎', async (_, change, diffScope) => {
    downvote(11)
    downvote(12)
    const review = await pushed(change)
    expect(review).toMatchObject({ status: 'completed', round: 1, diffScope })
    expect(await titlesOn(review.id)).toEqual([])
    await scan()
    expect((await titlesOn(review.id))?.sort()).toEqual(both)
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })

  test('shows one the console has just heard of', async () => {
    downvote(11)
    await typeOnThread(REF, threadOn(pull, 12), 'ignore: per line')
    expect(await titlesOn(reviewId)).toEqual([ROUNDS.title])
    pull.dismissed.push(nameOf(SKIPS))
    const { id } = await pushed(Docs)
    expect((await titlesOn(id))?.sort()).toEqual(both)
  })
})
