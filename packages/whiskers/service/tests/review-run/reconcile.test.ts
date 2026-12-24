import { describe, expect, spyOn, test } from 'bun:test'
import { type PullRequest, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import * as access from '../../src/github-access'
import { receivePullRequest } from '../../src/review'
import {
  RECONCILE_BACKOFF_MS,
  RECONCILE_BATCH,
  SILENT_AFTER_MS,
} from '../../src/review/run/constants'
import { reconcilePullRequests } from '../../src/review/run/reconcile'
import {
  allDone,
  allPulls,
  allReviews,
  change,
  eventOf,
  finishedCheckOf,
  github,
  model,
  openPull,
  refuse,
  sha,
  statuses,
  useFakeWorld,
} from './support'

useFakeWorld()

/** A row as migration 0013 made it from old reviews: thought to be open, never confirmed. */
const believe = (number: number, patch: Partial<PullRequest> = {}) =>
  db.insert(pullRequestTable).values({
    owner: 'acme',
    repo: 'shop',
    number,
    state: 'open',
    headSha: sha('a'),
    updatedAt: new Date(Date.now() - number * 60_000),
    ...patch,
  })

const asked = () => github.calls.filter((call) => /^GET .*\/pulls\/\d+$/.test(call))

describe('a pull request GitHub was never asked about', () => {
  test('gets its real state, and its waiting review leaves the queue when it is closed', async () => {
    openPull({ number: 1 })
    openPull({ number: 2, state: 'closed', isMerged: true })
    openPull({ number: 3, state: 'closed' })
    for (const number of [1, 2, 3, 4]) await believe(number)
    await db.insert(reviewTable).values({
      owner: 'acme',
      repo: 'shop',
      prNumber: 2,
      headSha: sha('a'),
      status: 'pending',
    })
    await reconcilePullRequests()
    // The fourth is gone from GitHub, or the App may no longer see it.
    expect((await allPulls()).map(({ state }) => state)).toEqual([
      'open',
      'merged',
      'closed',
      'closed',
    ])
    expect(await statuses()).toEqual(['a:superseded'])
    expect(await finishedCheckOf(sha('a'))).toMatchObject({ conclusion: 'cancelled' })
  })

  test('is not reviewed for it, though nobody ever looked at its newest push', async () => {
    for (let number = 1; number <= 20; number += 1) {
      openPull({ number, head: sha('b') })
      await believe(number)
    }
    await reconcilePullRequests()
    await allDone()
    expect(new Set((await allPulls()).map(({ headSha }) => headSha))).toEqual(new Set([sha('b')]))
    expect(await allReviews()).toEqual([])
    expect(model.prompts).toEqual([])
    expect(github.checks).toEqual([])
  })

  test('takes its turn: a few at a time, and a refusal makes room for the rest', async () => {
    const count = RECONCILE_BATCH + 3
    for (let number = 1; number <= count; number += 1) {
      openPull({ number })
      await believe(number)
    }
    refuse(/\/pulls\/1$/, 403)
    await reconcilePullRequests()
    expect(asked()).toHaveLength(RECONCILE_BATCH)
    await reconcilePullRequests()
    expect(asked()).toHaveLength(count)
    // All known now but the refused one, and that one is not knocked at every few minutes.
    await reconcilePullRequests()
    expect(asked()).toHaveLength(count)
  })

  test('that moved to another repository name takes its reviews along', async () => {
    openPull({ owner: 'acme-labs', repo: 'storefront' })
    await believe(1)
    await db.insert(reviewTable).values({
      owner: 'acme',
      repo: 'shop',
      prNumber: 1,
      headSha: sha('a'),
      status: 'completed',
    })
    await reconcilePullRequests()
    const moved = { owner: 'acme-labs', repo: 'storefront', repositoryId: 900 }
    expect(await allPulls()).toMatchObject([moved])
    expect(await allReviews()).toMatchObject([moved])
  })
})

describe('a pull request only the release before this one heard of', () => {
  const reviewed = (prNumber: number, headSha: string) =>
    ({ owner: 'acme', repo: 'shop', prNumber, headSha, status: 'completed' }) as const

  test('has a row and its real state at the next pass', async () => {
    openPull({ number: 1 })
    openPull({ number: 2, state: 'closed', isMerged: true })
    await db
      .insert(reviewTable)
      .values([reviewed(1, sha('0')), reviewed(1, sha('a')), reviewed(2, sha('a'))])
    await reconcilePullRequests()
    expect(await allPulls()).toMatchObject([
      { number: 1, state: 'open', headSha: sha('a') },
      { number: 2, state: 'merged' },
    ])
    expect(await statuses()).toEqual(['0:completed', 'a:completed', 'a:completed'])
  })

  test('is not read again because a webhook is the first to name its base branch', async () => {
    const pull = openPull()
    await believe(1)
    await db.insert(reviewTable).values(reviewed(1, sha('a')))
    await receivePullRequest(eventOf(pull, 'labeled'), 'none')
    await allDone()
    expect(await allPulls()).toMatchObject([{ baseRef: 'main' }])
    expect(await statuses()).toEqual(['a:completed'])
  })
})

describe('a new base branch whose webhook got lost', () => {
  const syncedAt = new Date(Date.now() - 2 * SILENT_AFTER_MS)

  test('has the pull request read again, because its verdict is about another diff', async () => {
    const { updatedAt } = openPull({ base: 'release' })
    await believe(1, { baseRef: 'main', updatedAt, syncedAt })
    await db.insert(reviewTable).values({
      owner: 'acme',
      repo: 'shop',
      prNumber: 1,
      headSha: sha('a'),
      status: 'completed',
    })
    await reconcilePullRequests()
    await allDone()
    expect(await allReviews()).toMatchObject([
      { status: 'completed' },
      { status: 'completed', headSha: sha('a'), diffScope: 'full' },
    ])
  })

  test('starts nothing where there is no verdict to replace', async () => {
    const { updatedAt } = openPull({ base: 'release' })
    await believe(1, { baseRef: 'main', updatedAt, syncedAt })
    await reconcilePullRequests()
    expect(await allPulls()).toMatchObject([{ baseRef: 'release' }])
    expect(await allReviews()).toEqual([])
  })
})

describe('a pull request out of our sight', () => {
  test('is taken for closed, until the App is back in its repository', async () => {
    const { updatedAt } = openPull()
    await believe(1, { updatedAt, syncedAt: new Date(Date.now() - 2 * SILENT_AFTER_MS) })
    refuse(/\/pulls\/1$/, 404, 1)
    await reconcilePullRequests()
    expect(await allPulls()).toMatchObject([{ state: 'closed' }])

    await reconcilePullRequests()
    expect(asked()).toHaveLength(1)
    await reconcilePullRequests(Date.now() + RECONCILE_BACKOFF_MS)
    expect(await allPulls()).toMatchObject([{ state: 'open' }])
  })

  test('stays open when GitHub refuses for another reason, and its review keeps its place', async () => {
    const { updatedAt } = openPull()
    await believe(1, { updatedAt, syncedAt: new Date(Date.now() - 2 * SILENT_AFTER_MS) })
    const waiting = { prNumber: 1, headSha: sha('a'), status: 'pending' } as const
    await db.insert(reviewTable).values({ owner: 'acme', repo: 'shop', ...waiting })
    refuse(/\/pulls\/1$/, 403, 1)
    await reconcilePullRequests()
    expect(asked()).toHaveLength(1)
    expect(await allPulls()).toMatchObject([{ state: 'open' }])
    expect(await statuses()).toEqual(['a:pending'])
  })

  test('stays open while the worker has no credentials: GitHub then denies it exists', async () => {
    await believe(1)
    const credentials = spyOn(access, 'hasGithubApp').mockReturnValue(false)
    await reconcilePullRequests().finally(() => credentials.mockRestore())
    expect(asked()).toEqual([])
    expect(await allPulls()).toMatchObject([{ state: 'open' }])
  })

  test('is asked about after those that are open', async () => {
    for (let number = 1; number <= RECONCILE_BATCH; number += 1) {
      await believe(number, { state: 'closed' })
    }
    const { number, updatedAt } = openPull({ number: 99 })
    await believe(number, { updatedAt, syncedAt: new Date(Date.now() - 2 * SILENT_AFTER_MS) })
    await reconcilePullRequests()
    expect(asked()).toHaveLength(RECONCILE_BATCH)
    expect(asked()).toContain('GET /repos/acme/shop/pulls/99')
  })
})

describe('an open pull request', () => {
  test('is asked about again only after a day of silence', async () => {
    const quiet = openPull({ number: 1 })
    const recent = openPull({ number: 2 })
    const dayAgo = Date.now() - SILENT_AFTER_MS
    const { updatedAt } = quiet
    await believe(1, { updatedAt, syncedAt: new Date(dayAgo - 60_000) })
    await believe(2, { updatedAt, syncedAt: new Date(dayAgo + 60_000) })
    for (const pull of [quiet, recent]) change(pull, { state: 'closed' })
    await reconcilePullRequests()
    expect(asked()).toEqual(['GET /repos/acme/shop/pulls/1'])
    expect((await allPulls()).map(({ state }) => state)).toEqual(['closed', 'open'])

    // Nor about one that GitHub says is closed: opened again, it speaks up.
    await db.update(pullRequestTable).set({ state: 'closed', syncedAt: new Date(dayAgo - 60_000) })
    await reconcilePullRequests()
    expect(asked()).toHaveLength(1)
  })
})
