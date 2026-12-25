import { describe, expect, test } from 'bun:test'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { claimLostReviews, completeReview, restartReview, touchReviews } from '../../src/mutations'
import { receivePullRequest, stopReviews } from '../../src/review'
import { CHECK_NAME } from '../../src/review/constants'
import { LOST_AFTER_MS, MAX_RESTARTS } from '../../src/review/run/constants'
import { acceptReviews, ownReviewIds } from '../../src/review/run/flights'
import { beat, sweepReviews } from '../../src/review/run/sweep'
import {
  allDone,
  allReviews,
  change,
  checkOf,
  during,
  eventOf,
  type FakePull,
  failureComments,
  finishedCheckOf,
  github,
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

const LONG_AGO = new Date(Date.now() - 2 * LOST_AFTER_MS)
const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')

/** A pull request whose review was left `running` by a worker that is gone, with its open check. */
async function abandoned(patch: Partial<Review> = {}): Promise<FakePull> {
  const pull = openPull()
  await receivePullRequest(eventOf(pull, 'opened'), 'none')
  await db.insert(reviewTable).values({
    owner: 'acme',
    repo: 'shop',
    prNumber: 1,
    headSha: sha('a'),
    status: 'running',
    heartbeatAt: LONG_AGO,
    ...patch,
  })
  github.checks.push({
    id: 1,
    name: CHECK_NAME,
    headSha: sha('a'),
    status: 'in_progress',
    conclusion: null,
    detailsUrl: null,
    output: null,
  })
  return pull
}

/** What another container does with the review this one is still working on. */
async function takenOver(): Promise<void> {
  const [review] = await allReviews()
  await restartReview(review as Review, MAX_RESTARTS)
}

describe('a review whose worker stopped', () => {
  test('is closed as interrupted and done again, under the check that was left open', async () => {
    await abandoned()
    await sweepReviews()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', verdict: null, summary: expect.stringMatching(/^Interrupted: /) },
      { status: 'completed', round: 1 },
    ])
    expect(github.checks).toMatchObject([{ status: 'completed', conclusion: 'success' }])
    expect(failureComments()).toEqual([])
  })

  test('from before there were heartbeats counts from its start', async () => {
    await abandoned({ heartbeatAt: null, createdAt: LONG_AGO })
    await sweepReviews()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
  })

  test('is not tried a third time: the push itself may be what stops the worker', async () => {
    const pull = await abandoned()
    const runningAgain = { status: 'running', heartbeatAt: LONG_AGO } as const
    model.hold()
    for (let restart = 1; restart <= MAX_RESTARTS; restart += 1) {
      await sweepReviews()
      await modelAsked(restart)
      // This worker dies as well: it says nothing more, and its row stays as it was.
      const [id = ''] = ownReviewIds()
      await stopReviews()
      model.failures = 1
      model.release()
      await allDone()
      acceptReviews()
      await db.update(reviewTable).set(runningAgain).where(eq(reviewTable.id, id))
      model.hold()
    }
    expect(await statuses()).toEqual(['a:superseded', 'a:superseded', 'a:running'])
    await sweepReviews()
    expect((await allReviews()).at(-1)).toMatchObject({
      status: 'failed',
      summary: 'Interrupted: the worker stopped 3 times on this push.',
    })
    expect(model.prompts).toHaveLength(MAX_RESTARTS)
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'action_required' })
    expect(failureComments()).toHaveLength(1)

    // A new push starts from zero.
    model.release()
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    await allDone()
    expect((await statuses()).at(-1)).toBe('b:completed')
  })

  test('is left alone when the pull request closed or moved on meanwhile', async () => {
    const pull = await abandoned()
    await receivePullRequest(eventOf(change(pull, { state: 'closed' }), 'closed'), 'none')
    await sweepReviews()
    expect(await statuses()).toEqual(['a:superseded'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
    expect(model.prompts).toEqual([])
  })

  test('is done again once, also when the push was to be read again anyway', async () => {
    const pull = await abandoned()
    model.hold()
    await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
    await until('the model', () => model.prompts.length === 1)
    expect(await statuses()).toEqual(['a:running', 'a:running'])
    await sweepReviews()
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
    expect(model.prompts).toHaveLength(1)
  })

  test('does not wait until GitHub has heard of another one that was dropped', async () => {
    const dropped = await abandoned()
    await receivePullRequest(eventOf(change(dropped, { state: 'closed' }), 'closed'), 'none')
    const lost = { number: 2, head: sha('b') }
    await receivePullRequest(eventOf(openPull(lost), 'opened'), 'none')
    await db.insert(reviewTable).values({
      owner: 'acme',
      repo: 'shop',
      prNumber: lost.number,
      headSha: lost.head,
      status: 'running',
      heartbeatAt: LONG_AGO,
    })
    const answered = Promise.withResolvers<void>()
    during(/PATCH .*\/check-runs\/1$/, () => answered.promise)
    const sweep = sweepReviews()
    await until('the other to be read', async () => (await statuses()).includes('b:completed'))
    answered.resolve()
    await sweep
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
  })

  test('keeps the verdict its worker reached just as it was taken for lost', async () => {
    await abandoned()
    const [lost] = await claimLostReviews(new Date(), [])
    const { id } = lost as Review
    await completeReview(id, { status: 'completed', verdict: 'approve', summary: 'Fine.' })
    expect(await restartReview(lost as Review, MAX_RESTARTS)).toBe('finished')
    expect(await statuses()).toEqual(['a:completed'])
  })

  test('goes to one of two containers that look at the same moment', async () => {
    await abandoned()
    const quietSince = new Date(Date.now() - LOST_AFTER_MS)
    const claims = await Promise.all([
      claimLostReviews(quietSince, []),
      claimLostReviews(quietSince, []),
    ])
    expect(claims.flat()).toHaveLength(1)
  })
})

