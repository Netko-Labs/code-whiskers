import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import * as storing from '../../src/mutations/reviews/store-round'
import { getReview } from '../../src/queries'
import { loopStatus, receivePullRequest, stopReviews } from '../../src/review'
import { RETRY_DELAYS_MS } from '../../src/review/retry'
import { LOST_AFTER_MS } from '../../src/review/run/constants'
import { acceptReviews, land, ownFlights } from '../../src/review/run/flights'
import { sweepReviews } from '../../src/review/run/sweep'
import { allOpen, ruleOn } from '../support/rulings'
import {
  allDone,
  allReviews,
  blocker,
  change,
  checkOf,
  eventOf,
  type FakePull,
  failureComments,
  finishedCheckOf,
  github,
  loseAnswer,
  model,
  modelAsked,
  openPull,
  refuse,
  sha,
  statuses,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()
afterEach(() => mock.restore())

const REF = { owner: 'acme', repo: 'shop', prNumber: 1 }
const VERDICT_GOES_OUT = /POST .*\/pulls\/1\/reviews$/
/** The first thing asked once GitHub has the verdict. */
const VERDICT_IS_OUT = /GET .*\/pulls\/1\/reviews\/\d+\/comments$/
/** The last thing asked before it gets the verdict. */
const LAST_LOOK = /GET .*\/pulls\/1$/

const heard = (pull: FakePull, action: string) => receivePullRequest(eventOf(pull, action), 'push')
const pushed = (pull: FakePull, head: string) => heard(change(pull, { head }), 'synchronize')

/**
 * The worker is gone while it waits for GitHub: it says nothing more, and its row stays as it was.
 * `begin` is what gets it there.
 */
async function dies(calls: RegExp, begin: () => unknown = model.release): Promise<void> {
  const asked = () => github.calls.filter((call) => calls.test(call)).length
  const before = asked()
  refuse(calls, null, 1)
  await begin()
  await until('the worker to wait for GitHub', () => asked() > before)
  ownFlights().forEach(land)
  await db
    .update(reviewTable)
    .set({ heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS) })
    .where(eq(reviewTable.status, 'running'))
}

async function nextWorker(): Promise<void> {
  await sweepReviews()
  await allDone()
}

describe('a worker that dies with its verdict out', () => {
  test('leaves the rest to the next one, which asks no model and posts nothing again', async () => {
    model.findings = [blocker('Money in floats')]
    model.hold()
    await heard(openPull(), 'opened')
    await modelAsked(1)
    await dies(VERDICT_IS_OUT)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'in_progress' })

    await nextWorker()
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews.map(({ state }) => state)).toEqual(['CHANGES_REQUESTED'])
    expect(failureComments()).toEqual([])
    const [review, ...others] = await allReviews()
    expect(others).toEqual([])
    expect(review).toMatchObject({
      status: 'completed',
      verdict: 'request_changes',
      loopVerdict: 'needs_changes',
      round: 1,
      summary: 'Read it all.',
      diffScope: 'full',
      inputTokens: 100,
      costUsd: 0.01,
    })
    expect((await getReview((review as Review).id))?.findings).toHaveLength(1)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'completed', conclusion: 'failure' })
    expect(await loopStatus(REF)).toMatchObject({
      state: 'completed',
      verdict: 'needs_changes',
      blockers: 1,
    })
  })

  test('has said it for good, also when there was a push since', async () => {
    const pull = openPull()
    model.hold()
    await heard(pull, 'opened')
    await modelAsked(1)
    await dies(VERDICT_IS_OUT)
    change(pull, { head: sha('b') })
    await nextWorker()
    await heard(pull, 'synchronize')
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:completed'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'success' })
    expect(github.reviews.map(({ commit }) => commit)).toEqual([sha('a')])
    expect(model.prompts).toHaveLength(2)
  })
})

