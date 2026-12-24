import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { tooManyRules } from './support/memory'
import { openPullRequest, type PullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'

const newFile = (file: string, count: number) =>
  `diff --git a/${file} b/${file}\nnew file mode 100644\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1,${count} @@\n${Array.from(
    { length: count },
    (_, i) => `+const total${i + 1} = add(${i + 1}, previous)\n`,
  ).join('')}`

const finding = (line: number, over: Partial<LlmFinding> = {}): LlmFinding => ({
  file: 'src/cart.ts',
  line,
  severity: 'high',
  category: 'bug',
  title: 'Totals skip the last item',
  body: 'The last item is never added.',
  suggestion: null,
  evidence: `const total${line} = add(${line}, previous)`,
  ...over,
})

const inFile = (file: string, hunk: string) =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n${hunk}`

const CART = 'src/cart.ts'
const SKIPS = 'const total = items.slice(1).reduce(add, 0)'
const CART_DIFF = inFile(
  CART,
  `@@ -10,3 +10,5 @@
 export function totalOf(items: Item[]) {
+  ${SKIPS}
+  return total
 }
 export const EMPTY = 0
`,
)
/** What a merge from the base branch brings in: a file this pull request never touches. */
const MERGED = inFile(
  'src/mail.ts',
  '@@ -1,2 +1,3 @@\n const from = "a"\n+const to = "b"\n send()\n',
)

const blocker = finding(11, { evidence: SKIPS })

function push(pull: PullRequest, delta: string) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.delta = delta
  pull.slices.length = 0
}

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(() => mock.restore())

describe('a file too long to read', () => {
  test('is read as far as the cap, named, stored, and never approved', async () => {
    pull.diff = newFile('src/cart.ts', 6_000)
    const { result, review } = await reviewPush(pull)
    expect(pull.slices).toHaveLength(8)
    expect(result.merged.verdict).toBe('comment')
    expect(result.loop).toMatchObject({ verdict: 'needs_human', humanReason: 'unread' })
    expect(review.unreadFiles).toEqual(['src/cart.ts'])
    expect(review.summary).toContain('Not read in full: src/cart.ts (too long).')
    expect(pull.reviews.map(({ state }) => state)).toEqual(['COMMENTED'])
  })

  test('takes back the approval an earlier push got', async () => {
    pull.diff = newFile('src/small.ts', 10)
    await reviewPush(pull)
    expect(pull.reviews.map(({ state }) => state)).toEqual(['APPROVED'])

    pull.head = 'aaaaaaa2'
    pull.delta = newFile('src/cart.ts', 6_000)
    pull.diff += pull.delta
    await reviewPush(pull)
    expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'COMMENTED'])
  })

  test('leaves the changes an earlier push asked for standing, though they were made', async () => {
    pull.diff = CART_DIFF
    pull.raises = (diff) => (diff.includes(SKIPS) ? [blocker] : [])
    await reviewPush(pull)
    const long = newFile('src/big.ts', 6_000)
    push(pull, inFile(CART, `@@ -11,1 +11,1 @@\n-  ${SKIPS}\n+  const total = add()\n`) + long)
    pull.diff = CART_DIFF.replace(SKIPS, 'const total = add()') + long
    for (const node of pull.threads) node.isOutdated = true
    const { result } = await reviewPush(pull)
    expect(result.loop).toMatchObject({ verdict: 'needs_human', fixed: [{ title: blocker.title }] })
    expect(pull.reviews.map(({ state }) => state)).toEqual(['CHANGES_REQUESTED', 'COMMENTED'])
  })

  test('is not read again by the next push, and stays unread until it is short enough', async () => {
    pull.diff = newFile('src/cart.ts', 6_000)
    await reviewPush(pull)
    pull.slices.length = 0

    pull.head = 'aaaaaaa2'
    pull.delta = newFile('src/small.ts', 10)
    pull.diff += pull.delta
    const next = await reviewPush(pull)
    expect(pull.slices).toHaveLength(1)
    expect(next.review).toMatchObject({ diffScope: 'delta', unreadFiles: ['src/cart.ts'] })
    expect(next.result.loop.verdict).toBe('needs_human')

    pull.head = 'aaaaaaa3'
    pull.diff = newFile('src/cart.ts', 600) + newFile('src/small.ts', 10)
    const split = await reviewPush(pull)
    expect(split.review).toMatchObject({ diffScope: 'full', unreadFiles: [], verdict: 'approve' })
  })

  test('a blocker in the part that was read still asks for changes', async () => {
    pull.diff = newFile('src/cart.ts', 6_000)
    pull.raises = (diff) => (diff.includes('+const total7 =') ? [finding(7)] : [])
    const { result } = await reviewPush(pull)
    expect(result.merged.verdict).toBe('request_changes')
    expect(result.loop.verdict).toBe('needs_changes')
  })
})

describe('more team rules than there is room for', () => {
  test('the closest reach the model, the others are stored and named on the review', async () => {
    pull.diff = CART_DIFF
    pull.memory = tooManyRules()
    const { review } = await reviewPush(pull)
    const { memoryApplied: applied, memorySkipped: skipped } = review
    expect([...applied, ...skipped]).toEqual(pull.memory.map(({ kind, body }) => ({ kind, body })))
    expect(applied.length).toBeGreaterThanOrEqual(12)
    expect(pull.reviews.at(-1)?.body).toContain(
      `${skipped.length} team rules did not fit and were not checked`,
    )
    expect(pull.reviews.at(-1)?.body).toContain(`- ${skipped[0]?.body.trim()}`)
    expect(pull.toStudio).toEqual([
      { path: 'memory/used', body: { ids: pull.memory.slice(0, applied.length).map((n) => n.id) } },
    ])
  })
})

describe('a merge from the base branch', () => {
  beforeEach(async () => {
    pull.diff = CART_DIFF
    pull.raises = (diff) => (diff.includes(SKIPS) ? [blocker] : [])
    await reviewPush(pull)
  })

  test('asks no model, spends no round and leaves the blocker standing', async () => {
    push(pull, MERGED)
    const merged = await reviewPush(pull)
    expect(pull.slices).toEqual([])
    expect(merged.review).toMatchObject({
      diffScope: 'delta',
      round: 1,
      verdict: 'request_changes',
    })
    expect(merged.review.summary).toContain('Nothing reviewable of this pull request changed')
    expect(merged.findings).toMatchObject([{ title: blocker.title, line: 11 }])
    expect(pull.reviews).toHaveLength(1)

    push(
      pull,
      inFile(CART, '@@ -12,3 +12,3 @@\n   return total\n }\n-const EMPTY = 1\n+const EMPTY = 0\n'),
    )
    expect((await reviewPush(pull)).review.round).toBe(2)
  })

  test('that comes with a change of its own is read for that change only', async () => {
    const fix = inFile(
      CART,
      `@@ -10,3 +10,3 @@\n export function totalOf(items: Item[]) {\n-  ${SKIPS}\n+  const total = items.reduce(add, 0)\n   return total\n`,
    )
    pull.diff = CART_DIFF.replace(SKIPS, 'const total = items.reduce(add, 0)')
    for (const node of pull.threads) node.isOutdated = true
    push(pull, MERGED + fix)
    const { review, result } = await reviewPush(pull)
    expect(pull.slices).toHaveLength(1)
    expect(pull.slices[0]).not.toContain('src/mail.ts')
    expect(review).toMatchObject({ round: 2, verdict: 'approve' })
    expect(result.loop.fixed).toMatchObject([{ title: blocker.title }])
  })

  test('leaves nothing out when a newer push has moved the lines to tell it by', async () => {
    const change = (at: number) => inFile(CART, `@@ -${at},1 +${at},2 @@\n send()\n+notify()\n`)
    push(pull, change(40))
    const whole = () => {
      pull.head = 'bbbbbbb1'
      return change(90)
    }
    Object.defineProperty(pull, 'diff', { get: whole })
    await reviewPush(pull)
    expect(pull.slices.join('')).toContain('+notify()')
  })
})

describe('a blocker GitHub could not hang on a line', () => {
  const far = 'const legacyTotal = items[0].price'
  /** A hunk that reaches further down than the pull request's own diff does. */
  const reaching = inFile(
    CART,
    `@@ -11,8 +11,8 @@
-  ${SKIPS}
+  const total = items.reduce(add, 0)
   return total
 }
 export const EMPTY = 0
 
 
 
 ${far}
`,
  )

  test('survives the next push, and clears when its own line changes', async () => {
    pull.diff = CART_DIFF
    await reviewPush(pull)
    push(pull, reaching)
    pull.raises = (diff) => (diff.includes(far) ? [finding(18, { evidence: far })] : [])
    const raised = await reviewPush(pull)
    expect(raised.findings).toMatchObject([{ line: 18, threadUrl: null }])
    expect(pull.threads).toEqual([])

    push(
      pull,
      inFile(
        CART,
        '@@ -10,2 +10,3 @@\n export function totalOf(items: Item[]) {\n+  // sums up\n   const total = items.reduce(add, 0)\n',
      ),
    )
    const next = await reviewPush(pull)
    expect(next.review.verdict).toBe('request_changes')
    expect(next.findings).toMatchObject([{ line: 19, sinceRound: 2 }])

    pull.diff = CART_DIFF + inFile(CART, `@@ -19,1 +19,1 @@\n-${far}\n+const legacyTotal = total\n`)
    push(pull, inFile(CART, `@@ -19,1 +19,1 @@\n-${far}\n+const legacyTotal = total\n`))
    const last = await reviewPush(pull)
    expect(last.review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
    expect(last.review.fixedSinceLastRound).toHaveLength(1)
  })
})

describe('a blocker dismissed in the console', () => {
  const refOfIt = `${CART}:${blocker.title}`

  beforeEach(async () => {
    pull.diff = CART_DIFF
    pull.raises = (diff) => (diff.includes(SKIPS) ? [blocker] : [])
    await reviewPush(pull)
    pull.raises = () => []
  })

  test('no longer blocks the next push', async () => {
    pull.dismissed = [refOfIt]
    push(pull, MERGED)
    const { review, findings } = await reviewPush(pull)
    expect(review).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable' })
    expect(findings).toEqual([])
    expect(pull.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('counts when it happens while the model is still reading', async () => {
    pull.raises = () => {
      pull.dismissed = [refOfIt]
      return []
    }
    push(
      pull,
      inFile(CART, '@@ -12,3 +12,3 @@\n   return total\n }\n-const EMPTY = 1\n+const EMPTY = 0\n'),
    )
    expect((await reviewPush(pull)).review.verdict).toBe('approve')
    expect(pull.slices).toHaveLength(1)
  })

  test('and raised again does not take an open one next to it along', async () => {
    const elsewhere = finding(12, {
      title: 'Totals ignore the last discount',
      evidence: 'return total',
    })
    pull.dismissed = [`${CART}:${elsewhere.title}`]
    pull.raises = () => [elsewhere]
    push(pull, inFile(CART, '@@ -12,1 +12,1 @@\n-  return sum\n+  return total\n'))
    const { review, findings } = await reviewPush(pull)
    expect(review.verdict).toBe('request_changes')
    expect(findings).toMatchObject([{ title: blocker.title }])
  })
})
