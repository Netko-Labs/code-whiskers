import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type Review, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { eq } from 'drizzle-orm'
import { loopReadiness } from '../src/review'
import { CHECK_NAME } from '../src/review/constants'
import { partialSummary } from '../src/review/coverage'
import type { ReviewCoverage } from '../src/review/render'
import { respond, signInAnswer } from './support/signed-in-github'

const HEAD = 'a'.repeat(40)
const CODE = 'c'.repeat(40)
const PR = { owner: 'acme-labs', repo: 'checkout', prNumber: 418 }
const MODEL = 'openai/gpt-6-luna'

type Run = { name: string; status?: string; conclusion?: string | null }
type Commit = {
  runs?: Run[]
  /** On the code that was reviewed before. */
  runsBefore?: Run[]
  statuses?: { context: string; state: string }[]
  /** GitHub's own word over every status; "pending" when there is none at all. */
  combined?: string
  mergeableState?: string
  statusCode?: number
  pull?: { state?: string; draft?: boolean; merged?: boolean; head?: { sha: string } }
}

let commit: Commit = {}
const github = spyOn(globalThis, 'fetch')

function answer(url: URL): Response {
  const signIn = signInAnswer(url)
  if (signIn) return signIn
  const { runs = [], statuses = [], combined, mergeableState = 'clean', statusCode } = commit
  if (url.pathname.endsWith('/check-runs')) {
    const seen = { [HEAD]: runs, [CODE]: commit.runsBefore }[url.pathname.split('/').at(-2) ?? '']
    const all = (seen ?? []).map((run) => ({ status: 'completed', conclusion: 'success', ...run }))
    return respond(url, { total_count: all.length, check_runs: all })
  }
  if (url.pathname.endsWith('/status')) {
    if (statusCode) return respond(url, { message: 'refused' }, statusCode)
    return respond(url, { state: combined ?? 'pending', total_count: statuses.length, statuses })
  }
  return respond(url, {
    state: 'open',
    draft: false,
    mergeable_state: mergeableState,
    head: { sha: HEAD },
    base: { ref: 'main' },
    ...commit.pull,
  })
}

const ready = async (patch: Commit) => {
  commit = patch
  return await loopReadiness(PR)
}

beforeEach(async () => {
  github.mockImplementation((async (input: Request | URL | string) =>
    answer(new URL(input instanceof Request ? input.url : input))) as typeof fetch)
  await emptyTestDatabase(db)
  await db.insert(reviewTable).values({
    owner: PR.owner,
    repo: PR.repo,
    prNumber: PR.prNumber,
    headSha: HEAD,
    status: 'completed',
    loopVerdict: 'mergeable',
    round: 1,
    model: MODEL,
    createdAt: new Date(Date.now() - 3_600_000),
  })
})
afterAll(() => github.mockRestore())

