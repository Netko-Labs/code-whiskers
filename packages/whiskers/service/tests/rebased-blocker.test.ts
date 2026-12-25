import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { applyDecision, requestReview } from '../src/review'
import { renderAgentReply } from '../src/review/agent-reply'
import * as commits from '../src/review/github/pull-request'
import { LOST_AFTER_MS } from '../src/review/run/constants'
import { sweepReviews } from '../src/review/run/sweep'
import type { ThreadNode } from '../src/review/threads'
import { allDone, endReviews } from './review-run/support'
import {
  CART,
  CART_DIFF,
  CART_LINES,
  cartChange,
  cartFile,
  cartFinding,
  ROUNDS,
  SKIPS,
  SUMS_ALL,
} from './support/cart'
import { contract } from './support/contract'
import { deliver } from './support/deliver'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush, weighPush } from './support/review-push'
import { insertReview } from './support/reviews'
import { ruleOn, skipsFixed } from './support/rulings'
import { BOT, countAnew, resolveAs, sayOn, threadOn } from './support/threads'

const ITEMS = 'src/items.ts'
const WITH_HEADER = 'export const withHeader = (items: Item[]) => [HEADER, ...items]'

let pull: PullRequest
/** What pushes made of the cart's lines, each as it was and as it is since. */
let edits: [string, string][]
const edited = (text: string) => edits.reduce((now, [from, to]) => now.replace(from, to), text)

/** The same change on newer code of the base branch, which put so many lines above it, if any. */
function moveTo(head: string, down: number): void {
  const diff = edited(CART_DIFF)
    .replace('1a2b3c4d..', down ? `${10 + down}2b3c4d..` : '1a2b3c4d..')
    .replace('@@ -10,2 +10,4 @@', `@@ -${10 + down},2 +${10 + down},4 @@`)
  Object.assign(pull, { head, isRewritten: true, diff, deltaSince: { base000: diff } })
  pull.files[CART] = edited(cartFile(...Array.from({ length: down }, (_, at) => `// ${at}`)))
}
async function rebase({ head = 'aaaaaaa2', down = 0 } = {}) {
  moveTo(head, down)
  return await reviewPush(pull)
}
/** What the base branch brings settles the first blocker, and the bot closes its conversation. */
async function rebaseOnHeader() {
  pull.files[ITEMS] = `import { Item } from "."\n\nconst HEADER = { price: 0 }\n${WITH_HEADER}\n`
  pull.rules = ruleOn(SKIPS.title, {
    ruling: 'fixed',
    reason: 'The first item is a header now.',
    file: ITEMS,
    line: 4,
    evidence: WITH_HEADER,
  })
  return await rebase()
}
/** Another commit on the branch, which changes one of the cart's lines. */
async function push(head: string, line: number, from: string, to: string) {
  edits.push([from, to])
  const diff = edited(CART_DIFF)
  Object.assign(pull, { head, diff, deltaSince: { base000: diff }, isRewritten: false })
  pull.delta = cartChange(line, from, to)
  pull.files[CART] = edited(cartFile())
  return await reviewPush(pull)
}
const placesOf = async () => (await contract())?.blockers.map(({ file, line }) => `${file}:${line}`)

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  edits = []
  Object.assign(pull, { diff: CART_DIFF, deltaSince: { base000: CART_DIFF } })
  pull.files[CART] = cartFile()
  pull.raises = () => [SKIPS, ROUNDS]
  await reviewPush(pull)
  pull.raises = () => []
  pull.slices.length = 0
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

