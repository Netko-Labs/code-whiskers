import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision, mergeBriefOf } from '../src/review'
import { renderRulingMarker } from '../src/review/render'
import type { ThreadNode } from '../src/review/threads'
import { CART_DIFF, CART_LINES, cartChange, nameOf, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { keepDismissals } from './support/console'
import { blockers, contract } from './support/contract'
import { runTyped } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { storedReview } from './support/reviews'
import { allOpen, ruleOn, SUMMED } from './support/rulings'
import { botLogin, resolveAs, sayOn, threadOn } from './support/threads'

const [WRONG, TAX] = CART_LINES
/** The first blocker, in words that only its line makes the same. */
const REWORDED = { ...SKIPS, title: 'First item is dropped from totals' }

let pull: PullRequest
let reviewId: string
/** Where the bot said that a push had fixed it. */
let old: ThreadNode

async function pushed(line: number, from: string, to: string, ...findings: LlmFinding[]) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.diff = pull.diff.replace(from, to)
  pull.delta = cartChange(line, from, to)
  pull.raises = () => findings
  const { review } = await reviewPush(pull)
  reviewId = review.id
}
const titles = async () => {
  const { findings, answered } = await storedReview(reviewId)
  const named = (rows: { title: string }[]) => rows.map(({ title }) => title).toSorted()
  return { open: named(findings), answered: named(answered) }
}
async function ignore(thread: ThreadNode) {
  const body = '@code-whiskers ignore: by design'
  sayOn(thread, { by: 'ana', association: 'OWNER', body, at: new Date().toISOString() })
  await runTyped(REF, thread)
  await applyDecision(REF)
}

/** Two blockers, and a push that fixes the first. */
beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.insiders = ['ana', 'bob']
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  keepDismissals(pull)
  await reviewPush(pull)
  old = Object.assign(threadOn(pull, 11), { isOutdated: true })
  pull.rules = ruleOn(SKIPS.title, SUMMED)
  await pushed(11, WRONG, SUMS_ALL)
  pull.rules = allOpen
  expect(old.isResolved).toBe(true)
})
afterEach(() => mock.restore())

describe('a blocker that a push fixed', () => {
  test('is dismissed for the next time, and stays fixed on this pull request', async () => {
    await pushed(12, TAX, `${TAX} // cents`)
    await ignore(old)
    expect(pull.dismissed).toEqual([nameOf(SKIPS)])
    expect(await titles()).toEqual({ open: [ROUNDS.title], answered: [] })
    expect((await mergeBriefOf(REF))?.waived).toEqual([])
  })

  test('also when the console takes that back', async () => {
    await ignore(old)
    pull.dismissed = []
    await applyDecision(REF)
    await applyDecision(REF)
    expect(old.isResolved).toBe(true)
    expect(await blockers()).toEqual([ROUNDS.title])
  })

  test('is not raised again once it was ignored, in whatever words', async () => {
    await ignore(old)
    await pushed(11, SUMS_ALL, WRONG, REWORDED)
    expect(await titles()).toEqual({ open: [ROUNDS.title], answered: [] })
    expect([pull.threads.length, await blockers()]).toEqual([2, [ROUNDS.title]])
  })
})

