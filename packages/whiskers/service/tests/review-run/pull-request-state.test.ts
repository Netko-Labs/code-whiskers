import { describe, expect, test } from 'bun:test'
import { loopReadiness, loopStatus, receivePullRequest, requestReview } from '../../src/review'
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
const heard = (pull: FakePull, action: string) => receivePullRequest(eventOf(pull, action), 'none')
const readinessOf = ({ owner, repo, number }: FakePull) =>
  loopReadiness({ owner, repo, prNumber: number })

describe('closing a pull request', () => {
  test('stops its running review and drops the one that waits', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    await heard(change(pull, { state: 'closed', isMerged: true }), 'closed')
    expect(await statuses()).toEqual(['a:running', 'b:superseded'])
    expect(await allPulls()).toMatchObject([{ state: 'merged', mergedAt: expect.any(Date) }])

    model.release()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'superseded', summary: expect.stringContaining('closed') },
      { status: 'superseded', summary: expect.stringContaining('closed') },
    ])
    expect(github.reviews).toEqual([])
    expect(github.comments).toEqual([])
    for (const commit of ['a', 'b']) {
      expect(await finishedCheckOf(sha(commit))).toMatchObject({ conclusion: 'cancelled' })
    }
  })

  test('ends the wait of a review that was going to try again: others need its place', async () => {
    await withSlowRetries(async () => {
      model.failures = 1
      const pull = openPull()
      await opened(pull)
      await modelAsked(1)
      await Bun.sleep(100)
      await heard(change(pull, { state: 'closed' }), 'closed')
      await allDone()
      expect(await statuses()).toEqual(['a:superseded'])
    })
  })

  test('and opening it again reviews the push that was left without a verdict', async () => {
    const pull = openPull()
    model.hold()
    await opened(pull)
    await modelAsked(1)
    await heard(change(pull, { state: 'closed' }), 'closed')
    model.release()
    await allDone()

    await receivePullRequest(eventOf(change(pull, { state: 'open' }), 'reopened'), 'push')
    await allDone()
    expect(await statuses()).toEqual(['a:superseded', 'a:completed'])
    expect(await allPulls()).toMatchObject([{ state: 'open', closedAt: null }])
    expect(checkOf(sha('a'))).toMatchObject({ conclusion: 'success' })
  })
})

describe('what GitHub says of a pull request', () => {
  test('is kept, also when it starts no review', async () => {
    const pull = openPull({ isDraft: true })
    await heard(pull, 'converted_to_draft')
    await heard(change(pull, { title: 'Renamed', isDraft: false }), 'edited')
    expect(await allPulls()).toMatchObject([
      { title: 'Renamed', isDraft: false, author: 'ana', installationId: 7, repositoryId: 900 },
    ])
    expect(await allReviews()).toEqual([])
  })

  test('does not go back in time when a webhook comes late', async () => {
    const pull = openPull()
    const late = eventOf(pull, 'opened')
    await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
    expect(await receivePullRequest(late, 'push')).toBeUndefined()
    await allDone()
    expect(await statuses()).toEqual(['b:completed'])
    expect(await allPulls()).toMatchObject([{ headSha: sha('b') }])
  })

  test('is asked for when webhooks of one second name different commits', async () => {
    model.hold()
    for (const number of [1, 2, 3]) await opened(openPull({ number, head: sha(`${number}`) }))
    await modelAsked(3)
    const pull = openPull({ number: 4 })
    const overtaken = eventOf(pull, 'labeled')
    await opened(pull)
    // Pushed before GitHub's clock moved on.
    pull.head = sha('b')
    await receivePullRequest(eventOf(pull, 'synchronize'), 'push')
    await receivePullRequest(overtaken, 'none')
    expect((await statuses()).slice(3)).toEqual(['a:superseded', 'b:pending'])
    expect((await allPulls()).at(-1)).toMatchObject({ headSha: sha('b') })
  })

  test('is asked for when a webhook of the second it merged in still calls it open', async () => {
    const pull = openPull()
    const overtaken = eventOf(pull, 'labeled')
    Object.assign(pull, { state: 'closed', isMerged: true })
    await heard(pull, 'closed')
    await receivePullRequest(overtaken, 'none')
    expect(await allPulls()).toMatchObject([{ state: 'merged' }])
  })

  test('is asked for when webhooks of one second name different base branches', async () => {
    const pull = openPull()
    const overtaken = eventOf(pull, 'labeled')
    pull.base = 'release'
    await heard(pull, 'edited')
    await receivePullRequest(overtaken, 'none')
    expect(await allPulls()).toMatchObject([{ baseRef: 'release' }])
    expect(await allReviews()).toEqual([])
  })

  test('is asked for when a webhook cannot be read, and until then the event is not taken', async () => {
    const pull = openPull()
    const unreadable = eventOf(pull, 'opened', { pull_request: { number: 1 } })
    refuse(/\/pulls\/1$/, 503, 1)
    await expect(receivePullRequest(unreadable, 'push')).rejects.toThrow()
    await receivePullRequest(unreadable, 'push')
    await allDone()
    expect(await statuses()).toEqual(['a:completed'])
  })
})

