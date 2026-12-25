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

/** `by` is null for an account that is gone. */
const leave = (isResolved: boolean, by: string | null = 'ana') =>
  Object.assign(pull.threads[0] ?? {}, {
    isResolved,
    resolvedBy: isResolved && by ? { login: by } : null,
  })

async function askedByALook(): Promise<string[]> {
  const before = pull.github.calls.length
  await look()
  return pull.github.calls.slice(before).map(({ route }) => route)
}

const verdict = async () =>
  (await getPullRequestContract(REF.owner, REF.repo, REF.prNumber))?.verdict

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
  ] as const)('counts as it is left: %s', async (_, isResolved, counted, conclusion) => {
    await flickered(isResolved)
    await look()
    expect(await verdict()).toBe(counted)
    expect(pull.checks.at(-1)?.conclusion).toBe(conclusion)
  })

  test('is not asked about for ever once a newer push has the last word', async () => {
    await flickered(true)
    pull.head = 'bbbbbbb1'
    await look()
    expect(await askedByALook()).toEqual(['ResolvedThreads'])
  })
})

describe('a conversation resolved by somebody without a say', () => {
  test.each([
    ['an outside author', 'newcomer'],
    ['the bot of another App', 'other-agent[bot]'],
    ['an account that is gone', null],
  ])('is weighed once, not at every look: %s', async (_, by) => {
    await look()
    leave(true, by)
    expect((await askedByALook()).length).toBeGreaterThan(1)
    expect(await askedByALook()).toEqual(['ResolvedThreads'])
    expect(await askedByALook()).toEqual(['ResolvedThreads'])
    expect(await verdict()).toBe('needs_changes')
  })

  test.each([
    ['newcomer', 'ana', 'mergeable', 'success'],
    ['ana', 'newcomer', 'needs_changes', 'failure'],
  ] as const)(
    'counts by who did so last: first %s, then %s',
    async (first, last, counted, conclusion) => {
      leave(true, first)
      await look()
      leave(true, last)
      await look()
      expect(await verdict()).toBe(counted)
      expect(pull.checks.at(-1)?.conclusion).toBe(conclusion)
    },
  )
})
