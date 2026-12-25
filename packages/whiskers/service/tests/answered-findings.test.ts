import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import {
  type FindingAnswer,
  findingTable,
  type LlmFinding,
  reviewTable,
} from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { createFindings } from '../src/mutations'
import { getPullRequestReviews } from '../src/queries'
import { applyConsoleDecision, applyDecision } from '../src/review'
import { recomputeReview } from '../src/review/recompute/recompute'
import { CART_DIFF, CART_LINES, cartChange, cartFinding, SKIPS, SUMS_ALL } from './support/cart'
import { keepDismissals } from './support/console'
import { blockers, contract } from './support/contract'
import { eventually } from './support/eventually'
import { refuseCalls } from './support/github'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { storedReview } from './support/reviews'
import { allOpen, skipsFixed } from './support/rulings'
import { scan } from './support/scan'
import { resolveAs, sayOn, threadOn } from './support/threads'

type Told = Pick<FindingAnswer, 'how' | 'by'>

/** Blocks nothing, so nothing but its answer says that it is gone. */
const NAMES = cartFinding(0, {
  severity: 'low',
  title: 'Name the slice',
  doneWhen: 'it has a name',
})
const [WRONG, TAX] = CART_LINES

let pull: PullRequest
let reviewId: string

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.insiders = ['ana', 'bob']
  pull.diff = CART_DIFF
})
afterEach(() => mock.restore())

async function reviewed(...findings: LlmFinding[]) {
  pull.raises = () => findings
  const pushed = await reviewPush(pull)
  reviewId = pushed.review.id
  return pushed.findings
}
/** A push that changes one line, which leaves the conversation about that line outdated. */
async function pushed(line: number, from: string, to: string, ...findings: LlmFinding[]) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.diff = pull.diff.replace(from, to)
  pull.delta = cartChange(line, from, to)
  if (line === 11) threadOn(pull).isOutdated = true
  return await reviewed(...findings)
}
const newestThread = () => pull.threads.at(-1)
const resolve = (by: string | null) => resolveAs(by, newestThread())
async function resolved(by: string | null) {
  resolve(by)
  await applyDecision(REF)
}
const downvote = () =>
  threadOn(pull).root.nodes[0]?.reactions.nodes.push({
    createdAt: new Date().toISOString(),
    user: { login: 'bob' },
  })
const stored = () => storedReview(reviewId)
const answers = async (): Promise<Told[]> =>
  (await stored()).answered.map(({ answer: { how, by } }) => ({ how, by }))

describe('a finding answered after its round', () => {
  test('stays with it as it stood, beside what is open, with who answered it', async () => {
    const [row] = await reviewed(SKIPS)
    await resolved('ana')
    const { review, findings, answered } = await stored()
    expect(review.loopVerdict).toBe('mergeable')
    expect(findings).toEqual([])
    const [kept] = answered
    expect(answered).toHaveLength(1)
    expect(kept).toMatchObject({ ...row, answer: { how: 'resolved', by: 'ana' } })
    expect(await getPullRequestReviews(reviewId)).toMatchObject({ findings: [], answered })
  })

  test.each<[string, LlmFinding, () => unknown, Told]>([
    [
      'a reply',
      NAMES,
      () => sayOn(threadOn(pull), { by: 'bob', body: 'By design.' }),
      { how: 'replied', by: 'bob' },
    ],
    [
      'an `ignore` the console has not heard of',
      SKIPS,
      () => sayOn(threadOn(pull), { by: 'bob', body: '@code-whiskers ignore: by design' }),
      { how: 'replied', by: 'bob' },
    ],
    ['a 👎', SKIPS, downvote, { how: 'downvoted', by: 'bob' }],
    ['its comment being deleted', SKIPS, () => pull.threads.pop(), { how: 'gone', by: null }],
  ])('is told from others by how it was: %s', async (_, finding, answer, told) => {
    await reviewed(finding)
    // Right after a review GitHub may not list its comments yet.
    await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 60 * 60_000) })
    answer()
    await applyDecision(REF)
    expect(await answers()).toEqual([told])
  })

  test('leads to its conversation, also if the review never got the link', async () => {
    await reviewed(SKIPS)
    await db.update(findingTable).set({ threadUrl: null })
    const { url } = threadOn(pull).root.nodes[0] ?? {}
    await resolved('ana')
    expect((await stored()).answered).toMatchObject([{ threadUrl: url }])
    pull.threads.pop()
    await applyDecision(REF)
    expect(await stored()).toMatchObject({ findings: [], answered: [{ answer: { by: 'ana' } }] })
  })

  test('is kept once when two workers hear of it', async () => {
    await reviewed(cartFinding(1, { title: 'Tax is not rounded to cents' }), SKIPS)
    resolve('ana')
    await Promise.all([recomputeReview(REF), recomputeReview(REF)])
    expect(await answers()).toEqual([{ how: 'resolved', by: 'ana' }])
    expect((await stored()).findings).toHaveLength(1)
  })

  test('stays with that round when a push changes another line', async () => {
    await reviewed(SKIPS)
    await resolved('ana')
    const first = reviewId
    await pushed(12, TAX, `${TAX} // cents`)
    expect(await stored()).toMatchObject({ findings: [], answered: [] })
    const page = await getPullRequestReviews(reviewId)
    expect(page?.answered).toMatchObject([{ reviewId: first, title: SKIPS.title }])
  })
})

test('an answered finding holds up no push while GitHub does not list the conversations', async () => {
  await reviewed(SKIPS)
  await resolved('ana')
  await refuseCalls((call) => call.includes('reviewThreads'), 502)
  await pushed(12, TAX, `${TAX} // cents`)
  expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
})

