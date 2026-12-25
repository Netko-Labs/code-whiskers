import { beforeEach, describe, expect, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import type { PrRef } from '../src/review'
import { requestAnotherReview } from '../src/review/status/request'
import { readLoop } from '../src/review/status/status'
import type { LoopSource, NewestPush } from '../src/review/status/types'
import { insertReview } from './support/reviews'

const NOW = new Date('2026-12-23T12:00:00Z')
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)
const OLD = 'a'.repeat(40)
const NEW = 'b'.repeat(40)
const PR: PrRef = { owner: 'Acme-Labs', repo: 'Checkout', prNumber: 41 }

const asked: PrRef[] = []
const source = (push: NewestPush | null = null, isWatched = true): LoopSource => ({
  pushOf: async (ref) => {
    asked.push(ref)
    return push
  },
  isWatched: async () => isWatched,
})

const addReview = (row: Partial<typeof reviewTable.$inferInsert>) =>
  insertReview({ ...PR, headSha: NEW, createdAt: minutesAgo(2), ...row })
const addPull = (row: Partial<typeof pullRequestTable.$inferInsert> = {}) =>
  db.insert(pullRequestTable).values({
    owner: PR.owner,
    repo: PR.repo,
    number: PR.prNumber,
    headSha: NEW,
    syncedAt: minutesAgo(1),
    ...row,
  })
const read = async (from = source(), sha?: string, ref = PR) =>
  (await readLoop(ref, from, sha)).status

beforeEach(async () => {
  asked.length = 0
  await emptyTestDatabase(db)
})

