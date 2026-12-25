import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { restartReview } from '../src/mutations'
import { getPullRequestReviews } from '../src/queries'
import { applyDecision } from '../src/review'
import { recomputeReview } from '../src/review/recompute/recompute'
import { CART_DIFF, CART_LINES, cartChange, cartFinding, nameOf, SKIPS } from './support/cart'
import { blockers } from './support/contract'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush, weighPush } from './support/review-push'
import { storedReview } from './support/reviews'
import { resolveAs, threadOn } from './support/threads'

const NAMES = cartFinding(0, { severity: 'low', title: 'Name the slice' })
const [WRONG, TAX] = CART_LINES
const HEADER = `${WRONG} // the header`

let pull: PullRequest
let reviewId: string

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.insiders = ['ana', 'bob']
  pull.diff = CART_DIFF
})
afterEach(() => mock.restore())

/** A push that changes one line. While it is read, people do what `meanwhile` says. */
async function pushed(line: number, from: string, to: string, meanwhile = () => {}) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.diff = pull.diff.replace(from, to)
  pull.delta = cartChange(line, from, to)
  if (line === 11) threadOn(pull).isOutdated = true
  pull.raises = () => {
    meanwhile()
    return []
  }
  reviewId = (await reviewPush(pull)).review.id
}
const resolve = (by: string | null) => resolveAs(by, threadOn(pull))
const stored = () => storedReview(reviewId)

describe.each<[string, LlmFinding]>([
  ['a blocker', SKIPS],
  ['a suggestion', NAMES],
])('%s that is resolved while a push is read', (_, finding) => {
  const { title, doneWhen, evidence } = finding
  let first: string

  beforeEach(async () => {
    pull.raises = () => [finding]
    first = (await reviewPush(pull)).review.id
    await pushed(11, WRONG, HEADER, () => void resolve('ana'))
  })

  test('stays with the review that came of it, with who resolved it', async () => {
    const answer = { how: 'resolved', by: 'ana' }
    const kept = await stored()
    expect(kept.findings).toEqual([])
    expect(kept.answered).toMatchObject([{ title, reviewId, sinceRound: 1, line: null, answer }])
    expect((await storedReview(first)).findings).toHaveLength(1)
    expect((await getPullRequestReviews(reviewId))?.answered).toHaveLength(1)
    await applyDecision(REF)
    expect(await stored()).toEqual(kept)
  })

  test('is open there, once and as it was, when it is opened again', async () => {
    const { threadUrl } = (await storedReview(first)).findings[0] ?? {}
    resolve(null)
    await Promise.all([recomputeReview(REF), recomputeReview(REF)])
    const { findings, answered } = await stored()
    expect(findings).toHaveLength(1)
    expect(findings).toMatchObject([{ title, doneWhen, evidence, threadUrl, sinceRound: 1 }])
    expect(answered).toEqual([])
    expect(await blockers()).toEqual(finding === SKIPS ? [title] : [])
  })
})

describe('of what is settled while a push is read', () => {
  beforeEach(async () => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
  })

  test('the line is where its conversation is by then', async () => {
    await pushed(12, TAX, `${TAX} // cents`, () => {
      threadOn(pull).line = 14
      resolve('ana')
    })
    expect((await stored()).answered).toMatchObject([{ line: 14 }])
  })

  test('nothing is said that an earlier check had said of it', async () => {
    const cents = `${TAX} // cents`
    await pushed(12, TAX, cents)
    expect((await stored()).findings).toMatchObject([{ recheck: 'open' }])
    await pushed(12, cents, TAX, () => void resolve('ana'))
    resolve(null)
    await applyDecision(REF)
    expect((await stored()).findings).toMatchObject([{ recheck: null, recheckReason: null }])
  })

  test('nothing is an answer that the console dismissed', async () => {
    await pushed(12, TAX, `${TAX} // cents`, () => {
      pull.dismissed = [nameOf(SKIPS)]
    })
    expect(await stored()).toMatchObject({ findings: [], answered: [] })
  })

  test('nothing is kept by a review that ends without a verdict', async () => {
    pull.head = 'aaaaaaa2'
    pull.delta = cartChange(12, TAX, `${TAX} // cents`)
    resolve('ana')
    const { review } = await weighPush(pull)
    expect((await storedReview(review.id)).answered).toHaveLength(1)
    await restartReview(review, 1)
    expect((await storedReview(review.id)).review.answered).toEqual([])
  })

  test('the next review names who answered last, though nobody had counted it', async () => {
    resolve('ana')
    await applyDecision(REF)
    resolve(null)
    await pushed(12, TAX, `${TAX} // cents`, () => void resolve('bob'))
    expect((await stored()).answered).toMatchObject([{ answer: { by: 'bob' } }])
  })
})

test('what is settled before a rebase goes with its code, though GitHub loses the line for that', async () => {
  const [sha, hunk] = ['1a2b3c4d..', '@@ -10,2 +10,4 @@']
  const moved = CART_DIFF.replace(sha, '202b3c4d..').replace(hunk, '@@ -20,2 +20,4 @@')
  Object.assign(pull, { deltaSince: { base000: CART_DIFF }, raises: () => [SKIPS] })
  await reviewPush(pull)
  Object.assign(resolveAs('ana', threadOn(pull)), { isOutdated: true, line: null })
  Object.assign(pull, { head: 'aaaaaaa2', isRewritten: true, diff: moved })
  Object.assign(pull, { deltaSince: { base000: moved }, raises: () => [] })
  reviewId = (await reviewPush(pull)).review.id
  expect(await stored()).toMatchObject({ findings: [], answered: [{ line: 21 }] })
  resolveAs(null, pull.threads[0])
  await applyDecision(REF)
  expect((await stored()).findings).toMatchObject([{ title: SKIPS.title, line: 21 }])
})
