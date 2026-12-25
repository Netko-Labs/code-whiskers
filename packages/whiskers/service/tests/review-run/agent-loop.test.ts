import { describe, expect, test } from 'bun:test'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  loopReadiness,
  loopStatus,
  requestAnotherReview,
  requestReview,
  stopReviews,
} from '../../src/review'
import { LOST_AFTER_MS, MAX_RESTARTS } from '../../src/review/run/constants'
import { acceptReviews } from '../../src/review/run/flights'
import { sweepReviews } from '../../src/review/run/sweep'
import { MAX_ATTEMPTS } from '../../src/review/status/constants'
import {
  allDone,
  EVERY_ATTEMPT,
  model,
  modelAsked,
  opened,
  openPull,
  REF,
  refuse,
  retargeted,
  sha,
  statuses,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

const TYPED = { owner: 'ACME', repo: 'Shop', prNumber: 1 }

const askAgain = () => requestAnotherReview(REF, requestReview)

/** This worker stops before the model has answered, and says nothing more. */
async function die(): Promise<void> {
  await stopReviews()
  model.failures = 1
  model.release()
  await allDone()
  await db.update(reviewTable).set({ heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS) })
  acceptReviews()
  model.hold()
}

describe('an agent that waits for a review', () => {
  test('sees it wait, run and end', async () => {
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    expect(await loopStatus(REF)).toMatchObject({ state: 'running', head: sha('a'), verdict: null })
    model.release()
    await allDone()
    expect(await loopStatus(REF)).toMatchObject({ state: 'completed', verdict: 'mergeable' })
  })

  test('is never told of a failure while a review that lost its worker is done again', async () => {
    model.hold()
    await opened(openPull())
    for (let restart = 1; restart <= MAX_RESTARTS; restart += 1) {
      await modelAsked(restart)
      await die()
      expect(await loopStatus(REF)).toMatchObject({ state: 'running', error: null })
      expect(await askAgain()).toHaveProperty('error')
      await sweepReviews()
      expect(await loopStatus(REF)).toMatchObject({ state: 'running', error: null })
    }
    await modelAsked(MAX_RESTARTS + 1)
    await die()
    await sweepReviews()
    expect(await loopStatus(REF)).toMatchObject({
      state: 'failed',
      error: 'Interrupted: the worker stopped 3 times on this push.',
    })
  })
})

describe('an agent that asks for another review', () => {
  test('finds the new one in the place of the failed one at once', async () => {
    model.failures = EVERY_ATTEMPT
    await opened(openPull())
    await allDone()
    expect(await loopStatus(REF)).toMatchObject({ state: 'failed', mayAskAgain: true })

    model.hold()
    expect(await askAgain()).toMatchObject({ state: 'started' })
    expect(await loopStatus(REF)).toMatchObject({ state: 'running', error: null })
    model.release()
    await allDone()
    expect(await loopStatus(REF)).toMatchObject({ state: 'completed', round: 1 })
  })

  test('is told beforehand once it has asked too often', async () => {
    model.failures = MAX_ATTEMPTS * EVERY_ATTEMPT
    await opened(openPull())
    await allDone()
    for (let asked = 1; asked < MAX_ATTEMPTS; asked += 1) {
      expect(await askAgain()).toMatchObject({ state: 'started' })
      await allDone()
    }
    expect(await loopStatus(REF)).toMatchObject({ state: 'failed', mayAskAgain: false })
    expect(await askAgain()).toEqual({ error: expect.stringContaining('failed 3 times') })
  })

  test('is not sent asking while a pause would refuse it', async () => {
    model.failures = EVERY_ATTEMPT
    await opened(openPull())
    await allDone()
    studio.pause('acme/shop')
    expect(await loopStatus(REF)).toMatchObject({ state: 'paused', mayAskAgain: false })
    expect(await askAgain()).toEqual({ error: expect.stringContaining('paused') })
    studio.resumeAll()
    expect(await loopStatus(REF)).toMatchObject({ state: 'failed', mayAskAgain: true })
  })

  test('gets one for a push that was dropped by a pause, once reviews are on again', async () => {
    model.hold()
    await opened(openPull())
    await modelAsked(1)
    await opened(openPull({ number: 2, head: sha('2') }))
    await opened(openPull({ number: 3, head: sha('3') }))
    const fourth = { owner: 'acme', repo: 'till', prNumber: 4 }
    await opened(openPull({ repo: 'till', repositoryId: 901, number: 4, head: sha('4') }))
    expect(await loopStatus(fourth)).toMatchObject({ state: 'queued' })
    studio.pause('acme/till')
    model.release()
    await allDone()
    expect(await loopStatus(fourth)).toMatchObject({ state: 'paused', error: null })
    expect(await requestAnotherReview(fourth, requestReview)).toHaveProperty('error')

    studio.resumeAll()
    expect(await loopStatus(fourth)).toMatchObject({
      state: 'failed',
      error: expect.stringContaining('paused'),
    })
    expect(await requestAnotherReview(fourth, requestReview)).toMatchObject({ state: 'started' })
    await allDone()
    expect(await loopStatus(fourth)).toMatchObject({ state: 'completed', head: sha('4') })
  })
})

describe('a verdict that was to be replaced', () => {
  test('is neither the state of the push nor good enough to merge on, however it is spelled', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    expect(await loopReadiness(TYPED)).toMatchObject({ isReady: true, pr: 'acme/shop#1' })

    model.failures = EVERY_ATTEMPT
    await retargeted(pull)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:failed'])
    for (const ref of [REF, TYPED]) {
      expect(await loopStatus(ref)).toMatchObject({ state: 'failed', head: sha('a') })
      expect(await loopReadiness(ref)).toMatchObject({ isReady: false, isCurrentHead: false })
    }

    expect(await askAgain()).toMatchObject({ state: 'started' })
    await allDone()
    expect(await loopReadiness(TYPED)).toMatchObject({ isReady: true, round: 1 })
  })

  test('is not merged on while GitHub leaves the new review waiting', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    refuse(/GET .*\/pulls\/1$/, 502, 1)
    model.hold()
    await retargeted(pull)
    await modelAsked(2)
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false, isCurrentHead: false })
  })
})