describe('two workers in a row that die with an approval out', () => {
  const { file, line, evidence, ...floats } = blocker('Money in floats')

  beforeEach(async () => {
    const pull = openPull()
    model.findings = [{ ...floats, file, line, evidence }]
    await heard(pull, 'opened')
    await allDone()
    model.findings = []
    model.rules = ruleOn(floats.title, { ruling: 'fixed', file, line, evidence })
    model.hold()
    await pushed(pull, sha('b'))
    await modelAsked(2)
    await dies(VERDICT_IS_OUT)
    await dies(VERDICT_IS_OUT, sweepReviews)
    expect(github.reviews.map(({ state }) => state)).toEqual(['CHANGES_REQUESTED', 'APPROVED'])
  })

  test('have the push read again, which does not approve it twice', async () => {
    await nextWorker()
    expect(await statuses()).toEqual(['a:completed', 'b:superseded', 'b:completed'])
    expect(github.reviews.map(({ state }) => state)).toEqual(['DISMISSED', 'APPROVED'])
  })

  test('leave no approval standing when the push is found wanting after all', async () => {
    model.rules = allOpen
    await nextWorker()
    expect((await allReviews()).at(-1)).toMatchObject({ verdict: 'request_changes' })
    expect(github.reviews.at(-1)).toMatchObject({ commit: sha('b'), state: 'CHANGES_REQUESTED' })
  })
})

describe('a worker that dies with its verdict stored', () => {
  test('has it posted by the next one, which asks no model', async () => {
    model.findings = [blocker('Money in floats')]
    model.hold()
    await heard(openPull(), 'opened')
    await modelAsked(1)
    await dies(LAST_LOOK)
    expect(github.reviews).toEqual([])

    await nextWorker()
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews).toMatchObject([
      { state: 'CHANGES_REQUESTED', body: expect.stringContaining('Money in floats') },
    ])
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('says nothing of a push that is no longer the last', async () => {
    const pull = openPull()
    model.hold()
    await heard(pull, 'opened')
    await modelAsked(1)
    await dies(LAST_LOOK)
    change(pull, { head: sha('b') })
    await nextWorker()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', verdict: null, loopVerdict: null },
      { headSha: sha('b'), status: 'completed' },
    ])
    expect(github.reviews.map(({ commit }) => commit)).toEqual([sha('b')])
  })

  test('has nothing posted where nothing is new', async () => {
    const pull = openPull()
    model.findings = [blocker('Money in floats')]
    await heard(pull, 'opened')
    await allDone()
    model.hold()
    await pushed(pull, sha('b'))
    await modelAsked(2)
    model.release()
    model.hold()
    await until('the question about the blocker', () => model.questions.length > 0)
    await dies(LAST_LOOK)
    await nextWorker()
    expect(await statuses()).toEqual(['a:completed', 'b:completed'])
    expect(model.prompts).toHaveLength(2)
    expect(github.reviews).toHaveLength(1)
  })

  test('is read again when that stops the next one too: the push may be what does it', async () => {
    model.hold()
    await heard(openPull(), 'opened')
    await modelAsked(1)
    await dies(LAST_LOOK)
    await dies(LAST_LOOK, sweepReviews)
    await nextWorker()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', loopVerdict: null, summary: expect.stringMatching(/^Interrupted: /) },
      { status: 'completed' },
    ])
    expect(model.prompts).toHaveLength(2)
    expect(github.reviews).toHaveLength(1)
  })
})

test('a verdict the database does not take at once is not paid for again', async () => {
  spyOn(storing, 'storeRound').mockRejectedValueOnce(new Error('the database is away'))
  await heard(openPull(), 'opened')
  await allDone()
  expect(model.prompts).toHaveLength(1)
  expect(await statuses()).toEqual(['a:completed'])
})

describe('a verdict GitHub does not take at once', () => {
  test('is offered again, and nobody pays for it twice', async () => {
    refuse(VERDICT_GOES_OUT, 502, 1)
    await heard(openPull(), 'opened')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews).toHaveLength(1)
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('is told by the next worker when this one has to stop before it could try again', async () => {
    refuse(VERDICT_GOES_OUT, 503, 2)
    const quick = RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, 60_000, 60_000)
    try {
      await heard(openPull(), 'opened')
      // The second worker is given the verdict, hears the same, and is told to stop as well.
      for (const left of [1, 0]) {
        await until('GitHub to refuse', () => github.refusals.every(({ times }) => times <= left))
        await stopReviews()
        await allDone()
        acceptReviews()
        await Bun.sleep(2)
        await sweepReviews()
      }
      await allDone()
    } finally {
      RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, ...quick)
    }
    expect(await allReviews()).toMatchObject([{ status: 'completed', costUsd: 0.01 }])
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews).toHaveLength(1)
  })

  test('is not said twice when only the answer got lost', async () => {
    loseAnswer(VERDICT_GOES_OUT)
    await heard(openPull(), 'opened')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(github.reviews).toHaveLength(1)
    expect(await statuses()).toEqual(['a:completed'])
  })
})
