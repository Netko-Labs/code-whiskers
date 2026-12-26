import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { FINDING_MARKER } from '../src/review/render/constants'
import type { ThreadNode } from '../src/review/threads'
import { CART_DIFF, CART_LINES, cartChange, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { inFile, newFile } from './support/diff'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { allOpen, ruleOn, SUMMED, skipsFixed } from './support/rulings'
import { resolveAs, sayOn, threadOn } from './support/threads'

// The bot's own words are said at ten.
const EARLIER = '2026-12-20T09:30:00Z'
const LATER = '2026-12-20T12:00:00Z'
const [WRONG, TAX] = CART_LINES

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
  resolveAs(null, thread)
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
  thread = Object.assign(threadOn(pull), { isOutdated: true })
  pull.raises = () => []
  pull.rules = skipsFixed
  pull.diff = CART_DIFF.replace(WRONG, SUMS_ALL)
  await push(cartChange(11, WRONG, SUMS_ALL))
  expect(thread.isResolved).toBe(true)
  expect(await weighed()).toEqual(CLEAN)
  pull.rules = allOpen
})
afterEach(() => mock.restore())

/** GitHub did not let the bot close the conversation, whatever the bot said there. */
function refuseToClose(body?: string) {
  resolveAs(null, thread)
  const said = thread.latest.nodes.pop()
  if (said && body) thread.latest.nodes.push({ ...said, body })
}

test.each([
  ['where an older version had called it fixed first', 'Fixed in aaaaaaa.'],
  ['where nothing was said', undefined],
])('a fixed blocker GitHub refused to close stays fixed, %s', async (_, body) => {
  refuseToClose(body)
  expect(await weighed()).toEqual(CLEAN)
  expect((await push('')).review.verdict).toBe('approve')
})

test('one from before findings had ids stays fixed too, though no round says so', async () => {
  refuseToClose()
  const [comment] = thread.root.nodes
  if (comment) comment.body = comment.body.replace(FINDING_MARKER, '')
  await db.update(findingTable).set({ fingerprint: null, threadUrl: null })
  await db.update(reviewTable).set({ fixedSinceLastRound: [] })
  const asked = pull.questions.length
  expect((await push('')).review.verdict).toBe('approve')
  expect(pull.questions).toHaveLength(asked)
})

describe('a fixed blocker that comes back blocks until it is fixed again, and once', () => {
  const comesBack = async () => {
    pull.raises = () => [SKIPS]
    pull.diff = CART_DIFF
    expect((await push(cartChange(11, SUMS_ALL, WRONG))).review.verdict).toBe('request_changes')
    expect(pull.threads).toHaveLength(2)
    pull.raises = () => []
    await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(pull.questions.at(-1)).toContain('Blockers of earlier rounds: 1.')
    expect(await weighed()).toEqual(BLOCKED)
  }

  test('where the bot had closed its conversation', comesBack)

  test('where GitHub had not let it, and the conversation is on an old line', async () => {
    refuseToClose('Fixed in aaaaaaa.')
    await comesBack()
  })

  test('where GitHub had not let it, and the conversation is on a current line', async () => {
    refuseToClose('Fixed in aaaaaaa.')
    thread.isOutdated = false
    await comesBack()
  })

  test('and has its new conversation closed then, also when nobody could link that to it', async () => {
    pull.raises = () => [SKIPS]
    pull.diff = CART_DIFF
    await push(cartChange(11, SUMS_ALL, WRONG))
    await db
      .update(findingTable)
      .set({ threadUrl: null })
      .where(eq(findingTable.reviewId, reviewId))
    pull.raises = () => []
    pull.rules = skipsFixed
    pull.diff = CART_DIFF.replace(WRONG, SUMS_ALL)
    await push(cartChange(11, WRONG, SUMS_ALL))
    expect(await weighed()).toEqual(CLEAN)
    expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([true, true])
  })
})

