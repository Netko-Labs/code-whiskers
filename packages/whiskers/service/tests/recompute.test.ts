import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract, getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { recomputeReview } from '../src/review/recompute/recompute'
import { renderFixedReply } from '../src/review/render'
import * as studio from '../src/review/studio-client'
import { CART, CART_DIFF, CART_LINES, cartFinding, nameOf, ROUNDS, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { BOT, sayOn } from './support/threads'

let pull: PullRequest
let reviewId: string

/** A pushed commit whose review raised `findings`. */
async function reviewed(...findings: LlmFinding[]) {
  pull.diff = CART_DIFF
  pull.raises = () => findings
  const { review } = await reviewPush(pull)
  reviewId = review.id
  return review
}

const stored = async () => {
  const found = await getReview(reviewId)
  if (!found) throw new Error('review gone')
  return found
}
const contract = () => getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
const states = () => pull.reviews.map(({ state }) => state)
const threadOn = (line: number) => {
  const node = pull.threads.find((thread) => thread.line === line)
  if (!node) throw new Error(`no thread on line ${line}`)
  return node
}
const resolve = (line: number, by = 'ana') =>
  Object.assign(threadOn(line), { isResolved: true, resolvedBy: { login: by } })
const reopen = (line: number) =>
  Object.assign(threadOn(line), { isResolved: false, resolvedBy: null })

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(() => mock.restore())

describe('dismissing the last blocker in the console', () => {
  beforeEach(async () => {
    await reviewed(SKIPS)
    pull.dismissed = [nameOf(SKIPS)]
  })

  test('makes the pull request mergeable at once, without a model', async () => {
    const before = await stored()
    pull.slices.length = 0
    expect(await applyDecision(REF)).toMatchObject({
      state: 'updated',
      contract: { verdict: 'mergeable', blockers: [] },
    })
    const after = await stored()
    expect(after.review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable', round: 1 })
    expect(after.review.completedAt).toEqual(before.review.completedAt)
    expect(pull.slices).toEqual([])

    expect(pull.checks).toMatchObject([
      {
        head: pull.head,
        conclusion: 'success',
        output: { title: expect.stringMatching(/^Merge/) },
      },
    ])
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
    expect(threadOn(11)).toMatchObject({ isResolved: true })
    expect(threadOn(11).latest.nodes.at(-1)?.body).toContain('Dismissed in CodeWhiskers.')
  })

  test('keeps the finding on the review for the console, and out of what agents are told', async () => {
    await applyDecision(REF)
    expect((await stored()).findings).toHaveLength(1)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [], suggestions: [] })
  })

  test('says nothing twice', async () => {
    await applyDecision(REF)
    const writes = pull.github.calls.filter(({ route }) => !/^GET |^reviewThreads$/.test(route))
    expect((await applyDecision(REF)).state).toBe('unchanged')
    const after = pull.github.calls.filter(({ route }) => !/^GET |^reviewThreads$/.test(route))
    expect(after).toHaveLength(writes.length)
  })

  test('and bringing it back blocks again, with the thread open', async () => {
    await applyDecision(REF)
    pull.dismissed = []
    expect(await applyDecision(REF)).toMatchObject({
      state: 'updated',
      contract: { verdict: 'needs_changes', blockers: [{ title: SKIPS.title }] },
    })
    expect((await stored()).review).toMatchObject({ verdict: 'request_changes' })
    expect(states().at(-1)).toBe('CHANGES_REQUESTED')
    expect(pull.reviews.at(-1)?.body).toContain(SKIPS.title)
    expect(pull.checks.map(({ conclusion }) => conclusion)).toEqual(['success', 'failure'])
    expect(threadOn(11).isResolved).toBe(false)

    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(states().at(-1)).toBe('APPROVED')
    expect(threadOn(11).isResolved).toBe(true)
  })

  test('stays closed when studio lists only its newest dismissals, and this one is gone', async () => {
    await applyDecision(REF)
    const list = studio.readFromStudio as ReturnType<typeof mock>
    list.mockImplementation(async (_path: string, _params: unknown, fallback: unknown) => ({
      value: fallback,
      headers: new Headers({ 'x-suppressions-truncated': 'true' }),
      isKnown: true,
    }))
    await applyDecision(REF)
    expect(await contract()).toMatchObject({ verdict: 'mergeable' })
    expect(threadOn(11).isResolved).toBe(true)
  })

  test('leaves the thread open when somebody opened it again on GitHub', async () => {
    await applyDecision(REF)
    reopen(11)
    expect((await applyDecision(REF)).state).toBe('unchanged')
    expect(threadOn(11).isResolved).toBe(false)
    expect((await stored()).review.verdict).toBe('approve')
  })
})