describe('one that came back on a conversation of its own', () => {
  const again = REWORDED

  beforeEach(() => pushed(11, SUMS_ALL, WRONG, again))

  const fresh = () => pull.threads.at(-1)
  const linkOf = (thread: ThreadNode) => String(thread.root.nodes[0]?.url)
  const open = async () => (await contract())?.blockers.map(({ id, thread }) => [id, thread])

  test('is dismissed there and once by an `ignore` on the old one, and brought back there', async () => {
    await ignore(old)
    expect(await titles()).toEqual({ open: [again.title, ROUNDS.title], answered: [] })
    expect(await blockers()).toEqual([ROUNDS.title])
    pull.dismissed = []
    await applyDecision(REF)
    expect((await blockers())?.toSorted()).toEqual([again.title, ROUNDS.title])
    expect([old, fresh()].map((thread) => thread?.isResolved)).toEqual([true, false])
  })

  test.each([
    ['once the new one was answered', async () => void (await applyDecision(REF))],
    ['just as the new one is answered', async () => {}],
  ])('is open on the old one when that is opened again %s', async (_, counted) => {
    const ids = (await open())?.map(([id]) => id)
    resolveAs('bob', fresh())
    await counted()
    resolveAs(null, old)
    await applyDecision(REF)
    expect(await titles()).toEqual({ open: [again.title, ROUNDS.title], answered: [] })
    expect((await open())?.map(([id]) => id).toSorted()).toEqual(ids?.toSorted())
    expect((await open())?.map(([, link]) => link)).toContain(linkOf(old))
    expect(pull.checks.at(-1)?.output.text).toContain(linkOf(old))
    expect((await applyDecision(REF)).state).toBe('unchanged')
  })

  test.each([
    ['answered there too', async () => void resolveAs('bob', old)],
    [
      'fixed there by a push',
      async () => {
        const cents = `${TAX} // cents`
        pull.rules = ruleOn(again.title, { ...SUMMED, line: 12, evidence: cents })
        await pushed(12, TAX, cents)
      },
    ],
  ])(
    'is open on the new one when that is opened again, after it was on the old one and %s',
    async (_, settle) => {
      resolveAs('bob', fresh())
      resolveAs(null, old)
      await applyDecision(REF)
      await settle()
      await applyDecision(REF)
      expect(await blockers()).toEqual([ROUNDS.title])
      const newest = resolveAs(null, fresh())
      await applyDecision(REF)
      expect((await open())?.map(([, link]) => link)).toContain(linkOf(newest))
    },
  )

  test('is asked about in its newest words once the old one is opened again', async () => {
    resolveAs('bob', fresh())
    await applyDecision(REF)
    resolveAs(null, old)
    await pushed(12, TAX, `${TAX} // cents`)
    expect(pull.questions.at(-1)).toContain(again.title)
    expect(pull.questions.at(-1)).not.toContain(SKIPS.title)
  })

  test('is fixed, and answered by nobody, by a push that fixes it while both happen', async () => {
    pull.rules = ruleOn(SKIPS.body, SUMMED)
    const id = (await contract())?.blockers.find(({ title }) => title === again.title)?.id
    pull.head = `${pull.head.slice(0, -1)}4`
    pull.diff = pull.diff.replace(WRONG, SUMS_ALL)
    pull.delta = cartChange(11, WRONG, SUMS_ALL)
    pull.raises = () => {
      resolveAs('bob', fresh())
      resolveAs(null, old)
      return []
    }
    const { review } = await reviewPush(pull)
    expect(review).toMatchObject({ fixedSinceLastRound: [id], answered: [] })
  })

  const withdraw = () => {
    const body = `**Withdrawn.** A header.\n\n${renderRulingMarker({ outcome: 'withdrawn', round: 3 })}`
    sayOn(resolveAs(botLogin(), fresh()), { by: botLogin(), kind: 'Bot', body })
  }

  test('is not called withdrawn while it is open on the old one', async () => {
    withdraw()
    resolveAs(null, old)
    await applyDecision(REF)
    expect(await blockers()).toContain(again.title)
    expect((await contract())?.withdrawn_since_last_round).toEqual([])
  })

  test('is not open on the old one when it is withdrawn, for a dismissal taken back before that', async () => {
    pull.dismissed = [nameOf(again)]
    await applyDecision(REF)
    resolveAs(null, old)
    await applyDecision(REF)
    pull.dismissed = []
    await applyDecision(REF)
    expect([old, fresh()].map((thread) => thread?.isResolved)).toEqual([true, false])
    withdraw()
    await applyDecision(REF)
    await applyDecision(REF)
    expect([old.isResolved, await blockers()]).toEqual([true, [ROUNDS.title]])
  })

  test.each([
    [
      'found wrong by the check of the next push',
      () => {
        pull.rules = ruleOn(again.title, { ...SUMMED, ruling: 'withdrawn', evidence: WRONG })
      },
    ],
    ['withdrawn while that is read', withdraw],
  ])('and is %s keeps the loop from standing still, counted again or not', async (_, act) => {
    act()
    await pushed(12, TAX, `${TAX} // cents`)
    const told = { round: 4, verdict: 'needs_changes', blockers: [{ title: ROUNDS.title }] }
    expect(await contract()).toMatchObject(told)
    expect((await contract())?.withdrawn_since_last_round).toHaveLength(1)
    expect(await applyDecision(REF)).toMatchObject({ contract: told })
  })

  test('has two ids while both are open, which stay where they are until both are fixed', async () => {
    resolveAs(null, old)
    await applyDecision(REF)
    const both = await open()
    expect(both).toHaveLength(3)
    await pushed(12, TAX, `${TAX} // cents`)
    expect((await open())?.toSorted()).toEqual(both?.toSorted())
    pull.rules = ruleOn(again.title, SUMMED)
    await pushed(11, WRONG, SUMS_ALL)
    expect(await blockers()).toEqual([ROUNDS.title])
    expect((await contract())?.fixed_since_last_round).toHaveLength(2)
    expect((await mergeBriefOf(REF))?.waived).toEqual([])
  })

  test('is called fixed on neither while nobody fixed it, though a push found both open', async () => {
    const cents = `${TAX} // cents`
    resolveAs(null, old)
    await pushed(12, TAX, cents)
    await pushed(12, cents, TAX)
    expect(await blockers()).toHaveLength(3)
    expect((await contract())?.fixed_since_last_round).toEqual([])
    expect([old, fresh()].map((thread) => thread?.isResolved)).toEqual([false, false])
  })
})

test('a blocker whose answer is taken back some rounds later is open in the next one', async () => {
  const [counted, cents] = [`${SUMS_ALL} // counted`, `${TAX} // cents`]
  await pushed(12, TAX, cents)
  const thread = resolveAs('ana', Object.assign(threadOn(pull, 12), { isOutdated: true }))
  await applyDecision(REF)
  await pushed(11, SUMS_ALL, counted)
  expect(await contract()).toMatchObject({ verdict: 'mergeable', blockers: [] })
  resolveAs(null, thread)
  await pushed(11, counted, SUMS_ALL)
  const { title, doneWhen, evidence } = ROUNDS
  const { findings } = await storedReview(reviewId)
  expect(findings).toMatchObject([{ title, doneWhen, evidence, sinceRound: 1 }])
  expect(await blockers()).toEqual([title])
})
