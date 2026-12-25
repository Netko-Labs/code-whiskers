import { describe, expect, test } from 'bun:test'
import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import {
  applyDecision,
  loopReadiness,
  loopStatus,
  mergeBriefOf,
  receivePullRequest,
  requestAnotherReview,
  requestReview,
} from '../../src/review'
import { LOST_AFTER_MS } from '../../src/review/run/constants'
import { sweepReviews } from '../../src/review/run/sweep'
import {
  allDone,
  allReviews,
  change,
  eventOf,
  type FakePull,
  github,
  model,
  openPull,
  sha,
  useFakeWorld,
} from './support'

useFakeWorld()

const REF = { owner: 'acme', repo: 'shop', prNumber: 1 }

const pushed = async (pull: FakePull, action = 'synchronize') => {
  await receivePullRequest(eventOf(pull, action), 'push')
  await allDone()
}

/** The new base is known and nobody asked for its review: an older release did that in two steps. */
async function retargetedUnread(): Promise<FakePull> {
  const pull = openPull()
  await pushed(pull, 'opened')
  await db.update(pullRequestTable).set({ baseRef: change(pull, { base: 'release' }).base })
  return pull
}

describe('a verdict is about the base branch it was read against', () => {
  test('which is kept with the review', async () => {
    const pull = openPull()
    await pushed(pull, 'opened')
    await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
    await allDone()
    expect(await allReviews()).toMatchObject([{ baseRef: 'main' }, { baseRef: 'release' }])
  })

  test('so it clears nothing for another, before anybody asked for the new review', async () => {
    await retargetedUnread()
    expect(await loopReadiness(REF)).toMatchObject({ isReady: false, isCurrentHead: false })
    expect(await mergeBriefOf(REF)).toMatchObject({ isReplaced: true })
    expect(await loopStatus(REF)).toMatchObject({ state: 'none', reviewedHead: sha('a') })
  })

  test('and an agent may ask for that review', async () => {
    await retargetedUnread()
    expect(await requestAnotherReview(REF, requestReview)).toMatchObject({ state: 'started' })
    await allDone()
    expect((await allReviews()).at(-1)).toMatchObject({ baseRef: 'release', diffScope: 'full' })
    expect(await loopReadiness(REF)).toMatchObject({ isReady: true })
    expect(await requestAnotherReview(REF, requestReview)).toHaveProperty('error')
  })

  test('and the same commit is read again whole, whoever brings it up', async () => {
    const pull = await retargetedUnread()
    await pushed(pull, 'ready_for_review')
    expect(await allReviews()).toMatchObject([
      { baseRef: 'main' },
      { baseRef: 'release', diffScope: 'full', deltaFrom: null, status: 'completed' },
    ])
  })

  test('and a push that only changes docs has the whole pull request read', async () => {
    const pull = await retargetedUnread()
    github.changedFiles = ['README.md']
    await pushed(change(pull, { head: sha('b') }))
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({ diffScope: 'full', deltaFrom: null })
  })

  test('and a review taken over from a stopped worker reads the new diff', async () => {
    const pull = await retargetedUnread()
    await db.insert(reviewTable).values({
      ...REF,
      headSha: pull.head,
      baseRef: 'main',
      status: 'running',
      heartbeatAt: new Date(Date.now() - 2 * LOST_AFTER_MS),
    })
    await sweepReviews()
    await allDone()
    expect((await allReviews()).at(-1)).toMatchObject({
      baseRef: 'release',
      status: 'completed',
      diffScope: 'full',
      deltaFrom: null,
    })
  })

  test('and a late word on the old base asks for nothing', async () => {
    const pull = openPull()
    const late = eventOf(pull, 'synchronize')
    await pushed(pull, 'opened')
    await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
    await allDone()
    await receivePullRequest(late, 'push')
    await allDone()
    expect(await allReviews()).toHaveLength(2)
    // What people decided is weighed again after it, and that is not to end in another test.
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })
})