describe('a blocker of a change that was only rebased', () => {
  test('is where its line is now, though GitHub still counts from before the push', async () => {
    const { review } = await rebase({ down: 10 })
    expect(threadOn(pull).line).toBe(11)
    expect(await placesOf()).toEqual([`${CART}:21`, `${CART}:22`])
    expect(review).toMatchObject({ verdict: 'request_changes', diffScope: 'delta', round: 1 })
  })

  test('so it is when the base branch was merged, and once that is rebased', async () => {
    moveTo('aaaaaaa2', 1)
    const delta = `diff --git a/${CART} b/${CART}\n@@ -1,1 +1,2 @@\n+// 0\n // line 1\n`
    Object.assign(pull, { isRewritten: false, delta })
    await reviewPush(pull)
    expect(pull.slices).toEqual([])
    expect(await placesOf()).toEqual([`${CART}:12`, `${CART}:13`])
    await rebase({ head: 'aaaaaaa3', down: 11 })
    expect(threadOn(pull).line).toBe(11)
    expect(await placesOf()).toEqual([`${CART}:22`, `${CART}:23`])
  })

  test('is one blocker when its file is read again and the reviewer raises it once more', async () => {
    const news = cartFinding(1, { line: 22, title: 'The rate may be missing', body: 'Then NaN.' })
    pull.raises = () => [{ ...SKIPS, line: 21 }, news]
    const { findings } = await rebase({ down: 10 })
    expect(pull.slices).toHaveLength(1)
    expect(pull.threads.map(({ line }) => line)).toEqual([11, 12, 22])
    expect(findings.map(({ title, line, sinceRound }) => [title, line, sinceRound]).sort()).toEqual(
      [
        [ROUNDS.title, 22, 1],
        [news.title, 22, 1],
        [SKIPS.title, 21, 1],
      ],
    )
    expect(findings.find(({ title }) => title === SKIPS.title)?.threadUrl).toBe(
      threadOn(pull, 11).root.nodes[0]?.url,
    )
    expect(await contract()).toMatchObject({ verdict: 'needs_changes', round: 1 })
    expect(await placesOf()).toHaveLength(3)
  })

  test('is settled by what the base branch brought, and the change is not read for that', async () => {
    const { review } = await rebaseOnHeader()
    expect(pull.slices).toEqual([])
    expect(review.summary).toBe(
      'The same change as in aaaaaaa, so it was not read again; that review still stands, but one blocker of it is settled.',
    )
    expect(threadOn(pull, 11).isResolved).toBe(true)
    expect(await placesOf()).toEqual([`${CART}:12`])
  })

  test('stands on the word of whoever opened it again, also when its file is read again', async () => {
    await rebaseOnHeader()
    resolveAs(null, threadOn(pull, 11))
    pull.questions.length = 0
    await rebase({ head: 'aaaaaaa3', down: 10 })
    expect(pull.slices).toHaveLength(1)
    expect(pull.questions).toHaveLength(1)
    expect(pull.questions[0]).not.toContain(SKIPS.title)
    expect((await contract())?.blockers).toHaveLength(2)
  })

  test('is looked at again only where an agent answered it, when no file changed', async () => {
    spyOn(commits, 'isSameTree').mockResolvedValue(true)
    const body = renderAgentReply('laptop', 'fixed', 'It is rounded in `checkout` now.')
    sayOn(threadOn(pull, 12), { by: BOT, kind: 'Bot', body })
    await rebase()
    expect(pull.questions).toHaveLength(1)
    expect(pull.questions[0]).toContain(ROUNDS.title)
    expect(pull.questions[0]).not.toContain(SKIPS.title)
  })

  test('is looked at again for what somebody wrote under it, though no file changed', async () => {
    spyOn(commits, 'isSameTree').mockResolvedValue(true)
    const body = 'The caller puts a header row first.'
    sayOn(threadOn(pull, 11), { by: 'newcomer', association: 'NONE', body })
    await rebase()
    expect(pull.questions).toHaveLength(1)
    expect(pull.questions[0]).toContain(body)
    expect(pull.questions[0]).not.toContain(ROUNDS.title)
  })

  test('is looked at again for the reason a teammate gave, though no file changed', async () => {
    spyOn(commits, 'isSameTree').mockResolvedValue(true)
    const body = 'This is fine: the caller puts a header row first.'
    sayOn(threadOn(pull, 11), { by: 'ana', association: 'MEMBER', body })
    await rebase()
    expect(pull.questions).toHaveLength(1)
    expect(pull.questions[0]).toContain(body)
  })

  test('is told by the next worker when this one is gone, and is known again after that', async () => {
    moveTo('aaaaaaa2', 10)
    await deliver(pull, 'synchronize', 'none')
    await weighPush(pull)
    await db
      .update(reviewTable)
      .set({ heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS) })
      .where(eq(reviewTable.status, 'running'))
    await sweepReviews()
    await allDone()
    expect(pull.checks.at(-1)).toMatchObject({ head: 'aaaaaaa2', conclusion: 'failure' })
    expect(await placesOf()).toEqual([`${CART}:21`, `${CART}:22`])
    expect(pull.slices).toHaveLength(1)

    await rebase({ head: 'aaaaaaa3', down: 10 })
    expect(await placesOf()).toEqual([`${CART}:21`, `${CART}:22`])
    expect(pull.slices).toHaveLength(1)
  })
})

