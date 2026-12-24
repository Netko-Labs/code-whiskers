import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract, getReview } from '../src/queries'
import { applyDecision, loopReadiness, requestReview, retryCheckRuns } from '../src/review'
import { ReviewProviderError } from '../src/review/providers'
import { allDone, allReviews, endReviews } from './review-run/support'
import { CART, CART_DIFF, nameOf, ROUNDS, SKIPS } from './support/cart'
import { holdLongWaits } from './support/clock'
import { deliver } from './support/deliver'
import { eventually } from './support/eventually'
import { holdCall, refuseCalls } from './support/github'
import { tooManyRules } from './support/memory'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { insertReview } from './support/reviews'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.delta = CART_DIFF
  pull.raises = () => [SKIPS]
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

const pushed = async () => {
  await deliver(pull)
  await allDone()
}
const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
const newest = async () => (await allReviews()).at(-1)
const lastCheck = () => {
  const { status, conclusion } = pull.checks.at(-1) ?? {}
  return { status, conclusion }
}
const dismiss = (...findings: LlmFinding[]) => {
  pull.dismissed = findings.map(nameOf)
}

/** A new file nobody reads whole. */
const TOO_LONG = `diff --git a/src/big.ts b/src/big.ts\nnew file mode 100644\n--- /dev/null\n+++ b/src/big.ts\n@@ -0,0 +1,6000 @@\n${Array.from({ length: 6_000 }, (_, at) => `+const total${at} = add(${at})\n`).join('')}`

/** The next review of the pull request stops at the model until `answer` gives what it raises. */
function holdModel() {
  const { promise, resolve: answer } = Promise.withResolvers<LlmFinding[]>()
  pull.slices.length = 0
  pull.raises = () => promise
  return { answer, asked: () => eventually(() => expect(pull.slices).toHaveLength(1)) }
}

describe('a decision while the same commit is read again', () => {
  beforeEach(async () => {
    await pushed()
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
  })

  test('says nothing over the review under way, which counts it', async () => {
    const { tick } = holdLongWaits()
    const { answer, asked } = holdModel()
    expect(await requestReview(REF)).toMatchObject({ state: 'started' })
    await asked()
    dismiss(SKIPS)
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    expect(lastCheck()).toMatchObject({ status: 'in_progress' })

    answer([SKIPS])
    await allDone()
    expect(await contract()).toMatchObject({ round: 2, verdict: 'mergeable', blockers: [] })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
    await tick()
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })

  test('says nothing either while that review still waits for its turn', async () => {
    const { tick } = holdLongWaits()
    const { id } = await insertReview({ ...REF, headSha: pull.head, status: 'pending' })
    dismiss(SKIPS)
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })

    await allDone()
    expect(await newest()).toMatchObject({ id, status: 'completed', verdict: 'approve' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    await tick()
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })

  test('made as its verdict goes out is counted when that is out, not at the next try', async () => {
    dismiss(SKIPS)
    await applyDecision(REF)
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
    holdLongWaits()
    const { answer, asked } = holdModel()
    await requestReview(REF)
    await asked()
    const verdict = await holdCall((route) => route.startsWith('PATCH') && route.includes('check'))
    answer([SKIPS])
    await eventually(() => expect(verdict.isOnItsWay()).toBe(true))
    dismiss()
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    verdict.release()
    await allDone()
    await eventually(async () => {
      expect(await loopReadiness(REF)).toMatchObject({ isReady: false, isCurrentHead: true })
    })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
  })

  test('does not bring the old verdict back once the new reading broke', async () => {
    pull.raises = () => {
      throw new ReviewProviderError('no credits left', { kind: 'permanent' })
    }
    await requestReview(REF)
    await allDone()
    dismiss(SKIPS)
    expect(await applyDecision(REF)).toEqual({ state: 'replaced' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'action_required' })
    expect(pull.reviews.map(({ state }) => state)).toEqual(['CHANGES_REQUESTED'])
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false, isCurrentHead: false })
  })

  test('nor once it was dropped, as when reviews are paused', async () => {
    await insertReview({ ...REF, headSha: pull.head, status: 'superseded', diffScope: 'full' })
    dismiss(SKIPS)
    expect(await applyDecision(REF)).toEqual({ state: 'replaced' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
  })
})

