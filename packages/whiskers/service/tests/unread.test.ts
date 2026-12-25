import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import { CART_DIFF, CART_LINES, cartChange, cartFinding, SKIPS, SUMS_ALL } from './support/cart'
import { newFile, tooLong } from './support/diff'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { skipsFixed } from './support/rulings'

let pull: PullRequest
const states = () => pull.reviews.map(({ state }) => state)

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(() => mock.restore())

describe('a file too long to read', () => {
  test('is read as far as the cap, named, stored, and never approved', async () => {
    pull.diff = tooLong()
    const { result, review } = await reviewPush(pull)
    expect(pull.slices).toHaveLength(8)
    expect(result.merged.verdict).toBe('comment')
    expect(result.loop).toMatchObject({ verdict: 'needs_human', humanReason: 'unread' })
    expect(review.unreadFiles).toEqual(['src/big.ts'])
    expect(review.summary).toContain('Not read in full: src/big.ts (too long).')
    expect(states()).toEqual(['COMMENTED'])
  })

  test('takes back the approval an earlier push got', async () => {
    pull.diff = newFile('src/small.ts', 10)
    await reviewPush(pull)
    expect(states()).toEqual(['APPROVED'])

    pull.head = 'aaaaaaa2'
    pull.delta = tooLong()
    pull.diff += pull.delta
    await reviewPush(pull)
    expect(states()).toEqual(['DISMISSED', 'COMMENTED'])
  })

  test('leaves the changes an earlier push asked for standing, though they were made', async () => {
    pull.diff = CART_DIFF
    pull.raises = (diff) => (diff.includes(CART_LINES[0]) ? [SKIPS] : [])
    await reviewPush(pull)
    pull.head = 'aaaaaaa2'
    pull.delta = cartChange(11, CART_LINES[0], SUMS_ALL) + tooLong()
    pull.diff = CART_DIFF.replace(CART_LINES[0], SUMS_ALL) + tooLong()
    pull.rules = skipsFixed
    const { result } = await reviewPush(pull)
    expect(result.loop).toMatchObject({ verdict: 'needs_human', findings: [] })
    expect(result.loop.fixedFingerprints).toHaveLength(1)
    expect(states()).toEqual(['CHANGES_REQUESTED', 'COMMENTED'])
  })

  test('is not read again by the next push, and stays unread until it is short enough', async () => {
    pull.diff = tooLong()
    await reviewPush(pull)
    pull.slices.length = 0

    pull.head = 'aaaaaaa2'
    pull.delta = newFile('src/small.ts', 10)
    pull.diff += pull.delta
    const next = await reviewPush(pull)
    expect(pull.slices).toHaveLength(1)
    expect(next.review).toMatchObject({ diffScope: 'delta', unreadFiles: ['src/big.ts'] })
    expect(next.result.loop.verdict).toBe('needs_human')

    pull.head = 'aaaaaaa3'
    pull.diff = newFile('src/big.ts', 600) + newFile('src/small.ts', 10)
    const split = await reviewPush(pull)
    expect(split.review).toMatchObject({ diffScope: 'full', unreadFiles: [], verdict: 'approve' })
  })

  test('a blocker in the part that was read still asks for changes', async () => {
    pull.diff = tooLong()
    const evidence = 'const total7 = add(7, previous)'
    const found = cartFinding(0, { file: 'src/big.ts', line: 7, evidence })
    pull.raises = (diff) => (diff.includes(`+${evidence}`) ? [found] : [])
    const { result } = await reviewPush(pull)
    expect(result.merged.verdict).toBe('request_changes')
    expect(result.loop.verdict).toBe('needs_changes')
  })

  test('asks for a person, not for changes, once the blockers are answered', async () => {
    pull.diff = CART_DIFF + tooLong()
    pull.raises = (slice) => (slice.includes(CART_LINES[0]) ? [SKIPS] : [])
    const { review } = await reviewPush(pull)
    Object.assign(pull.threads[0] ?? {}, { isResolved: true, resolvedBy: { login: 'ana' } })
    expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'needs_human' } })
    expect((await getReview(review.id))?.review).toMatchObject({
      verdict: 'comment',
      unreadFiles: ['src/big.ts'],
    })
    expect(states()).not.toContain('APPROVED')
    expect(pull.checks.at(-1)?.output.summary).toContain(
      'Not read in full: `src/big.ts` (too long)',
    )
  })
})