describe('an answer on GitHub', () => {
  test('resolving the last blocker lifts the block, and opening it again puts it back whole', async () => {
    await reviewed(SKIPS)
    const [row] = (await stored()).findings
    resolve(11)
    await applyDecision(REF)
    expect((await stored()).findings).toEqual([])
    expect((await stored()).review.loopVerdict).toBe('mergeable')
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])

    reopen(11)
    await applyDecision(REF)
    const [back] = (await stored()).findings
    expect(back).toMatchObject({
      file: CART,
      line: 11,
      severity: 'high',
      category: 'bug',
      title: SKIPS.title,
      body: SKIPS.body,
      doneWhen: 'every item is in the total',
      fingerprint: row?.fingerprint,
      sinceRound: 1,
      threadUrl: row?.threadUrl,
    })
    expect((await stored()).review).toMatchObject({
      verdict: 'request_changes',
      loopVerdict: 'needs_changes',
    })
  })

  test('that two workers weigh at once, as during a deploy, brings the blocker back once', async () => {
    await reviewed(SKIPS)
    resolve(11)
    await applyDecision(REF)
    reopen(11)
    await Promise.all([recomputeReview(REF), recomputeReview(REF)])
    expect((await stored()).findings).toMatchObject([{ title: SKIPS.title }])
  })

  test('to one of two blockers leaves the other, and says one is open', async () => {
    await reviewed(SKIPS, ROUNDS)
    resolve(11)
    expect(await applyDecision(REF)).toMatchObject({
      state: 'updated',
      contract: { verdict: 'needs_changes', blockers: [{ title: ROUNDS.title }] },
    })
    expect(states()).toEqual(['CHANGES_REQUESTED'])
    expect(pull.checks.at(-1)).toMatchObject({ conclusion: 'failure' })
    expect(pull.checks.at(-1)?.output.title).toBe('Needs changes — round 1 · 1 high')
  })

  test('from someone without a say changes nothing', async () => {
    await reviewed(SKIPS)
    resolve(11, 'newcomer')
    await applyDecision(REF)
    expect((await stored()).review.verdict).toBe('request_changes')
    expect(states()).toEqual(['CHANGES_REQUESTED'])
  })

  test('that a fixed blocker is not fixed brings it back', async () => {
    await reviewed(SKIPS)
    pull.raises = () => []
    pull.head = 'aaaaaaa2'
    pull.diff = CART_DIFF.replace('.slice(1)', '')
    pull.delta = `diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -11,1 +11,1 @@\n-  ${CART_LINES[0]}\n+  ${CART_LINES[0]?.replace('.slice(1)', '')}\n`
    threadOn(11).isOutdated = true
    const fixed = await reviewPush(pull)
    reviewId = fixed.review.id
    expect(fixed.review).toMatchObject({ verdict: 'approve' })
    expect(fixed.review.fixedSinceLastRound).toHaveLength(1)

    sayOn(threadOn(11), { by: BOT, kind: 'Bot', body: renderFixedReply(pull.head) })
    await applyDecision(REF)
    const { review, findings } = await stored()
    expect(findings).toMatchObject([{ title: SKIPS.title, line: null, evidence: SKIPS.evidence }])
    expect(review).toMatchObject({ verdict: 'request_changes', fixedSinceLastRound: [] })

    // Dismissed in the console and brought back a push later, it is not fixed either.
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    pull.head = 'aaaaaaa3'
    pull.delta = `diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -12,1 +12,1 @@\n-  ${CART_LINES[1]}\n+  ${CART_LINES[1]} \n`
    const later = await reviewPush(pull)
    reviewId = later.review.id
    expect(later).toMatchObject({ review: { verdict: 'approve' }, findings: [] })
    pull.dismissed = []
    await applyDecision(REF)
    expect(await stored()).toMatchObject({
      review: { verdict: 'request_changes' },
      findings: [{ title: SKIPS.title }],
    })
  })
})

describe('dismissing a finding that blocks nothing', () => {
  test('leaves the verdict, and the check no longer lists it', async () => {
    const note = cartFinding(1, { severity: 'low', title: 'Name the rate' })
    await reviewed(note)
    await applyDecision(REF)
    pull.dismissed = [nameOf(note)]
    expect((await applyDecision(REF)).state).toBe('updated')
    expect(pull.checks.map(({ conclusion }) => conclusion)).toEqual(['success', 'success'])
    expect(pull.checks.map(({ output }) => output.text?.includes(note.title))).toEqual([
      true,
      false,
    ])
    expect(states()).toEqual(['APPROVED'])
  })
})

describe('a review that could not read everything', () => {
  test('asks for a person, not for changes, once its blockers are answered', async () => {
    pull.diff = `${CART_DIFF}diff --git a/src/big.ts b/src/big.ts\nnew file mode 100644\n--- /dev/null\n+++ b/src/big.ts\n@@ -0,0 +1,6000 @@\n${Array.from({ length: 6_000 }, (_, i) => `+const total${i} = add(${i}, previous)\n`).join('')}`
    pull.raises = (slice) => (slice.includes(CART_LINES[0] ?? '') ? [SKIPS] : [])
    reviewId = (await reviewPush(pull)).review.id
    resolve(11)
    expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'needs_human' } })
    expect((await stored()).review).toMatchObject({
      verdict: 'comment',
      unreadFiles: ['src/big.ts'],
    })
    expect(states()).not.toContain('APPROVED')
    expect(pull.checks.at(-1)?.output.summary).toContain(
      'Not read in full: `src/big.ts` (too long)',
    )
  })
})

describe('nothing is corrected', () => {
  test('without a review', async () => {
    expect(await applyDecision(REF)).toEqual({ state: 'no_review' })
  })

  test('for a commit that is no longer the head, or a closed pull request', async () => {
    await reviewed(SKIPS)
    resolve(11)
    pull.head = 'bbbbbbb1'
    expect(await applyDecision(REF)).toEqual({ state: 'moved' })
    pull.state = 'closed'
    expect(await applyDecision(REF)).toEqual({ state: 'closed' })
    expect((await stored()).review.verdict).toBe('request_changes')
    expect(pull.checks).toEqual([])
  })

  test('when a push lands while the conversations are read', async () => {
    await reviewed(SKIPS)
    resolve(11)
    const { threads } = pull
    const listed = () => {
      pull.head = 'bbbbbbb1'
      return threads
    }
    Object.defineProperty(pull, 'threads', { get: listed })
    expect(await applyDecision(REF)).toEqual({ state: 'moved' })
    expect((await stored()).review.verdict).toBe('request_changes')
    expect(pull.checks).toEqual([])
  })
})
