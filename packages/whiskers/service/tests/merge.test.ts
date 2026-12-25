import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { mergePullRequest } from '../src/review'
import { respond, signInAnswer } from './support/signed-in-github'
import { threadsPage } from './support/threads'

const HEAD = 'a'.repeat(40)
const MERGED_AS = 'c'.repeat(40)
const REPO = '/repos/acme-labs/checkout'
const PULL = { owner: 'acme-labs', repo: 'checkout', prNumber: 418 }
const ORDER = { pr: PULL, isAuto: false, head: HEAD }
const REFUSAL = 'Pull Request is not mergeable'
const QUEUE_REFUSAL = 'Changes must be made through the merge queue'
/** Octokit leaves three seconds between two merges. */
const TWO_MERGES_MS = 20_000

/** Whether GitHub took the merge although it answers with a refusal. */
let isTaken = false
let isMerged = false
let refusal = REFUSAL
let rules: { type: string }[] = []
let merges = 0
/** Whether GitHub breaks at the merge, and answers nothing from then on. */
let isBreaking = false
let isDown = false

function answer(url: URL, method: string): Response {
  const signIn = signInAnswer(url)
  if (signIn) return signIn
  if (method === 'PUT') isDown = isBreaking
  if (isDown) return new Response('<!DOCTYPE html>', { status: 502 })
  if (method === 'PUT') {
    isMerged = isTaken
    merges += 1
    // GitHub says 405, which Octokit repeats for fourteen seconds before it passes it on.
    return respond(url, { message: refusal }, 422)
  }
  if (url.pathname === '/graphql') return respond(url, { data: threadsPage([]) })
  if (url.pathname.endsWith('/check-runs')) return respond(url, { check_runs: [] })
  if (url.pathname === REPO) return respond(url, { allow_squash_merge: true })
  if (url.pathname === `${REPO}/pulls/418`) {
    return respond(url, {
      state: isMerged ? 'closed' : 'open',
      merged: isMerged,
      merge_commit_sha: MERGED_AS,
      mergeable: true,
      mergeable_state: 'clean',
      head: { sha: HEAD },
      base: { ref: 'main', repo: { full_name: 'acme-labs/checkout' } },
    })
  }
  if (url.pathname === `${REPO}/rules/branches/main`) return respond(url, rules)
  return respond(url, url.pathname === `${REPO}/branches/main` ? {} : [])
}

const github = spyOn(globalThis, 'fetch')
const REVIEW = { ...PULL, headSha: HEAD }

beforeEach(async () => {
  await emptyTestDatabase(db)
  await db.insert(reviewTable).values({
    ...REVIEW,
    status: 'completed',
    loopVerdict: 'mergeable',
    round: 1,
    createdAt: new Date(Date.now() - 60_000),
  })
  isTaken = false
  isMerged = false
  refusal = REFUSAL
  rules = []
  merges = 0
  isBreaking = false
  isDown = false
  github.mockImplementation((async (input: Request | URL | string, init?: RequestInit) =>
    answer(
      new URL(input instanceof Request ? input.url : input),
      init?.method ?? 'GET',
    )) as typeof fetch)
})
afterAll(() => github.mockRestore())

describe('mergePullRequest', () => {
  test("a refusal is passed on in GitHub's words", async () => {
    expect(await mergePullRequest({ ...ORDER, method: 'squash' })).toEqual({
      error: `GitHub refused the merge: ${REFUSAL}`,
    })
  })

  test('a base that only takes what a merge queue brings: says so, and what to do instead', async () => {
    const instead = { error: expect.stringMatching(/merge queue brings; .*`gh pr merge <number>`/) }
    rules = [{ type: 'deletion' }, { type: 'merge_queue' }]
    // Without a method too: the queue has one of its own.
    expect(await mergePullRequest(ORDER)).toEqual(instead)
    expect(merges).toBe(0)
    // The older branch protection only says so when it refuses.
    rules = []
    refusal = QUEUE_REFUSAL
    expect(await mergePullRequest({ ...ORDER, method: 'squash' })).toEqual(instead)
    expect(merges).toBe(1)
  })

  test(
    'a merge whose answer got lost is not called refused',
    async () => {
      isTaken = true
      expect(await mergePullRequest({ ...ORDER, method: 'squash' })).toEqual({
        merged: true,
        method: 'squash',
        sha: MERGED_AS,
      })
    },
    TWO_MERGES_MS,
  )

  test('a GitHub that broke over the merge has refused nothing: nobody knows', async () => {
    isBreaking = true
    const merging = mergePullRequest({ ...ORDER, method: 'squash' })
    expect(await merging.catch((error: unknown) => error)).toMatchObject({ status: 502 })
  })

  test('a verdict that ended since the caller asked merges nothing', async () => {
    isTaken = true
    const refusal = {
      error: 'the verdict on this commit no longer stands; ask whether it is ready again',
    }
    const summary = 'Partial review — 1 of 2 sections could not be reviewed.'
    await db.update(reviewTable).set({ loopVerdict: 'needs_human', summary })
    expect(await mergePullRequest({ ...ORDER, method: 'squash' })).toEqual(refusal)
    await db.update(reviewTable).set({ loopVerdict: 'mergeable', summary: null })
    const later = new Date(Date.now() + 60_000)
    await db.insert(reviewTable).values({ ...REVIEW, status: 'failed', createdAt: later })
    expect(await mergePullRequest({ ...ORDER, method: 'squash' })).toEqual(refusal)
    expect(isMerged).toBe(false)
  })

  test('a push that came since the caller asked is not merged, cleared or not', async () => {
    isTaken = true
    const asked = { ...ORDER, method: 'squash', head: 'b'.repeat(40) } as const
    expect(await mergePullRequest(asked)).toEqual({
      error: 'a newer commit was pushed after the review; wait for its review',
    })
    expect(isMerged).toBe(false)
  })

  test('a base branch our verdict knows nothing of is not merged into, nor left to GitHub', async () => {
    isTaken = true
    await db.insert(pullRequestTable).values({
      owner: 'acme-labs',
      repo: 'checkout',
      number: 418,
      baseRef: 'feature',
    })
    for (const isAuto of [true, false]) {
      expect(await mergePullRequest({ ...ORDER, method: 'squash', isAuto })).toEqual({
        error: 'the base branch is main now, and its review has not begun; call again in a minute',
      })
    }
    expect(isMerged).toBe(false)
  })

  test('nor is one that is known by now, while the verdict is still about another', async () => {
    isTaken = true
    const pull = { owner: 'acme-labs', repo: 'checkout' }
    await db.insert(pullRequestTable).values({ ...pull, number: 418, baseRef: 'main' })
    await db.insert(reviewTable).values({
      ...pull,
      prNumber: 418,
      headSha: HEAD,
      baseRef: 'feature',
      status: 'completed',
      loopVerdict: 'mergeable',
    })
    const order = { ...ORDER, method: 'squash', isAuto: true } as const
    expect(await mergePullRequest(order)).toEqual({
      error: expect.stringContaining('its review has not begun'),
    })
  })
})
