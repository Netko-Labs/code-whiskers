import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type PullRequest, pullRequestTable, type Review } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestReviews } from '../src/queries'
import { at, dismissInConsole, finding, list, numbers, pull, review } from './support/pull-list'

beforeEach(() => emptyTestDatabase(db))
afterEach(() => mock.restore())

const add = (...pulls: ReturnType<typeof pull>[]) => db.insert(pullRequestTable).values(pulls)

describe('what an open pull request waits for', () => {
  const standsAt = async (reviews: Partial<Review>[], patch: Partial<PullRequest> = {}) => {
    await add(pull(1, patch))
    for (const [index, row] of reviews.entries()) await review(1, { createdAt: at(index), ...row })
    return (await list()).pullRequests[0]?.band
  }

  test.each([
    ['needs_you', { loopVerdict: 'needs_human' }],
    ['needs_you', { loopVerdict: 'blocked' }],
    ['needs_you', { status: 'failed' }],
    ['in_loop', { loopVerdict: 'needs_changes' }],
    ['in_loop', { status: 'pending' }],
    ['in_loop', { status: 'running' }],
    ['ready', { loopVerdict: 'mergeable' }],
    ['unread', { status: 'superseded' }],
  ] as const)('%s after %o', async (band, row) => {
    expect(await standsAt([row])).toBe(band)
  })

  test.each([
    ['ready', 'approve'],
    ['in_loop', 'request_changes'],
    ['in_loop', 'comment'],
  ] as const)('%s after a review from before the loop that said %s', async (band, verdict) => {
    expect(await standsAt([{ loopVerdict: null, verdict }])).toBe(band)
  })

  test('nothing has read it without a review, nor when the last one was of an earlier push', async () => {
    expect(await standsAt([])).toBe('unread')
    await emptyTestDatabase(db)
    expect(await standsAt([{ headSha: 'before', loopVerdict: 'mergeable' }])).toBe('unread')
  })

  test('a push being read is in the loop, whatever the last verdict was', async () => {
    const verdict = { headSha: 'before', loopVerdict: 'needs_human' as const }
    expect(await standsAt([verdict, { status: 'running' }])).toBe('in_loop')
  })

  test('a push back to an approved commit is approved, though the push between was dropped', async () => {
    const between = { headSha: 'between', status: 'superseded' as const }
    expect(await standsAt([{ loopVerdict: 'mergeable' }, between])).toBe('ready')
  })

  test('a verdict on a later push speaks against the one before it', async () => {
    const later = { headSha: 'between', loopVerdict: 'needs_changes' as const }
    expect(await standsAt([{ loopVerdict: 'mergeable' }, later])).toBe('unread')
  })

  test.each([
    ['unread', 'main', 'release'],
    ['ready', 'main', 'main'],
    ['ready', null, 'release'],
    ['ready', 'main', null],
  ] as const)('%s with a review against %s that now goes into %s', async (band, read, now) => {
    const approved = { loopVerdict: 'mergeable' as const, baseRef: read }
    expect(await standsAt([approved], { baseRef: now })).toBe(band)
  })

  test('a draft with nothing left to fix is not up for merging yet', async () => {
    expect(await standsAt([{ loopVerdict: 'mergeable' }], { isDraft: true })).toBe('in_loop')
  })

  test('without a known head the last review speaks for it', async () => {
    expect(await standsAt([{ loopVerdict: 'mergeable' }], { headSha: null })).toBe('ready')
  })

  test('and one that is merged or closed waits for nothing', async () => {
    await add(pull(1, { state: 'merged' }))
    await review(1, { loopVerdict: 'blocked' })
    const answer = await list({ state: 'merged' })
    expect(answer).toMatchObject({ bands: null, pullRequests: [{ band: null }] })
  })
})

describe('the page of one pull request', () => {
  test('is told the same as the list, and the newest push nobody read', async () => {
    await add(pull(1, { title: 'Count money in cents', headSha: 'pushed-since' }))
    const before = await review(1, { loopVerdict: 'mergeable' })
    expect((await getPullRequestReviews(before))?.pull).toMatchObject({
      title: 'Count money in cents',
      headSha: 'pushed-since',
      band: 'unread',
    })
  })

  test('has no pull request beside reviews older than the table', async () => {
    const reviews = await getPullRequestReviews(await review(1))
    expect(reviews).toMatchObject({ pull: null, total: 1 })
  })
})

describe('the open ones', () => {
  beforeEach(async () => {
    await add(...[1, 2, 3, 4, 5, 6].map((number) => pull(number)))
    await review(1, { loopVerdict: 'blocked' })
    await review(2, { loopVerdict: 'mergeable' })
    await review(3, { loopVerdict: 'needs_changes' })
    await review(4, { loopVerdict: 'needs_human' })
    await review(5, { status: 'running' })
  })

  test('come by what they wait for, and each band by its last activity', async () => {
    const answer = await list()
    expect(numbers(answer)).toEqual([4, 1, 5, 3, 2, 6])
    expect(answer.bands).toEqual({ needs_you: 2, in_loop: 2, ready: 1, unread: 1 })
    expect(numbers(await list({ state: 'all' }))).toEqual([6, 5, 4, 3, 2, 1])
  })

  test.each([1, 2, 3, 4])('keep that order over pages of %d', async (limit) => {
    const seen: number[] = []
    let cursor = ''
    do {
      const page = await list({ limit: String(limit), cursor })
      expect(page.bands).toEqual({ needs_you: 2, in_loop: 2, ready: 1, unread: 1 })
      seen.push(...numbers(page))
      cursor = page.nextCursor ?? ''
    } while (cursor)
    expect(seen).toEqual([4, 1, 5, 3, 2, 6])
  })
})