describe('reviews whose worker is gone', () => {
  test('hold no place that somebody else waits for', async () => {
    await abandoned({ status: 'pending' })
    await db.insert(reviewTable).values(
      [2, 3, 4].map((prNumber) => ({
        owner: 'acme',
        repo: 'shop',
        prNumber,
        headSha: sha(`${prNumber}`),
        status: 'running' as const,
        heartbeatAt: LONG_AGO,
      })),
    )
    await allDone()
    const [waited, ...lost] = (await statuses()).toSorted().toReversed()
    expect(waited).toBe('a:completed')
    expect(lost).toEqual(['4:running', '3:running', '2:running'])
  })
})

describe('a push that waited for a worker that is gone', () => {
  test('is reviewed by the next one', async () => {
    await abandoned({ status: 'pending' })
    await sweepReviews()
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])
  })
})

describe('a review under way', () => {
  test('is never taken for lost by its own worker, and tells the others it lives', async () => {
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    await db.update(reviewTable).set({ heartbeatAt: LONG_AGO })
    await sweepReviews()
    expect(await statuses()).toEqual(['a:running'])

    await beat()
    expect(await claimLostReviews(new Date(Date.now() - LOST_AFTER_MS), [])).toEqual([])
  })

  test('ends without a word when another worker has taken it for lost', async () => {
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    await takenOver()
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
    expect(github.reviews).toHaveLength(1)
  })

  test('does not become a verdict again when it was taken over while it posted', async () => {
    during(/POST .*\/pulls\/1\/reviews$/, takenOver)
    await opened(openPull())
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', verdict: null, summary: expect.stringMatching(/^Interrupted: /) },
      { status: 'completed', round: 1 },
    ])
  })

  test('keeps only its own row alive, and everything that waits', async () => {
    await abandoned({ createdAt: LONG_AGO })
    await db.insert(reviewTable).values({
      owner: 'acme',
      repo: 'shop',
      prNumber: 2,
      headSha: sha('b'),
      status: 'pending',
      heartbeatAt: LONG_AGO,
    })
    await touchReviews([])
    const [lost, waiting] = await allReviews()
    expect(lost?.heartbeatAt).toEqual(LONG_AGO)
    expect(waiting?.heartbeatAt?.getTime()).toBeGreaterThan(LONG_AGO.getTime())
  })
})

describe('a verdict GitHub does not take', () => {
  test('is offered again until the check is done', async () => {
    refuse(/PATCH .*\/check-runs\/1$/, 502)
    await opened(openPull())
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])
    expect(checkOf(sha('a'))).not.toMatchObject({ status: 'completed' })

    github.refusals.length = 0
    await sweepReviews()
    expect(checkOf(sha('a'))).toMatchObject({ status: 'completed', conclusion: 'success' })
    expect(github.reviews).toHaveLength(1)
  })

  test('is not offered again when GitHub refuses it for good', async () => {
    const askedOfChecks = () => github.calls.filter((call) => call.includes('/check-runs')).length
    refuse(/PATCH .*\/check-runs\/1$/, 403)
    await opened(openPull())
    await allDone()
    const asked = askedOfChecks()
    await sweepReviews()
    expect(askedOfChecks()).toBe(asked)
  })
})
