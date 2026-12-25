import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { runAlertPass } from '../src/alerts'
import { applyDecision } from '../src/review'
import { isBusy } from '../src/shared/busy'
import * as studio from '../src/shared/studio/studio-client'
import { endReviews } from './review-run/support'
import { rule } from './support/alerts'
import { CART_DIFF, CART_LINES, cartChange, nameOf, ROUNDS, SKIPS } from './support/cart'
import { deliverAndWait } from './support/deliver'
import { eventually } from './support/eventually'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { resolveAs } from './support/threads'

let pull: PullRequest

const RULES = [
  rule({ id: 'ready', triggers: ['mergeable'] }),
  rule({ id: 'human', triggers: ['needs_human'] }),
]

/** The alerts studio was asked to send, once nothing a decision started is still on its way. */
async function alerts() {
  await eventually(() => expect(isBusy()).toBe(false))
  return pull.toStudio.map(({ path }) => path).filter((path) => path.startsWith('alert-rules/'))
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  const read = studio.readFromStudio as ReturnType<typeof mock>
  const others = read.getMockImplementation() as typeof studio.readFromStudio
  read.mockImplementation(async (...asked: Parameters<typeof studio.readFromStudio>) =>
    asked[0] === 'alert-rules'
      ? { value: RULES, headers: new Headers(), isKnown: true }
      : others(...asked),
  )
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

test('dismissing the last blocker tells the rule that waits for a pull request to merge, once', async () => {
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await reviewPush(pull)
  expect(await alerts()).toEqual([])

  pull.dismissed = [nameOf(SKIPS)]
  expect((await applyDecision(REF)).state).toBe('updated')
  expect(await alerts()).toEqual(['alert-rules/ready/fire'])

  expect((await applyDecision(REF)).state).toBe('unchanged')
  expect(await alerts()).toEqual(['alert-rules/ready/fire'])
})

test('an answer to a mere suggestion on a pull request that may be merged is no news', async () => {
  pull.diff = CART_DIFF
  pull.raises = () => [{ ...ROUNDS, severity: 'medium' }]
  await reviewPush(pull)
  resolveAs('ana', pull.threads[0])
  expect((await applyDecision(REF)).state).toBe('updated')
  expect(await alerts()).toEqual([])
})

test('a docs-only push that counts such an answer tells the rule once, however many follow', async () => {
  const pushed = async (head: string) => {
    pull.head = head
    await deliverAndWait(pull)
  }
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS]
  await pushed('aaaaaaa1')
  resolveAs('ana', pull.threads[0])
  pull.settings = { isDocsOnlySkipped: true }
  pull.changedSince = ['README.md']
  await pushed('bbbbbbb1')
  await pushed('ccccccc1')
  expect(pull.slices).toHaveLength(1)
  await runAlertPass()
  expect(await alerts()).toEqual(['alert-rules/ready/fire', 'alert-rules/evaluated'])
})

test('an alert counts the blockers that a dismissal left open', async () => {
  const pushed = async (head: string, raised = [SKIPS]) => {
    pull.head = head
    pull.raises = () => raised
    await reviewPush(pull)
  }
  pull.diff = CART_DIFF
  await pushed('aaaaaaa1')
  pull.delta = cartChange(12, 'const tax = 0', CART_LINES[1])
  await pushed('bbbbbbb1', [])
  await pushed('ccccccc1', [ROUNDS])
  expect(await alerts()).toEqual([])

  pull.dismissed = [nameOf(ROUNDS)]
  expect((await applyDecision(REF)).state).toBe('updated')
  expect(await alerts()).toEqual(['alert-rules/human/fire'])
  expect(pull.toStudio.at(-1)?.body).toMatchObject({
    text: 'acme/shop#41\nRound 3 · 1 blocking finding open',
  })
})
