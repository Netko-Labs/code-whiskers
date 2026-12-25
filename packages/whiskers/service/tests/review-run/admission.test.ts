import { describe, expect, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import type { Review } from '@code-whiskers/whiskers-domain'
import { recordPullRequest } from '../../src/mutations'
import { getReview } from '../../src/queries'
import { receivePullRequest } from '../../src/review'
import { waitForRetry } from '../../src/review/run/checkpoint'
import { land, takeOff } from '../../src/review/run/flights'
import { serveQueue } from '../../src/review/run/queue'
import { factsOf } from '../../src/review/run/utils'
import {
  allDone,
  allReviews,
  blocker,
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
  studio,
  useFakeWorld,
  withSlowRetries,
} from './support'

useFakeWorld()

const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
const pushed = (pull: FakePull, headSha: string) =>
  receivePullRequest(eventOf(change(pull, { head: headSha }), 'synchronize'), 'push')

describe('a push', () => {
  test('is reviewed once, under one check that ends with the verdict', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    // GitHub delivers twice, and a draft marked ready has nothing new to read.
    await opened(pull)
    await receivePullRequest(eventOf(pull, 'ready_for_review'), 'push')
    await allDone()

    expect(await allReviews()).toMatchObject([
      { headSha: sha('a'), status: 'completed', verdict: 'approve', round: 1, repositoryId: 900 },
    ])
    expect(github.reviews).toHaveLength(1)
    expect(github.checks).toMatchObject([{ status: 'completed', conclusion: 'success' }])
    expect(model.prompts).toHaveLength(1)
  })

  test('replaces the review that is running: no comment, no round, no base for the next', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await pushed(pull, sha('b'))
    // One review of a pull request at a time.
    expect(await statuses()).toEqual(['a:running', 'b:pending'])
    expect(checkOf(sha('b'))).toMatchObject({ status: 'queued' })

    model.release()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', verdict: null, summary: expect.stringContaining('newer push') },
      { status: 'completed', round: 1, diffScope: 'full', deltaFrom: null },
    ])
    expect(github.reviews.map(({ commit }) => commit)).toEqual([sha('b')])
    expect(failureComments()).toEqual([])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({
      conclusion: 'cancelled',
      output: { title: 'Not reviewed' },
    })
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'success' })
  })

  test('stops the review before it also while GitHub does not say what the newest push is', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await pushed(pull, sha('b'))
    refuse(/GET .*\/pulls\/1$/, 403, 1)
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
    expect(github.reviews.map(({ commit }) => commit)).toEqual([sha('b')])
  })

  test('stops the review before it before a model is paid, if there is still time', async () => {
    const pull = openPull()
    during(/GET .*\/pulls\/1\/comments$/, () => pushed(pull, sha('b')))
    await opened(pull)
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
    expect(model.prompts).toHaveLength(1)
  })

  test('takes the place of one that still waits, which costs nothing', async () => {
    model.hold()
    for (const number of [1, 2, 3]) await opened(openPull({ number, head: sha(`${number}`) }))
    await modelAsked(whiskersEnvConfig.review.maxConcurrentReviews)
    const pull = openPull({ number: 4 })
    await opened(pull)
    await pushed(pull, sha('b'))
    expect((await statuses()).slice(3)).toEqual(['a:superseded', 'b:pending'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })

    model.release()
    await allDone()
    expect(model.prompts).toHaveLength(4)
  })

  test('ends the wait of a review that was going to try again', async () => {
    await withSlowRetries(async () => {
      const pull = openPull()
      model.failures = 1
      await opened(pull)
      await modelAsked(1)
      await pushed(pull, sha('b'))
      await allDone()
      expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
      expect(model.prompts).toHaveLength(2)
    })
  })

  test('does not wait for a review that breaks after it came', async () => {
    await withSlowRetries(async () => {
      const pull = openPull()
      model.failures = 1
      model.hold()
      await opened(pull)
      await modelAsked(1)
      await pushed(pull, sha('b'))
      model.release()
      await allDone()
      expect(await statuses()).toEqual(['a:superseded', 'b:completed'])
    })
  })

  test('is not given up sooner because the database was away when an attempt broke', async () => {
    await opened(openPull())
    await allDone()
    const [review] = await allReviews()
    // Postgres refuses this id, so every question about the review fails.
    const flight = takeOff({ ...(review as Review), id: 'unreadable' })
    const started = performance.now()
    await waitForRetry(flight, 50).finally(() => land(flight))
    expect(performance.now() - started).toBeGreaterThan(45)
  })

  test('that has to be tried twice is still one review, one check and one round', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.failures = 1
    await pushed(pull, sha('b'))
    await allDone()
    expect(model.prompts).toHaveLength(3)
    expect(await allReviews()).toMatchObject([
      { status: 'completed', round: 1 },
      { status: 'completed', round: 2, diffScope: 'delta', deltaFrom: sha('a') },
    ])
    expect(github.checks.map(({ conclusion }) => conclusion)).toEqual(['success', 'success'])
  })

  test('is read for all that changed since the last one that was read to the end', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.hold()
    await pushed(pull, sha('b'))
    await modelAsked(2)
    await pushed(pull, sha('c'))
    model.release()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { headSha: sha('a'), status: 'completed', round: 1 },
      { headSha: sha('b'), status: 'superseded' },
      { headSha: sha('c'), status: 'completed', round: 2, deltaFrom: sha('a') },
    ])
  })

  test('that GitHub takes at the second attempt has its findings once', async () => {
    model.findings = [blocker('Money as floats')]
    refuse(/POST .*\/pulls\/1\/reviews$/, 502, 1)
    await opened(openPull())
    await allDone()
    expect(model.prompts).toHaveLength(2)
    const [review] = await allReviews()
    expect((await getReview(review?.id ?? ''))?.findings).toMatchObject([
      { title: 'Money as floats' },
    ])
  })

  test('does not go on with a review from before everything was to be read again', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.hold()
    for (const number of [2, 3, 4]) await opened(openPull({ number, head: sha(`${number}`) }))
    await modelAsked(4)
    await pushed(pull, sha('b'))
    // A new base comes with the next push, and the worker dies before it clears what waits.
    const { pull_request } = eventOf(change(pull, { head: sha('c'), base: 'release' }), 'edited')
    if (pull_request) await recordPullRequest(factsOf(pull_request))
    await pushed(pull, sha('b'))
    model.release()
    await allDone()

    const ofPull = (await allReviews()).filter(({ prNumber }) => prNumber === 1)
    expect(ofPull).toMatchObject([
      { headSha: sha('a'), status: 'completed' },
      { headSha: sha('b'), status: 'superseded' },
      { headSha: sha('c'), status: 'superseded' },
      { headSha: sha('b'), status: 'completed', diffScope: 'full', deltaFrom: null },
    ])
    // The one it left waiting is closed before a model is paid.
    expect(model.prompts).toHaveLength(5)
  })

  test('waits while GitHub does not say what is in it, instead of getting lost', async () => {
    const pull = openPull()
    refuse(/GET .*\/pulls\/1$/, 502, 1)
    await opened(pull)
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])
    expect(failureComments()).toEqual([])
  })
})

describe('the queue', () => {
  test('runs three reviews at a time across the instance, in the order they came', async () => {
    model.hold()
    const numbers = [1, 2, 3, 4, 5]
    for (const number of numbers) await opened(openPull({ number, head: sha(`${number}`) }))
    await modelAsked(whiskersEnvConfig.review.maxConcurrentReviews)
    expect(await statuses()).toEqual([
      '1:running',
      '2:running',
      '3:running',
      '4:pending',
      '5:pending',
    ])
    model.release()
    await allDone()
    expect(new Set((await allReviews()).map(({ status }) => status))).toEqual(
      new Set(['completed']),
    )
  })

  test('runs as many as the console allows, from the next one on', async () => {
    studio.allow(1)
    model.hold()
    for (const number of [1, 2, 3]) await opened(openPull({ number, head: sha(`${number}`) }))
    await modelAsked(1)
    expect(await statuses()).toEqual(['1:running', '2:pending', '3:pending'])

    studio.allow(2)
    await serveQueue()
    await modelAsked(2)
    expect(await statuses()).toEqual(['1:running', '2:running', '3:pending'])
    model.release()
    await allDone()
  })
})
