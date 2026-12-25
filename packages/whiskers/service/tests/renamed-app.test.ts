import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { scanPullRequest } from '../src/reactions'
import { createThreadWatch } from '../src/reactions/threads'
import { applyDecision, publishMergeBrief } from '../src/review'
import { callBot, noteAppSlug } from '../src/shared/bot'
import { CART, CART_DIFF, CART_LINES, nameOf, SKIPS } from './support/cart'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { commentIdOf, resolveAs, sayOn, threadOn } from './support/threads'

const BLOCKED = { verdict: 'request_changes', loopVerdict: 'needs_changes' }
const SETTLED = { verdict: 'approve', loopVerdict: 'mergeable' }

let pull: PullRequest
let reviewId: string

async function review(...raised: (typeof SKIPS)[]) {
  pull.raises = () => raised
  reviewId = (await reviewPush(pull)).review.id
}
const stored = async () => (await getReview(reviewId))?.review
const states = () => pull.reviews.map(({ state }) => state)

/** GitHub shows what an App wrote under its name of today, and `GITHUB_BOT_HANDLE` says another. */
function renameApp() {
  for (const { root } of pull.threads)
    for (const { author } of root.nodes) if (author) author.login = 'acme-reviewer'
  for (const { user } of [...pull.reviews, ...pull.comments]) user.login = 'acme-reviewer[bot]'
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  await review(SKIPS)
  renameApp()
})
afterEach(() => {
  noteAppSlug(null)
  mock.restore()
})

describe('a blocker whose comment goes under a name the worker does not know', () => {
  test('stands while nobody answers it', async () => {
    expect(await applyDecision(REF)).toMatchObject({
      contract: { verdict: 'needs_changes', blockers: [{ title: SKIPS.title }] },
    })
    expect(await stored()).toMatchObject(BLOCKED)
    expect(states()).toEqual(['CHANGES_REQUESTED'])
  })

  test('stands after a push that leaves its line alone, and is not said twice', async () => {
    pull.head = 'aaaaaaa2'
    pull.delta =
      'diff --git a/README.md b/README.md\n--- a/README.md\n+++ b/README.md\n@@ -1 +1 @@\n-Cart\n+The cart\n'
    pull.diff = `${CART_DIFF}${pull.delta}`
    await review(SKIPS)
    expect(await stored()).toMatchObject(BLOCKED)
    expect(pull.threads).toHaveLength(1)
  })

  test('is gone after a push that takes its change back', async () => {
    const other =
      'diff --git a/src/rate.ts b/src/rate.ts\n--- a/src/rate.ts\n+++ b/src/rate.ts\n@@ -1 +1 @@\n-export const RATE = 19\n+export const RATE = 20\n'
    pull.head = 'aaaaaaa2'
    pull.diff = other
    pull.delta = `${other}diff --git a/${CART} b/${CART}\n--- a/${CART}\n+++ b/${CART}\n@@ -11,2 +10,0 @@\n-  ${CART_LINES[0]}\n-  ${CART_LINES[1]}\n`
    await review()
    expect(await stored()).toMatchObject(SETTLED)
  })

  test('is gone once the console dismisses it', async () => {
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(await stored()).toMatchObject(SETTLED)
  })

  test('is gone once somebody deletes the comment', async () => {
    pull.threads.length = 0
    await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 5 * 60_000) })
    await applyDecision(REF)
    expect(await stored()).toMatchObject(SETTLED)
  })
})

describe('what people did before the worker heard the new name counts once it does', () => {
  test('a reaction', async () => {
    const asked = fakeMentionModel(() => 'It holds.')
    const on = commentIdOf(threadOn(pull).root.nodes[0]?.url ?? '')
    pull.reacted.push({ on, content: 'confused', by: 'ana' })
    expect(await scanPullRequest(REF)).toBe(false)
    noteAppSlug('acme-reviewer')
    expect(await scanPullRequest(REF)).toBe(true)
    expect(asked).toHaveLength(1)
  })

  test('a conversation somebody resolved', async () => {
    const watch = createThreadWatch()
    watch.eventArrived()
    await watch.look([{ ref: REF, hasFindings: true }])
    resolveAs('ana', threadOn(pull))
    await watch.look([{ ref: REF, hasFindings: true }])
    expect(await stored()).toMatchObject(BLOCKED)
    noteAppSlug('acme-reviewer')
    await watch.look([{ ref: REF, hasFindings: true }])
    expect(await stored()).toMatchObject(SETTLED)
  })
})

describe('a blocker of an App that GitHub has said the name of', () => {
  beforeEach(() => noteAppSlug('acme-reviewer'))

  test('stands while nobody answers it', async () => {
    await applyDecision(REF)
    expect(await stored()).toMatchObject(BLOCKED)
  })

  test.each([
    ['resolves the conversation', () => resolveAs('ana', threadOn(pull))],
    [
      'calls the bot by its handle to ignore it',
      () => sayOn(threadOn(pull), { by: 'ana', body: `${callBot('ignore')}: on purpose` }),
    ],
  ])('is settled when somebody %s', async (_, answer) => {
    answer()
    await applyDecision(REF)
    expect(await stored()).toMatchObject(SETTLED)
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('has one brief, which a later push brings up to date', async () => {
    resolveAs('ana', threadOn(pull))
    await applyDecision(REF)
    renameApp()
    pull.head = 'bbbbbbb1'
    pull.diff = CART_DIFF.replaceAll('total', 'sum')
    pull.delta = pull.diff
    await review()
    await publishMergeBrief(REF)
    expect(pull.comments.map(({ body }) => body)).toEqual([expect.stringContaining('`bbbbbbb`')])
  })
})
