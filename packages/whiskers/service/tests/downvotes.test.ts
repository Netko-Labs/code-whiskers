import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { getPullRequestContract, getReview } from '../src/queries'
import { applyDecision } from '../src/review'
import * as client from '../src/review/github/client'
import * as studio from '../src/shared/studio/studio-client'
import { CART, CART_DIFF, CART_LINES, nameOf, ROUNDS, SKIPS } from './support/cart'
import { eventually } from './support/eventually'
import { holdCall, refuseCalls } from './support/github'
import { fakeMentionModel } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf, threadsPage } from './support/threads'

let pull: PullRequest
let reviewId: string

/** Two blockers, and a console that keeps what it is told. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  reviewId = (await reviewPush(pull)).review.id
  const record = studio.postToStudio as ReturnType<typeof mock>
  record.mockImplementation(async (path: string, body: { file: string; title: string }) => {
    if (path === 'findings/dismiss') pull.dismissed.push(`${body.file}:${body.title}`)
    return true
  })
})
afterEach(() => mock.restore())

const threadOn = (line: number) => {
  const node = pull.threads.find((thread) => thread.line === line)
  if (!node) throw new Error(`no thread on line ${line}`)
  return node
}
const downvote = (line: number) =>
  threadOn(line).root.nodes[0]?.reactions.nodes.push({
    createdAt: '2026-12-20T09:30:00Z',
    user: { login: 'ana' },
  })
const saidOn = (line: number) =>
  threadOn(line)
    .latest.nodes.slice(1)
    .map(({ body }) => body)
const conclusions = () => pull.checks.map(({ conclusion }) => conclusion)
const blockers = async () => {
  const contract = await getPullRequestContract(REF.owner, REF.repo, REF.prNumber)
  return contract?.blockers.map(({ title }) => title)
}

test('several 👎 at once count in one go, and the console can bring back any of them', async () => {
  downvote(11)
  downvote(12)
  await scan()
  expect(pull.dismissed).toEqual([nameOf(SKIPS), nameOf(ROUNDS)])
  const stored = await getReview(reviewId)
  expect(stored?.review.verdict).toBe('approve')
  expect(stored?.findings.map(({ title }) => title)).toEqual([SKIPS.title, ROUNDS.title])
  expect(conclusions()).toEqual(['success'])
  expect(pull.threads.every(({ isResolved }) => isResolved)).toBe(true)
  expect([...saidOn(11), ...saidOn(12)]).toEqual([])

  pull.dismissed = [nameOf(SKIPS)]
  await applyDecision(REF)
  expect(await blockers()).toEqual([ROUNDS.title])
})

test('a 👎 counts even when GitHub says nothing about the next one', async () => {
  downvote(11)
  downvote(12)
  let asked = 0
  await refuseCalls((route) => {
    if (!route.endsWith('/reactions')) return false
    asked += 1
    return asked === 2
  }, 502)
  await scan()
  expect(pull.dismissed).toEqual([nameOf(SKIPS)])
  expect(conclusions()).toEqual(['success'])
  await scan()
  expect(pull.dismissed).toEqual([nameOf(SKIPS), nameOf(ROUNDS)])
})

test('a 👎 whose conversation GitHub will not close is answered with what is left', async () => {
  downvote(11)
  await refuseCalls((route) => route.includes('resolveReviewThread('), 403)
  await scan()
  expect(await blockers()).toEqual([ROUNDS.title])
  expect(saidOn(11)).toEqual([
    expect.stringContaining('Dismissed — not raised again on `acme/shop`. 1 blocker still open.'),
  ])
})

test('a 👎 stays without a word when something else is counted before its conversation is closed', async () => {
  downvote(11)
  const closing = await holdCall((call) => call.includes('{ resolveReviewThread'))
  const scanned = scan()
  await eventually(() => expect(closing.isOnItsWay()).toBe(true))
  await applyDecision(REF)
  closing.release()
  await scanned
  expect(threadOn(11).isResolved).toBe(true)
  expect(saidOn(11)).toEqual([])
})

test('a 👎 does not wait for a fix asked for in the same minute', async () => {
  pull.files[CART] = `${'\n'.repeat(10)}  ${CART_LINES[0]}\n  ${CART_LINES[1]}\n`
  const openWhileFixing: (string[] | undefined)[] = []
  fakeMentionModel(async () => {
    openWhileFixing.push(await blockers())
    return '{"explanation":"Sums all.","suggestion":"total()"}'
  })
  const on = commentIdOf(threadOn(11).root.nodes[0]?.url ?? '')
  pull.reacted.push({ on, content: 'rocket', by: 'ana' })
  downvote(12)
  await scan()
  expect(openWhileFixing).toEqual([[SKIPS.title]])
})

test('a 👎 counts a scan later when GitHub did not say who gave it at first', async () => {
  const before = threadsPage(structuredClone(pull.threads))
  downvote(11)
  const octokit = await client.octokitFor(REF.owner, REF.repo)
  spyOn(octokit, 'graphql').mockResolvedValueOnce(before)
  await scan()
  expect(pull.dismissed).toEqual([])
  await scan()
  expect(pull.dismissed).toEqual([nameOf(SKIPS)])
  expect(await blockers()).toEqual([ROUNDS.title])
})

test.each([
  ['', true],
  [', which GitHub keeps open', false],
])('a 👎 the console cannot record holds on this conversation%s', async (_, isClosed) => {
  const record = studio.postToStudio as ReturnType<typeof mock>
  record.mockImplementation(async () => false)
  if (!isClosed) await refuseCalls((route) => route.includes('resolveReviewThread('), 403)
  downvote(11)
  await scan()
  expect(await blockers()).toEqual([ROUNDS.title])
  await applyDecision(REF)
  await scan()
  expect(await blockers()).toEqual([ROUNDS.title])
  expect(threadOn(11).isResolved).toBe(isClosed)
  expect(saidOn(11)).toEqual([expect.stringContaining('ask again with `@code-whiskers ignore`')])
})
