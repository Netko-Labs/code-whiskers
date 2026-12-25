import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { endReviews } from './review-run/support'
import { CART_DIFF, cartFinding } from './support/cart'
import { contract } from './support/contract'
import { deliverAndWait } from './support/deliver'
import { openPullRequest } from './support/pull-request'

beforeEach(async () => {
  await emptyTestDatabase(db)
})
afterEach(async () => {
  await endReviews()
  mock.restore()
})

test('whoever asks for the findings reads why each is one, which a check run has no room for', async () => {
  const pull = openPullRequest()
  const words = { body: 'The first item never reaches the sum.', suggestion: 'Sum all of them.' }
  pull.diff = CART_DIFF
  pull.raises = () => [cartFinding(0, words)]
  await deliverAndWait(pull)

  const { blockers = [], suggestions = [] } = (await contract()) ?? {}
  expect([...blockers, ...suggestions]).toMatchObject([
    { explanation: words.body, proposed_fix: words.suggestion },
  ])
  const text = pull.checks.at(-1)?.output?.text ?? ''
  expect(text).toContain('"done_when"')
  expect(text).not.toContain(words.body)
  expect(text).not.toContain('explanation')
})