describe('raised again in other words, once a rebase moved its code far', () => {
  const skips = (line: number) => ({ ...SKIPS, line, title: 'First item is dropped from totals' })
  const rounds = (line: number) => ({ ...ROUNDS, line, title: 'Half cents of tax add up' })
  const unit = (line: number, title: string) => cartFinding(1, { severity: 'low', line, title })
  const linesOfThreads = () => pull.threads.map(({ line }) => line)
  const settleBoth = () => {
    resolveAs('ana', threadOn(pull, 11))
    sayOn(threadOn(pull, 12), { by: 'ana', association: 'OWNER', body: '@code-whiskers ignore' })
  }
  const lose = (thread: ThreadNode) => Object.assign(thread, { isOutdated: true, line: null })

  test('a finding keeps its conversation and its id, whether it blocks or not', async () => {
    pull.raises = () => [unit(22, 'Rate has no unit')]
    await rebase({ down: 10 })
    expect(linesOfThreads()).toEqual([11, 12, 22])
    const before = await contract()

    pull.raises = () => [skips(31), unit(32, 'Say in which unit rate comes')]
    await rebase({ head: 'aaaaaaa3', down: 20 })
    expect(linesOfThreads()).toEqual([11, 12, 22])
    const now = await contract()
    expect(now?.blockers.map(({ id, line }) => [id, line]).sort()).toEqual(
      before?.blockers.map(({ id, line }) => [id, (line ?? 0) + 10]).sort(),
    )
    expect(now?.suggestions).toMatchObject([{ id: before?.suggestions[0]?.id, line: 32 }])
  })

  test('also a blocker whose line a push changed before, which GitHub lost for that', async () => {
    lose(threadOn(pull, 12))
    pull.raises = () => [ROUNDS]
    await push('aaaaaaa2', 12, CART_LINES[1], `${CART_LINES[1]} // cents`)
    pull.raises = () => [rounds(22)]
    await rebase({ head: 'aaaaaaa3', down: 10 })
    expect(pull.threads).toHaveLength(2)
    expect(await placesOf()).toEqual([`${CART}:21`, `${CART}:22`])
  })

  test('what a person settled stays settled', async () => {
    settleBoth()
    pull.raises = () => [skips(21), rounds(22)]
    const { result } = await rebase({ down: 10 })
    expect(result).toMatchObject({ settledCount: 2, merged: { verdict: 'approve' } })
    expect(linesOfThreads()).toEqual([11, 12])
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  })

  test.each<[string, (thread: ThreadNode) => void]>([
    ['has not counted anew yet', () => {}],
    ['has counted anew', (thread) => countAnew(thread, 'aaaaaaa2', 10)],
    ['has lost', lose],
  ])('and once its review let go of it for that, on a line GitHub %s', async (_, recount) => {
    settleBoth()
    expect((await applyDecision(REF)).state).toBe('updated')
    pull.threads.forEach(recount)
    pull.raises = () => [skips(21), rounds(22)]
    const { result } = await rebase({ down: 10 })
    expect(result).toMatchObject({ settledCount: 2, merged: { verdict: 'approve' } })
    expect(pull.threads).toHaveLength(2)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  })

  test('and two rebases later, and when somebody asks for a whole reading then', async () => {
    // Before it was read whole that commit was read in part.
    const partial = { status: 'completed', createdAt: new Date(0) } as const
    await insertReview({ ...REF, ...partial, headSha: 'aaaaaaa1' })
    settleBoth()
    pull.threads.forEach(lose)
    await rebase({ down: 10 })
    pull.raises = () => [skips(31), rounds(32)]
    const { result } = await rebase({ head: 'aaaaaaa3', down: 20 })
    expect(result).toMatchObject({ settledCount: 2, merged: { verdict: 'approve' } })
    await requestReview(REF)
    await allDone()
    expect(pull.slices).toHaveLength(3)
    expect(pull.threads).toHaveLength(2)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  })

  test('the reviewer is told where it is now', async () => {
    await rebase({ down: 10 })
    expect(pull.contexts.at(-1)).toContain(`- ${CART}:21 ${SKIPS.title} — no answer yet`)
  })
})

describe('a blocker that two pushes were about', () => {
  beforeEach(async () => {
    resolveAs('ana', threadOn(pull, 12))
    await push('aaaaaaa2', 12, CART_LINES[1], `${CART_LINES[1]} // cents`)
    pull.rules = skipsFixed
    await push('aaaaaaa3', 11, CART_LINES[0], SUMS_ALL)
    expect(await contract()).toMatchObject({ verdict: 'mergeable', round: 3 })
  })

  test('is for the agent to fix when a rebase brings it back: the second push had settled it', async () => {
    pull.raises = () => [{ ...SKIPS, line: 21, evidence: SUMS_ALL }]
    const { result } = await rebase({ head: 'aaaaaaa4', down: 10 })
    expect(result.loop).toMatchObject({ round: 3, verdict: 'needs_changes', humanReason: null })
    expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'needs_changes' } })
  })

  test('is handed over when a person says it was not settled, however often that is weighed', async () => {
    resolveAs(null, threadOn(pull, 11))
    expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'needs_human' } })
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })
})
