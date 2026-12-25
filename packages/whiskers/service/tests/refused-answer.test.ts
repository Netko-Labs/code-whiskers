import { afterEach, expect, mock, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { db } from '@code-whiskers/whiskers-repository'
import { CART_DIFF, ROUNDS, SKIPS } from './support/cart'
import { refuseCalls } from './support/github'
import { fakeMentionModel } from './support/model'
import { openPullRequest } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { scan } from './support/scan'
import { commentIdOf } from './support/threads'

afterEach(() => mock.restore())

test('😕 costs one model call when GitHub never takes the answer, and is given up', async () => {
  await emptyTestDatabase(db)
  const pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.raises = () => [SKIPS, ROUNDS]
  await reviewPush(pull)
  const asked = fakeMentionModel(() => 'The first item is a header.')
  let refused = 0
  await refuseCalls((route) => {
    if (!route.endsWith('/replies')) return false
    refused += 1
    return true
  }, 403)
  // About the finding no other test asks about: the answer and the tries outlive this one.
  const finding = commentIdOf(pull.threads[1]?.root.nodes[0]?.url ?? '')
  pull.reacted.push({ on: finding, content: 'confused', by: 'ana' })
  for (let minute = 0; minute < 5; minute += 1) await scan()
  expect(asked).toHaveLength(1)
  // Three times the answer, and once that there is none.
  expect(refused).toBe(4)
})