describe('the check of a verdict that GitHub did not take', () => {
  const isCheckEnding = (route: string) => route.startsWith('PATCH') && route.includes('check-runs')

  test('says what a decision made of it since, and is not turned back later', async () => {
    const isBack = await refuseCalls(isCheckEnding, 502)
    await pushed()
    expect(lastCheck()).toMatchObject({ status: 'queued' })
    isBack()

    dismiss(SKIPS)
    expect(await applyDecision(REF)).toMatchObject({ state: 'updated' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    await retryCheckRuns()
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
  })

  test('is offered again as it was when nobody decided anything', async () => {
    const isBack = await refuseCalls(isCheckEnding, 502)
    await pushed()
    isBack()
    await retryCheckRuns()
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
    const writes = pull.github.calls.length
    await retryCheckRuns()
    expect(pull.github.calls).toHaveLength(writes)
  })
})

describe('what the queue stores of a round', () => {
  test('is the round, the files it could not read, and the rules it did not check', async () => {
    pull.diff = `${CART_DIFF}${TOO_LONG}`
    pull.memory = tooManyRules()
    pull.raises = () => []
    await pushed()
    const review = await newest()
    expect(review).toMatchObject({ status: 'completed', round: 1, unreadFiles: ['src/big.ts'] })
    expect(review?.memorySkipped.length).toBeGreaterThan(0)
    expect(await contract()).toMatchObject({ verdict: 'needs_human' })
  })

  test('is nothing when a newer push took the point from it', async () => {
    pull.memory = tooManyRules()
    const { answer, asked } = holdModel()
    await deliver(pull)
    await asked()
    pull.head = 'bbbbbbb1'
    await deliver(pull)
    answer([SKIPS])
    await allDone()
    const reviews = await allReviews()
    expect(reviews).toMatchObject([
      { headSha: 'aaaaaaa1', status: 'superseded', memorySkipped: [], unreadFiles: [] },
      { headSha: 'bbbbbbb1', status: 'completed', round: 1 },
    ])
    const stored = await Promise.all(reviews.map(({ id }) => getReview(id)))
    expect(stored.map((review) => review?.findings.length)).toEqual([0, 1])
    expect(pull.reviews).toHaveLength(1)
  })

  test('keeps the number of the round before when a push left nothing to read', async () => {
    await pushed()
    pull.head = 'bbbbbbb1'
    pull.delta = ''
    await pushed()
    expect(await allReviews()).toMatchObject([
      { headSha: 'aaaaaaa1', round: 1 },
      { headSha: 'bbbbbbb1', round: 1, loopVerdict: 'needs_changes' },
    ])
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', round: 1 })
  })
})

describe('a docs-only push', () => {
  const docsPushed = async (head: string) => {
    pull.settings = { isDocsOnlySkipped: true }
    pull.changedSince = ['README.md']
    pull.head = head
    pull.slices.length = 0
    await pushed()
  }
  const states = () => pull.reviews.map(({ state }) => state)
  const answered = (by: string | null) =>
    Object.assign(pull.threads[0] ?? {}, {
      isResolved: by !== null,
      resolvedBy: by === null ? null : { login: by },
    })

  test('leaves out what was dismissed while it waited', async () => {
    pull.raises = () => [SKIPS, ROUNDS]
    await pushed()
    dismiss(SKIPS)
    await docsPushed('bbbbbbb1')
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', diffScope: 'docs', round: 1 })
    expect(pull.checks.at(-1)?.output.title).toEndWith('1 blocker from round 1 still open')

    dismiss(SKIPS, ROUNDS)
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'mergeable' })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    expect(pull.files[CART]).toBeUndefined()
  })

  test('is mergeable once the last blocker was answered on GitHub, also without a model', async () => {
    await pushed()
    answered('ana')
    await docsPushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
    expect(await newest()).toMatchObject({ diffScope: 'docs', verdict: 'approve' })
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'mergeable', blockers: [] })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'success' })
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('never passes on a verdict somebody took the ground from', async () => {
    await pushed()
    answered('ana')
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ verdict: 'mergeable' })
    answered(null)
    await docsPushed('bbbbbbb1')
    expect(pull.slices).toEqual([])
    expect(await contract()).toMatchObject({
      head: 'bbbbbbb1',
      verdict: 'needs_changes',
      blockers: [{ title: SKIPS.title }],
    })
    expect(lastCheck()).toEqual({ status: 'completed', conclusion: 'failure' })
    expect(states().at(-1)).toBe('CHANGES_REQUESTED')
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false })
  })

  test('says once that nobody read it, also when another one follows', async () => {
    await pushed()
    const said = (await newest())?.summary
    await docsPushed('bbbbbbb1')
    await docsPushed('ccccccc1')
    expect(await newest()).toMatchObject({
      headSha: 'ccccccc1',
      summary: `Docs only, not reviewed. ${said}`,
    })
  })

  test('is read when GitHub does not say whose answer it was', async () => {
    await pushed()
    pull.insiders.push('juno')
    answered('juno')
    await refuseCalls((route) => route.endsWith('/permission'), 502)
    await docsPushed('bbbbbbb1')
    expect(pull.slices).toHaveLength(1)
    expect(await contract()).toMatchObject({ head: 'bbbbbbb1', verdict: 'needs_changes' })
  })

  test('after a round that left something unread does not pass on it', async () => {
    pull.diff = `${CART_DIFF}${TOO_LONG}`
    pull.raises = () => []
    await pushed()
    await docsPushed('bbbbbbb1')
    expect(pull.slices.length).toBeGreaterThan(0)
    expect(await newest()).toMatchObject({ headSha: 'bbbbbbb1', status: 'completed' })
    expect((await newest())?.diffScope).not.toBe('docs')
  })
})
