import { describe, expect, test } from 'bun:test'
import { receivePullRequest, stopReviews } from '../../src/review'
import { acceptReviews, land, ownFlights } from '../../src/review/run/flights'
import { sweepReviews } from '../../src/review/run/sweep'
import {
  allDone,
  allReviews,
  blocker,
  change,
  checkOf,
  eventOf,
  github,
  model,
  modelAsked,
  openPull,
  refuse,
  sha,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

const openAndReview = async () => {
  const pull = openPull()
  await receivePullRequest(eventOf(pull, 'opened'), 'push')
  await allDone()
  return pull
}

describe('what a review cost', () => {
  test('is kept with it, whatever became of it', async () => {
    refuse(/POST .*\/pulls\/1\/reviews$/, 422)
    await openAndReview()
    expect(await allReviews()).toMatchObject([
      { status: 'failed', costUsd: 0.01, inputTokens: 100, cachedInputTokens: 40 },
    ])
  })

  test('is kept also when nobody waits for its verdict any more', async () => {
    const pull = openPull()
    model.hold()
    await receivePullRequest(eventOf(pull, 'opened'), 'push')
    await modelAsked(1)
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    model.release()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { headSha: sha('a'), status: 'superseded', costUsd: 0.01, inputTokens: 100 },
      { headSha: sha('b'), status: 'completed', costUsd: 0.01 },
    ])
  })

  test('is kept up to the moment its worker had to stop', async () => {
    model.findings = [blocker('Money in floats')]
    const pull = await openAndReview()
    model.hold()
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    await modelAsked(2)
    // The push is read and paid for; whether it settles the blocker is asked and not answered.
    model.release()
    model.hold()
    await until('the question about the blocker', () => model.questions.length > 0)
    await stopReviews()
    ownFlights().forEach(land)
    acceptReviews()
    await Bun.sleep(2)
    await sweepReviews()
    expect((await allReviews()).slice(1)).toMatchObject([
      { status: 'superseded', costUsd: 0.01, inputTokens: 100 },
      { headSha: sha('b'), status: 'running' },
    ])
  })

  test('is unknown, not free, when the provider does not say', async () => {
    model.cost = undefined
    await openAndReview()
    model.cost = 0
    github.pulls.length = 0
    const other = openPull({ number: 2 })
    await receivePullRequest(eventOf(other, 'opened'), 'push')
    await allDone()
    expect((await allReviews()).map(({ costUsd }) => costUsd)).toEqual([null, null])
  })

  test('is unknown, not zero, when it broke before a model was asked', async () => {
    refuse(/GET .*\/pulls\/1$/, 403)
    await openAndReview()
    expect(await allReviews()).toMatchObject([
      { status: 'failed', inputTokens: null, turns: null, costUsd: null },
    ])
  })

  test('is unknown when no model was asked', async () => {
    const pull = await openAndReview()
    github.changedFiles = ['README.md']
    const pushed = change(pull, { head: sha('b') })
    await receivePullRequest(eventOf(pushed, 'synchronize'), 'push')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect((await allReviews()).at(-1)).toMatchObject({
      status: 'completed',
      diffScope: 'docs',
      costUsd: null,
      inputTokens: null,
    })
    expect(checkOf(sha('b'))).toMatchObject({ status: 'completed', conclusion: 'success' })
  })
})
