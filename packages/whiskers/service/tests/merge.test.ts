import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { mergePullRequest } from '../src/review'
import { respond, signInAnswer } from './support/signed-in-github'

const HEAD = 'a'.repeat(40)
const MERGED_AS = 'c'.repeat(40)
const REPO = '/repos/acme-labs/checkout'
const ORDER = { pr: 'acme-labs/checkout#418', isAuto: false, head: HEAD }
const REFUSAL = 'Pull Request is not mergeable'
/** Octokit leaves three seconds between two merges. */
const TWO_MERGES_MS = 20_000

/** Whether GitHub took the merge although it answers with a refusal. */
let isTaken = false
let isMerged = false

function answer(url: URL, method: string): Response {
  const signIn = signInAnswer(url)
  if (signIn) return signIn
  if (method === 'PUT') {
    isMerged = isTaken
    // GitHub says 405, which Octokit repeats for fourteen seconds before it passes it on.
    return respond(url, { message: REFUSAL }, 422)
  }
  if (url.pathname === REPO) return respond(url, { allow_squash_merge: true })
  if (url.pathname === `${REPO}/pulls/418`) {
    return respond(url, {
      state: isMerged ? 'closed' : 'open',
      merged: isMerged,
      merge_commit_sha: MERGED_AS,
      mergeable: true,
      mergeable_state: 'clean',
      head: { sha: HEAD },
      base: { ref: 'main' },
    })
  }
  return respond(url, url.pathname === `${REPO}/branches/main` ? {} : [])
}

const github = spyOn(globalThis, 'fetch')
beforeEach(async () => {
  await emptyTestDatabase(db)
  isTaken = false
  isMerged = false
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
})
