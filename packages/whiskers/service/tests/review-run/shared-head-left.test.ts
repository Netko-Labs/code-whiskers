import { beforeEach, describe, expect, test } from 'bun:test'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { receivePullRequest, requestReview } from '../../src/review'
import { completeCheckRun } from '../../src/review/check-run'
import { CHECK_NAME } from '../../src/review/constants'
import { closeLeftOpen } from '../../src/review/run/failure'
import { reconcilePullRequests } from '../../src/review/run/reconcile'
import {
  allQuiet,
  allReviews,
  blocker,
  change,
  during,
  eventOf,
  type FakePull,
  github,
  model,
  modelAsked,
  openPull,
  readPull,
  sha,
  shownOn,
  until,
  useFakeWorld,
} from './support'

/** Enough for a review and its two retries. */
const EVERY_ATTEMPT = 3
const A_DAY_AND_MORE_MS = 25 * 60 * 60_000
const TWO_MINUTES_MS = 2 * 60_000
/** Longer than it takes to ask which checks are open. */
const A_LIST_READ_MS = 50

useFakeWorld()

/** One branch, offered to `main` as #1 and to `release` as #2. */
let one: FakePull
let two: FakePull

beforeEach(() => {
  one = openPull({ number: 1 })
  two = openPull({ number: 2, base: 'release' })
})

/** Whichever check of the commit GitHub takes for the latest. */
const shown = () => shownOn(sha('a'))
const conclusions = () => github.checks.map(({ conclusion }) => conclusion)

/** Another worker took this pull request off the commit, and was gone before it finished the check. */
async function dropElsewhere(prNumber: number): Promise<void> {
  const run = { id: github.checks.length + 1, name: CHECK_NAME, about: String(prNumber) }
  const nothing = { status: 'queued', conclusion: null, detailsUrl: null, output: null }
  github.checks.push({ ...run, headSha: sha('a'), ...nothing })
  const review = { owner: 'acme', repo: 'shop', prNumber, headSha: sha('a'), summary: '' }
  await db.insert(reviewTable).values({ ...review, status: 'superseded', completedAt: new Date() })
}

async function close(pull: FakePull): Promise<void> {
  await receivePullRequest(eventOf(change(pull, { state: 'closed' }), 'closed'), 'none')
  await allQuiet()
}

async function push(pull: FakePull): Promise<void> {
  await receivePullRequest(eventOf(change(pull, { head: sha('b') }), 'synchronize'), 'push')
  await allQuiet()
}

describe('the check two pull requests share, once one of them has left the commit', () => {
  test('is green when the one that held it is closed', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    expect(shown()).toEqual(['#2 failure'])
    await close(two)
    expect(shown()).toEqual(['#1 success'])
  })

  test('and when that one gets another push', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    await push(two)
    expect(shown()).toEqual(['#1 success'])
  })

  test('and when no webhook said so, and GitHub was asked', async () => {
    await readPull(two, 'Rounds twice')
    await readPull(one)
    change(two, { state: 'closed' })
    await reconcilePullRequests(Date.now() + A_DAY_AND_MORE_MS)
    await allQuiet()
    expect(shown()).toEqual(['#1 success'])
  })

  test('is about the one that is read after the other left', async () => {
    await readPull(two, 'Rounds twice')
    await push(two)
    await readPull(one)
    expect(shown()).toEqual(['#1 success'])
  })

  test('says that the review of the one that stayed broke, not what the other lacks', async () => {
    await readPull(one)
    model.failures = EVERY_ATTEMPT
    await requestReview({ owner: 'acme', repo: 'shop', prNumber: 1 })
    await allQuiet()
    await readPull(two, 'Rounds twice')
    await close(two)
    expect(shown()).toEqual(['#1 action_required'])
  })

  test('is not "Not reviewed" because the other one was closed before it was read', async () => {
    await readPull(one)
    model.hold()
    await receivePullRequest(eventOf(two, 'opened'), 'push')
    await modelAsked(2)
    expect(shown()).toEqual(['#2 null'])
    await receivePullRequest(eventOf(change(two, { state: 'closed' }), 'closed'), 'none')
    model.release()
    await allQuiet()
    expect(github.checks.map(({ conclusion }) => conclusion)).toContain('cancelled')
    expect(shown()).toEqual(['#1 success'])
  })

  test('nor when another worker dropped it, and this one finishes its check', async () => {
    await readPull(one)
    await dropElsewhere(2)
    await closeLeftOpen(Date.now() + TWO_MINUTES_MS)
    expect(conclusions()).toEqual(['success', 'cancelled', 'success'])
    expect(shown()).toEqual(['#1 success'])
  })

  test('nor green then, when only one of the two that stayed may be merged', async () => {
    await readPull(one)
    await readPull(openPull({ number: 3, base: 'next' }), 'Rounds twice')
    await dropElsewhere(2)
    await closeLeftOpen(Date.now() + TWO_MINUTES_MS)
    expect(shown()).toEqual(['#3 failure'])
  })

  test('is finished though the one that stayed is read at the same moment', async () => {
    model.hold()
    await receivePullRequest(eventOf(one, 'opened'), 'push')
    await modelAsked(1)
    await dropElsewhere(2)
    during(/POST .*\/check-runs$/, async () => {
      model.release()
      await until('the verdict on #1', () => github.reviews.length > 0)
      await Bun.sleep(A_LIST_READ_MS)
    })
    await closeLeftOpen(Date.now() + TWO_MINUTES_MS)
    await allQuiet()
    expect(github.coincidences).toEqual([])
    expect(conclusions()).not.toContain(null)
    expect(shown()).toEqual(['#1 success'])
  })

  test('says why the one that stayed is blocked, though the other had the newer check', async () => {
    const readOne = model.hold()
    model.findings = [blocker('Skips the last item')]
    await receivePullRequest(eventOf(one, 'opened'), 'push')
    await modelAsked(1)
    model.hold()()
    await receivePullRequest(eventOf(two, 'opened'), 'push')
    await until('the verdict on #2', () => conclusions().includes('failure'))
    await receivePullRequest(eventOf(change(two, { state: 'closed' }), 'closed'), 'none')
    readOne()
    await allQuiet()
    expect(shown()).toEqual(['#1 failure'])
  })

  test('says nothing more of the one that left', async () => {
    await readPull(one)
    await readPull(two)
    await close(two)
    const before = conclusions()
    const review = (await allReviews()).find(({ prNumber }) => prNumber === 2) as Review
    await completeCheckRun({ owner: 'acme', repo: 'shop', prNumber: 2 }, review, { stopped: '' })
    expect(conclusions()).toEqual(before)
  })
})

describe('GitHub is asked nothing', () => {
  test('when a pull request that shares its commit with nobody is closed', async () => {
    await readPull(one)
    const before = github.calls.length
    await close(one)
    expect(github.calls.slice(before)).toEqual([])
  })

  test('when something happens to one that left the others long ago', async () => {
    await readPull(one)
    await readPull(two)
    await close(two)
    const before = github.calls.length
    await receivePullRequest(eventOf(change(two, { title: 'Money' }), 'edited'), 'none')
    await allQuiet()
    expect(github.calls.slice(before)).toEqual([])
  })
})
