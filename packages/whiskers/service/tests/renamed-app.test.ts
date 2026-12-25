import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { CART, CART_DIFF, CART_LINES, nameOf, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'

const BLOCKED = { verdict: 'request_changes', loopVerdict: 'needs_changes' }

let pull: PullRequest
let reviewId: string

async function review(...raised: (typeof SKIPS)[]) {
  pull.raises = () => raised
  reviewId = (await reviewPush(pull)).review.id
}
const stored = async () => (await getReview(reviewId))?.review
const states = () => pull.reviews.map(({ state }) => state)

/** GitHub shows an App's comments under its name of today, and `GITHUB_BOT_HANDLE` says another. */
function renameApp() {
  for (const { root } of pull.threads)
    for (const { author } of root.nodes) if (author) author.login = 'acme-reviewer'
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  await review(SKIPS)
  renameApp()
})
afterEach(() => mock.restore())

describe('a blocker whose comment goes under a name the worker does not know', () => {
  test('stands while nobody answers it', async () => {
    expect(await applyDecision(REF)).toMatchObject({
      contract: { verdict: 'needs_changes', blockers: [{ title: SKIPS.title }] },
    })
    expect(await stored()).toMatchObject(BLOCKED)
    expect(states()).toEqual(['CHANGES_REQUESTED'])
  })

  test('stands after a push that leaves its line alone, and is not said twice', async () => {
    pull.head = 'aaaaaaa2'
    pull.delta =
      'diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-Cart\n+The cart\n'
    pull.diff = `${CART_DIFF}${pull.delta}`
    await review(SKIPS)
    expect(await stored()).toMatchObject(BLOCKED)
    expect(pull.threads).toHaveLength(1)
  })

  test('is gone after a push that takes its change back', async () => {
    const other =
      'diff --git a/src/rate.ts b/src/rate.ts\n--- a/src/rate.ts\n+++ b/src/rate.ts\n@@ -1 +1 @@\n-export const RATE = 19\n+export const RATE = 20\n'
    pull.head = 'aaaaaaa2'
    pull.diff = other
    pull.delta = `${other}diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -11,2 +10,0 @@\n-  ${CART_LINES[0]}\n-  ${CART_LINES[1]}\n`
    await review()
    expect(await stored()).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
  })

  test('is gone once the console dismisses it', async () => {
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(await stored()).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
  })

  test('is gone once somebody deletes the comment', async () => {
    pull.threads.length = 0
    await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 5 * 60_000) })
    await applyDecision(REF)
    expect(await stored()).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
  })
})
