import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { evaluateRule } from '../src/alerts'
import { applyDecision } from '../src/review'
import { LOST_AFTER_MS } from '../src/review/run/constants'
import { sweepReviews } from '../src/review/run/sweep'
import { allDone, endReviews } from './review-run/support'
import { rule } from './support/alerts'
import { CART, CART_DIFF, cartFile, cartFinding, nameOf, ROUNDS, SKIPS } from './support/cart'
import { contract } from './support/contract'
import { deliver, deliverAndWait } from './support/deliver'
import { inFile } from './support/diff'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush, weighPush } from './support/review-push'
import { resolveAs, sayOn, threadOn } from './support/threads'

const ABOVE = Array.from({ length: 10 }, (_, at) => `// ${at}`)
const FROM_BASE = inFile(
  CART,
  `@@ -1,1 +1,11 @@\n${ABOVE.map((line) => `+${line}\n`).join('')} // line 1\n`,
)
const OWN = `diff --git a/src/items.ts b/src/items.ts
index 3a3a3a3a..4b4b4b4b 100644
--- a/src/items.ts
+++ b/src/items.ts
@@ -1,1 +1,2 @@
 import { Item } from '.'
+export const LIMIT = 99
`

let pull: PullRequest

/** Ten lines are above the cart's once the base branch is merged. GitHub still counts from before. */
function merge(own: string): void {
  const moved = CART_DIFF.replace('1a2b3c4d..', '9c8d7e6f..').replace('-10,2 +10,4', '-20,2 +20,4')
  Object.assign(pull, { head: 'aaaaaaa2', diff: moved + own, delta: FROM_BASE + own })
  pull.hasMerge = true
  pull.files[CART] = cartFile(...ABOVE)
}
/** Each blocker by its id, with the line it had before so many were put above it. */
const placesOf = async (above = 0) =>
  (await contract())?.blockers.map(({ id, line }) => `${id}:${(line ?? 0) - above}`) ?? []

/** What went out about them: one a round, unless a blocker is new. */
const alerts = async () => {
  const now = new Date()
  const lastEvaluatedAt = new Date(now.getTime() - 60_000).toISOString()
  return (await evaluateRule(rule({ triggers: ['blocking_review'], lastEvaluatedAt }), now)).firings
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.files[CART] = cartFile()
  pull.raises = () => [SKIPS, ROUNDS]
  await reviewPush(pull)
  pull.raises = () => []
  pull.slices.length = 0
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

describe.each([
  ['alone', '', 1],
  ['with commits of the author', OWN, 2],
])('a blocker in a file that the base branch changed, once that is merged %s', (_, own, round) => {
  const inOtherWords = () => [
    cartFinding(0, { line: 21, title: 'First item is dropped from totals' }),
    cartFinding(1, { line: 22, title: 'Half cents of tax add up' }),
  ]

  test('is where its line is now, and is checked there', async () => {
    const before = await placesOf()
    merge(own)
    const { review } = await reviewPush(pull)
    expect(review).toMatchObject({ round, verdict: 'request_changes' })
    expect(pull.slices).toHaveLength(1)
    expect(pull.contexts.at(-1)).toContain(`- ${CART}:21 ${SKIPS.title} — no answer yet`)
    expect(pull.questions).toEqual([expect.stringContaining('Blockers of earlier rounds: 2.')])
    expect(await placesOf(10)).toEqual(before)
  })

  test('is the same one when the reviewer raises it again in other words', async () => {
    const before = await placesOf()
    pull.raises = inOtherWords
    merge(own)
    const { findings } = await reviewPush(pull)
    expect(findings.map(({ sinceRound }) => sinceRound)).toEqual([1, 1])
    expect(await placesOf(10)).toEqual(before)
    expect(pull.threads).toHaveLength(2)
    expect(await alerts()).toHaveLength(round)
  })

  test('stays settled when a person had settled it', async () => {
    resolveAs('ana', threadOn(pull, 11))
    sayOn(threadOn(pull, 12), { by: 'ana', association: 'OWNER', body: '@code-whiskers ignore' })
    pull.raises = inOtherWords
    merge(own)
    const { result } = await reviewPush(pull)
    expect(result).toMatchObject({ settledCount: 2, merged: { verdict: 'approve' } })
    expect(pull.threads).toHaveLength(2)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  })
})

describe('the check of a merge says what it rests on', () => {
  const titled = (counts: string) =>
    `Needs changes — round 1 · ${counts} · the same change as in aaaaaaa, with 1 file read again`
  const title = () => pull.checks.at(-1)?.output.title

  beforeEach(() => merge(''))

  test('also once a person has decided something', async () => {
    await deliverAndWait(pull)
    expect(title()).toBe(titled('2 high'))
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(title()).toBe(titled('1 high'))
  })

  test('also when another worker has to end it', async () => {
    await deliver(pull, 'synchronize', 'none')
    await weighPush(pull)
    await db
      .update(reviewTable)
      .set({ heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS) })
      .where(eq(reviewTable.status, 'running'))
    await sweepReviews()
    await allDone()
    expect(title()).toBe(titled('2 high'))
    expect(pull.slices).toHaveLength(1)
  })
})