describe('the state of the newest push', () => {
  test('each kind of attempt reads as what it is, with its times', async () => {
    await addPull()
    await addReview({ status: 'pending' })
    expect(await read()).toMatchObject({ state: 'queued', head: NEW, startedAt: minutesAgo(2) })
    await addReview({ status: 'running', createdAt: minutesAgo(1) })
    expect(await read()).toMatchObject({ state: 'running', startedAt: minutesAgo(1) })
  })

  test('a review dropped while its push stayed the newest was not replaced by another', async () => {
    const summary = 'Reviews were paused before this push was reviewed.'
    await addReview({ status: 'superseded', summary, completedAt: NOW })
    expect(await read()).toMatchObject({ state: 'superseded', error: null, endedAt: NOW })
    await addPull()
    expect(await read(source(null, false))).toMatchObject({ state: 'paused', error: null })
    // Watched again: nothing brings that review back by itself, so the agent has to ask.
    expect(await read()).toMatchObject({ state: 'failed', error: summary, endedAt: NOW })
  })

  test('a failed attempt says why, and what the round before it had said still stands', async () => {
    await addPull()
    const reviewed = await addReview({
      headSha: OLD,
      status: 'completed',
      loopVerdict: 'needs_changes',
      round: 2,
      createdAt: minutesAgo(60),
    })
    const finding = { reviewId: reviewed.id, file: 'a.ts', category: 'bug', title: 'x', body: '' }
    await db.insert(findingTable).values([
      { ...finding, severity: 'high' },
      { ...finding, severity: 'low' },
    ])
    await addReview({ status: 'failed', summary: 'the model did not answer', completedAt: NOW })
    expect(await read()).toEqual({
      pr: 'Acme-Labs/Checkout#41',
      state: 'failed',
      head: NEW,
      startedAt: minutesAgo(2),
      endedAt: NOW,
      error: 'the model did not answer',
      reviewedHead: OLD,
      verdict: 'needs_changes',
      round: 2,
      blockers: 1,
      suggestions: 1,
      incomplete: null,
      openLayersBelow: 0,
      remarks: [],
    })
  })

  test('a layer names how many open ones a merge of it takes along, of its own stack', async () => {
    const layer = (
      number: number,
      stackPosition: number,
      patch: Parameters<typeof addPull>[0] = {},
    ) => addPull({ number, stackNumber: 119, stackPosition, ...patch })
    await layer(37, 1, { state: 'merged' })
    await layer(38, 2)
    await layer(39, 3)
    await layer(PR.prNumber, 4)
    await layer(42, 5)
    await layer(43, 1, { stackNumber: 120 })
    await layer(44, 1, { repo: 'api' })
    expect(await read()).toMatchObject({ openLayersBelow: 2 })
  })

  test('a push nothing was done for: none while watched, paused while not', async () => {
    await addPull()
    await addReview({ headSha: OLD, status: 'completed', loopVerdict: 'mergeable', round: 1 })
    expect(await read()).toMatchObject({ state: 'none', head: NEW, reviewedHead: OLD })
    expect(await read(source(null, false))).toMatchObject({ state: 'paused', startedAt: null })
  })

  test('a push back to a reviewed commit stands on its review, if nothing was reviewed since', async () => {
    const completedAt = minutesAgo(58)
    const reviewed = { status: 'completed' as const, loopVerdict: 'mergeable' as const, round: 1 }
    await addReview({ ...reviewed, headSha: OLD, createdAt: minutesAgo(60), completedAt })
    await addReview({ status: 'superseded', createdAt: minutesAgo(30) })
    await addPull({ headSha: OLD })
    const back = { state: 'completed', reviewedHead: OLD, verdict: 'mergeable', round: 1 }
    expect(await read()).toMatchObject({ ...back, head: OLD, endedAt: completedAt })
    await db.delete(pullRequestTable)
    expect(await read(source(), OLD.slice(0, 7).toUpperCase())).toMatchObject(back)
  })

  test.each([
    ['another commit was reviewed since', { status: 'completed', loopVerdict: 'blocked' }],
    ['its own last review broke', { status: 'failed', headSha: OLD }],
  ] as const)('a push back to a reviewed commit waits for a new one when %s', async (_, since) => {
    await addReview({ headSha: OLD, status: 'completed', createdAt: minutesAgo(60) })
    await addReview({ ...since, createdAt: minutesAgo(50) })
    await addReview({ status: 'superseded', createdAt: minutesAgo(30) })
    await addPull({ headSha: OLD })
    expect(await read()).toMatchObject({ state: 'none', head: OLD, error: null, startedAt: null })
  })

  test('a closed pull request keeps its last verdict', async () => {
    await addPull({ state: 'merged' })
    await addReview({ status: 'completed', loopVerdict: 'mergeable', round: 3 })
    expect(await read()).toMatchObject({ state: 'closed', verdict: 'mergeable', reviewedHead: NEW })
  })

  test('no review is called failed for its age or its silence: the queue starts it again', async () => {
    await addPull()
    const silent = { createdAt: minutesAgo(50), heartbeatAt: minutesAgo(49) }
    await addReview({ ...silent, status: 'running' })
    expect(await read()).toMatchObject({ state: 'running', error: null })
    await db.update(reviewTable).set({ status: 'pending' })
    expect(await read()).toMatchObject({ state: 'queued', error: null })
  })
})

