import { describe, expect, setSystemTime, spyOn, test } from 'bun:test'
import type { Review } from '@code-whiskers/whiskers-domain'
import { claimLostReviews } from '../../src/mutations'
import * as claims from '../../src/mutations/reviews/claim-review'
import * as statusQuery from '../../src/queries/reviews/get-review-status'
import { receivePullRequest, stopReviews } from '../../src/review'
import { LOST_AFTER_MS, POSTING_PATIENCE_MS } from '../../src/review/run/constants'
import { acceptReviews } from '../../src/review/run/flights'
import { sweepReviews } from '../../src/review/run/sweep'
import {
  allDone,
  allReviews,
  change,
  checkOf,
  during,
  eventOf,
  type FakePull,
  failureComments,
  github,
  model,
  modelAsked,
  openPull,
  sha,
  statuses,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

const VERDICT_GOES_OUT = /POST .*\/pulls\/1\/reviews$/
const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')

/** What the next container finds and does, a moment later: only then is a handed-over review lost. */
async function nextWorker(): Promise<void> {
  await Bun.sleep(5)
  acceptReviews()
  await sweepReviews()
  await allDone()
}

describe('SIGTERM', () => {
  test('hands reviews to the next worker at once, and this one says nothing more', async () => {
    model.hold()
    for (const number of [1, 2, 3, 4]) {
      await opened(openPull({ number, head: sha(`${number}`) }))
    }
    await modelAsked(3)
    await stopReviews()
    // Nobody has to wait minutes to see that this worker is gone: a second later they are lost.
    const quietSince = new Date(Date.now() + 1_000 - LOST_AFTER_MS)
    const running = (await allReviews()).filter(({ status }) => status === 'running')
    expect(running).toHaveLength(3)
    for (const { heartbeatAt } of running) {
      expect(heartbeatAt?.getTime()).toBeLessThan(quietSince.getTime())
    }
    model.release()
    await allDone()
    expect(github.reviews).toEqual([])
    expect(await statuses()).toEqual(['1:running', '2:running', '3:running', '4:pending'])

    await nextWorker()
    expect(github.reviews.map(({ number }) => number).toSorted()).toEqual([1, 2, 3, 4])
    expect(failureComments()).toEqual([])
  })

  test('hands over a review as well that was just being started when the signal came', async () => {
    const claim = claims.claimNextReview
    const stopped = Promise.withResolvers<void>()
    const claiming = spyOn(claims, 'claimNextReview').mockImplementationOnce(async (...asked) => {
      const review = await claim(...asked)
      void stopReviews().then(stopped.resolve)
      await Bun.sleep(20)
      return review
    })
    await opened(openPull())
    await stopped.promise
    claiming.mockRestore()
    await allDone()
    expect(await statuses()).toEqual(['a:running'])

    await nextWorker()
    expect(github.reviews).toHaveLength(1)
  })

  test('lets a verdict finish that is on its way, and nobody takes it over meanwhile', async () => {
    const leftBehind = Promise.withResolvers<string[]>()
    let takenOver: Review[] = []
    during(VERDICT_GOES_OUT, async () => {
      during(/PATCH .*\/check-runs\/1$/, async () => {
        await Bun.sleep(50)
        // Octokit sends one write a second, and those of other reviews can be ahead.
        setSystemTime(Date.now() + 15_000)
        await Bun.sleep(100)
        takenOver = await claimLostReviews(new Date(Date.now() + 1_000 - LOST_AFTER_MS), [])
        setSystemTime()
      })
      void stopReviews().then(async () => leftBehind.resolve(await statuses()))
    })
    await opened(openPull())
    expect(await leftBehind.promise).toEqual(['a:completed'])
    expect(takenOver).toEqual([])

    await nextWorker()
    expect(github.reviews).toHaveLength(1)
    expect(model.prompts).toHaveLength(1)
  })

  test('stops a review also while that asks for news one last time before it posts', async () => {
    const lastQuestion = spyOn(statusQuery, 'getReviewStatus')
    const stopped = Promise.withResolvers<void>()
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    lastQuestion.mockImplementationOnce(async () => {
      void stopReviews().then(stopped.resolve)
      return 'running'
    })
    model.release()
    await stopped.promise
    await allDone()
    lastQuestion.mockRestore()
    expect(github.reviews).toEqual([])
    expect(await statuses()).toEqual(['a:running'])

    await nextWorker()
    expect(github.reviews).toHaveLength(1)
  })

  test('lets the merge brief out that follows the verdict', async () => {
    const commentsWhenItStopped = Promise.withResolvers<number>()
    during(/POST .*\/issues\/1\/comments$/, async () => {
      void stopReviews().then(() => commentsWhenItStopped.resolve(github.comments.length))
      await Bun.sleep(100)
    })
    await opened(openPull())
    expect(await commentsWhenItStopped.promise).toBe(1)
  })

  test('lets out that a dropped push is not reviewed: nobody else would finish its check', async () => {
    const checkWhenItStopped = Promise.withResolvers<string | undefined>()
    const pull = openPull()
    const pushed = (headSha: string) =>
      receivePullRequest(eventOf(change(pull, { head: headSha }), 'synchronize'), 'push')
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await pushed(sha('b'))
    during(/PATCH .*\/check-runs\/2$/, async () => {
      void stopReviews().then(() => checkWhenItStopped.resolve(checkOf(sha('b'))?.status))
      await Bun.sleep(100)
    })
    await pushed(sha('c'))
    expect(await checkWhenItStopped.promise).toBe('completed')
  })

  test('waits for that only so long, and hands it over then', async () => {
    const answer = Promise.withResolvers<void>()
    during(VERDICT_GOES_OUT, () => answer.promise)
    await opened(openPull())
    await until('the verdict to go out', () => github.calls.some((c) => VERDICT_GOES_OUT.test(c)))
    const timePasses = setInterval(() => setSystemTime(Date.now() + POSTING_PATIENCE_MS), 60)
    await stopReviews()
    clearInterval(timePasses)
    const quietSince = new Date(Date.now() + 1_000 - LOST_AFTER_MS)
    setSystemTime()
    expect(await claimLostReviews(quietSince, [])).toMatchObject([
      { headSha: sha('a'), status: 'running' },
    ])
    answer.resolve()
  })
})
