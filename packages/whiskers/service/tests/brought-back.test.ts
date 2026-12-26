import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { renderAgentReply } from '../src/review/agent-reply'
import { renderRulingMarker } from '../src/review/render'
import type { ThreadNode } from '../src/review/threads'
import {
  CART_DIFF,
  CART_LINES,
  cartChange,
  cartFinding,
  nameOf,
  ROUNDS,
  SKIPS,
} from './support/cart'
import { keepDismissals } from './support/console'
import { blockers, contract } from './support/contract'
import { typeOnThread } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { botLogin, repliesOn, resolveAs, sayOn, threadOn } from './support/threads'

const [WRONG, TAX] = CART_LINES
const BOTH = [ROUNDS.title, SKIPS.title].toSorted()

let pull: PullRequest
/** Of the blocker that is dismissed and brought back in the console; the other one stays open. */
let thread: ThreadNode

const count = () => applyDecision(REF)
const open = async () => (await blockers())?.toSorted()

async function push(line: number, from: string, to: string, ...findings: LlmFinding[]) {
  Object.assign(pull, {
    head: `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`,
    diff: pull.diff.replace(from, to),
    delta: cartChange(line, from, to),
    raises: () => findings,
  })
  await reviewPush(pull)
}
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

  test('is open again too where a coding agent had said something about it', async () => {
    const stands = `**Stands.**${renderRulingMarker({ outcome: 'stands', round: 1 })}`
    for (const body of [renderAgentReply('laptop', 'disagree', 'By design.'), stands]) {
      sayOn(thread, { by: botLogin(), kind: 'Bot', body })
    }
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
