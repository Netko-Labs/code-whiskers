import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { pullRequestTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { getHotspotFindings, getPullRequestReviews } from '../src/queries'
import { answerMergeQueue, applyDecision, mergeBriefOf } from '../src/review'
import { CART_DIFF, CART_LINES, cartChange, nameOf, SKIPS } from './support/cart'
import { keepDismissals } from './support/console'
import { contract } from './support/contract'
import { runTyped } from './support/mention'
import { list } from './support/pull-list'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { resolveAs, sayOn, threadOn } from './support/threads'

const [WRONG] = CART_LINES
const REWORDED = { ...SKIPS, title: 'First item is dropped from totals' }

let pull: PullRequest
let reviewId: string

/** Answered, opened again and raised in other words: only the answer still has its first title. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  keepDismissals(pull)
  await reviewPush(pull)
  const { owner, repo, prNumber: number } = REF
  const thread = threadOn(pull, 11)
  resolveAs('ana', thread)
  await applyDecision(REF)
  resolveAs(null, thread)

  pull.head = 'aaaaaaa2'
  pull.delta = cartChange(11, WRONG, `${WRONG} // the header`)
  pull.diff = CART_DIFF.replace(WRONG, `${WRONG} // the header`)
  pull.raises = () => [REWORDED]
  reviewId = (await reviewPush(pull)).review.id
  await db
    .insert(pullRequestTable)
    .values({ owner, repo, number, state: 'open', headSha: pull.head })

  const body = '@code-whiskers ignore: by design'
  sayOn(thread, { by: 'ana', association: 'OWNER', body, at: new Date().toISOString() })
  await runTyped(REF, thread)
  expect(pull.dismissed).toEqual([nameOf(SKIPS)])
  expect(await applyDecision(REF)).toMatchObject({ contract: { verdict: 'mergeable' } })
})
afterEach(() => mock.restore())

test('an agent, the brief and the list hear that it is dismissed', async () => {
  expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  const { open, waived, markdown } = (await mergeBriefOf(REF)) ?? {}
  expect(open).toEqual([])
  expect(waived).toMatchObject([
    { title: REWORDED.title, dismissal: 'ignored on GitHub by @ana: by design' },
  ])
  expect(markdown).toMatch(/First item is dropped from totals.+ \(ignored by `@ana`\)/)
  const { pullRequests } = await list()
  expect(pullRequests).toMatchObject([{ open: { high: 0 }, raised: 1 }])
})

test('its page, by the name the console has it under', async () => {
  const { findings = [], answered = [] } = (await getPullRequestReviews(reviewId)) ?? {}
  expect(findings.map(({ title }) => title)).toEqual([REWORDED.title])
  for (const { dismissedAs } of [...findings, ...answered]) {
    expect(dismissedAs).toEqual([nameOf(SKIPS)])
  }
  expect(answered).toHaveLength(1)
  pull.dismissed = []
  const page = await getPullRequestReviews(reviewId)
  expect(page?.findings).toMatchObject([{ dismissedAs: [] }])
})

test('the codebase map', async () => {
  const { pullRequests } = await getHotspotFindings({ repository: 'acme/shop', directory: 'src' })
  expect(pullRequests).toMatchObject([{ findings: [{ title: REWORDED.title, isOpen: false }] }])
})

test('the merge queue', async () => {
  const branch = `refs/heads/gh-readonly-queue/main/pr-${REF.prNumber}-${'0'.repeat(40)}`
  expect(
    await answerMergeQueue({
      action: 'checks_requested',
      merge_group: { head_sha: 'e'.repeat(40), head_ref: branch },
      repository: { id: 900, full_name: 'acme/shop' },
    }),
  ).toBe('success')
})
