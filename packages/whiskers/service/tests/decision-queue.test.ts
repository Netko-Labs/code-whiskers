import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { completeReview } from '../src/mutations'
import { applyConsoleDecision, applyDecision } from '../src/review'
import { tryAgainNow } from '../src/review/recompute'
import * as recompute from '../src/review/recompute/recompute'
import * as studio from '../src/shared/studio/studio-client'
import { CART, CART_DIFF, nameOf, ROUNDS, SKIPS } from './support/cart'
import { holdLongWaits } from './support/clock'
import { eventually } from './support/eventually'
import { holdCall, refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { insertReview, storedReview } from './support/reviews'
import { lastWordOn, resolveAs, threadOn } from './support/threads'

let pull: PullRequest
let reviewId: string

async function reviewed(...findings: LlmFinding[]) {
  pull.diff = CART_DIFF
  pull.raises = () => findings
  reviewId = (await reviewPush(pull)).review.id
}

const stored = () => storedReview(reviewId)
const states = () => pull.reviews.map(({ state }) => state)
const resolve = (line: number, by = 'ana') => resolveAs(by, threadOn(pull, line))
const verdictBecomes = (verdict: string) =>
  eventually(async () => expect((await stored()).review).toMatchObject({ verdict }))

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
})
afterEach(() => mock.restore())

