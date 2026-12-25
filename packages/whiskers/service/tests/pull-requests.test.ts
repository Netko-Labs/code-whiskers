import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable, pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { type PullRequestFacts, recordPullRequest } from '../src/mutations'
import { getPullRequestReviews, getReview, getReviews } from '../src/queries'
import * as realtime from '../src/realtime/announce'
import { at, list, numbers, pull, review } from './support/pull-list'

beforeEach(() => emptyTestDatabase(db))

describe('getPullRequests', () => {
  test('is one entry per pull request, with its newest review and its newest verdict', async () => {
    await db.insert(pullRequestTable).values([pull(1), pull(2)])
    const settled = await review(1, { createdAt: at(1), verdict: 'approve' })
    const latest = await review(1, { createdAt: at(2), status: 'running', headSha: 'head-0' })
    await db.insert(findingTable).values(
      (['high', 'high', 'low'] as const).map((severity) => ({
        reviewId: settled,
        file: 'src/a.ts',
        severity,
        category: 'bug' as const,
        title: 'Money as floats',
        body: '',
      })),
    )

    const [busy, quiet] = (await list()).pullRequests
    expect(quiet).toMatchObject({ number: 2, latest: null, settled: null, pushes: 0 })
    expect(busy).toMatchObject({
      number: 1,
      pushes: 2,
      latest: { id: latest, status: 'running', findingCount: 0 },
      settled: {
        id: settled,
        verdict: 'approve',
        findingCount: 3,
        findingsBySeverity: { critical: 0, high: 2, medium: 0, low: 1 },
        pullRequest: { state: 'open', isDraft: false, closedAt: null, mergedAt: null },
      },
    })
  })

  test('shows a reader the newest review in a status it knows, and every other reader the newest', async () => {
    await db.insert(pullRequestTable).values(pull(1))
    const failed = await review(1, { createdAt: at(1), status: 'failed' })
    const replaced = await review(1, { createdAt: at(2), status: 'superseded' })
    const latestFor = async (query?: Record<string, string>) =>
      (await list(query)).pullRequests[0]?.latest?.id
    expect(await latestFor({ status: 'running,failed,postponed' })).toBe(failed)
    expect(await latestFor()).toBe(replaced)
  })

  test('counts every state of the repository, whichever one is listed', async () => {
    await db
      .insert(pullRequestTable)
      .values([
        pull(1),
        pull(2, { state: 'merged' }),
        pull(3, { state: 'merged' }),
        pull(4, { state: 'closed' }),
        pull(5, { repo: 'api' }),
      ])
    const counts = { open: 1, merged: 2, closed: 1 }
    const repository = 'Acme/Shop'
    expect(await list({ repository })).toMatchObject({ total: 1, counts })
    expect(await list({ repository, state: 'merged' })).toMatchObject({ total: 2, counts })
    expect(numbers(await list({ repository, state: 'all' }))).toEqual([4, 3, 2, 1])
    expect(numbers(await list())).toEqual([5, 1])
  })

  test('narrows to an organization, whichever way its name is written', async () => {
    await db
      .insert(pullRequestTable)
      .values([pull(1), pull(2, { repo: 'api' }), pull(3, { owner: 'globex' })])
    const mine = await list({ owner: 'ACME' })
    expect([numbers(mine), mine.counts.open]).toEqual([[2, 1], 2])
    expect(numbers(await list({ owner: 'globex', repository: 'acme/api' }))).toEqual([2])
  })

  test('gives the ones that are named, wherever they stand in the list', async () => {
    await db
      .insert(pullRequestTable)
      .values([
        ...Array.from({ length: 60 }, (_, index) => pull(index + 10)),
        pull(1),
        pull(2, { repo: 'API' }),
        pull(3, { state: 'merged' }),
        pull(4),
      ])
    const refs = 'acme/shop#1,Acme/api#2,acme/shop#3,acme/shop#999'
    const named = await list({ refs })
    expect(numbers(named)).toEqual([2, 1])
    expect(named).toMatchObject({ total: 2, counts: { open: 2, merged: 1, closed: 0 } })
    expect(numbers(await list({ refs, state: 'all' }))).toEqual([3, 2, 1])
  })

  test('pages through all of them, also those that changed in the same moment', async () => {
    await db
      .insert(pullRequestTable)
      .values([1, 2, 3, 4, 5].map((number) => pull(number, { updatedAt: at(0) })))
    const seen: number[] = []
    let cursor = ''
    do {
      const page = await list({ limit: '2', cursor })
      seen.push(...numbers(page))
      cursor = page.nextCursor ?? ''
      // What moves up meanwhile is not this page's business.
      if (seen.length === 2) await db.insert(pullRequestTable).values(pull(6))
    } while (cursor)
    expect(seen.toSorted()).toEqual([1, 2, 3, 4, 5])
  })

  test('says how many of a pull request reviews there are when it lists only the last ones', async () => {
    const ids: string[] = []
    for (let push = 0; push < 103; push += 1) ids.push(await review(1, { createdAt: at(push) }))
    const reviews = await getPullRequestReviews(ids[0] ?? '')
    expect(reviews?.pushes.map(({ id }) => id)).toEqual(ids.toReversed().slice(0, 100))
    expect(reviews?.total).toBe(103)
  })
})

