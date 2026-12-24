import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { applyDecision } from '../src/review'
import * as studio from '../src/review/studio-client'
import { isBusy } from '../src/shared/busy'
import { rule } from './support/alerts'
import { CART_DIFF, nameOf, SKIPS } from './support/cart'
import { eventually } from './support/eventually'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'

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
afterEach(() => mock.restore())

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