describe('who says which push is the newest', () => {
  test('owner and repository match in any case, and come back as GitHub spells them', async () => {
    await addPull()
    await addReview({ status: 'completed', loopVerdict: 'mergeable', round: 1 })
    const status = await read(source(), undefined, { ...PR, owner: 'acme-labs', repo: 'CHECKOUT' })
    expect(status).toMatchObject({
      pr: 'Acme-Labs/Checkout#41',
      state: 'completed',
      verdict: 'mergeable',
    })
  })

  test('a synced row answers alone; a row made from old reviews is only a guess', async () => {
    await addPull()
    await read()
    expect(asked).toEqual([])
    await db.update(pullRequestTable).set({ syncedAt: null, state: 'open' })
    expect((await read(source({ sha: NEW, isOpen: false }))).state).toBe('closed')
    expect(asked).toEqual([PR])
  })

  test('a commit the webhooks have not mentioned makes it ask GitHub', async () => {
    await addPull({ headSha: OLD })
    await addReview({ headSha: OLD, status: 'completed', loopVerdict: 'needs_changes', round: 1 })
    const github = source({ sha: NEW, isOpen: true })
    expect(await read(github, OLD.slice(0, 7))).toMatchObject({ state: 'completed', head: OLD })
    expect(asked).toEqual([])
    expect(await read(github, NEW.slice(0, 7))).toMatchObject({ state: 'none', head: NEW })
  })

  test('a review of another commit that began since the last webhook makes it ask too', async () => {
    await addPull({ headSha: OLD, syncedAt: minutesAgo(3) })
    await addReview({ status: 'running', createdAt: minutesAgo(2) })
    const github = source({ sha: NEW, isOpen: true })
    expect(await read(github)).toMatchObject({ state: 'running', head: NEW })
  })

  test('GitHub silent and no row: the newest review is the best word there is', async () => {
    expect(await read()).toMatchObject({ state: 'none', head: null, reviewedHead: null })
    await addReview({ status: 'running' })
    expect(await read()).toMatchObject({ state: 'running', head: NEW })
  })

  test('GitHub silent about the commit the caller pushed: no older one is called the newest', async () => {
    await addReview({ headSha: OLD, status: 'completed', loopVerdict: 'needs_changes', round: 1 })
    const unknown = { state: 'none', head: null, startedAt: null, reviewedHead: OLD }
    expect(await read(source(), NEW)).toMatchObject(unknown)
    await addPull({ headSha: OLD })
    expect(await read(source(), NEW)).toMatchObject(unknown)
    await db.update(pullRequestTable).set({ state: 'closed' })
    expect((await read(source(), NEW)).state).toBe('closed')
  })
})

describe('asking for another review', () => {
  const started: PrRef[] = []
  const start = async (ref: PrRef) => {
    started.push(ref)
    return { state: 'started' as const, message: 'Reviewing bbbbbbb.' }
  }
  const lowerCased = { ...PR, owner: 'acme-labs' }

  beforeEach(async () => {
    started.length = 0
    await addPull()
  })

  test('works after a failure, under the name GitHub uses', async () => {
    for (const minutes of [9, 6, 3]) {
      await addReview({ status: 'superseded', createdAt: minutesAgo(minutes) })
    }
    await addReview({ status: 'failed', summary: 'timed out' })
    expect(await requestAnotherReview(lowerCased, start, source())).toEqual({
      state: 'started',
      message: 'Reviewing bbbbbbb.',
    })
    expect(started).toEqual([PR])
  })

  test('works for a dropped review, not for one a newer push replaced', async () => {
    await addReview({ status: 'superseded', summary: 'Reviews were paused.' })
    const newer = source({ sha: 'c'.repeat(40), isOpen: true })
    await db.update(pullRequestTable).set({ syncedAt: null })
    expect(await requestAnotherReview(PR, start, newer)).toHaveProperty('error')
    expect(started).toEqual([])
    await db.update(pullRequestTable).set({ syncedAt: NOW })
    expect(await requestAnotherReview(PR, start, source())).toHaveProperty('state', 'started')
  })

  test.each(['pending', 'running', 'completed'] as const)(
    'is refused while the newest push is %s',
    async (status) => {
      await addReview({ status, createdAt: new Date() })
      const answer = await requestAnotherReview(PR, start, source())
      expect(answer).toHaveProperty('error')
      expect(started).toEqual([])
    },
  )

  test('ends after three failures on one push, and starts over with the next one', async () => {
    for (const minutes of [9, 6, 3]) {
      await addReview({ status: 'failed', summary: 'rejected key', createdAt: minutesAgo(minutes) })
    }
    expect(await requestAnotherReview(PR, start, source())).toEqual({
      error: expect.stringContaining('rejected key'),
    })
    await db.update(pullRequestTable).set({ headSha: 'c'.repeat(40) })
    await addReview({ headSha: 'c'.repeat(40), status: 'failed', createdAt: NOW })
    expect(await requestAnotherReview(PR, start, source())).toHaveProperty('state', 'started')
  })
})