describe('a decision that comes at a bad moment', () => {
  beforeEach(async () => {
    await reviewed(SKIPS)
    resolve(11)
  })

  test('waits for the review under way, and is applied when that ends', async () => {
    const { waits, tick } = holdLongWaits()
    const next = await insertReview({ ...REF, headSha: 'bbbbbbb', status: 'running' })
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    expect(pull.checks).toEqual([])
    expect(waits).toHaveLength(1)

    const failed = { status: 'failed', verdict: null, summary: 'timed out', model: null } as const
    await completeReview(next.id, failed)
    await tick()
    await verdictBecomes('approve')
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('is looked at once more when the review ends during a look', async () => {
    const { tick } = holdLongWaits()
    let looks = 0
    spyOn(recompute, 'recomputeReview').mockImplementation(async () => {
      looks += 1
      if (looks === 2) tryAgainNow(REF)
      return { state: looks < 3 ? 'running' : 'moved' }
    })
    expect(await applyDecision(REF)).toEqual({ state: 'running' })
    await tick()
    await eventually(() => expect(looks).toBe(3))
  })

  test('stores nothing while GitHub is down, and tells the whole of it later', async () => {
    const { tick } = holdLongWaits()
    const isVerdict = (route: string) => route.startsWith('POST') && route.endsWith('/reviews')
    const isBack = await refuseCalls(isVerdict, 502)
    expect(await applyDecision(REF)).toEqual({ state: 'unreachable' })
    expect((await stored()).review.verdict).toBe('request_changes')

    isBack()
    await tick()
    await verdictBecomes('approve')
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
    expect(pull.checks).toHaveLength(1)
  })

  test('is left to the next review when GitHub stays away for half a day', async () => {
    let hours = 0
    spyOn(Bun, 'sleep').mockImplementation(async (ms) => {
      hours += Number(ms) / 3_600_000
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    spyOn(recompute, 'recomputeReview').mockResolvedValue({ state: 'unreachable' })
    expect(await applyDecision(REF)).toEqual({ state: 'unreachable' })
    await eventually(() => expect(hours).toBeGreaterThanOrEqual(12))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(hours).toBeLessThan(12.1)
  })

  test('ends with a pull request GitHub shows nobody any more', async () => {
    const { waits } = holdLongWaits()
    await refuseCalls((route) => route.endsWith('/pulls/{pull_number}'), 404)
    expect(await applyDecision(REF)).toEqual({ state: 'closed' })
    expect(waits).toEqual([])
  })

  test('is not called an outsider while GitHub does not say who made it', async () => {
    const { tick } = holdLongWaits()
    pull.insiders.push('noor')
    resolve(11, 'noor')
    const isBack = await refuseCalls((route) => route.endsWith('/permission'), 502)
    expect(await applyDecision(REF)).toEqual({ state: 'unreachable' })

    isBack()
    await tick()
    await verdictBecomes('approve')
  })

  test('counts for nothing when GitHub will not say who made it', async () => {
    resolve(11, 'omar')
    await refuseCalls((route) => route.endsWith('/permission'), 403)
    expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'needs_changes' } })
  })

  test('is not guessed at while studio cannot say what was dismissed', async () => {
    const { tick } = holdLongWaits()
    const list = spyOn(studio, 'readFromStudio')
    const answer = list.getMockImplementation()
    list.mockImplementation(async (_path, _params, fallback) => ({
      value: fallback,
      headers: new Headers(),
      isKnown: false,
    }))
    expect(await applyDecision(REF)).toEqual({ state: 'unreachable' })
    expect((await stored()).review.verdict).toBe('request_changes')

    if (answer) list.mockImplementation(answer)
    await tick()
    await verdictBecomes('approve')
  })

  test('holds even when GitHub refuses the bot its check', async () => {
    await refuseCalls((route) => route.endsWith('/check-runs'), 403)
    expect((await applyDecision(REF)).state).toBe('updated')
    expect((await stored()).review.verdict).toBe('approve')
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })
})

test('a decision that only the next review counts is told on its conversation after that', async () => {
  await reviewed(SKIPS)
  const tellAfterNext = async (head: string, dismissed: string[], word: string) => {
    pull.head = head
    pull.dismissed = dismissed
    expect(await applyDecision(REF)).toEqual({ state: 'moved' })
    await reviewed()
    expect(lastWordOn(pull, 11)).not.toContain(word)
    tryAgainNow(REF)
    await eventually(() => expect(lastWordOn(pull, 11)).toContain(word))
  }
  await tellAfterNext('bbbbbbb1', [nameOf(SKIPS)], 'Dismissed in CodeWhiskers.')
  expect(threadOn(pull, 11).isResolved).toBe(true)

  await tellAfterNext('ccccccc1', [], 'Open again')
  expect(threadOn(pull, 11).isResolved).toBe(false)
})

test('decisions made while one is told are weighed after it, all of them together', async () => {
  await reviewed(SKIPS, ROUNDS)
  resolve(11)
  const check = await holdCall((route) => route.startsWith('POST') && route.endsWith('/check-runs'))
  const first = applyDecision(REF)
  await eventually(() => expect(check.isOnItsWay()).toBe(true))
  resolve(12)
  const second = applyDecision(REF)
  const third = applyDecision(REF)
  check.release()
  await Promise.all([first, second, third])
  expect(await second).toBe(await third)
  expect((await stored()).review.verdict).toBe('approve')
  expect(pull.reviews.filter(({ state }) => state === 'APPROVED')).toHaveLength(1)
})

describe('a finding dismissed in the console', () => {
  beforeEach(async () => await reviewed(SKIPS))
  // The correction goes on in the background; without its GitHub it would wait to be tried again,
  // and the next file that decides on this pull request with it.
  afterEach(async () => {
    await applyDecision(REF)
  })

  test('is found by its name, and its pull request corrected in the background', async () => {
    pull.dismissed = [nameOf(SKIPS)]
    const { file, title } = SKIPS
    expect(await applyConsoleDecision({ repo: 'acme/shop', file, title })).toEqual([REF])
    await verdictBecomes('approve')
    expect(states()).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('is not announced in a conversation somebody closed already', async () => {
    resolve(11)
    pull.dismissed = [nameOf(SKIPS)]
    expect((await applyDecision(REF)).state).toBe('updated')
    expect(pull.threads[0]?.latest.nodes).toHaveLength(1)
  })

  test('reaches a finding of the same file worded otherwise, and no other file', async () => {
    const at = { repo: 'acme/shop', title: 'Totals leave out an item' }
    expect(await applyConsoleDecision({ ...at, file: CART })).toEqual([REF])
    expect(await applyConsoleDecision({ ...at, file: 'src/tax.ts' })).toEqual([])
    expect(await applyConsoleDecision({ ...at, repo: 'acme/docs', file: CART })).toEqual([])
  })

  test('without a name reaches every pull request reviewed there', async () => {
    expect(await applyConsoleDecision({ repo: 'acme/shop' })).toEqual([REF])
  })
})
