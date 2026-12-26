import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { renderAgentReply } from '../src/review/agent-reply'
import { renderRulingMarker } from '../src/review/render'
import type { ThreadNode } from '../src/review/threads'
import {
  CART,
  CART_DIFF,
  CART_LINES,
  cartChange,
  cartFinding,
  nameOf,
  ROUNDS,
  SKIPS,
  SUMS_ALL,
} from './support/cart'
import { keepDismissals } from './support/console'
import { blockers, contract } from './support/contract'
import { typeOnThread } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { ruleOn, SUMMED } from './support/rulings'
import { scan } from './support/scan'
import { botLogin, repliesOn, resolveAs, sayOn, threadOn } from './support/threads'

const [WRONG, TAX] = CART_LINES
const BOTH = [ROUNDS.title, SKIPS.title].toSorted()
const OBJECTION = renderAgentReply('laptop', 'disagree', 'By design.')
const STANDS = `**Stands.**${renderRulingMarker({ outcome: 'stands', round: 1 })}`

let pull: PullRequest
/** Of the blocker that is dismissed and brought back in the console; the other one stays open. */
let thread: ThreadNode

const count = () => applyDecision(REF)
const open = async () => (await blockers())?.toSorted()

async function pushed(change: Pick<PullRequest, 'diff' | 'delta'>, ...findings: LlmFinding[]) {
  const head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  Object.assign(pull, { ...change, head, raises: () => findings })
  await reviewPush(pull)
}
const push = (line: number, from: string, to: string, ...findings: LlmFinding[]) =>
  pushed({ diff: pull.diff.replace(from, to), delta: cartChange(line, from, to) }, ...findings)
const pushElsewhere = (...findings: LlmFinding[]) => push(12, TAX, `${TAX} // cents`, ...findings)
/** A 👎 that the console records, and that is taken away again. */
async function downvoteForAWhile(on: ThreadNode) {
  const downvotes = on.root.nodes[0]?.reactions.nodes
  downvotes?.push({ createdAt: new Date().toISOString(), user: { login: 'ana' } })
  await scan()
  downvotes?.pop()
}
async function dismiss() {
  pull.dismissed = [nameOf(SKIPS)]
  await count()
}
async function bringBack() {
  pull.dismissed = []
  await count()
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  keepDismissals(pull)
  await reviewPush(pull)
  thread = threadOn(pull, 11)
})
afterEach(() => mock.restore())

describe('a blocker dismissed by a 👎 that somebody has taken away since', () => {
  beforeEach(async () => {
    await downvoteForAWhile(thread)
    expect((await count()).state).toBe('unchanged')
    expect([thread.isResolved, pull.dismissed]).toEqual([true, [nameOf(SKIPS)]])
    expect(await open()).toEqual([ROUNDS.title])
  })

  test.each([
    ['is open again once it is brought back', bringBack],
    ['is open again for a push that comes before that is counted', async () => {}],
  ])('%s, and its conversation without a word', async (_, meanwhile) => {
    pull.dismissed = []
    await meanwhile()
    await pushElsewhere()
    expect(await open()).toEqual(BOTH)
    expect((await contract())?.fixed_since_last_round).toEqual([])
    await count()
    expect([thread.isResolved, repliesOn(pull, 11)]).toEqual([false, []])
  })

  test.each([
    ['had objected, and once more in vain', [OBJECTION, STANDS, OBJECTION, 'Checked already.']],
    ['had called it fixed', [renderAgentReply('laptop', 'fixed', 'Pushed.')]],
    ['had objected, and nobody looked into it any more', [OBJECTION]],
  ])('is open again too where a coding agent %s', async (_, said) => {
    for (const body of said) sayOn(thread, { by: botLogin(), kind: 'Bot', body })
    await bringBack()
    expect([thread.isResolved, await open()]).toEqual([false, BOTH])
  })
})

test('a suggestion that somebody answered as well stays answered, and its conversation closed', async () => {
  await pushElsewhere(cartFinding(1, { severity: 'low', title: 'Name the rate' }))
  const own = threadOn({ threads: pull.threads.slice(-1) })
  sayOn(own, { by: 'ana', association: 'OWNER', body: 'Next week.' })
  await downvoteForAWhile(own)
  await bringBack()
  expect([own.isResolved, (await contract())?.suggestions]).toEqual([true, []])
})