describe('when the answer is taken back', () => {
  test.each([
    ['a blocker', SKIPS],
    ['a suggestion', NAMES],
  ])('%s is open again, once and as it was', async (_, finding) => {
    const before = await reviewed(finding)
    await resolved('ana')
    expect((await stored()).answered).toHaveLength(1)
    resolve(null)
    await Promise.all([recomputeReview(REF), recomputeReview(REF)])
    expect(await stored()).toMatchObject({ findings: before, review: { answered: [] } })
  })

  test('the check says where it is, also where GitHub calls the conversation outdated', async () => {
    const moved = `${WRONG} // the header`
    await reviewed(SKIPS)
    await pushed(11, WRONG, moved, { ...SKIPS, evidence: moved })
    await resolved('ana')
    await resolved(null)
    expect(pull.checks.at(-1)?.output.text).toContain('"line": 11')
  })

  test('and a later round does not raise it, a suggestion stays away', async () => {
    const cents = `${TAX} // cents`
    await reviewed(NAMES)
    await resolved('ana')
    await pushed(12, TAX, cents)
    await resolved(null)
    expect((await stored()).findings).toHaveLength(1)
    await pushed(12, cents, TAX)
    await applyDecision(REF)
    expect((await stored()).findings).toEqual([])
  })

  test('and somebody else answers, he is the one who did, counted in between or not', async () => {
    const before = await reviewed(SKIPS)
    await resolved('ana')
    await resolved(null)
    await resolved('bob')
    expect(await answers()).toEqual([{ how: 'resolved', by: 'bob' }])
    resolve(null)
    await resolved('ana')
    expect(await answers()).toEqual([{ how: 'resolved', by: 'ana' }])
    expect((await applyDecision(REF)).state).toBe('unchanged')
    await resolved(null)
    expect(await stored()).toMatchObject({ findings: before, answered: [] })
  })

  test.each([
    ['a blocker', SKIPS],
    ['a suggestion', NAMES],
  ])('after a push that changed its line, %s is open in that round', async (_, finding) => {
    await reviewed(finding)
    const first = reviewId
    await resolved('ana')
    await pushed(11, WRONG, `${WRONG} // the header`)
    expect((await stored()).findings).toEqual([])
    await resolved(null)
    await applyDecision(REF)
    const { title, doneWhen, evidence } = finding
    expect((await stored()).findings).toMatchObject([{ title, doneWhen, evidence, line: null }])
    expect((await storedReview(first)).answered).toHaveLength(1)
  })

  test('and the code settles it then, it is fixed', async () => {
    const [row] = await reviewed(SKIPS)
    await resolved('ana')
    await resolved(null)
    pull.rules = skipsFixed
    await pushed(11, WRONG, SUMS_ALL)
    expect(await contract()).toMatchObject({
      verdict: 'mergeable',
      fixed_since_last_round: [row?.fingerprint],
    })
    expect(await stored()).toMatchObject({ findings: [], answered: [] })
  })

  test('while the next push is read, that round has it as it was', async () => {
    await reviewed(SKIPS)
    await resolved('ana')
    resolve(null)
    await pushed(12, TAX, `${TAX} // cents`)
    const { title, line, doneWhen, evidence } = SKIPS
    expect((await stored()).findings).toMatchObject([{ title, line, doneWhen, evidence }])
  })

  test('nor does that round pass it over as one that was fixed before', async () => {
    await reviewed(SKIPS)
    pull.rules = skipsFixed
    await pushed(11, WRONG, SUMS_ALL)
    pull.rules = allOpen
    await pushed(11, SUMS_ALL, WRONG, SKIPS)
    await resolved('ana')
    resolve(null)
    await pushed(12, TAX, `${TAX} // cents`)
    expect(await blockers()).toEqual([SKIPS.title])
  })

  test('or as one whose line was changed long ago', async () => {
    await reviewed(SKIPS)
    await pushed(11, WRONG, `${WRONG} // the header`)
    expect(await blockers()).toEqual([SKIPS.title])
    await resolved('ana')
    resolve(null)
    await pushed(12, TAX, `${TAX} // cents`)
    expect(await blockers()).toEqual([SKIPS.title])
  })

  test('in the console, a 👎 of an earlier round is as well', async () => {
    await reviewed(SKIPS)
    downvote()
    await applyDecision(REF)
    await pushed(12, TAX, `${TAX} // cents`)
    keepDismissals(pull)
    await scan()
    expect(pull.dismissed).toHaveLength(1)
    pull.dismissed = []
    const { file, title } = SKIPS
    expect(await applyConsoleDecision({ repo: 'acme/shop', file, title })).toEqual([REF])
    await eventually(async () => expect(await blockers()).toEqual([title]))
  })
})

describe('an older worker, which knows only what is open', () => {
  /** What it does with a conversation that was opened again. */
  const putBack = async () => {
    const { answered } = await stored()
    await createFindings(answered.map(({ id: _id, answer: _answer, ...finding }) => finding))
  }

  test('puts a finding back that is kept here too: it is open, and once', async () => {
    await reviewed(SKIPS)
    await resolved('ana')
    await putBack()
    resolve(null)
    expect(await stored()).toMatchObject({ findings: [{ title: SKIPS.title }], answered: [] })
    const page = await getPullRequestReviews(reviewId)
    expect(page).toMatchObject({ findings: [{ title: SKIPS.title }], answered: [] })
    await applyDecision(REF)
    expect((await stored()).findings).toHaveLength(1)
    await resolved('bob')
    expect(await stored()).toMatchObject({ findings: [], answered: [{ answer: { by: 'bob' } }] })
  })
})
