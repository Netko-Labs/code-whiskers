import { describe, expect, test } from 'bun:test'
import { loopReadiness, loopStatus, receivePullRequest } from '../../src/review'
import { RETRY_DELAYS_MS } from '../../src/review/retry'
import {
  allDone,
  allPulls,
  allReviews,
  change,
  checkOf,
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
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

const REF = { owner: 'acme', repo: 'shop', prNumber: 1 }

const opened = (pull: FakePull) => receivePullRequest(eventOf(pull, 'opened'), 'push')
const pushed = (pull: FakePull, headSha: string) =>
  receivePullRequest(eventOf(change(pull, { head: headSha }), 'synchronize'), 'push')
const heard = (pull: FakePull, action: string) => receivePullRequest(eventOf(pull, action), 'none')
const retargeted = (pull: FakePull) =>
  receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
const readinessOf = ({ owner, repo, number }: FakePull) =>
  loopReadiness({ owner, repo, prNumber: number })

describe('a new base branch', () => {
  test('has the whole diff read again, though the commits are the same', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    const retargeted = change(pull, { base: 'release' })
    await receivePullRequest(eventOf(retargeted, 'edited', { changes: { base: {} } }), 'whole_diff')
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'completed', round: 1 },
      { status: 'completed', round: 2, diffScope: 'full', deltaFrom: null },
    ])
    expect(await allPulls()).toMatchObject([{ baseRef: 'release' }])
  })

  test('ends what the old verdict allowed before the new diff was read', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })

    model.hold()
    await retargeted(pull)
    await modelAsked(2)
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })

    model.release()
    await allDone()
    expect(await readinessOf(pull)).toMatchObject({ isReady: true, round: 2 })
  })

  test('ends it for good when the new diff could not be read', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.failures = 3
    await retargeted(pull)
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:failed'])
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
  })

  test('is read as a whole by the next push, if that comes first', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.hold()
    await retargeted(pull)
    await modelAsked(2)
    await pushed(pull, sha('b'))
    model.release()
    await allDone()
    await pushed(pull, sha('c'))
    await allDone()
    expect(await allReviews()).toMatchObject([
      { headSha: sha('a'), status: 'completed' },
      { headSha: sha('a'), status: 'superseded' },
      { headSha: sha('b'), status: 'completed', diffScope: 'full', deltaFrom: null },
      { headSha: sha('c'), status: 'completed', diffScope: 'delta', deltaFrom: sha('b') },
    ])
  })

  test('is read as a whole by a push whose webhook overtakes its own', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    const late = eventOf(change(pull, { base: 'release' }), 'edited')
    await pushed(pull, sha('b'))
    await allDone()
    await receivePullRequest(late, 'whole_diff')
    await allDone()
    expect(await allReviews()).toMatchObject([
      { headSha: sha('a'), status: 'completed' },
      { headSha: sha('b'), status: 'completed', diffScope: 'full', deltaFrom: null },
    ])
  })

  test('is read as a whole by a push that only changed docs', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    github.changedFiles = ['README.md']
    change(pull, { base: 'release' })
    await pushed(pull, sha('b'))
    await allDone()
    expect(model.prompts).toHaveLength(2)
    expect((await allReviews()).at(-1)).toMatchObject({
      headSha: sha('b'),
      status: 'completed',
      diffScope: 'full',
    })
  })

  test('is read whatever its first webhook is about', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    await heard(change(pull, { base: 'release' }), 'labeled')
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'a:completed'])
  })

  test('stops the review of the old diff before any webhook tells of it', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    change(pull, { base: 'release' })
    model.release()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded' },
      { status: 'completed', diffScope: 'full' },
    ])
    expect(github.reviews).toHaveLength(1)
  })

  test('ends a review of the old diff that waits to try again, and is not kept waiting', async () => {
    const quick = RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, 60_000)
    try {
      model.failures = 1
      const pull = openPull()
      await opened(pull)
      await until('the first attempt to fail', () => model.failures === 0)
      await Bun.sleep(100)
      await retargeted(pull)
      await allDone()
    } finally {
      RETRY_DELAYS_MS.splice(0, RETRY_DELAYS_MS.length, ...quick)
    }
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
  })

  test('is read when a pull request that closed before that opens again', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.hold()
    await retargeted(pull)
    await modelAsked(2)
    await heard(change(pull, { state: 'closed' }), 'closed')
    model.release()
    await allDone()
    await receivePullRequest(eventOf(change(pull, { state: 'open' }), 'reopened'), 'push')
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'completed' },
      { status: 'superseded' },
      { status: 'completed', diffScope: 'full' },
    ])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
  })

  test('replaces the review of the old diff', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
    model.release()
    model.hold()
    await modelAsked(2)
    await until('its own check to say so', () => checkOf(sha('a'))?.status === 'in_progress')
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
    expect(github.reviews).toHaveLength(1)
    // The second review also finishes the check the first had opened.
    expect(github.checks).toMatchObject([{ conclusion: 'success' }, { conclusion: 'success' }])
  })

  test('ends what the old verdict allowed before any webhook tells of it', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    change(pull, { base: 'release' })
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
  })
})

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