describe('getReviews', () => {
  test('says where the pull request of each review stands', async () => {
    await db
      .insert(pullRequestTable)
      .values(pull(1, { state: 'merged', closedAt: at(9), mergedAt: at(9) }))
    await review(1)
    await review(2)
    const reviews = await getReviews()
    expect(reviews.find(({ prNumber }) => prNumber === 1)?.pullRequest).toEqual({
      state: 'merged',
      isDraft: false,
      closedAt: at(9),
      mergedAt: at(9),
    })
    expect(reviews.find(({ prNumber }) => prNumber === 2)?.pullRequest).toBeNull()
  })
})

describe('getReview', () => {
  test('knows no review by an id that is none', async () => {
    expect(await getReview('not-a-uuid')).toBeUndefined()
  })
})

describe('recordPullRequest', () => {
  const facts = (patch: Partial<PullRequestFacts> = {}): PullRequestFacts => ({
    owner: 'acme-labs',
    repo: 'storefront',
    number: 1,
    repositoryId: 900,
    installationId: 7,
    title: 'Count money in cents',
    author: 'ana',
    state: 'open',
    isDraft: false,
    baseRef: 'main',
    headRef: 'cents',
    headSha: 'head-1',
    stackNumber: null,
    stackPosition: null,
    openedAt: at(0),
    closedAt: null,
    mergedAt: null,
    updatedAt: at(1),
    ...patch,
  })

  test('gives a repository that was renamed one history, also where both names have a row', async () => {
    const known = { repositoryId: 900 }
    await db
      .insert(pullRequestTable)
      .values([pull(1, known), pull(2, known), pull(1, { repo: 'api', repositoryId: 901 })])
    await review(1, known)
    await review(1, { repo: 'api', repositoryId: 901 })
    await db.insert(pullRequestTable).values(pull(1, { owner: 'acme-labs', repo: 'storefront' }))

    await recordPullRequest(facts())
    const { pullRequests } = await list({ state: 'all' })
    const names = pullRequests.map(({ owner, repo, number }) => `${owner}/${repo}#${number}`)
    expect(names.toSorted()).toEqual([
      'acme-labs/storefront#1',
      'acme-labs/storefront#2',
      'acme/api#1',
    ])
    expect(pullRequests.find(({ repo, number }) => repo === 'storefront' && number === 1)).toEqual(
      expect.objectContaining({ pushes: 1, title: 'Count money in cents' }),
    )
  })

  test('keeps the new name of a repository when a webhook from before the rename comes late', async () => {
    await recordPullRequest(facts({ repo: 'shop' }))
    await recordPullRequest(facts({ updatedAt: at(9) }))
    await recordPullRequest(facts({ repo: 'shop', number: 2, updatedAt: at(3) }))
    const { pullRequests } = await list({ state: 'all' })
    const names = pullRequests.map(({ repo, number }) => `${repo}#${number}`)
    expect(names).toEqual(['storefront#1', 'storefront#2'])
  })

  test('gives reviews from before ids were kept their id, by name', async () => {
    const id = await review(1)
    await recordPullRequest(facts({ owner: 'acme', repo: 'shop' }))
    const [row] = (await getReviews()).filter((item) => item.id === id)
    expect(row).toMatchObject({ repositoryId: 900, installationId: 7 })
  })

  test('has open consoles ask again after another stack, or another place in it', async () => {
    const announce = spyOn(realtime, 'announce').mockImplementation(() => {})
    const heard = async (minute: number, stackNumber: number, stackPosition: number) => {
      await recordPullRequest(facts({ updatedAt: at(minute), stackNumber, stackPosition }))
      return announce.mock.calls.length
    }
    expect(await heard(1, 119, 3)).toBe(1)
    expect(await heard(2, 119, 3)).toBe(1)
    expect(await heard(3, 119, 2)).toBe(2)
    expect(await heard(4, 120, 2)).toBe(3)
    announce.mockRestore()
  })

  test('keeps the installation when the source does not name one', async () => {
    await recordPullRequest(facts())
    const known = await recordPullRequest(facts({ installationId: null, updatedAt: at(2) }))
    expect(known.pull.installationId).toBe(7)
  })
})
