import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { ignoreFinding } from '../src/mentions'
import { getPullRequestContract } from '../src/queries'
import { applyDecision } from '../src/review'
import * as studio from '../src/review/studio-client'
import { CART, CART_DIFF, nameOf, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { commentIdOf, sayOn } from './support/threads'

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
const target = (commentId: number) => ({
  commentId,
  path: CART,
  startLine: null,
  line: 11,
  body: '',
  author: 'ana',
})
const verdict = async () =>
  (await getPullRequestContract(REF.owner, REF.repo, REF.prNumber))?.verdict

/** `ignore`, typed as a reply; studio records it, as it answers when it can. */
async function ignoreByWord() {
  const typed = sayOn(thread(), { by: 'ana', association: 'OWNER', body: '@code-whiskers ignore' })
  pull.dismissed = [nameOf(SKIPS)]
  await ignoreFinding(REF, target(commentIdOf(typed.url)), '')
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
    await ignoreFinding(REF, target(commentIdOf(root?.url ?? '')), 'reacted 👎', '', true)
    expect(await verdict()).toBe('mergeable')
    expect(thread().latest.nodes).toHaveLength(said)
  })

  test('counts on this pull request even when the console could not record it', async () => {
    const reach = studio.postToStudio as ReturnType<typeof mock>
    reach.mockImplementation(async () => false)
    const typed = sayOn(thread(), {
      by: 'ana',
      association: 'OWNER',
      body: '@code-whiskers ignore',
    })
    await ignoreFinding(REF, target(commentIdOf(typed.url)), '')
    expect(await verdict()).toBe('mergeable')
    expect(thread().latest.nodes.at(-1)?.body).toContain('The console could not record')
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
