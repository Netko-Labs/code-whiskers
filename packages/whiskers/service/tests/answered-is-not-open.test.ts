import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { type LlmFinding, pullRequestTable, reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { evaluateRule } from '../src/alerts'
import { getHotspotFindings, getHotspots, getLastReviews, getReviews } from '../src/queries'
import { applyDecision, mergeBriefOf } from '../src/review'
import { rule } from './support/alerts'
import { CART_DIFF, CART_LINES, cartChange, cartFinding, ROUNDS, SKIPS } from './support/cart'
import { contract } from './support/contract'
import { list } from './support/pull-list'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { storedReview } from './support/reviews'
import { resolveAs } from './support/threads'

const MINUTE = 60_000
const [WRONG] = CART_LINES
const NAMES_SLICE = cartFinding(0, { severity: 'low', title: 'Name the slice' })
const NAMES_RATE = cartFinding(1, { severity: 'low', title: 'Say where the rate is from' })
const ANSWERED = [SKIPS, NAMES_SLICE]
const LEFT = [ROUNDS, NAMES_RATE]
const OPEN = { critical: 0, high: 1, medium: 0, low: 1 }

const titlesOf = (findings: Pick<LlmFinding, 'title'>[] = []) => findings.map(({ title }) => title)

let pull: PullRequest

/** Of two blockers and two suggestions, one each is answered after the review that raised them. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [...ANSWERED, ...LEFT]
  const { owner, repo, prNumber: number } = REF
  await db
    .insert(pullRequestTable)
    .values({ owner, repo, number, state: 'open', headSha: pull.head })
  const { review } = await reviewPush(pull)
  const isAnswered = (body = '') => ANSWERED.some(({ title }) => body.includes(title))
  for (const thread of pull.threads) {
    if (isAnswered(thread.root.nodes[0]?.body)) resolveAs('ana', thread)
  }
  await applyDecision(REF)
  expect(titlesOf((await storedReview(review.id)).answered).toSorted()).toEqual(
    titlesOf(ANSWERED).toSorted(),
  )
})
afterEach(() => mock.restore())

test('the list counts it as raised only', async () => {
  const { pullRequests } = await list()
  expect(pullRequests).toMatchObject([{ open: OPEN, raised: 2, band: 'in_loop' }])
  const counted = { findingCount: 2, findingsBySeverity: OPEN }
  expect(await getReviews()).toMatchObject([counted])
  expect(await getLastReviews(['completed'])).toMatchObject([{ lastReview: counted }])
})

test('a coding agent is not asked for it, nor does the brief say that it blocks', async () => {
  const { blockers, suggestions } = (await contract()) ?? {}
  expect(titlesOf(blockers)).toEqual([ROUNDS.title])
  expect(titlesOf(suggestions)).toEqual([NAMES_RATE.title])
  const { open, suggestions: left, waived } = (await mergeBriefOf(REF)) ?? {}
  expect(titlesOf(open)).toEqual([ROUNDS.title])
  expect(titlesOf(left)).toEqual([NAMES_RATE.title])
  expect(titlesOf(waived)).toEqual([SKIPS.title])
})

test('an alert and the hotspots leave it out', async () => {
  await db.update(reviewTable).set({ loopVerdict: 'needs_human' })
  const lastEvaluatedAt = new Date(Date.now() - MINUTE).toISOString()
  const { firings } = await evaluateRule(
    rule({ triggers: ['needs_human'], lastEvaluatedAt }),
    new Date(),
  )
  expect(firings).toMatchObject([{ text: 'acme/shop#41\nRound 1 · 1 blocking finding open' }])
  const [spot] = await getHotspots()
  expect(spot).toMatchObject({ findings: 2, high: 1, low: 1 })
  const { pullRequests } = await getHotspotFindings({ repository: 'acme/shop', directory: 'src' })
  expect(titlesOf(pullRequests[0]?.findings).toSorted()).toEqual(titlesOf(LEFT).toSorted())
})

test('the next round asks nobody about it', async () => {
  pull.head = 'aaaaaaa2'
  pull.raises = () => []
  pull.diff = CART_DIFF.replace(WRONG, `${WRONG} // the header`)
  pull.delta = cartChange(11, WRONG, `${WRONG} // the header`)
  const { findings } = await reviewPush(pull)
  expect(titlesOf(findings)).toEqual([ROUNDS.title])
  const asked = pull.questions.join('\n')
  expect(asked).toContain(ROUNDS.title)
  expect(asked).not.toContain(SKIPS.title)
})
