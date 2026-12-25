import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { CART, CART_DIFF, CART_LINES, cartFinding, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { ruleOn } from './support/rulings'

const [SKIPPING] = CART_LINES
const QUOTE = 'items.slice(1)'

let pull: PullRequest

/** Read whole, with nothing raised, as after a commit was amended and GitHub lost the thread's line. */
async function readAgain(diff: string) {
  pull.head = 'bbbbbbb1'
  pull.diff = diff
  pull.raises = () => []
  for (const thread of pull.threads) thread.isOutdated = true
  return await reviewPush(pull, true)
}

describe('a blocker the model quoted a part of its line for, once everything is read again', () => {
  beforeEach(async () => {
    await emptyTestDatabase(db)
    pull = openPullRequest()
    pull.diff = CART_DIFF
    pull.raises = () => [cartFinding(0, { evidence: QUOTE })]
    await reviewPush(pull)
  })
  afterEach(() => mock.restore())

  test('stays while the check finds it in the code, wherever that is now and however indented', async () => {
    const moved = CART_DIFF.replace('@@ -10,2 +10,4 @@', '@@ -30,2 +30,4 @@')
    const { review, findings } = await readAgain(moved.replaceAll('+  ', '+\t\t'))
    expect(review).toMatchObject({ verdict: 'request_changes', loopVerdict: 'needs_changes' })
    expect(findings).toMatchObject([{ line: 31, evidence: SKIPPING }])
  })

  test('ends when the line was mended, though it still says what the model quoted', async () => {
    const mended = SKIPPING.replace('items', 'items[0].price + items')
    const reason = 'The first item is added by itself.'
    pull.rules = ruleOn(SKIPS.title, {
      ruling: 'fixed',
      reason,
      file: CART,
      line: 11,
      evidence: mended,
    })
    const { review, findings } = await readAgain(CART_DIFF.replace(SKIPPING, mended))
    expect(review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
    expect(findings).toEqual([])
    expect(pull.threads[0]?.latest.nodes.at(-1)?.body).toContain(reason)
  })

  test('stays also when the part is all that was stored, and a push has copied it since', async () => {
    const createdAt = new Date('2026-12-20T12:00:00Z')
    await db.update(findingTable).set({ evidence: QUOTE, createdAt })
    pull.head = 'aaaaaaa2'
    pull.raises = () => []
    await reviewPush(pull)

    const { review, findings } = await readAgain(CART_DIFF)
    expect(review).toMatchObject({
      verdict: 'request_changes',
      loopVerdict: 'needs_changes',
      fixedSinceLastRound: [],
    })
    expect(findings).toMatchObject([{ line: 11, evidence: QUOTE }])
  })
})