test('the conversation of one that no round has open any more is left alone', async () => {
  await pushElsewhere(cartFinding(1, { severity: 'low', title: 'Name the rate' }))
  const own = Object.assign(threadOn({ threads: pull.threads.slice(-1) }), { isOutdated: true })
  await downvoteForAWhile(own)
  await push(12, `${TAX} // cents`, TAX)
  await bringBack()
  expect([own.isResolved, own.latest.nodes.length]).toEqual([true, 1])
})

test('a blocker ignored on GitHub can be brought back where the bot never got to answer', async () => {
  await typeOnThread(REF, thread, 'ignore: by design')
  expect(thread.latest.nodes.pop()?.body).toStartWith('Dismissed')
  await count()
  expect([thread.isResolved, await open()]).toEqual([true, [ROUNDS.title]])
  await bringBack()
  expect([thread.isResolved, await open()]).toEqual([false, BOTH])
  expect(repliesOn(pull, 11).at(-1)).toStartWith('Open again')
})

test('a blocker ignored under an older version, whose answer had no mark, stays ignored', async () => {
  const body = '@code-whiskers ignore: by design'
  sayOn(thread, { by: 'ana', association: 'OWNER', body, at: '2026-12-20T10:30:00Z' })
  resolveAs(botLogin(), thread)
  const answer = 'Resolved on this PR. The console could not record the dismissal.'
  sayOn(thread, { by: botLogin(), kind: 'Bot', body: answer, at: '2026-12-20T10:30:02Z' })
  await count()
  expect([thread.isResolved, await open()]).toEqual([true, [ROUNDS.title]])
})

test('a blocker told once more under the new name of its file counts once when it is brought back', async () => {
  const basket = 'src/basket.ts'
  const names = `rename from ${CART}\nrename to ${basket}\n--- a/${CART}\n+++ b/${basket}\n`
  const renamed = (diff: string) => diff.replace(/(index|---)[^@]*/, names)
  const [all, cents] = [`${WRONG} // all`, `${TAX} // cents`]
  for (const one of pull.threads) Object.assign(one, { isOutdated: true, line: null })
  const diff = renamed(pull.diff).replace(WRONG, all)
  await pushed({ diff, delta: renamed(cartChange(11, WRONG, all)) }, { ...SKIPS, file: basket })
  pull.dismissed = [`${basket}:${SKIPS.title}`]
  await count()
  expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([true, false, true])
  await bringBack()
  expect(pull.threads.map(({ isResolved }) => isResolved)).toEqual([false, false, false])
  expect(await open()).toEqual(BOTH)
  expect((await count()).state).toBe('unchanged')
  const delta = cartChange(12, TAX, cents).replaceAll(CART, basket)
  await pushed({ diff: diff.replace(TAX, cents), delta })
  expect(await open()).toEqual(BOTH)
})

describe('a blocker brought back in the console just before a push is read', () => {
  beforeEach(async () => {
    await dismiss()
    pull.dismissed = []
  })

  test('hears that the push fixed it', async () => {
    pull.rules = ruleOn(SKIPS.title, SUMMED)
    await push(11, WRONG, SUMS_ALL)
    expect(repliesOn(pull, 11).at(-1)).toStartWith('Fixed in')
  })

  test('is withdrawn for good where the check finds it wrong', async () => {
    const [line, evidence] = [12, `${TAX} // cents`]
    const reason = 'The first item is a header.'
    pull.rules = ruleOn(SKIPS.title, { ruling: 'withdrawn', reason, file: CART, line, evidence })
    await pushElsewhere()
    expect(await open()).toEqual([ROUNDS.title])
    await count()
    expect([thread.isResolved, await open()]).toEqual([true, [ROUNDS.title]])
    expect(repliesOn(pull, 11).at(-1)).toStartWith('**Withdrawn.**')
  })
})

describe('a blocker dismissed in the console while a push changed its line', () => {
  const pushOnIt = async () => {
    thread.isOutdated = true
    await push(11, WRONG, `${WRONG} // all`)
    await count()
    expect(await open()).toEqual([ROUNDS.title])
  }

  test('is open again once brought back, where GitHub let nobody close its conversation', async () => {
    pull.isResolvable = false
    await dismiss()
    await pushOnIt()
    await bringBack()
    expect(await open()).toEqual(BOTH)
  })

  test('is open again with the conversation, where a person had resolved that as well', async () => {
    resolveAs('ana', thread)
    await dismiss()
    await pushOnIt()
    await bringBack()
    expect(await open()).toEqual([ROUNDS.title])
    resolveAs(null, thread)
    await count()
    expect(await open()).toEqual(BOTH)
  })
})