describe('a search', () => {
  beforeEach(async () => {
    await add(
      pull(1, { title: 'Count money in cents', author: 'Ana', headRef: 'cents' }),
      pull(2, { title: '100% of the tax', author: 'bo', headRef: 'fix/tax_table' }),
      pull(3, { title: 'Ship labels', author: 'ana', state: 'merged' }),
      pull(41, { repo: 'api', title: null, author: null }),
    )
    await review(1, { loopVerdict: 'mergeable' })
  })

  test.each([
    ['MONEY', [1]],
    ['ana', [1]],
    ['tax_table', [2]],
    ['0%', [2]],
    ['taxxtable', []],
    ['#41', [41]],
    ['acme/shop#', [1, 2]],
  ])('for "%s" looks at titles, people, branches and names', async (q, found) => {
    expect(numbers(await list({ q }))).toEqual(found)
  })

  test('tells how many there are in every state, and in every band', async () => {
    const answer = await list({ author: 'ANA' })
    expect(numbers(answer)).toEqual([1])
    expect(answer).toMatchObject({
      total: 1,
      counts: { open: 1, merged: 1, closed: 0 },
      bands: { needs_you: 0, in_loop: 0, ready: 1, unread: 0 },
    })
  })
})

describe('the rounds of a pull request', () => {
  test('are the last five that were read, oldest first', async () => {
    await add(pull(1), pull(2))
    const ids: string[] = []
    for (let round = 1; round <= 6; round += 1) {
      ids.push(await review(1, { round, createdAt: at(round), loopVerdict: 'needs_changes' }))
    }
    await review(1, { round: 6, createdAt: at(7), diffScope: 'docs', loopVerdict: 'mergeable' })
    const again = await review(1, { round: 6, createdAt: at(8), loopVerdict: 'needs_human' })
    await review(1, { round: 7, createdAt: at(9), status: 'failed' })

    const [other, looped] = (await list()).pullRequests.toSorted((a, b) => b.number - a.number)
    expect(other?.rounds).toEqual([])
    expect(looped?.rounds).toEqual([
      { reviewId: ids[1] ?? '', round: 2, verdict: 'needs_changes' },
      { reviewId: ids[2] ?? '', round: 3, verdict: 'needs_changes' },
      { reviewId: ids[3] ?? '', round: 4, verdict: 'needs_changes' },
      { reviewId: ids[4] ?? '', round: 5, verdict: 'needs_changes' },
      { reviewId: again, round: 6, verdict: 'needs_human' },
    ])
  })

  test('are counted where the reviews are older than their numbers', async () => {
    await add(pull(1))
    await review(1, { createdAt: at(1), verdict: 'request_changes' })
    await review(1, { createdAt: at(2), verdict: 'approve' })
    expect((await list()).pullRequests[0]?.rounds).toMatchObject([
      { round: 1, verdict: 'needs_changes' },
      { round: 2, verdict: 'mergeable' },
    ])
  })
})

describe('what is left to fix', () => {
  test('is what the newest verdict lists, without what the console dismissed', async () => {
    await add(pull(1), pull(2))
    const first = await review(1, { round: 1, createdAt: at(1) })
    await finding(first, { title: 'Money as floats', fingerprint: 'f1' })
    await finding(first, { title: 'Rounded twice', fingerprint: 'f2' })
    const second = await review(1, { round: 2, createdAt: at(2) })
    await finding(second, { title: 'Totals are kept in floats', fingerprint: 'f1' })
    await finding(second, { title: 'Tax is not shown', severity: 'low', fingerprint: 'f3' })
    await finding(second, { title: 'Any cart can be read', severity: 'critical' })
    await review(1, { status: 'running', createdAt: at(3) })

    const openOf = async (number: number) =>
      (await list()).pullRequests.find((row) => row.number === number)?.open
    expect(await openOf(1)).toEqual({ critical: 1, high: 1, medium: 0, low: 1 })
    expect(await openOf(2)).toEqual({ critical: 0, high: 0, medium: 0, low: 0 })

    // Dismissed under the title it had in the first round.
    dismissInConsole('acme/shop', 'src/total.ts:Money as floats')
    expect(await openOf(1)).toEqual({ critical: 1, high: 0, medium: 0, low: 1 })
  })

  test('comes with how much there was over all rounds, each blocker once', async () => {
    await add(pull(1), pull(2))
    const first = await review(1, { round: 1, createdAt: at(1) })
    await finding(first, { title: 'Money as floats', fingerprint: 'f1' })
    await finding(first, { title: 'Rounded twice', fingerprint: 'f2' })
    await finding(first, { title: 'From before ids', fingerprint: null })
    const second = await review(1, { round: 2, createdAt: at(2) })
    await finding(second, { title: 'Totals are kept in floats', fingerprint: 'f1' })
    await finding(second, { title: 'Tax is not shown', severity: 'low', fingerprint: 'f3' })
    await finding(second, { title: 'Any cart can be read', severity: 'critical' })
    await finding(await review(2, { createdAt: at(1) }), { fingerprint: 'f4' })
    await review(2, { createdAt: at(2), loopVerdict: 'mergeable' })

    dismissInConsole('acme/shop', 'src/total.ts:Money as floats')
    const rows = (await list()).pullRequests.toSorted((a, b) => a.number - b.number)
    expect(rows.map(({ raised }) => raised)).toEqual([3, 1])
    expect(rows.map(({ open }) => open.critical + open.high)).toEqual([1, 0])
  })

  test('is asked of studio once for a repository, however many of its rows are listed', async () => {
    await add(pull(1), pull(2), pull(3))
    for (const number of [1, 2, 3]) await finding(await review(number))
    const asked = dismissInConsole('acme/shop')
    await list()
    expect(asked).toHaveBeenCalledTimes(1)
  })
})
