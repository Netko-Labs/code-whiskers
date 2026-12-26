import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { receivePullRequest, requestReview } from '../../src/review'
import { GITHUB_ANSWER_MS } from '../../src/review/constants'
import {
  allDone,
  allReviews,
  change,
  eventOf,
  model,
  modelAsked,
  opened,
  openPull,
  refuse,
  sha,
  statuses,
  useFakeWorld,
} from './support'

useFakeWorld()

const ASKED = /GET .*\/pulls\/1$/
const ask = () => requestReview({ owner: 'acme', repo: 'shop', prNumber: 1 })

afterEach(() => {
  mock.restore()
})

/** The eight seconds somebody waits, without the wait. */
function waitNoLonger(): void {
  const { setTimeout: wait } = globalThis
  const hurried = (run: () => void, ms?: number, ...own: unknown[]) =>
    wait(run, ms === GITHUB_ANSWER_MS ? 1 : ms, ...own)
  spyOn(globalThis, 'setTimeout').mockImplementation(hurried as typeof setTimeout)
}

describe('a review is asked for', () => {
  test('and starts on the commit the answer names, unless a newer one lands meanwhile', async () => {
    const pull = openPull()
    expect(await ask()).toEqual({ state: 'started', message: 'Reviewing aaaaaaa.' })
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])

    model.hold()
    expect(await ask()).toEqual({ state: 'started', message: 'Reviewing aaaaaaa.' })
    change(pull, { head: sha('b') })
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:superseded', 'b:completed'])
  })

  test('by two people at the same moment, and one of them is told it already runs', async () => {
    openPull()
    const states = (await Promise.all([ask(), ask()])).map(({ state }) => state)
    expect(states.sort()).toEqual(['running', 'started'])
    await allDone()
    expect(await allReviews()).toHaveLength(1)
  })

  test('while every place is taken: the answer is that it waits, not that it runs', async () => {
    model.hold()
    for (const number of [2, 3, 4]) {
      await receivePullRequest(
        eventOf(openPull({ number, head: sha(`${number}`) }), 'opened'),
        'push',
      )
    }
    await modelAsked(whiskersEnvConfig.review.maxConcurrentReviews)
    openPull()
    expect(await ask()).toEqual({ state: 'started', message: 'aaaaaaa is waiting for its turn.' })
    expect(await ask()).toEqual({
      state: 'running',
      message: 'aaaaaaa is already waiting for its turn.',
    })
  })

  test('while the diff against the old base branch is read: the new one is read instead', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    change(pull, { base: 'release' })
    expect(await ask()).toEqual({ state: 'started', message: 'aaaaaaa is waiting for its turn.' })
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
  })

  test('for a pull request that just closed', async () => {
    openPull({ state: 'closed' })
    expect(await ask()).toEqual({ state: 'closed', message: 'This pull request is closed.' })
    expect(await allReviews()).toEqual([])
  })

  test.each([403, 404])('and GitHub says %d: the answer is what to check', async (status) => {
    openPull()
    refuse(ASKED, status)
    const { state, message } = await ask()
    expect(state).toBe('unreachable')
    expect(message).toContain('still has access to it')
  })

  test.each([
    ['fails', 500],
    ['never answers', null],
  ])(
    'and GitHub %s: whoever asked is told to try again, before they give up',
    async (_, status) => {
      openPull()
      refuse(ASKED, status)
      waitNoLonger()
      expect(await ask()).toEqual({
        state: 'unreachable',
        message: 'GitHub is not answering right now. Try again in a minute.',
      })
    },
  )
})