describe('a commit that comes back', () => {
  test('is reviewed again when another push was reviewed in between', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    await pushed(pull, sha('b'))
    await allDone()
    // Read again against the new base branch, which the first verdict never heard of.
    await receivePullRequest(eventOf(change(pull, { base: 'release' }), 'edited'), 'whole_diff')
    await allDone()
    model.hold()
    expect(await pushed(pull, sha('a'))).toBeDefined()
    await modelAsked(4)
    expect(checkOf(sha('a'))).toMatchObject({ status: 'in_progress' })
    expect(await loopStatus({ owner: 'acme', repo: 'shop', prNumber: 1 })).toMatchObject({
      state: 'running',
      head: sha('a'),
    })
    expect(await readinessOf(pull)).toMatchObject({ isReady: false, isCurrentHead: false })
    model.release()
    await allDone()
    expect(await readinessOf(pull)).toMatchObject({ isReady: true, round: 3 })
  })

  test('still has its verdict if none was, and nothing is paid for again', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    model.hold()
    await pushed(pull, sha('b'))
    await modelAsked(2)
    await pushed(pull, sha('a'))
    model.release()
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'b:superseded'])
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })
  })

  test('gets a verdict that counts, though somebody asked to have the push in between read', async () => {
    const pull = openPull()
    const ref = { owner: 'acme', repo: 'shop', prNumber: 1 }
    model.hold()
    await opened(pull)
    await modelAsked(1)
    change(pull, { head: sha('b') })
    expect(await requestReview(ref)).toMatchObject({ state: 'started' })
    await pushed(pull, sha('a'))
    model.release()
    await allDone()
    expect(await loopStatus(ref)).toMatchObject({ state: 'completed', head: sha('a') })
    expect(await readinessOf(pull)).toMatchObject({ isReady: true })
  })

  test('does so too when its own review had not begun', async () => {
    model.hold()
    for (const number of [2, 3, 4]) {
      await opened(openPull({ number, head: sha(`${number}`) }))
    }
    await modelAsked(3)
    const pull = openPull()
    const ref = { owner: 'acme', repo: 'shop', prNumber: 1 }
    await opened(pull)
    change(pull, { head: sha('b') })
    expect(await requestReview(ref)).toMatchObject({ state: 'started' })
    await pushed(pull, sha('a'))
    model.release()
    await allDone()
    expect(await loopStatus(ref)).toMatchObject({ state: 'completed', head: sha('a') })
    expect(model.prompts).toHaveLength(4)
  })
})

describe('a repository', () => {
  test('that was renamed keeps its pull requests, reviews and rounds', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    change(pull, { owner: 'acme-labs', repo: 'storefront', head: sha('b') })
    await receivePullRequest(eventOf(pull, 'synchronize'), 'push')
    await allDone()
    expect(await allPulls()).toMatchObject([{ owner: 'acme-labs', repo: 'storefront', number: 1 }])
    expect(await allReviews()).toMatchObject([
      { owner: 'acme-labs', repo: 'storefront', round: 1 },
      { owner: 'acme-labs', repo: 'storefront', round: 2, deltaFrom: sha('a') },
    ])
  })

  test('that is paused has its pull requests followed, and none reviewed', async () => {
    const reviewed = openPull({ number: 2 })
    await opened(reviewed)
    await allDone()
    studio.pause('acme/shop')
    expect(await opened(openPull())).toBeUndefined()
    expect(await pushed(reviewed, sha('b'))).toBeUndefined()
    expect(await allPulls()).toMatchObject([{ headSha: sha('a') }, { headSha: sha('b') }])
    expect(await statuses()).toEqual(['a:completed'])
    expect(github.checks).toHaveLength(1)
  })

  test('is paused, and watched again, from the very next push on', async () => {
    const pull = openPull()
    await opened(pull)
    await allDone()
    studio.pause('acme/shop')
    await pushed(pull, sha('b'))
    studio.resumeAll()
    await pushed(pull, sha('c'))
    await allDone()
    expect(await statuses()).toEqual(['a:completed', 'c:completed'])
  })
})
