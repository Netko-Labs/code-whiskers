import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { fetchPrConversation } from '../src/review/github'
import * as client from '../src/review/github/client'
import {
  CART_DIFF,
  CART_LINES,
  cartChange,
  cartFinding,
  nameOf,
  ROUNDS,
  SKIPS,
  SUMS_ALL,
} from './support/cart'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { skipsFixed } from './support/rulings'
import { resolveAs, sayOn, threadOn } from './support/threads'

const UNREAD_MEMORY = 'Team memory was not read: the CodeWhiskers console did not answer'
const TAKEN_FOR_OUTPUT = 'Taken for build output and not read: '
const TOO_LONG = '## Why\n\nTotals were off by one item. '.repeat(400)
const ANSWERED_BY_YOU = '<sub>1 answered by you and not raised again</sub>'

/** What was found in the first of the cart's lines, in other words and thirty lines further down. */
const REWORDED = { ...SKIPS, line: 41, title: 'First item is dropped from totals' }

/** A push that puts thirty lines above the cart's; GitHub counts its conversations anew. */
function moveCart(pull: PullRequest, head: string): void {
  pull.head = head
  pull.delta = CART_DIFF.replace('@@ -10,2 +10,4 @@', '@@ -40,2 +40,4 @@')
  pull.diff = pull.delta
  for (const thread of pull.threads) thread.line = (thread.line ?? 11) + 30
}

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
})
afterEach(() => mock.restore())

describe('a review the console gave no notes for', () => {
  beforeEach(async () => {
    pull.unanswered = ['memory']
    pull.raises = () => [SKIPS]
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([expect.stringContaining(UNREAD_MEMORY)])
  })

  test('says so on the pull request, and still when a decision changes the verdict', async () => {
    expect(pull.reviews.at(-1)?.body).toContain(`_${UNREAD_MEMORY}`)
    pull.dismissed = [nameOf(SKIPS)]
    await applyDecision(REF)
    expect(pull.checks.at(-1)?.output.title).toStartWith('Ready to merge')
    expect(pull.checks.at(-1)?.output.summary).toContain(UNREAD_MEMORY)
  })

  test('goes on saying so while pushes leave nothing to read, and stops when it answers', async () => {
    pull.head = 'aaaaaaa2'
    pull.unanswered = []
    expect((await reviewPush(pull)).review.remarks).toEqual([
      expect.stringContaining(UNREAD_MEMORY),
    ])
    pull.head = 'aaaaaaa3'
    pull.delta = CART_DIFF
    expect((await reviewPush(pull)).review.remarks).toEqual([])
  })
})

test('a change that is read again in part rests on what neither reviewer was told', async () => {
  Object.assign(pull, { deltaSince: { base000: CART_DIFF }, unanswered: ['memory'] })
  await reviewPush(pull)
  const diff = CART_DIFF.replace('1a2b3c4d..', '9c8d7e6f..')
  Object.assign(pull, { head: 'aaaaaaa2', isRewritten: true, diff, deltaSince: { base000: diff } })
  Object.assign(pull, { unanswered: [], body: TOO_LONG })
  expect((await reviewPush(pull)).review.remarks).toEqual([
    expect.stringContaining(UNREAD_MEMORY),
    expect.stringContaining('part of the pull request’s description'),
  ])
})

describe('a review says on the pull request', () => {
  const told = async (remark: string) => {
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([expect.stringContaining(remark)])
    expect(pull.reviews.at(-1)?.body).toContain(remark)
  }

  test.each([
    ['/git/trees/', 'conventions were not read: GitHub did not answer'],
    ['/issues/{issue_number}/comments', 'was not read in full: GitHub did not answer'],
  ])('what GitHub did not give it: %s', async (path, remark) => {
    await refuseCalls((route) => route.startsWith('GET') && route.includes(path), 502)
    await told(remark)
  })

  test('that the description was too long', async () => {
    pull.body = TOO_LONG
    await told('Left out of what the reviewer was told: part of the pull request’s description.')
  })

  test('nothing about a description of two pages, which it read whole', async () => {
    pull.body = '## Why\n\nTotals were off by one item. '.repeat(140)
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([])
  })
})