describe('loopReadiness', () => {
  test('a red commit status stops a merge even when every check run is green', async () => {
    const lint = { context: 'ci/lint', state: 'success' }
    expect(
      await ready({
        runs: [{ name: 'build' }],
        statuses: [lint, { context: 'ci/legacy', state: 'failure' }],
        combined: 'failure',
      }),
    ).toMatchObject({ isReady: false, ci: 'failing', failingChecks: ['ci/legacy'] })
    expect(
      await ready({ statuses: [{ context: 'ci/old', state: 'error' }], combined: 'failure' }),
    ).toMatchObject({ isReady: false, failingChecks: ['ci/old'] })
  })

  test('a check run still going is waited for, by name', async () => {
    const going = { name: 'e2e', status: 'in_progress', conclusion: null }
    const statuses = [{ context: 'ci/legacy', state: 'success' }]
    expect(
      await ready({ runs: [{ name: 'build' }, going], statuses, combined: 'success' }),
    ).toMatchObject({ isReady: false, ci: 'pending', pendingChecks: ['e2e'] })
  })

  test('a commit status still running is waited for, by name', async () => {
    expect(
      await ready({
        runs: [{ name: 'build' }, { name: 'e2e', status: 'in_progress', conclusion: null }],
        statuses: [{ context: 'deploy/preview', state: 'pending' }],
        combined: 'pending',
      }),
    ).toMatchObject({ isReady: false, ci: 'pending', pendingChecks: ['e2e', 'deploy/preview'] })
  })

  test('green statuses are CI too, and no status at all is not a pending one', async () => {
    const green = { statuses: [{ context: 'ci/legacy', state: 'success' }], combined: 'success' }
    expect(await ready(green)).toMatchObject({ isReady: true, ci: 'green' })
    expect(await ready({ runs: [{ name: 'build' }] })).toMatchObject({ isReady: true, ci: 'green' })
    const none = await ready({})
    expect(none).toMatchObject({ isReady: true, ci: 'none', canReadStatuses: true })
    // One that stands alone is described as it always was.
    expect(none).not.toHaveProperty('stack')
  })

  test('a commit without any CI is given a minute for it to begin', async () => {
    await db.update(reviewTable).set({ createdAt: new Date() })
    expect(await ready({})).toMatchObject({ isReady: false, isCurrentHead: true, ci: 'pending' })
    expect(await ready({ runs: [{ name: 'build' }] })).toMatchObject({ isReady: true, ci: 'green' })
  })

  describe('a push on which little or nothing ran', () => {
    const bot = { name: 'license/cla' }
    const failed = { name: 'e2e', conclusion: 'failure' }
    const red = { isReady: false, ci: 'failing', failingChecks: ['e2e on ccccccc'] }
    const round = {
      ...PR,
      status: 'completed',
      loopVerdict: 'mergeable',
      model: MODEL,
      round: 1,
    } as const
    const passOn = async (row: Partial<Review>) => {
      await db.update(reviewTable).set(row).where(eq(reviewTable.headSha, HEAD))
    }
    const soon = [
      ['of docs alone', { diffScope: 'docs', model: null }],
      ['that only rebased the change', { diffScope: 'delta', model: null }],
      ['that rebased it, with one file read again', { diffScope: 'delta', deltaFrom: CODE }],
    ] as const
    beforeEach(async () => {
      await db.insert(reviewTable).values({ ...round, headSha: CODE, createdAt: new Date(0) })
    })

    test('has what failed or still runs on the code before it counted', async () => {
      expect(await ready({ runsBefore: [failed] })).toMatchObject(red)
      const going = { name: 'e2e', status: 'in_progress', conclusion: null }
      expect(await ready({ runsBefore: [going] })).toMatchObject({
        isReady: false,
        ci: 'pending',
        pendingChecks: ['e2e on ccccccc'],
      })
      const between = { ...round, headSha: 'd'.repeat(40), createdAt: new Date(1) }
      await db.insert(reviewTable).values(between)
      expect(await ready({ runsBefore: [failed] })).toMatchObject(red)
    })

    test('is not held once that passed, or where nothing ever ran', async () => {
      const clear = { isReady: true, ci: 'none' }
      expect(await ready({ runsBefore: [{ name: 'e2e' }] })).toMatchObject(clear)
      expect(await ready({})).toMatchObject(clear)
    })

    test.each(soon)('%s needs more than a quick check of its own', async (_, row) => {
      const own = { runs: [bot], runsBefore: [bot, failed] }
      expect(await ready(own)).toMatchObject({ isReady: true, ci: 'green' })
      await passOn(row)
      expect(await ready(own)).toMatchObject(red)
      expect(await ready({ ...own, runs: [{ name: 'e2e' }] })).toMatchObject({ isReady: true })
      // Read whole since, because somebody asked.
      await db.insert(reviewTable).values({ ...round, headSha: HEAD, diffScope: 'full' })
      expect(await ready(own)).toMatchObject(red)
    })

    test.each(soon)('%s is not cleared by the first check that ends', async (_, row) => {
      await passOn({ ...row, createdAt: new Date() })
      expect(await ready({ runs: [bot] })).toMatchObject({ isReady: false, ci: 'pending' })
    })

    test('says what its verdict rests on, when that is an earlier review', async () => {
      const summary = 'The same change as in ccccccc, so it was not read again.'
      await passOn({ diffScope: 'delta', deltaFrom: CODE, summary })
      expect(await ready({})).toMatchObject({ round: 1, restsOn: summary })
      await passOn({ round: 2 })
      expect(await ready({})).not.toHaveProperty('restsOn')
    })
  })

  test('what the statuses past the first hundred say still counts', async () => {
    const statuses = [{ context: 'ci/1', state: 'success' }]
    expect(await ready({ statuses, combined: 'failure' })).toMatchObject({ ci: 'failing' })
    expect(await ready({ statuses, combined: 'pending' })).toMatchObject({ ci: 'pending' })
  })

  test('statuses the App may not read are reported, and the check runs decide', async () => {
    expect(await ready({ runs: [{ name: 'build' }], statusCode: 403 })).toMatchObject({
      isReady: true,
      ci: 'green',
      canReadStatuses: false,
    })
  })

  test('GitHub calling the commit unstable over a status we may not read is not green', async () => {
    const unstable = { statusCode: 403, mergeableState: 'unstable' }
    expect(await ready({ ...unstable, runs: [{ name: 'build' }] })).toMatchObject({
      isReady: false,
      ci: 'unknown',
    })
    const own = { name: CHECK_NAME, status: 'in_progress', conclusion: null }
    expect(await ready({ ...unstable, runs: [{ name: 'build' }, own] })).toMatchObject({
      isReady: true,
      ci: 'green',
    })
  })

  test('only a check run that passed is green; our own check is not CI', async () => {
    expect(await ready({ runs: [{ name: 'build', conclusion: 'stale' }] })).toMatchObject({
      isReady: false,
      ci: 'failing',
    })
    expect(
      await ready({ runs: [{ name: 'docs', conclusion: 'skipped' }, { name: CHECK_NAME }] }),
    ).toMatchObject({ isReady: true, ci: 'green' })
    expect(await ready({ runs: [{ name: CHECK_NAME, conclusion: 'failure' }] })).toMatchObject({
      ci: 'none',
    })
  })

  test('what the review could not read comes along, for whoever says why nothing is merged', async () => {
    expect(await ready({})).toMatchObject({ incomplete: null })
    const coverage: ReviewCoverage = {
      reviewed: 1,
      total: 2,
      unread: [{ file: 'src/tax.ts', reason: 'failed' }],
    }
    await db.update(reviewTable).set({
      loopVerdict: 'needs_changes',
      summary: partialSummary('Rounds taxes.', coverage),
      unreadFiles: ['src/tax.ts'],
    })
    expect(await ready({})).toMatchObject({
      isReady: false,
      incomplete: { skipped: 1, total: 2, reason: 'no_answer', files: ['src/tax.ts'] },
    })
  })

  test('a push is not ready on the review of the commit before, heard of or not', async () => {
    const sha = 'c'.repeat(40)
    const old = { head: sha, reviewedHead: HEAD, verdict: 'mergeable' } as const
    const unread = { ...old, isReady: false, isCurrentHead: false }
    expect(await ready({ pull: { head: { sha } } })).toMatchObject(unread)
    await db.insert(reviewTable).values({ ...PR, headSha: sha, status: 'pending' })
    expect(await ready({ pull: { head: { sha } } })).toMatchObject(unread)
  })

  test('a push back to a reviewed commit merges on its review until another was finished', async () => {
    const between = { ...PR, headSha: 'b'.repeat(40), createdAt: new Date(Date.now() + 60_000) }
    await db.insert(reviewTable).values({ ...between, status: 'superseded' })
    const own = { reviewedHead: HEAD, verdict: 'mergeable', round: 1 } as const
    expect(await ready({})).toMatchObject({ ...own, isReady: true, isCurrentHead: true })
    await db
      .update(reviewTable)
      .set({ status: 'completed' })
      .where(eq(reviewTable.status, 'superseded'))
    expect(await ready({})).toMatchObject({ ...own, isReady: false, isCurrentHead: false })
  })

  test('a pull request that is merged is told from one that was closed, and from a draft', async () => {
    const shut = { isReady: false, isOpen: false }
    expect(await ready({ pull: { state: 'closed', merged: true } })).toMatchObject({
      ...shut,
      pullState: 'merged',
    })
    expect(await ready({ pull: { state: 'closed', draft: true } })).toMatchObject({
      ...shut,
      pullState: 'closed',
    })
    expect(await ready({ pull: { draft: true } })).toMatchObject({ ...shut, pullState: 'draft' })
    expect(await ready({})).toMatchObject({ isReady: true, isOpen: true, pullState: 'open' })
  })

  test('nothing can be said before the first finished review', async () => {
    await db.update(reviewTable).set({ status: 'running', loopVerdict: null })
    expect(await ready({})).toBeNull()
  })

  test('GitHub failing is said as such, neither ready nor a missing permission', async () => {
    expect(await ready({ runs: [{ name: 'build' }], statusCode: 422 })).toEqual({
      error: 'GitHub did not say whether it can be merged (refused)',
    })
  })
})
