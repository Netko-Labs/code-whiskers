import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { countDismissals, dismissFinding } from '../src/mentions'
import { getPullRequestContract } from '../src/queries'
import { applyDecision } from '../src/review'
import * as studio from '../src/review/studio-client'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { tooLong } from './support/diff'
import { rootOf, typeOnThread } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { sayOn } from './support/threads'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
})
afterEach(() => mock.restore())

const thread = () => {
  const [node] = pull.threads
  if (!node) throw new Error('no thread')
  return node
}
const verdict = async () =>
  (await getPullRequestContract(REF.owner, REF.repo, REF.prNumber))?.verdict

/** `ignore`, typed as a reply; studio records it, as it answers when it can. */
async function ignoreByWord() {
  pull.dismissed = [nameOf(SKIPS)]
  await typeOnThread(REF, thread(), 'ignore')
}

describe('ignoring the last blocker on GitHub', () => {
  test('clears the check and the block, and says so on the thread', async () => {
    await ignoreByWord()
    expect(await verdict()).toBe('mergeable')
    expect(pull.checks.at(-1)?.conclusion).toBe('success')
    expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
    expect(thread().isResolved).toBe(true)
    expect(thread().latest.nodes.at(-1)?.body).toStartWith(
      'Dismissed — not raised again on `acme/shop`. Nothing blocks this pull request.',
    )
  })

  test('with a thumbs-down does the same and stays silent', async () => {
    const [root] = thread().root.nodes
    root?.reactions.nodes.push({ createdAt: '2026-12-20T11:00:00Z', user: { login: 'ana' } })
    pull.dismissed = [nameOf(SKIPS)]
    const said = thread().latest.nodes.length
    const request = { author: 'ana', thread: rootOf(thread()), body: '' }
    const dismissal = await dismissFinding(REF, request, 'reacted 👎')
    await countDismissals(REF, dismissal ? [dismissal] : [], true)
    expect(await verdict()).toBe('mergeable')
    expect(thread().latest.nodes).toHaveLength(said)
  })

  test('counts on this pull request even when the console could not record it', async () => {
    const reach = studio.postToStudio as ReturnType<typeof mock>
    reach.mockImplementation(async () => false)
    await typeOnThread(REF, thread(), 'ignore')
    expect(await verdict()).toBe('mergeable')
    expect(thread().latest.nodes.at(-1)?.body).toContain('The console could not record')
  })

  test('says so when part of the change was never read, and the check still fails', async () => {
    pull.delta = tooLong()
    pull.diff = CART_DIFF + pull.delta
    pull.head = 'bbbbbbb1'
    await reviewPush(pull)
    await ignoreByWord()
    expect(await verdict()).toBe('needs_human')
    expect(pull.checks.at(-1)?.conclusion).toBe('failure')
    expect(thread().latest.nodes.at(-1)?.body).toStartWith(
      'Dismissed — not raised again on `acme/shop`. No blocker is open, but part of the change was not read: a person has to read what is missing.',
    )
  })

  test('and bringing it back in the console makes it a blocker again', async () => {
    await ignoreByWord()
    pull.dismissed = []
    await applyDecision(REF)
    expect(await verdict()).toBe('needs_changes')
    expect(thread().isResolved).toBe(false)
    // The old `ignore` no longer answers it, but a new word would.
    expect((await applyDecision(REF)).state).toBe('unchanged')
    sayOn(thread(), {
      by: 'ana',
      association: 'OWNER',
      body: 'On purpose: the first item is the header.',
      at: '2026-12-21T10:00:00Z',
    })
    await applyDecision(REF)
    expect(await verdict()).toBe('mergeable')
  })
})
