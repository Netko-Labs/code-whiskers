import { describe, expect, test } from 'bun:test'
import { loopReadiness, loopStatus, receivePullRequest } from '../../src/review'
import {
  allDone,
  allPulls,
  allReviews,
  change,
  eventOf,
  type FakePull,
  finishedCheckOf,
  github,
  model,
  modelAsked,
  openPull,
  sha,
  statuses,
  studio,
  useFakeWorld,
} from './support'

useFakeWorld()

const REF = { owner: 'acme', repo: 'shop', prNumber: 1 }

const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
const pushed = (pull: FakePull, headSha: string) =>
  receivePullRequest(eventOf(change(pull, { head: headSha }), 'synchronize'), 'push')
const retargeted = (pull: FakePull) =>
  receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
const readinessOf = ({ owner, repo, number }: FakePull) =>
  loopReadiness({ owner, repo, prNumber: number })

describe('a new base branch while reviews are paused', () => {
  test('has nothing read, and still ends what the old verdict allowed', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    const spent = model.prompts.length
    studio.pause('acme/shop')
    expect(await retargeted(pull)).toBeUndefined()
    await allDone()
    expect(model.prompts).toHaveLength(spent)
    expect(await statuses()).toEqual(['a:completed', 'a:superseded'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
    expect(github.comments).toMatchObject([
      { body: expect.stringContaining('## Merge brief — Out of date') },
    ])

    studio.resumeAll()
    expect(await loopStatus(REF)).toMatchObject({ state: 'failed' })
    // The first review after the pause owes the whole diff: nobody read what the new branch added.
    await pushed(pull, sha('b'))
    await allDone()
    expect((await allReviews()).at(-1)).toMatchObject({ diffScope: 'full', deltaFrom: null })
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })
  })

  test('stops the review of the old diff that began before the pause', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    studio.pause('acme/shop')
    await retargeted(pull)
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:superseded'])
    expect(github.reviews).toEqual([])
  })

  test('is only written down where nothing was ever reviewed', async () => {
    studio.pause('acme/shop')
    const pull = openPull()
    await opened(pull)
    await retargeted(pull)
    expect(await allPulls()).toMatchObject([{ baseRef: 'release' }])
    expect(await allReviews()).toEqual([])
    expect(github.checks).toEqual([])
  })
})
