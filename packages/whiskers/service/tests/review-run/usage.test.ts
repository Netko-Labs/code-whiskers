import { describe, expect, test } from 'bun:test'
import { stopReviews } from '../../src/review'
import { acceptReviews, land, ownFlights } from '../../src/review/run/flights'
import { sweepReviews } from '../../src/review/run/sweep'
import {
  addition,
  allDone,
  allReviews,
  blocker,
  checkOf,
  github,
  model,
  modelAsked,
  openAndReview,
  opened,
  openPull,
  pushed,
  readinessOf,
  refuse,
  sha,
  until,
  useFakeWorld,
  VERDICT_GOES_OUT,
} from './support'

useFakeWorld()

describe('what a review cost', () => {
  test('is kept with it, whatever became of it', async () => {
    refuse(VERDICT_GOES_OUT, 422)
    await openAndReview()
    expect(await allReviews()).toMatchObject([
      { status: 'failed', costUsd: 0.01, inputTokens: 100, cachedInputTokens: 40 },
    ])
  })

  test('is kept also when nobody waits for its verdict any more', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await pushed(pull, sha('b'))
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
    await pushed(pull, sha('b'))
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
    await opened(other)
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

  // Such a verdict is there within seconds, so a merge gives CI the time to begin.
  test.each([
    ['docs', 'docs', 'README.md'],
    ['what was merged from the base branch', 'delta', 'src/a.ts'],
  ])('is unknown, and so is the model, when a push brought only %s', async (_, diffScope, file) => {
    const pull = openPull({ diff: addition('one', 10) })
    await opened(pull)
    await allDone()
    Object.assign(github, { changedFiles: [file], hasMerge: true })
    await pushed(pull, sha('b'))
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect((await allReviews()).at(-1)).toMatchObject({
      status: 'completed',
      diffScope,
      model: null,
      costUsd: null,
      inputTokens: null,
    })
    expect(checkOf(sha('b'))).toMatchObject({ status: 'completed', conclusion: 'success' })
    expect(await readinessOf(pull)).toMatchObject({ verdict: 'mergeable', ci: 'pending' })
  })
})
