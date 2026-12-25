import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { resolveFixedThreads } from '../src/review/loop'
import type { ThreadNode } from '../src/review/threads'
import { CART, CART_DIFF, CART_LINES, ROUNDS, SKIPS } from './support/cart'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { sayOn } from './support/threads'

// The bot's own words are said at ten.
const EARLIER = '2026-12-20T09:30:00Z'
const LATER = '2026-12-20T12:00:00Z'
const [WRONG, TAX] = CART_LINES
const FIXED = WRONG.replace('.slice(1)', '')

const changing = (line: number, from: string, to: string) =>
  `diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -${line},1 +${line},1 @@\n-  ${from}\n+  ${to}\n`

let pull: PullRequest
let reviewId: string
let thread: ThreadNode

async function push(delta: string, isForced = false) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.delta = delta
  const pushed = await reviewPush(pull, isForced)
  reviewId = pushed.review.id
  return pushed
}

/** Opens the conversation again on GitHub, as Ana does when the bot was wrong to close it. */
function openAgain(why?: string, at = LATER) {
  Object.assign(thread, { isResolved: false, resolvedBy: null })
  if (why) sayOn(thread, { by: 'ana', association: 'MEMBER', body: why, at })
}

async function weighed() {
  await applyDecision(REF)
  const stored = await getReview(reviewId)
  const titles = stored?.findings.map(({ title }) => title).toSorted()
  return { verdict: stored?.review.verdict, titles }
}
const BLOCKED = { verdict: 'request_changes' as const, titles: [SKIPS.title] }
const CLEAN = { verdict: 'approve' as const, titles: [] }

/** A blocker, and a push that changes its line, for which the bot closed the conversation. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
  const [posted] = pull.threads
  if (!posted) throw new Error('no thread')
  thread = Object.assign(posted, { isOutdated: true })
  pull.raises = () => []
  pull.diff = CART_DIFF.replace(WRONG, FIXED)
  const { result } = await push(changing(11, WRONG, FIXED))
  await resolveFixedThreads(REF, pull.head, result.loop.fixed)
  expect(thread.isResolved).toBe(true)
  expect(await weighed()).toEqual(CLEAN)
})
afterEach(() => mock.restore())

test.each([
  ['where an older version had called it fixed first', 'Fixed in aaaaaaa.'],
  ['where nothing was said', undefined],
])('a fixed blocker GitHub refused to close stays fixed, %s', async (_, body) => {
  Object.assign(thread, { isResolved: false, resolvedBy: null })
  const said = thread.latest.nodes.pop()
  if (said && body) thread.latest.nodes.push({ ...said, body })
  expect(await weighed()).toEqual(CLEAN)
  expect((await push('')).review.verdict).toBe('approve')
})

test('a closing the bot never got to explain waives nothing: raised again, the blocker blocks', async () => {
  thread.latest.nodes.pop()
  pull.raises = () => [SKIPS]
  pull.diff = CART_DIFF
  expect((await push(changing(11, FIXED, WRONG))).review.verdict).toBe('request_changes')
  expect(await weighed()).toEqual(BLOCKED)
})

describe('a blocker closed as fixed and opened again', () => {
  test.each([
    ['without a word', undefined],
    ['with the reason, which waives nothing', 'It still skips the last item of a cart of one.'],
    ['with a question to the bot', '@code-whiskers are you sure?'],
  ])('%s blocks again', async (_, why) => {
    openAgain(why)
    expect(await weighed()).toEqual(BLOCKED)
  })

  test('is listed again beside another one that blocks already', async () => {
    pull.raises = () => [ROUNDS]
    await push(changing(12, TAX, `${TAX} // cents`))
    expect(await weighed()).toEqual({ ...BLOCKED, titles: [ROUNDS.title] })
    openAgain()
    expect(await weighed()).toEqual({ ...BLOCKED, titles: [ROUNDS.title, SKIPS.title] })
  })

  test('blocks the next push too, when that comes before anything was weighed again', async () => {
    openAgain()
    expect((await push('')).review.verdict).toBe('request_changes')
    expect(await weighed()).toEqual(BLOCKED)
  })

  test('is not fixed by other changes to its file, nor by reading it all again', async () => {
    openAgain()
    await weighed()
    pull.diff = pull.diff.replace(TAX, `${TAX} // cents`)
    const pushed = await push(changing(12, TAX, `${TAX} // cents`))
    expect(pushed.result.loop.fixed).toEqual([])
    expect(await weighed()).toEqual(BLOCKED)
    await push('', true)
    expect(await weighed()).toEqual(BLOCKED)
  })

  test('is settled by resolving it by hand, and not by an outsider doing so', async () => {
    openAgain()
    Object.assign(thread, { isResolved: true, resolvedBy: { login: 'newcomer' } })
    expect(await weighed()).toEqual(BLOCKED)
    Object.assign(thread, { resolvedBy: { login: 'ana' } })
    expect(await weighed()).toEqual(CLEAN)
  })

  test.each([
    ['ignoring it', '@code-whiskers ignore, carts of one are refused before'],
    ['teaching the bot', '@code-whiskers remember dont-flag: carts of one are refused before'],
  ])('is settled by %s, and not when that came before the bot closed it', async (_, said) => {
    openAgain(said, EARLIER)
    expect(await weighed()).toEqual(BLOCKED)
    openAgain(said)
    expect(await weighed()).toEqual(CLEAN)
  })

  test('is settled by a 👎 given since', async () => {
    openAgain()
    const downvote = { createdAt: EARLIER, user: { login: 'ana' } }
    thread.root.nodes[0]?.reactions.nodes.push(downvote)
    expect(await weighed()).toEqual(BLOCKED)
    downvote.createdAt = LATER
    expect(await weighed()).toEqual(CLEAN)
  })
})