test('a closing the bot never got to explain waives nothing: raised again, the blocker blocks', async () => {
  thread.latest.nodes.pop()
  expect(await weighed()).toEqual(CLEAN)
  expect(thread.isResolved).toBe(true)
  pull.raises = () => [SKIPS]
  pull.diff = CART_DIFF
  expect((await push(cartChange(11, SUMS_ALL, WRONG))).review.verdict).toBe('request_changes')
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
    await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(await weighed()).toEqual({ ...BLOCKED, titles: [ROUNDS.title] })
    openAgain()
    expect(await weighed()).toEqual({ ...BLOCKED, titles: [ROUNDS.title, SKIPS.title] })
  })

  test('blocks the next push too, when that comes before anything was weighed again', async () => {
    const asked = pull.questions.length
    openAgain()
    expect((await push('')).review.verdict).toBe('request_changes')
    expect(await weighed()).toEqual(BLOCKED)
    expect(pull.questions).toHaveLength(asked)
  })

  test('is not fixed by other changes to its file, nor by reading it all again', async () => {
    openAgain()
    await weighed()
    pull.diff = pull.diff.replace(TAX, `${TAX} // cents`)
    const pushed = await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(pushed.result.loop.fixedFingerprints).toEqual([])
    expect(await weighed()).toEqual(BLOCKED)
    await push('', true)
    expect(await weighed()).toEqual(BLOCKED)
  })

  test('needs the quoted line itself to be new when another looks like it', async () => {
    openAgain()
    const part = 'const total = items'
    pull.diff += `@@ -12,3 +14,3 @@\n function copy(items: Item[]) {\n-  const total = []\n+  ${part}\n }\n`
    pull.rules = ruleOn(SKIPS.title, { ...SUMMED, line: 15 })
    await push(cartChange(15, 'const total = []', part))
    expect(thread.isResolved).toBe(false)
    expect(await weighed()).toEqual(BLOCKED)
  })

  test('is not closed again by a check that repeats itself, but by a push that settles it', async () => {
    openAgain('It still skips the last item of a cart of one.')
    pull.rules = skipsFixed
    await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(thread.isResolved).toBe(false)
    expect(await weighed()).toEqual(BLOCKED)
    const [said] = (await getReview(reviewId))?.findings ?? []
    expect(said?.recheckReason).toStartWith('A person has to settle this')

    await push(cartChange(11, WRONG, SUMS_ALL))
    expect(thread.isResolved).toBe(true)
    expect(await weighed()).toEqual(CLEAN)
  })

  test('is closed by a push that settles it when the whole pull request is read, but not after a force-push', async () => {
    openAgain('It still skips the last item of a cart of one.')
    pull.rules = skipsFixed
    pull.isRewritten = true
    pull.diff += newFile('src/tax.ts', 1)
    await push(cartChange(11, WRONG, SUMS_ALL), true)
    expect(thread.isResolved).toBe(false)
    expect(await weighed()).toEqual(BLOCKED)

    pull.isRewritten = false
    pull.diff += newFile('src/items.ts', 1)
    await push(cartChange(11, WRONG, SUMS_ALL), true)
    expect(thread.isResolved).toBe(true)
    expect(await weighed()).toEqual(CLEAN)
  })

  test.each([
    ['though the change is the same', 1],
    ['before anybody has looked at it again', 0],
  ])('is closed by a merge of the base branch that settles it, %s', async (_, looks) => {
    openAgain('It still skips the last item of a cart of one.')
    if (looks > 0) await push('', true)
    expect(await weighed()).toEqual(BLOCKED)

    const [file, evidence] = ['src/items.ts', 'export const isCartOfOne = () => false']
    const isNone = { ruling: 'fixed', reason: 'There is none.', file, line: 1, evidence } as const
    pull.files[file] = evidence
    pull.rules = ruleOn(SKIPS.title, isNone)
    pull.hasMerge = true
    const { review } = await push(inFile(file, `@@ -0,0 +1,1 @@\n+${evidence}\n`))
    expect(review.summary).toBe(
      'The same change as in aaaaaaa, so it was not read again; that review still stands, but one blocker of it is settled.',
    )
    expect(thread.isResolved).toBe(true)
    expect(await weighed()).toEqual(CLEAN)
  })

  test('is closed by the push that settled it, also when the check of that one came to nothing', async () => {
    openAgain('It still skips the last item of a cart of one.')
    const seen = pull.head
    pull.rules = () => {
      throw new Error('the model is away')
    }
    const fix = cartChange(11, WRONG, SUMS_ALL)
    await push(fix)
    expect(await weighed()).toEqual(BLOCKED)

    pull.rules = skipsFixed
    pull.deltaSince[seen] = fix
    await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(thread.isResolved).toBe(true)
    expect(await weighed()).toEqual(CLEAN)
  })

  test('stays closed once a push settled it, also when GitHub refuses to close it that time', async () => {
    openAgain('It still skips the last item of a cart of one.')
    pull.rules = skipsFixed
    pull.isResolvable = false
    await push(cartChange(11, WRONG, SUMS_ALL))
    expect(thread.isResolved).toBe(false)
    expect(thread.latest.nodes.at(-1)?.body).toContain('It blocks nothing any more.')
    expect(await weighed()).toEqual(CLEAN)
    await push(cartChange(12, TAX, `${TAX} // cents`))
    expect(await weighed()).toEqual(CLEAN)
  })

  test('is settled by resolving it by hand, and not by an outsider doing so', async () => {
    openAgain()
    resolveAs('newcomer', thread)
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
