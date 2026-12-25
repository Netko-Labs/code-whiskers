import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { reviewTable } from '@code-whiskers/whiskers-domain'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import { renderRulingMarker } from '../src/review/render'
import { CART_DIFF, CART_LINES, cartChange, ROUNDS, SKIPS, SUMS_ALL } from './support/cart'
import { keepDismissals } from './support/console'
import { contract } from './support/contract'
import { runTyped } from './support/mention'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { ruleOn, SUMMED } from './support/rulings'
import { botLogin, resolveAs, sayOn, threadOn } from './support/threads'

const [WRONG, TAX] = CART_LINES
/** One of two is settled in the third round, and the other one stands since the first. */
const GOES_ON = { round: 3, verdict: 'needs_changes', blockers: [{ title: ROUNDS.title }] }

let pull: PullRequest

async function pushed(line: number, from: string, to: string) {
  pull.head = `${pull.head.slice(0, -1)}${Number(pull.head.at(-1)) + 1}`
  pull.diff = pull.diff.replace(from, to)
  pull.delta = cartChange(line, from, to)
  await reviewPush(pull)
}
/** GitHub has listed its comments by then, so one that is missing was deleted. */
async function deleteComment() {
  await db.update(reviewTable).set({ completedAt: new Date(Date.now() - 60 * 60_000) })
  pull.threads.splice(pull.threads.indexOf(threadOn(pull, 11)), 1)
}

const answer = () => resolveAs('ana', threadOn(pull, 11))
function withdraw() {
  const body = `**Withdrawn.** A header.\n\n${renderRulingMarker({ outcome: 'withdrawn', round: 2 })}`
  sayOn(resolveAs(botLogin(), threadOn(pull, 11)), { by: botLogin(), kind: 'Bot', body })
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.insiders = ['ana']
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  keepDismissals(pull)
  await reviewPush(pull)
  pull.raises = () => []
  await pushed(12, TAX, `${TAX} // cents`)
})
afterEach(() => mock.restore())

test.each<[string, () => unknown]>([
  [
    'somebody ignores it',
    () => {
      const thread = threadOn(pull, 11)
      const body = '@code-whiskers ignore: by design'
      sayOn(thread, { by: 'ana', association: 'OWNER', body, at: new Date().toISOString() })
      return runTyped(REF, thread)
    },
  ],
  ['somebody closes its conversation', answer],
  ['its comment is deleted', deleteComment],
])('a loop whose push fixed one of two goes on, also when %s then', async (_, act) => {
  pull.rules = ruleOn(SKIPS.title, SUMMED)
  await pushed(11, WRONG, SUMS_ALL)
  expect(await contract()).toMatchObject(GOES_ON)
  await act()
  await applyDecision(REF)
  expect(await contract()).toMatchObject(GOES_ON)

  // The base branch merged in belongs to the round, and so does whoever has the commit read again.
  pull.head = 'merged01'
  pull.delta = ''
  for (const isForced of [false, true]) {
    await reviewPush(pull, isForced)
    expect(await contract()).toMatchObject(GOES_ON)
    expect(await applyDecision(REF)).toMatchObject({ contract: GOES_ON })
  }
})

test('so does one whose check finds wrong what was raised anew for a deleted comment', async () => {
  await pushed(12, `${TAX} // cents`, TAX)
  await deleteComment()
  pull.raises = () => [SKIPS]
  await reviewPush(pull, true)
  pull.raises = () => []
  pull.rules = ruleOn(SKIPS.title, { ...SUMMED, ruling: 'withdrawn', evidence: WRONG })
  await reviewPush(pull, true)
  expect(await contract()).toMatchObject(GOES_ON)
  expect(await applyDecision(REF)).toMatchObject({ contract: GOES_ON })
})

test.each<[string, () => unknown, string]>([
  ['goes on when the bot withdraws one of two', withdraw, 'needs_changes'],
  ['is with a person when somebody answers one of two', answer, 'needs_human'],
])('a loop %s while the third push is read', async (_, act, verdict) => {
  pull.raises = () => {
    act()
    return []
  }
  await pushed(12, `${TAX} // cents`, TAX)
  const told = { ...GOES_ON, verdict }
  expect(await contract()).toMatchObject(told)
  expect(await applyDecision(REF)).toMatchObject({ contract: told })
})
