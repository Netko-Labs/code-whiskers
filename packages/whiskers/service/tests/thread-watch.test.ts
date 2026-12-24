import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract } from '../src/queries'
import { createThreadWatch } from '../src/reactions/threads'
import { applyDecision } from '../src/review'
import { CART_DIFF, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'

let pull: PullRequest
let look: () => Promise<void>

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
  const watch = createThreadWatch()
  look = () => watch.look([{ ref: REF, hasFindings: true }])
})
afterEach(() => mock.restore())

const leave = (isResolved: boolean) =>
  Object.assign(pull.threads[0] ?? {}, {
    isResolved,
    resolvedBy: isResolved ? { login: 'ana' } : null,
  })

/** Changed and changed back between two looks, while a merge or the console had it counted. */
async function flickered(isResolved: boolean) {
  leave(isResolved)
  await look()
  leave(!isResolved)
  await applyDecision(REF)
  leave(isResolved)
}

describe('a conversation that changed twice since the last look', () => {
  test.each([
    ['resolved', true, 'mergeable', 'success'],
    ['open', false, 'needs_changes', 'failure'],
  ] as const)('counts as it is left: %s', async (_, isResolved, verdict, conclusion) => {
    await flickered(isResolved)
    await look()
    const contract = await getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
    expect(contract?.verdict).toBe(verdict)
    expect(pull.checks.at(-1)?.conclusion).toBe(conclusion)
  })

  test('is not asked about for ever once a newer push has the last word', async () => {
    await flickered(true)
    pull.head = 'bbbbbbb1'
    await look()
    const asked = pull.github.calls.length
    await look()
    expect(pull.github.calls.slice(asked).map(({ route }) => route)).toEqual(['ResolvedThreads'])
  })
})
