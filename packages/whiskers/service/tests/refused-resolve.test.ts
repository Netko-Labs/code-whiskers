import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, SKIPS } from './support/cart'
import { deliverAndWait } from './support/deliver'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { rewrite } from './support/rewrite'

const OTHER_FILE = `diff --git a/src/tax.ts b/src/tax.ts
--- a/src/tax.ts
+++ b/src/tax.ts
@@ -1,1 +1,2 @@
 export const RATE = 0.21
+export const REDUCED = 0.1
`
const CART_AS_BEFORE = `diff --git a/${CART} b/${CART}
--- a/${CART}
+++ b/${CART}
@@ -10,4 +10,2 @@
 export function totalOf(items: Item[]) {
-  ${CART_LINES[0]}
-  ${CART_LINES[1]}
 }
`

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

async function push(head: string, delta: string, ...raised: LlmFinding[]) {
  Object.assign(pull, { head, delta, raises: () => raised })
  await deliverAndWait(pull)
}

const calledFixed = () =>
  pull.threads
    .flatMap(({ latest }) => latest.nodes)
    .filter(({ body }) => body.startsWith('Fixed in'))

test('a fixed finding GitHub does not let the bot close is not called fixed again by every push', async () => {
  await push('aaaaaaa1', '', SKIPS)
  // As it answers an App without the contents write permission.
  await refuseCalls((call) => call.includes('resolveReviewThread'), 403)
  rewrite(pull.threads[0], { isOutdated: true })
  pull.diff = OTHER_FILE
  await push('bbbbbbb2', CART_AS_BEFORE)
  expect(pull.checks.at(-1)?.output.summary).toContain('1 fixed since last round')

  for (const head of ['ccccccc3', 'ddddddd4', 'eeeeeee5']) await push(head, OTHER_FILE)
  expect(pull.threads[0]?.isResolved).toBe(false)
  expect(calledFixed().length).toBeLessThanOrEqual(1)
  expect(pull.checks.at(-1)).toMatchObject({ head: 'eeeeeee5', conclusion: 'success' })
})
