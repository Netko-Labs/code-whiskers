import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type LlmFinding, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { takeStoredRound } from '../src/mutations'
import { getReview } from '../src/queries'
import { postRound } from '../src/review/pipeline'
import { tellRulings } from '../src/review/recheck'
import { renderLetGo } from '../src/review/render'
import { LOST_AFTER_MS } from '../src/review/run/constants'
import { sweepReviews } from '../src/review/run/sweep'
import { allDone, endReviews } from './review-run/support'
import { CART, CART_DIFF, CART_LINES, cartChange, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { contract } from './support/contract'
import { deliver, deliverAndWait } from './support/deliver'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { weighPush } from './support/review-push'
import { allOpen, ruleOn, skipsFixed } from './support/rulings'
import { BOT, resolveAs, sayOn, threadOn } from './support/threads'

const FIXED = 'Fixed in aaaaaaa.'
const [, TAX] = CART_LINES

let pull: PullRequest

const saidFixed = () => threadOn(pull).latest.nodes.filter(({ body }) => body.startsWith(FIXED))
const lessons = () => pull.toStudio.filter(({ path }) => path === 'memory')

async function nextWorker(): Promise<void> {
  await db
    .update(reviewTable)
    .set({ heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS) })
    .where(eq(reviewTable.status, 'running'))
  await sweepReviews()
  await allDone()
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await deliverAndWait(pull)
  pull.raises = () => []
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

describe('a round that let go of a blocker, and whose worker is gone', () => {
  let left: Awaited<ReturnType<typeof weighPush>>

  beforeEach(async () => {
    Object.assign(pull, {
      head: 'aaaaaaa2',
      diff: CART_DIFF.replace(CART_LINES[0], SUMS_ALL),
      delta: cartChange(11, CART_LINES[0], SUMS_ALL),
      rules: skipsFixed,
    })
    pull.files[CART] = `${'\n'.repeat(10)}  ${SUMS_ALL}\n`
    pull.toStudio.length = 0
    await deliver(pull, 'synchronize', 'none')
    left = await weighPush(pull)
  })
  const asked = () => [pull.slices.length, pull.questions.length]

  test('is told by the next one: the conversation, the check and the lesson', async () => {
    const before = asked()
    await nextWorker()
    expect(asked()).toEqual(before)
    expect(threadOn(pull).isResolved).toBe(true)
    expect(saidFixed()).toHaveLength(1)
    expect(lessons()).toHaveLength(1)
    expect(await contract()).toMatchObject({
      verdict: 'mergeable',
      round: 2,
      blockers: [],
      fixed_since_last_round: [expect.stringMatching(/^wf_/)],
    })
    expect(pull.checks.at(-1)).toMatchObject({ head: 'aaaaaaa2', conclusion: 'success' })
    expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('says why the conversation is closed, if it was closed without a word', async () => {
    resolveAs(BOT, threadOn(pull))
    await nextWorker()
    expect(saidFixed()).toHaveLength(1)
  })

  test('is not taken at its word by a newer push, if it closed the conversation without one', async () => {
    resolveAs(BOT, threadOn(pull))
    const { questions } = pull
    const before = questions.length
    Object.assign(pull, { head: 'aaaaaaa3', delta: cartChange(12, TAX, `${TAX} // cents`) })
    await deliver(pull, 'synchronize')
    await nextWorker()
    expect(questions).toHaveLength(before + 1)
    expect(saidFixed().map(({ body }) => body)).toEqual([
      expect.stringContaining('Every item is summed now.'),
    ])
    expect(await contract()).toMatchObject({ verdict: 'mergeable', round: 2, blockers: [] })
  })

  test.each([
    ['closed', true],
    ['which GitHub kept open', false],
  ])('does not say it twice on a conversation %s', async (_, isClosed) => {
    pull.isResolvable = isClosed
    if (isClosed) resolveAs(BOT, threadOn(pull))
    const letGo = { outcome: 'fixed', reason: 'Every item is summed now.', proof: null } as const
    const target = { owner: REF.owner, repo: REF.repo, headSha: pull.head }
    sayOn(threadOn(pull), {
      by: BOT,
      kind: 'Bot',
      body: renderLetGo(letGo, target, { round: 2, isClosed }),
    })
    await nextWorker()
    expect(saidFixed()).toHaveLength(1)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  })

  describe('as is the one after it, which had told it all', () => {
    beforeEach(async () => {
      const { review, attempt, weighed } = left
      const loop = await postRound(REF, review, weighed, attempt)
      await tellRulings(REF, { headSha: pull.head, round: loop.round }, loop.ruled)
      await takeStoredRound(review.id)
    })

    test('is read again, and what the conversation says holds', async () => {
      const { slices, questions } = pull
      const before = [slices.length + 1, questions.length]
      pull.rules = allOpen
      await nextWorker()
      expect(asked()).toEqual(before)
      expect(saidFixed()).toHaveLength(1)
      expect(await contract()).toMatchObject({
        verdict: 'mergeable',
        blockers: [],
        fixed_since_last_round: [expect.stringMatching(/^wf_/)],
      })
      expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
    })

    test('has a new conversation when the blocker is found again', async () => {
      pull.raises = () => [{ ...SKIPS, evidence: SUMS_ALL }]
      pull.rules = allOpen
      await nextWorker()
      expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([true, false])
      expect(await contract()).toMatchObject({
        verdict: 'needs_changes',
        blockers: [{ title: SKIPS.title }],
        fixed_since_last_round: [],
      })
      expect(pull.reviews.at(-1)).toMatchObject({ state: 'CHANGES_REQUESTED' })
    })
  })
})

/** A push whose review posts what it found and never ends: the next push finds its worker gone. */
async function postedWithoutEnd(raised: LlmFinding): Promise<string> {
  Object.assign(pull, {
    head: 'aaaaaaa2',
    delta: cartChange(12, 'const tax = 0', TAX),
    raises: () => [raised],
  })
  await deliver(pull, 'synchronize', 'none')
  const { review, attempt, weighed } = await weighPush(pull)
  await postRound(REF, review, weighed, attempt)
  await takeStoredRound(review.id)
  return review.id
}

describe('a blocker that only a review without an end had posted', () => {
  test('stays, also where its line is gone', async () => {
    const lost = await postedWithoutEnd(ROUNDS)
    Object.assign(pull, {
      head: 'aaaaaaa3',
      delta: cartChange(12, TAX, `${TAX} // cents`),
      raises: () => [],
    })
    for (const node of pull.threads) node.isOutdated = true
    await deliver(pull, 'synchronize')
    await nextWorker()
    expect((await getReview(lost))?.review.status).toBe('superseded')
    expect((await contract())?.blockers.map(({ title }) => title).sort()).toEqual(
      [ROUNDS.title, SKIPS.title].sort(),
    )
  })

  test('hears that it is fixed from the next worker as well', async () => {
    await postedWithoutEnd(ROUNDS)
    const inCents = 'const tax = Math.round(total * rate)'
    Object.assign(pull, {
      head: 'aaaaaaa3',
      delta: cartChange(12, TAX, inCents),
      raises: () => [],
      rules: ruleOn(ROUNDS.title, {
        ruling: 'fixed',
        reason: 'The tax is rounded now.',
        file: CART,
        line: 12,
        evidence: inCents,
      }),
    })
    pull.files[CART] = `${'\n'.repeat(11)}  ${inCents}\n`
    await deliver(pull, 'synchronize', 'none')
    await weighPush(pull)
    await nextWorker()
    expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([false, true])
    expect(pull.threads[1]?.latest.nodes.at(-1)?.body).toStartWith(FIXED)
    expect((await contract())?.blockers.map(({ title }) => title)).toEqual([SKIPS.title])
  })
})

test('what was answered while a round was read is kept by the worker that takes over', async () => {
  Object.assign(pull, {
    head: 'aaaaaaa2',
    delta: cartChange(12, TAX, `${TAX} // cents`),
    raises: () => {
      resolveAs('ana', threadOn(pull))
      return []
    },
  })
  await deliver(pull, 'synchronize', 'none')
  const { review } = await weighPush(pull)
  await nextWorker()
  const stored = await getReview(review.id)
  expect(stored?.review.status).toBe('completed')
  expect(stored?.answered).toMatchObject([{ title: SKIPS.title, answer: { by: 'ana' } }])
})

test('a suggestion found again has its conversation, also for the worker that takes over', async () => {
  const hint = { ...ROUNDS, severity: 'medium' } as const
  const push = (head: string, raised: LlmFinding[]) =>
    Object.assign(pull, {
      head,
      delta: cartChange(12, TAX, `${TAX} // ${head}`),
      raises: () => raised,
    })
  for (const [head, raised] of [
    ['aaaaaaa2', [hint]],
    ['aaaaaaa3', []],
  ] as const) {
    push(head, [...raised])
    await deliverAndWait(pull)
  }
  expect((await contract())?.suggestions).toEqual([])
  const posted = [pull.threads.length, pull.reviews.length]

  push('aaaaaaa4', [hint])
  await deliver(pull, 'synchronize', 'none')
  await weighPush(pull)
  await nextWorker()
  expect((await contract())?.suggestions).toMatchObject([{ title: hint.title }])
  expect([pull.threads.length, pull.reviews.length]).toEqual(posted)
})
