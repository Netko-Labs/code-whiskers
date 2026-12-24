import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { CART_DIFF, CART_LINES, cartFinding, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'

const [SKIPPING] = CART_LINES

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
    pull.raises = () => [cartFinding(0, { evidence: 'items.slice(1)' })]
    await reviewPush(pull)
  })
  afterEach(() => mock.restore())

  test('stays while its line is as it was, wherever that is now and however indented', async () => {
    const moved = CART_DIFF.replace('@@ -10,2 +10,4 @@', '@@ -30,2 +30,4 @@')
    const { review, findings } = await readAgain(moved.replaceAll('+  ', '+\t\t'))
    expect(review).toMatchObject({ verdict: 'request_changes', loopVerdict: 'needs_changes' })
    expect(findings).toMatchObject([{ line: 31, evidence: SKIPPING }])
  })

  test('ends when the line was mended, though it still says what the model quoted', async () => {
    const mended = SKIPPING.replace('items', 'items[0].price + items')
    const { review, result } = await readAgain(CART_DIFF.replace(SKIPPING, mended))
    expect(review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
    expect(result.loop.fixed).toMatchObject([{ title: SKIPS.title }])
  })
})
