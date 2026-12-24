import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { findingTable, type LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract } from '../src/queries'
import { scanPullRequest } from '../src/reactions/scan'
import { createThreadWatch } from '../src/reactions/threads'
import { ReviewProviderError } from '../src/review'
import { retryCheckRuns } from '../src/review/check-run'
import { allDone, endReviews, statuses } from './review-run/support'
import { CART_DIFF, cartFinding, nameOf, SKIPS } from './support/cart'
import { deliver } from './support/deliver'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.delta = CART_DIFF
})
afterEach(async () => {
  await endReviews()
  // The process outlives this file, and would offer GitHub what it refused here in the next one.
  await retryCheckRuns()
  mock.restore()
})

const breaks = () => {
  throw new ReviewProviderError('no such model', { kind: 'permanent' })
}

async function pushed(head: string, ...findings: LlmFinding[]) {
  await pushedWhen(head, () => findings)
}

async function pushedWhen(head: string, raises: PullRequest['raises']) {
  pull.head = head
  pull.raises = raises
  await deliver(pull)
  await allDone()
}
/** The first scan of a worker that has just started. */
const scanAfterRestart = () => scanPullRequest(REF, createThreadWatch())
const onGithub = () =>
  structuredClone([pull.checks, pull.reviews, pull.comments, pull.threads] as const)
const verdict = async () =>
  (await getPullRequestContract(REF.owner, REF.repo, REF.prNumber))?.verdict

describe('the first look of a worker that has just started', () => {
  test('counts a dismissal its predecessor never heard of, also without a conversation', async () => {
    await pushed('aaaaaaa1', SKIPS)
    // GitHub had refused the comment, so the finding is in the review's own text.
    pull.threads.length = 0
    await db.update(findingTable).set({ threadUrl: null })
    pull.dismissed = [nameOf(SKIPS)]
    await scanAfterRestart()
    expect(await verdict()).toBe('mergeable')
    expect(pull.checks.at(-1)).toMatchObject({ status: 'completed', conclusion: 'success' })
  })

  test('finishes the check of a clean pull request, which GitHub had not taken', async () => {
    const recover = await refuseCalls((route) => /^(POST|PATCH) .*check-runs/.test(route), 502)
    await pushed('aaaaaaa1')
    expect(await statuses()).toEqual(['a:completed'])
    recover()
    expect(pull.checks).toEqual([])
    await scanAfterRestart()
    expect(pull.checks).toMatchObject([{ status: 'completed', conclusion: 'success' }])
  })

  test.each([
    ['any check', /^(POST|PATCH) .*check-runs/],
    ['the end of it', /^PATCH .*check-runs/],
  ])('says how a review broke when GitHub had not taken %s', async (_, refused) => {
    const recover = await refuseCalls((route) => refused.test(route), 502)
    await pushedWhen('aaaaaaa1', breaks)
    expect(await statuses()).toEqual(['a:failed'])
    recover()
    await scanAfterRestart()
    expect(pull.checks).toMatchObject([{ status: 'completed', conclusion: 'action_required' }])
    const told = onGithub()
    await scanAfterRestart()
    expect(onGithub()).toEqual(told)
  })

  test('says nothing of a pull request that has closed since', async () => {
    const recover = await refuseCalls((route) => /check-runs/.test(route), 502)
    await pushedWhen('aaaaaaa1', breaks)
    recover()
    pull.state = 'closed'
    await deliver(pull, 'closed', 'none')
    await scanAfterRestart()
    expect(pull.checks).toEqual([])
  })

  test.each([
    ['broke', 'failed', 'action_required', { isWatched: true }],
    ['was dropped by a pause', 'superseded', 'cancelled', { isWatched: false }],
  ])(
    'takes back a green check whose commit was to be read again, when that %s',
    async (_, status, conclusion, settings) => {
      await pushed('aaaaaaa1')
      const recover = await refuseCalls((route) => /check-runs/.test(route), 502)
      pull.raises = breaks
      pull.settings = settings
      await deliver(pull, 'edited', 'whole_diff')
      await allDone()
      expect(await statuses()).toEqual(['a:completed', `a:${status}`])
      recover()
      expect(pull.checks.at(-1)).toMatchObject({ conclusion: 'success' })
      await scanAfterRestart()
      expect(pull.checks.at(-1)).toMatchObject({ conclusion })
    },
  )

  test.each([
    ['clean', []],
    ['blocked', [SKIPS, cartFinding(1, { severity: 'low', title: 'Name it better' })]],
  ])(
    'says nothing about a %s one nobody has touched, nor after a docs-only push',
    async (_, found) => {
      await pushed('aaaaaaa1', ...found)
      const reviewed = onGithub()
      await scanAfterRestart()
      expect(onGithub()).toEqual(reviewed)

      pull.settings = { isDocsOnlySkipped: true }
      pull.changedSince = ['README.md']
      await pushed('bbbbbbb2')
      const passed = onGithub()
      expect(pull.checks.at(-1)?.output.title).toStartWith('Docs only')
      await scanAfterRestart()
      expect(onGithub()).toEqual(passed)
    },
  )

  test('and every other one leaves the conversations of a closed pull request alone', async () => {
    await pushed('aaaaaaa1', SKIPS)
    const watch = createThreadWatch()
    await scanPullRequest(REF, watch)
    pull.state = 'closed'
    await deliver(pull, 'closed', 'none')
    const asked = pull.github.calls.length
    await scanPullRequest(REF, watch)
    await scanAfterRestart()
    // The list of comments, twice: people still react to findings after a merge.
    expect(pull.github.calls.length).toBe(asked + 2)
  })

  test('is the only one while there is no conversation to watch', async () => {
    await pushed('aaaaaaa1')
    const watch = createThreadWatch()
    await scanPullRequest(REF, watch)
    const asked = pull.github.calls.length
    await scanPullRequest(REF, watch)
    // The list of comments, which says whether there is one.
    expect(pull.github.calls.length).toBe(asked + 1)
  })
})