describe('a push after somebody answered the one blocker', () => {
  test.each([
    ['leaves alone', []],
    ['raises again', [SKIPS]],
  ])('that the model %s: the approval says so', async (_, raised) => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    sayOn(threadOn(pull), { by: 'ana', body: '@code-whiskers ignore: that row is a header' })
    pull.head = 'aaaaaaa2'
    pull.delta = CART_DIFF
    pull.raises = () => raised
    const { review } = await reviewPush(pull)
    expect(review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
    expect(pull.reviews.at(-1)?.body).toContain(ANSWERED_BY_YOU)
  })

  test('that moves its code counts it once, also where the model words it anew', async () => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    resolveAs('ana', threadOn(pull))
    moveCart(pull, 'aaaaaaa2')
    pull.raises = () => [REWORDED]
    expect((await reviewPush(pull)).review.verdict).toBe('approve')
    expect(pull.reviews.at(-1)?.body).toContain(ANSWERED_BY_YOU)
  })

  test('that moves two of them counts both, though one is raised anew in words that fit either', async () => {
    pull.raises = () => [SKIPS, cartFinding(1, { title: 'Tax misses the first item' })]
    await reviewPush(pull)
    for (const thread of pull.threads) resolveAs('ana', thread)
    moveCart(pull, 'aaaaaaa2')
    pull.raises = () => [REWORDED]
    expect((await reviewPush(pull)).review.verdict).toBe('approve')
    expect(pull.reviews.at(-1)?.body).toContain('<sub>2 answered by you and not raised again</sub>')
  })

  test('that moves one which had been fixed before counts it once, by its newer conversation', async () => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    pull.head = 'aaaaaaa2'
    pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
    pull.delta = cartChange(11, CART_LINES[0], SUMS_ALL)
    pull.raises = () => []
    pull.rules = skipsFixed
    await reviewPush(pull)
    pull.head = 'aaaaaaa3'
    pull.diff = CART_DIFF
    pull.delta = cartChange(11, SUMS_ALL, CART_LINES[0])
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    const [fixed, back] = pull.threads
    expect([fixed?.isResolved, back?.isResolved]).toEqual([true, false])
    resolveAs('ana', back)
    moveCart(pull, 'aaaaaaa4')
    pull.raises = () => [REWORDED]
    expect((await reviewPush(pull)).review.verdict).toBe('approve')
    expect(pull.reviews.at(-1)?.body).toContain(ANSWERED_BY_YOU)
  })

  test('says nothing of an answer when that was to delete the comment, and it is raised again', async () => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 60 * 60_000) })
    pull.threads.pop()
    pull.head = 'aaaaaaa2'
    pull.delta = CART_DIFF
    const { review, findings } = await reviewPush(pull)
    expect(findings).toHaveLength(1)
    expect(review.answered).toEqual([])
    expect(pull.reviews.at(-1)?.body).not.toContain('answered by you')
  })

  test('while that is read: its approval says so, and the one after it no more', async () => {
    pull.raises = () => [SKIPS]
    await reviewPush(pull)
    pull.head = 'aaaaaaa2'
    pull.delta = CART_DIFF
    pull.raises = () => {
      resolveAs('ana', threadOn(pull))
      return []
    }
    await reviewPush(pull)
    expect(pull.reviews.at(-1)?.body).toContain(ANSWERED_BY_YOU)
    // As a ruleset does with every push.
    Object.assign(pull.reviews.at(-1) ?? {}, { state: 'DISMISSED' })
    pull.head = 'aaaaaaa3'
    pull.raises = () => []
    await reviewPush(pull)
    expect(pull.reviews).toHaveLength(3)
    expect(pull.reviews.at(-1)?.body).not.toContain('answered by you')
  })

  test('that fixes the other: the approval says so, also if the answer was counted before it', async () => {
    pull.raises = () => [SKIPS, ROUNDS]
    await reviewPush(pull)
    resolveAs('ana', threadOn(pull, 12))
    expect((await applyDecision(REF)).state).toBe('updated')
    pull.head = 'aaaaaaa2'
    pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL)
    pull.delta = cartChange(11, CART_LINES[0], SUMS_ALL)
    pull.raises = () => []
    pull.rules = skipsFixed
    expect((await reviewPush(pull)).review.verdict).toBe('approve')
    expect(pull.reviews.at(-1)?.body).toContain(ANSWERED_BY_YOU)
  })
})

describe('a file that lies in a folder called build', () => {
  const added = (file: string) =>
    `diff --git a/${file} b/${file}\nnew file mode 100644\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1 @@\n+await run()\n`

  test('is named as not read beside the approval, and so is one a later push brings', async () => {
    pull.diff = CART_DIFF + added('build/release.ts')
    const { review } = await reviewPush(pull)
    expect(review).toMatchObject({
      verdict: 'approve',
      remarks: [`${TAKEN_FOR_OUTPUT}\`build/release.ts\`.`],
    })
    expect(pull.reviews.at(-1)?.body).toContain(`_${TAKEN_FOR_OUTPUT}\`build/release.ts\`._`)

    pull.head = 'aaaaaaa2'
    pull.delta = added('build/publish.ts')
    pull.diff += pull.delta
    const next = await reviewPush(pull)
    expect(next.review.remarks).toEqual([
      `${TAKEN_FOR_OUTPUT}\`build/release.ts\`, \`build/publish.ts\`.`,
    ])
  })

  test('is read like any other inside src', async () => {
    pull.diff = added('src/build/run.ts')
    const { review } = await reviewPush(pull)
    expect(review.remarks).toEqual([])
    expect(review.summary).not.toContain('Nothing reviewable changed')
  })
})

test('the reviewer hears the title, which may be all its author wrote', async () => {
  await reviewPush(pull)
  expect(pull.contexts).toEqual([
    expect.stringMatching(/<pr-description>\s+Cart totals\s+<\/pr-description>/),
  ])
})

test('a pull request with hundreds of comments is read from its newest ones', async () => {
  const pages: Record<number, string[]> = {
    1: ['oldest'],
    2: ['old'],
    3: ['newer'],
    4: ['newest'],
  }
  const link =
    '<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?per_page=100&page=4>; rel="last"'
  const asked: Record<string, unknown>[] = []
  const request = async (route: string, params: Record<string, unknown>) => {
    asked.push({ route, ...params })
    if (route.includes('/pulls/')) {
      if (route.endsWith('/comments')) throw new Error('GitHub is away')
      return { data: [], headers: {} }
    }
    const data = (pages[Number(params.page)] ?? []).map((body) => ({ body, user: null }))
    return { data, headers: { link } }
  }
  spyOn(client, 'octokitFor').mockResolvedValue({ request } as never)
  const conversation = await fetchPrConversation(REF)
  expect(conversation.discussion.map(({ body }) => body)).toEqual(['newer', 'newest'])
  expect(conversation.isUnread).toBe(true)
  expect(asked.find(({ route }) => String(route).endsWith('{pull_number}/comments'))).toMatchObject(
    {
      direction: 'desc',
    },
  )
})
